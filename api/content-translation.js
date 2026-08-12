"use strict";

const crypto = require("node:crypto");
const { getFirestore } = require("firebase-admin/firestore");
const { authenticateWorkspaceRequest, getAdminApp } = require("./_firebase-auth");

const CACHE_COLLECTION = "dlegal_content_translations";
const SUPPORTED_LOCALES = new Set(["vi", "en", "zh-CN"]);
const MAX_CONTENTS = 40;
const MAX_CONTENT_LENGTH = 2400;
const MAX_TOTAL_LENGTH = 24000;
const MAX_BODY_BYTES = 128 * 1024;
const MAX_OUTPUT_TOKENS = 2000;
const REQUEST_TIMEOUT_MS = 55 * 1000;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 20;
const DEFAULT_NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions";
const DEFAULT_MODEL = "z-ai/glm-5.2";
const rateLimitStore = new Map();

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.end(JSON.stringify(payload));
}

function requestError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function getHeader(req, name) {
  const value = req?.headers?.[String(name).toLowerCase()];
  return Array.isArray(value) ? String(value[0] || "") : String(value || "");
}

function isAllowedOrigin(req) {
  const origin = getHeader(req, "origin").trim();
  const fetchSite = getHeader(req, "sec-fetch-site").trim().toLowerCase();
  if (!origin) return fetchSite !== "cross-site";
  if (origin === "null") return false;
  try {
    const parsed = new URL(origin);
    const forwardedHost = getHeader(req, "x-forwarded-host").split(",")[0].trim();
    const host = (forwardedHost || getHeader(req, "host")).trim().toLowerCase();
    if (!host || parsed.host.toLowerCase() !== host) return false;
    return parsed.protocol === "https:"
      || (parsed.protocol === "http:" && ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname));
  } catch (_error) {
    return false;
  }
}

function applyCorsHeaders(req, res) {
  const origin = getHeader(req, "origin").trim();
  if (origin && isAllowedOrigin(req)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, X-Firebase-AppCheck");
}

function normalizedEnvironment(value) {
  const normalized = String(value || "").trim();
  if (normalized.length < 2) return normalized;
  const first = normalized[0];
  const last = normalized.at(-1);
  return (first === '"' && last === '"') || (first === "'" && last === "'")
    ? normalized.slice(1, -1).trim()
    : normalized;
}

function resolveNvidiaEndpoint(value = process.env.NVIDIA_API_URL) {
  const endpoint = normalizedEnvironment(value);
  if (!endpoint) return DEFAULT_NVIDIA_ENDPOINT;
  try {
    const parsed = new URL(endpoint);
    const normalized = `${parsed.origin}${parsed.pathname.replace(/\/+$/, "")}`;
    if (parsed.protocol === "https:" && normalized === DEFAULT_NVIDIA_ENDPOINT && !parsed.search && !parsed.hash) {
      return DEFAULT_NVIDIA_ENDPOINT;
    }
  } catch (_error) {
    // Use the trusted endpoint below when an override is malformed.
  }
  return DEFAULT_NVIDIA_ENDPOINT;
}

function resolveNvidiaModel(
  value = process.env.NVIDIA_AI_MODEL,
  legacyValue = process.env.Z_AI_MODEL,
  allowedModels = process.env.NVIDIA_ALLOWED_MODELS,
) {
  const legacyModel = normalizedEnvironment(legacyValue);
  const configured = normalizedEnvironment(value) || legacyModel;
  const allowlist = String(allowedModels || "")
    .split(",")
    .map(item => item.trim())
    .filter(Boolean);
  const allowed = new Set([DEFAULT_MODEL, legacyModel, ...allowlist]);
  return configured && allowed.has(configured) ? configured : DEFAULT_MODEL;
}

function normalizeLocale(value) {
  const locale = String(value || "").trim();
  if (!SUPPORTED_LOCALES.has(locale)) throw requestError("Ngôn ngữ đích không được hỗ trợ.");
  return locale;
}

function normalizeContents(value) {
  if (!Array.isArray(value) || !value.length || value.length > MAX_CONTENTS) {
    throw requestError("Danh sách nội dung dịch không hợp lệ.");
  }
  const contents = value.map(item => String(item || "").trim());
  if (contents.some(item => !item || item.length > MAX_CONTENT_LENGTH)) {
    throw requestError("Một đoạn nội dung dịch không hợp lệ.");
  }
  if (contents.reduce((total, item) => total + item.length, 0) > MAX_TOTAL_LENGTH) {
    throw requestError("Tổng nội dung dịch vượt quá giới hạn cho phép.");
  }
  return contents;
}

function cacheId(locale, content) {
  const hash = crypto.createHash("sha256").update(`${locale}\u0000${content}`, "utf8").digest("hex");
  return `v1_${locale}_${hash}`;
}

function consumeRateLimit(actor) {
  const now = Date.now();
  const key = String(actor?.uid || "anonymous");
  const current = rateLimitStore.get(key);
  if (!current || now - current.startedAt >= RATE_LIMIT_WINDOW_MS) {
    rateLimitStore.set(key, { startedAt: now, count: 1 });
    return { allowed: true, retryAfterSeconds: 0 };
  }
  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return { allowed: false, retryAfterSeconds: Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - current.startedAt)) / 1000)) };
  }
  current.count += 1;
  return { allowed: true, retryAfterSeconds: 0 };
}

function stripJsonFence(value) {
  const raw = String(value || "").trim();
  const fenced = raw.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenced ? fenced[1].trim() : raw;
}

function parseTranslationPayload(value, expectedLength) {
  let parsed;
  try {
    parsed = JSON.parse(stripJsonFence(value));
  } catch (_error) {
    throw requestError("Dịch vụ dịch trả về dữ liệu không hợp lệ.", 502);
  }
  const translations = Array.isArray(parsed?.translations) ? parsed.translations : [];
  if (translations.length !== expectedLength || translations.some(item => typeof item !== "string" || !item.trim() || item.length > MAX_CONTENT_LENGTH * 2)) {
    throw requestError("Dịch vụ dịch trả về danh sách không hợp lệ.", 502);
  }
  return translations.map(item => item.trim());
}

function parseNvidiaSsePayload(rawPayload) {
  let content = "";
  for (const block of String(rawPayload || "").split(/\r?\n\r?\n/)) {
    const dataLines = block
      .split(/\r?\n/)
      .filter(line => line.startsWith("data:"))
      .map(line => line.slice(5).trim())
      .filter(Boolean);
    for (const dataLine of dataLines) {
      if (dataLine === "[DONE]") continue;
      try {
        const event = JSON.parse(dataLine);
        const choice = event?.choices?.[0] || {};
        const delta = choice.delta || choice.message || {};
        content += String(delta.content || choice.text || "");
      } catch (_error) {
        // Bỏ qua heartbeat hoặc sự kiện không phải JSON của upstream.
      }
    }
  }
  return content;
}

async function requestModelTranslation({ targetLocale, contents, fetchImpl = fetch, apiKey, model, endpoint, timeoutMs = REQUEST_TIMEOUT_MS }) {
  const key = normalizedEnvironment(apiKey || process.env.NVIDIA_API_KEY || process.env.Z_AI_API_KEY);
  if (!key) throw requestError("Dịch vụ dịch chưa được cấu hình.", 503);
  const controller = new AbortController();
  const effectiveTimeoutMs = Number.isFinite(timeoutMs)
    ? Math.max(1, Math.min(Math.trunc(timeoutMs), REQUEST_TIMEOUT_MS))
    : REQUEST_TIMEOUT_MS;
  const timeout = setTimeout(() => controller.abort(), effectiveTimeoutMs);
  const language = targetLocale === "en" ? "English" : "Simplified Chinese";
  try {
    const response = await fetchImpl(endpoint || resolveNvidiaEndpoint(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
      },
      body: JSON.stringify({
        model: model || resolveNvidiaModel(),
        stream: true,
        // GLM ưu tiên suy luận dài theo mặc định. Dịch nhãn/nội dung UI không
        // cần chuỗi suy luận và phải phản hồi nhanh để không giữ nguyên tiếng Việt.
        chat_template_kwargs: { enable_thinking: false },
        temperature: 0,
        max_tokens: MAX_OUTPUT_TOKENS,
        messages: [
          {
            role: "system",
            content: `Translate each input into ${language}. Translate descriptive project, procedure, work-item, document, and legal prose titles too. Preserve only personal and organization proper names, numbers, dates, email addresses, URLs, file names, codes, legal citations, placeholders such as {name}, and bracketed reference IDs exactly. Return only a JSON object with a translations array in the same order. Do not add commentary.`,
          },
          { role: "user", content: JSON.stringify({ contents }) },
        ],
      }),
      signal: controller.signal,
    });
    const raw = await response.text();
    let payload = {};
    try {
      payload = raw ? JSON.parse(raw) : {};
    } catch (_error) {
      payload = {};
    }
    if (!response.ok) throw requestError("Dịch vụ dịch tạm thời không phản hồi.", 503);
    const contentType = String(response.headers?.get?.("content-type") || "").toLowerCase();
    const content = contentType.includes("text/event-stream")
      ? parseNvidiaSsePayload(raw)
      : payload?.choices?.[0]?.message?.content || payload?.choices?.[0]?.text || "";
    return parseTranslationPayload(content, contents.length);
  } catch (error) {
    if (error?.statusCode) throw error;
    throw requestError(error?.name === "AbortError" ? "Dịch vụ dịch phản hồi quá lâu." : "Không thể kết nối dịch vụ dịch.", 503);
  } finally {
    clearTimeout(timeout);
  }
}

async function readCache(db, locale, content) {
  const snapshot = await db.collection(CACHE_COLLECTION).doc(cacheId(locale, content)).get();
  const value = snapshot.exists ? snapshot.data() : null;
  const translation = String(value?.translation || "").trim();
  return translation && value?.targetLocale === locale ? translation : "";
}

async function writeCache(db, locale, content, translation, actor) {
  await db.collection(CACHE_COLLECTION).doc(cacheId(locale, content)).set({
    schemaVersion: 1,
    targetLocale: locale,
    sourceChecksum: crypto.createHash("sha256").update(content, "utf8").digest("hex"),
    translation,
    updatedAt: new Date(),
    updatedBy: String(actor?.uid || ""),
  }, { merge: true });
}

async function translateContents({ db, actor, targetLocale, contents, fetchImpl, apiKey, model, endpoint }) {
  const locale = normalizeLocale(targetLocale);
  const normalizedContents = normalizeContents(contents);
  if (locale === "vi") return { targetLocale: locale, translations: normalizedContents };

  const uniqueContents = [...new Set(normalizedContents)];
  const translationsByContent = new Map();
  await Promise.all(uniqueContents.map(async content => {
    const cached = await readCache(db, locale, content);
    if (cached) translationsByContent.set(content, cached);
  }));
  const misses = uniqueContents.filter(content => !translationsByContent.has(content));
  if (misses.length) {
    const translated = await requestModelTranslation({ targetLocale: locale, contents: misses, fetchImpl, apiKey, model, endpoint });
    await Promise.all(misses.map(async (content, index) => {
      const translation = translated[index];
      translationsByContent.set(content, translation);
      await writeCache(db, locale, content, translation, actor);
    }));
  }
  return { targetLocale: locale, translations: normalizedContents.map(content => translationsByContent.get(content) || content) };
}

function normalizeBody(body) {
  if (body && typeof body === "object" && !Array.isArray(body)) return body;
  if (typeof body !== "string") return {};
  if (Buffer.byteLength(body, "utf8") > MAX_BODY_BYTES) throw requestError("Nội dung yêu cầu vượt quá giới hạn cho phép.", 413);
  try {
    return JSON.parse(body);
  } catch (_error) {
    throw requestError("Body JSON không hợp lệ.");
  }
}

async function handler(req, res) {
  if (!isAllowedOrigin(req)) return sendJson(res, 403, { error: "Origin không được phép." });
  applyCorsHeaders(req, res);
  if (req.method === "OPTIONS") return sendJson(res, 204, {});
  if (req.method !== "POST") return sendJson(res, 405, { error: "Method not allowed" });
  try {
    const actor = await authenticateWorkspaceRequest(req);
    const limit = consumeRateLimit(actor);
    if (!limit.allowed) {
      res.setHeader("Retry-After", String(limit.retryAfterSeconds));
      return sendJson(res, 429, { error: "Bạn đã gửi quá nhiều yêu cầu dịch. Vui lòng thử lại sau ít phút." });
    }
    const declaredSize = Number(req.headers?.["content-length"] || 0);
    if (Number.isFinite(declaredSize) && declaredSize > MAX_BODY_BYTES) return sendJson(res, 413, { error: "Nội dung yêu cầu vượt quá giới hạn cho phép." });
    const body = normalizeBody(req.body);
    const result = await translateContents({
      db: getFirestore(getAdminApp()),
      actor,
      targetLocale: body.targetLocale,
      contents: body.contents,
    });
    return sendJson(res, 200, result);
  } catch (error) {
    return sendJson(res, Number(error?.statusCode || 500), { error: error?.message || "Không thể dịch nội dung lúc này." });
  }
}

module.exports = handler;
module.exports.config = { api: { bodyParser: { sizeLimit: "128kb" } } };
module.exports.__test__ = {
  cacheId,
  normalizeContents,
  normalizeLocale,
  parseNvidiaSsePayload,
  parseTranslationPayload,
  resolveNvidiaModel,
  requestModelTranslation,
  resetRateLimitStore: () => rateLimitStore.clear(),
  translateContents,
};
