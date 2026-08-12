"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const test = require("node:test");
const vm = require("node:vm");

const translationApi = require("../api/content-translation");

class Snapshot {
  constructor(value) {
    this.exists = value !== undefined;
    this.value = value;
  }

  data() {
    return this.value;
  }
}

class TranslationDb {
  constructor() {
    this.records = new Map();
  }

  collection(name) {
    return {
      doc: id => ({
        get: async () => new Snapshot(this.records.get(`${name}/${id}`)),
        set: async value => this.records.set(`${name}/${id}`, value),
      }),
    };
  }
}

function nvidiaResponse(translations) {
  return {
    ok: true,
    headers: { get: () => "application/json" },
    text: async () => JSON.stringify({
      choices: [{ message: { content: JSON.stringify({ translations }) } }],
    }),
  };
}

test("content translation caches a safe result and does not send cached text to the model again", async () => {
  const db = new TranslationDb();
  let upstreamCalls = 0;
  const options = {
    db,
    actor: { uid: "member-1" },
    targetLocale: "en",
    contents: ["Tiến độ tổng thể", "Ngày hoàn thành thực tế"],
    fetchImpl: async (_url, request) => {
      upstreamCalls += 1;
      const payload = JSON.parse(request.body);
      assert.equal(payload.messages.at(-1).content.includes("Tiến độ tổng thể"), true);
      assert.match(payload.messages.at(0).content, /descriptive project, procedure, work-item, document/i, "Tên dự án/đầu việc mô tả phải được dịch; chỉ tên riêng được giữ nguyên.");
      assert.equal(payload.stream, true, "Dịch nội dung phải nhận phản hồi luồng để không chờ JSON hoàn tất.");
      assert.deepEqual(payload.chat_template_kwargs, { enable_thinking: false }, "Dịch UI phải tắt chế độ suy luận dài của mô hình.");
      assert.equal(payload.max_tokens, 2000, "Ngân sách đầu ra cần đủ cho một lô UI nhưng không tạo phản hồi quá dài.");
      return nvidiaResponse(["Overall progress", "Actual completion date"]);
    },
    apiKey: "test-key",
  };

  const first = await translationApi.__test__.translateContents(options);
  const second = await translationApi.__test__.translateContents({
    ...options,
    fetchImpl: async () => {
      throw new Error("The cached translation must not call the model.");
    },
  });

  assert.deepEqual(first.translations, ["Overall progress", "Actual completion date"]);
  assert.deepEqual(second.translations, ["Overall progress", "Actual completion date"]);
  assert.equal(upstreamCalls, 1);
  const serializedCache = JSON.stringify([...db.records.values()]);
  assert.equal(serializedCache.includes("Tiến độ tổng thể"), false, "Cache không được lưu nguyên văn nội dung nguồn.");
  assert.match(serializedCache, /sourceChecksum/, "Cache phải chỉ giữ dấu vân tay của nội dung nguồn.");
});

test("content translation preserves source text for Vietnamese and rejects invalid target locales", async () => {
  const db = new TranslationDb();
  const source = ["Nội dung pháp lý gốc"];
  const vietnamese = await translationApi.__test__.translateContents({
    db,
    actor: { uid: "member-1" },
    targetLocale: "vi",
    contents: source,
    fetchImpl: async () => {
      throw new Error("Vietnamese source must not be sent to the model.");
    },
    apiKey: "test-key",
  });
  assert.deepEqual(vietnamese.translations, source);

  await assert.rejects(
    translationApi.__test__.translateContents({
      db,
      actor: { uid: "member-1" },
      targetLocale: "fr",
      contents: source,
      apiKey: "test-key",
    }),
    error => error.statusCode === 400,
  );
});

test("content translation honors the legacy configured NVIDIA model", () => {
  assert.equal(
    translationApi.__test__.resolveNvidiaModel("", "meta/llama-3.3-70b-instruct", "meta/llama-3.3-70b-instruct"),
    "meta/llama-3.3-70b-instruct",
    "Production chỉ còn Z_AI_MODEL phải không bị thay bằng model mặc định.",
  );
});

test("content translation supports a bounded upstream timeout for a slow but valid model response", async () => {
  const delayedFetch = (_url, request) => new Promise((resolve, reject) => {
    request.signal.addEventListener("abort", () => {
      const error = new Error("aborted");
      error.name = "AbortError";
      reject(error);
    }, { once: true });
    setTimeout(() => resolve(nvidiaResponse(["Overall progress"])), 25);
  });

  const translated = await translationApi.__test__.requestModelTranslation({
    targetLocale: "en",
    contents: ["Tiến độ tổng thể"],
    fetchImpl: delayedFetch,
    apiKey: "test-key",
    timeoutMs: 50,
  });

  assert.deepEqual(translated, ["Overall progress"]);
});

test("content translation reads a streamed model response without waiting for non-stream JSON completion", async () => {
  let requestBody = null;
  const translated = await translationApi.__test__.requestModelTranslation({
    targetLocale: "en",
    contents: ["Tiến độ tổng thể"],
    apiKey: "test-key",
    fetchImpl: async (_url, request) => {
      requestBody = JSON.parse(request.body);
      return {
        ok: true,
        headers: { get: () => "text/event-stream" },
        text: async () => [
          'data: {"choices":[{"delta":{"content":"{\\"translations\\":[\\"Overall progress\\"]}"}}]}',
          "",
          "data: [DONE]",
          "",
        ].join("\n"),
      };
    },
  });

  assert.equal(requestBody.stream, true, "Dịch nội dung phải yêu cầu phản hồi luồng để nhận byte đầu tiên sớm.");
  assert.deepEqual(translated, ["Overall progress"]);
});

test("content translation client skips identifiers, restores Vietnamese source, and batches duplicate text once", async () => {
  const source = fs.readFileSync("assets/js/content-translation.js", "utf8");
  const requests = [];
  const window = {
    DLegalI18n: {
      getLocale: () => "en",
      isManagedInterfaceText: value => value === "Tổng quan",
    },
    DLegalAuthClient: {
      getIdToken: async () => "token",
      getAppCheckToken: async () => "",
    },
    location: { origin: "https://legal.dacvn.top" },
    fetch: async (_url, request) => {
      const payload = JSON.parse(request.body);
      requests.push(payload);
      return {
        ok: true,
        headers: { get: () => "application/json" },
        json: async () => ({
          translations: payload.contents.map(content => content === "Tiến độ tổng thể" ? "Overall progress" : `EN ${content}`),
        }),
      };
    },
    setTimeout,
    clearTimeout,
    console,
  };
  vm.runInNewContext(source, { window, console, setTimeout, clearTimeout }, {
    filename: "assets/js/content-translation.js",
  });

  const translator = window.DLegalContentTranslation;
  assert.equal(translator.isEligibleText("Tiến độ tổng thể"), true);
  assert.equal(translator.isEligibleText("member@example.com"), false);
  assert.equal(translator.isEligibleText("D2508_FRT2"), false);
  assert.equal(translator.isEligibleText("08/10/2026"), false);
  assert.equal(translator.isEligibleText("Tổng quan"), false, "Nhãn đã có catalog không được dịch qua mô hình lần nữa.");
  assert.equal(
    translator.preserveOuterWhitespace("  Tiến độ tổng thể\n", "Overall progress"),
    "  Overall progress\n",
    "Dịch nội dung không được làm mất khoảng trắng bố cục của giao diện.",
  );
  const longContent = Array.from({ length: 260 }, () => "Nội dung pháp lý").join(" ");
  const chunks = translator.splitTextForTranslation(longContent);
  assert.ok(chunks.length > 1, "Đoạn nội dung dài phải được chia thành các lô dịch an toàn.");
  assert.ok(chunks.every(chunk => chunk.length <= 2400), "Mỗi lô không được vượt giới hạn API.");
  assert.equal(chunks.join(" "), longContent, "Chia lô không được làm thay đổi nội dung nguồn.");

  const translated = await translator.translateTexts(["Tiến độ tổng thể", "Tiến độ tổng thể"], "en");
  const original = await translator.translateTexts(["Tiến độ tổng thể"], "vi");
  assert.deepEqual(
    Array.from(translated.entries(), ([sourceText, translatedText]) => ({ sourceText, translatedText })),
    [{ sourceText: "Tiến độ tổng thể", translatedText: "Overall progress" }],
  );
  assert.deepEqual(
    Array.from(original.entries(), ([sourceText, translatedText]) => ({ sourceText, translatedText })),
    [{ sourceText: "Tiến độ tổng thể", translatedText: "Tiến độ tổng thể" }],
  );
  assert.equal(requests.length, 1);
  assert.deepEqual(requests[0].contents, ["Tiến độ tổng thể"]);

  const longTranslation = await translator.translateTexts([longContent], "en");
  assert.match(longTranslation.get(longContent) || "", /^EN /, "Nội dung dài vẫn phải được dịch thay vì bị bỏ qua.");
  assert.equal(requests.length, 2, "Nội dung dài phải gửi thêm một lượt dịch đã được chia lô.");
  assert.deepEqual(
    [...requests[1].contents],
    Array.from(chunks),
    "Lượt dịch dài phải dùng đúng các lô an toàn đã tạo.",
  );
});

test("content translation applies a cooldown after an upstream failure instead of repeatedly calling a slow provider", async () => {
  const source = fs.readFileSync("assets/js/content-translation.js", "utf8");
  let attempts = 0;
  let now = 0;
  const window = {
    DLegalI18n: { getLocale: () => "en", isManagedInterfaceText: () => false },
    DLegalAuthClient: { getIdToken: async () => "token", getAppCheckToken: async () => "" },
    Date: { now: () => now },
    fetch: async () => {
      attempts += 1;
      if (attempts === 1) return { ok: false, json: async () => ({ error: "upstream timeout" }) };
      return { ok: true, json: async () => ({ translations: ["Overall progress"] }) };
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  vm.runInNewContext(source, { window, setTimeout, clearTimeout }, { filename: "assets/js/content-translation.js" });

  const translator = window.DLegalContentTranslation;
  const first = await translator.translateTexts(["Tiến độ tổng thể"], "en");
  const second = await translator.translateTexts(["Tiến độ tổng thể"], "en");
  now = 10 * 60 * 1000;
  const third = await translator.translateTexts(["Tiến độ tổng thể"], "en");

  assert.equal(first.get("Tiến độ tổng thể"), "Tiến độ tổng thể");
  assert.equal(second.get("Tiến độ tổng thể"), "Tiến độ tổng thể");
  assert.equal(third.get("Tiến độ tổng thể"), "Overall progress");
  assert.equal(attempts, 2, "Trong thời gian chờ, ứng dụng không được gọi lặp một dịch vụ đã lỗi.");
});

test("content translation classifies compact controls and wrapping content separately", () => {
  const source = fs.readFileSync("assets/js/content-translation.js", "utf8");
  const window = { DLegalI18n: { getLocale: () => "vi", isManagedInterfaceText: () => false } };
  vm.runInNewContext(source, { window, setTimeout, clearTimeout }, { filename: "assets/js/content-translation.js" });

  const translator = window.DLegalContentTranslation;
  assert.equal(translator.getOverflowMode({ tagName: "BUTTON" }), "compact");
  assert.equal(translator.getOverflowMode({ tagName: "LABEL" }), "wrap");
  assert.equal(translator.getOverflowMode({ tagName: "TD" }), "wrap");
});

console.log("Content translation contract tests passed.");
