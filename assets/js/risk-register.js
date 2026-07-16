/*
 * Project Risk Register
 * ---------------------
 * Standalone risk-register module for the legal project dashboard.
 * It can use caller-provided persistence hooks, or safely persist locally and
 * synchronize individual risk records to a dedicated Firestore collection.
 */
(function projectRiskRegisterFactory(global) {
  "use strict";

  const VERSION = "1.3.0";
  const CONTROLLER_KEY = "__projectRiskRegisterController__";
  const DEFAULT_STORAGE_KEY = "dlegal.project-risk-register.v1";
  const LEGACY_CLOUD_STATE_DOC_PATH = "dlegal/app_state";
  const CLOUD_RISK_COLLECTION = "dlegal_risks";
  const CLOUD_SNAPSHOT_SUBCOLLECTION = "snapshots";
  const CLOUD_CLIENT_APP_NAME = "dlegal-client";
  const CLOUD_SCHEMA_VERSION = 1;
  const MAX_STORED_RISKS = 1000;
  const MAX_CLOUD_REVISION = 10000;
  const MAX_HISTORY_RESULTS = 100;
  const MAX_LEGAL_BASIS_ITEMS = 8;
  const MAX_SOURCE_LINK_ITEMS = 8;

  const CATEGORIES = Object.freeze([
    "Pháp lý",
    "Tiến độ",
    "Thiết kế",
    "Đấu thầu",
    "Tài chính",
    "Môi trường",
    "PCCC",
    "Hạ tầng",
    "Khác"
  ]);

  const STATUSES = Object.freeze([
    "Mở",
    "Đang xử lý",
    "Theo dõi",
    "Chấp nhận",
    "Đã đóng"
  ]);

  const RISK_LEVELS = Object.freeze([
    { id: "low", label: "Thấp", min: 1, max: 4 },
    { id: "medium", label: "Trung bình", min: 5, max: 9 },
    { id: "high", label: "Cao", min: 10, max: 15 },
    { id: "critical", label: "Nghiêm trọng", min: 16, max: 25 }
  ]);

  const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
  const DEFAULT_DATE_FORMATTER = new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric"
  });

  function isObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  function asString(value) {
    if (value === null || value === undefined) {
      return "";
    }
    return String(value).trim();
  }

  function compactWhitespace(value) {
    return asString(value).replace(/\s+/g, " ").trim();
  }

  function foldVietnamese(value) {
    return compactWhitespace(value)
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLowerCase();
  }

  function firstDefined(source, keys, fallback) {
    for (const key of keys) {
      if (source[key] !== undefined && source[key] !== null) {
        return source[key];
      }
    }
    return fallback;
  }

  function createId() {
    const random = Math.random().toString(36).slice(2, 8);
    return "risk_" + Date.now().toString(36) + "_" + random;
  }

  function createRiskCode(timestamp) {
    const date = timestamp ? new Date(timestamp) : new Date();
    const year = Number.isNaN(date.getTime()) ? new Date().getFullYear() : date.getFullYear();
    const random = Math.random().toString(36).slice(2, 8).toUpperCase();
    return "RR-" + year + "-" + random;
  }

  function deriveRiskCode(id, timestamp) {
    const identifier = asString(id).replace(/[^a-z0-9]/gi, "").slice(-8).toUpperCase();
    if (!identifier) {
      return "";
    }
    const date = timestamp ? new Date(timestamp) : new Date();
    const year = Number.isNaN(date.getTime()) ? new Date().getFullYear() : date.getFullYear();
    return "RR-" + year + "-" + identifier;
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function normalizeTimestamp(value) {
    if (!value) {
      return "";
    }
    if (isObject(value) && typeof value.toDate === "function") {
      return normalizeTimestamp(value.toDate());
    }
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? "" : date.toISOString();
  }

  function normalizeDate(value) {
    if (!value) {
      return "";
    }

    if (value instanceof Date && !Number.isNaN(value.getTime())) {
      return [
        value.getFullYear(),
        String(value.getMonth() + 1).padStart(2, "0"),
        String(value.getDate()).padStart(2, "0")
      ].join("-");
    }

    const stringValue = asString(value);
    let year;
    let month;
    let day;

    if (DATE_PATTERN.test(stringValue)) {
      [year, month, day] = stringValue.split("-").map(Number);
    } else {
      const match = stringValue.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
      if (!match) {
        return "";
      }
      day = Number(match[1]);
      month = Number(match[2]);
      year = Number(match[3]);
    }

    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
      probe.getUTCFullYear() !== year ||
      probe.getUTCMonth() !== month - 1 ||
      probe.getUTCDate() !== day
    ) {
      return "";
    }

    return [
      year,
      String(month).padStart(2, "0"),
      String(day).padStart(2, "0")
    ].join("-");
  }

  function formatDate(value) {
    const normalized = normalizeDate(value);
    if (!normalized) {
      return "Chưa xác định";
    }
    const [year, month, day] = normalized.split("-").map(Number);
    return DEFAULT_DATE_FORMATTER.format(new Date(Date.UTC(year, month - 1, day)));
  }

  function formatAuditTime(value) {
    const normalized = normalizeTimestamp(value);
    if (!normalized) {
      return formatDate(value);
    }
    const date = new Date(normalized);
    return DEFAULT_DATE_FORMATTER.format(date) + " " +
      String(date.getHours()).padStart(2, "0") + ":" + String(date.getMinutes()).padStart(2, "0");
  }

  function normalizeInteger(value, fallback, min, max) {
    const parsed = Number(value);
    if (!Number.isFinite(parsed)) {
      return fallback;
    }
    const result = Math.round(parsed);
    if (typeof min === "number" && result < min) {
      return min;
    }
    if (typeof max === "number" && result > max) {
      return max;
    }
    return result;
  }

  function normalizeCategory(value) {
    const candidate = compactWhitespace(value);
    if (!candidate) {
      return "Khác";
    }
    const matched = CATEGORIES.find(function findCategory(category) {
      return foldVietnamese(category) === foldVietnamese(candidate);
    });
    return matched || candidate;
  }

  function normalizeStatus(value) {
    const candidate = compactWhitespace(value);
    if (!candidate) {
      return "Mở";
    }
    const matched = STATUSES.find(function findStatus(status) {
      return foldVietnamese(status) === foldVietnamese(candidate);
    });
    return matched || "Mở";
  }

  function isSafeLink(value) {
    const link = asString(value);
    return /^(https?:|mailto:|\/|\.\.?\/|#)/i.test(link);
  }

  function normalizeLegalBasis(value) {
    const items = Array.isArray(value) ? value : value ? [value] : [];
    return items
      .map(function normalizeItem(item) {
        if (typeof item === "string") {
          const text = compactWhitespace(item);
          return text ? { document: text, article: "", clause: "", page: "", url: "" } : null;
        }
        if (!isObject(item)) {
          return null;
        }
        const documentName = compactWhitespace(
          firstDefined(item, ["document", "title", "name", "text"], "")
        );
        const url = asString(firstDefined(item, ["url", "href", "link"], ""));
        if (!documentName && !url) {
          return null;
        }
        return {
          document: documentName,
          article: compactWhitespace(firstDefined(item, ["article", "dieu"], "")),
          clause: compactWhitespace(firstDefined(item, ["clause", "khoan"], "")),
          page: compactWhitespace(firstDefined(item, ["page", "trang"], "")),
          url: isSafeLink(url) ? url : ""
        };
      })
      .filter(Boolean);
  }

  function normalizeEvidenceLinks(value) {
    const items = Array.isArray(value) ? value : value ? [value] : [];
    return items
      .map(function normalizeItem(item) {
        if (typeof item === "string") {
          const url = asString(item);
          if (!isSafeLink(url)) {
            return null;
          }
          return { label: url, url: url };
        }
        if (!isObject(item)) {
          return null;
        }
        const url = asString(firstDefined(item, ["url", "href", "link"], ""));
        if (!isSafeLink(url)) {
          return null;
        }
        return {
          label: compactWhitespace(firstDefined(item, ["label", "title", "name"], "")) || url,
          url: url
        };
      })
      .filter(Boolean);
  }

  function normalizeAudit(value) {
    const entries = Array.isArray(value) ? value : [];
    return entries
      .map(function normalizeEntry(entry) {
        if (!isObject(entry)) {
          return null;
        }
        const action = compactWhitespace(entry.action);
        if (!action) {
          return null;
        }
        return {
          at: normalizeTimestamp(entry.at || entry.createdAt) || nowIso(),
          by: compactWhitespace(entry.by || entry.user || entry.actor),
          action: action,
          note: compactWhitespace(entry.note || entry.description)
        };
      })
      .filter(Boolean);
  }

  function makeAuditEntry(action, metadata) {
    const source = isObject(metadata) ? metadata : {};
    return {
      at: normalizeTimestamp(source.at) || nowIso(),
      by: compactWhitespace(source.by || source.actor),
      action: compactWhitespace(action),
      note: compactWhitespace(source.note)
    };
  }

  function calculateScore(likelihood, impact) {
    const normalizedLikelihood = normalizeInteger(likelihood, 1, 1, 5);
    const normalizedImpact = normalizeInteger(impact, 1, 1, 5);
    return normalizedLikelihood * normalizedImpact;
  }

  function getRiskLevel(score) {
    const normalizedScore = normalizeInteger(score, 1, 1, 25);
    const level = RISK_LEVELS.find(function findLevel(item) {
      return normalizedScore >= item.min && normalizedScore <= item.max;
    }) || RISK_LEVELS[0];

    return {
      id: level.id,
      label: level.label,
      min: level.min,
      max: level.max,
      score: normalizedScore
    };
  }

  /**
   * Converts an arbitrary risk object to the stable storage schema.
   * Score and level are always derived from likelihood x impact.
   */
  function normalizeRisk(input, options) {
    const source = isObject(input) ? input : {};
    const config = isObject(options) ? options : {};
    const id = asString(firstDefined(source, ["id", "riskId"], config.id || ""));
    const createdAt = normalizeTimestamp(firstDefined(source, ["createdAt", "created_at"], ""));
    const sourceLinks = normalizeEvidenceLinks(firstDefined(source, [
      "sourceLinks",
      "sources",
      "nguonLienKet",
      "evidenceLinks",
      "evidence",
      "taiLieuMinhChung",
      "sourceUrl"
    ], []));
    const likelihood = normalizeInteger(
      firstDefined(source, ["likelihood", "xacSuat", "probability"], 1),
      1,
      1,
      5
    );
    const impact = normalizeInteger(
      firstDefined(source, ["impact", "anhHuong"], 1),
      1,
      1,
      5
    );
    const score = calculateScore(likelihood, impact);
    const level = getRiskLevel(score);
    const audit = normalizeAudit(firstDefined(source, ["audit", "auditTrail"], []));

    return {
      id: id,
      code: compactWhitespace(firstDefined(source, ["code", "riskCode", "maRuiRo"], config.code || "")) ||
        deriveRiskCode(id, createdAt),
      projectId: asString(firstDefined(source, ["projectId", "project_id", "maDuAn"], config.projectId || "")),
      stepId: asString(firstDefined(source, ["stepId", "step_id", "workflowStepId"], "")) || null,
      category: normalizeCategory(firstDefined(source, ["category", "nhomRuiRo"], "Khác")),
      title: compactWhitespace(firstDefined(source, ["title", "name", "tenRuiRo"], "")),
      description: compactWhitespace(firstDefined(source, ["description", "moTa"], "")),
      detectedDate: normalizeDate(firstDefined(source, ["detectedDate", "ngayPhatHien", "detected_at"], "")),
      cause: compactWhitespace(firstDefined(source, ["cause", "nguyenNhan"], "")),
      legalBasis: normalizeLegalBasis(firstDefined(source, ["legalBasis", "legalBases", "canCuPhapLy"], [])),
      likelihood: likelihood,
      impact: impact,
      score: score,
      level: level.id,
      scheduleImpactWorkingDays: normalizeInteger(
        firstDefined(source, ["scheduleImpactWorkingDays", "scheduleImpactDays", "soNgayAnhHuong"], 0),
        0,
        0
      ),
      milestone: compactWhitespace(firstDefined(source, ["milestone", "mocTienDo"], "")),
      owner: compactWhitespace(firstDefined(source, ["owner", "assignee", "phuTrach"], "")),
      dueDate: normalizeDate(firstDefined(source, ["dueDate", "hanXuLy", "deadline"], "")),
      mitigation: compactWhitespace(firstDefined(source, ["mitigation", "responsePlan", "phuongAnXuLy"], "")),
      status: normalizeStatus(firstDefined(source, ["status", "trangThai"], "Mở")),
      sourceLinks: sourceLinks,
      // Keep the original field as a compatibility alias for existing consumers.
      evidenceLinks: sourceLinks.slice(),
      createdAt: createdAt,
      createdBy: compactWhitespace(firstDefined(source, ["createdBy", "created_by"], "")),
      updatedAt: normalizeTimestamp(firstDefined(source, ["updatedAt", "updated_at"], "")),
      updatedBy: compactWhitespace(firstDefined(source, ["updatedBy", "updated_by"], "")),
      closedAt: normalizeTimestamp(firstDefined(source, ["closedAt", "closed_at"], "")),
      closedBy: compactWhitespace(firstDefined(source, ["closedBy", "closed_by"], "")),
      closeReason: compactWhitespace(firstDefined(source, ["closeReason", "lyDoDong"], "")),
      revision: normalizeInteger(firstDefined(source, ["revision", "version"], 0), 0, 0, MAX_CLOUD_REVISION),
      audit: audit
    };
  }

  function isRiskScaleValue(value) {
    const numeric = Number(value);
    return Number.isInteger(numeric) && numeric >= 1 && numeric <= 5;
  }

  function validateRisk(input, options) {
    const source = isObject(input) ? input : {};
    const config = Object.assign({ requireProjectId: true }, isObject(options) ? options : {});
    const value = normalizeRisk(source, config);
    const errors = [];

    if (config.requireProjectId && !value.projectId) {
      errors.push({ field: "projectId", message: "Cần chọn dự án áp dụng." });
    }
    if (!value.title) {
      errors.push({ field: "title", message: "Cần nhập tiêu đề rủi ro." });
    }
    if (source.likelihood !== undefined && !isRiskScaleValue(source.likelihood)) {
      errors.push({ field: "likelihood", message: "Khả năng xảy ra phải từ 1 đến 5." });
    }
    if (source.impact !== undefined && !isRiskScaleValue(source.impact)) {
      errors.push({ field: "impact", message: "Mức ảnh hưởng phải từ 1 đến 5." });
    }
    const dueDateInput = firstDefined(source, ["dueDate", "hanXuLy", "deadline"], "");
    if (dueDateInput && !value.dueDate) {
      errors.push({ field: "dueDate", message: "Hạn xử lý chưa đúng định dạng ngày." });
    }
    const detectedDateInput = firstDefined(source, ["detectedDate", "ngayPhatHien", "detected_at"], "");
    if (detectedDateInput && !value.detectedDate) {
      errors.push({ field: "detectedDate", message: "Ngày phát hiện chưa đúng định dạng ngày." });
    }
    if (source.scheduleImpactWorkingDays !== undefined && Number(source.scheduleImpactWorkingDays) < 0) {
      errors.push({
        field: "scheduleImpactWorkingDays",
        message: "Số ngày ảnh hưởng tiến độ không được âm."
      });
    }
    if (value.legalBasis.length > MAX_LEGAL_BASIS_ITEMS) {
      errors.push({
        field: "legalBasis",
        message: "Mỗi rủi ro chỉ hỗ trợ tối đa " + MAX_LEGAL_BASIS_ITEMS + " căn cứ pháp lý."
      });
    }
    if (value.sourceLinks.length > MAX_SOURCE_LINK_ITEMS) {
      errors.push({
        field: "sourceLinks",
        message: "Mỗi rủi ro chỉ hỗ trợ tối đa " + MAX_SOURCE_LINK_ITEMS + " nguồn liên kết."
      });
    }

    [
      ["code", value.code, 80],
      ["projectId", value.projectId, 120],
      ["stepId", value.stepId || "", 120],
      ["category", value.category, 80],
      ["title", value.title, 300],
      ["description", value.description, 6000],
      ["cause", value.cause, 6000],
      ["milestone", value.milestone, 300],
      ["owner", value.owner, 160],
      ["mitigation", value.mitigation, 6000],
      ["closeReason", value.closeReason, 2000]
    ].forEach(function checkStringLimit(item) {
      if (asString(item[1]).length > item[2]) {
        errors.push({ field: item[0], message: "Trường " + item[0] + " vượt quá giới hạn " + item[2] + " ký tự." });
      }
    });
    value.legalBasis.forEach(function checkLegalBasis(item) {
      if (
        item.document.length > 300 ||
        item.article.length > 80 ||
        item.clause.length > 80 ||
        item.page.length > 32 ||
        item.url.length > 2048
      ) {
        errors.push({ field: "legalBasis", message: "Một căn cứ pháp lý vượt quá giới hạn lưu trữ." });
      }
    });
    value.sourceLinks.forEach(function checkSourceLink(item) {
      if (item.label.length > 300 || item.url.length > 2048) {
        errors.push({ field: "sourceLinks", message: "Một nguồn liên kết vượt quá giới hạn lưu trữ." });
      }
    });

    const linksInput = firstDefined(source, [
      "sourceLinks",
      "sources",
      "nguonLienKet",
      "evidenceLinks",
      "evidence",
      "taiLieuMinhChung",
      "sourceUrl"
    ], []);
    const unsafeEvidence = (Array.isArray(linksInput) ? linksInput : linksInput ? [linksInput] : [])
      .some(function hasUnsafeLink(item) {
        if (typeof item === "string") {
          return item && !isSafeLink(item);
        }
        return isObject(item) && item.url && !isSafeLink(item.url);
      });
    if (unsafeEvidence) {
      errors.push({ field: "evidenceLinks", message: "Có đường dẫn minh chứng không an toàn." });
    }

    return {
      valid: errors.length === 0,
      errors: errors,
      value: value
    };
  }

  function createRisk(input, metadata) {
    const actor = isObject(metadata) ? metadata : {};
    const prepared = Object.assign({}, isObject(input) ? input : {});
    const validation = validateRisk(prepared, actor);
    if (!validation.valid) {
      return validation;
    }

    const timestamp = nowIso();
    const id = validation.value.id || createId();
    const risk = Object.assign({}, validation.value, {
      id: id,
      code: validation.value.code || createRiskCode(timestamp),
      createdAt: validation.value.createdAt || timestamp,
      createdBy: validation.value.createdBy || compactWhitespace(actor.actor || actor.by),
      updatedAt: timestamp,
      updatedBy: compactWhitespace(actor.actor || actor.by),
      audit: validation.value.audit.concat([
        makeAuditEntry("Tạo rủi ro", { by: actor.actor || actor.by, note: actor.note })
      ])
    });

    return { valid: true, errors: [], value: normalizeRisk(risk) };
  }

  function updateRisk(currentRisk, patch, metadata) {
    const current = normalizeRisk(currentRisk);
    const actor = isObject(metadata) ? metadata : {};
    const patchValue = isObject(patch) ? patch : {};
    const prepared = Object.assign({}, current, patchValue);
    if (Object.prototype.hasOwnProperty.call(patchValue, "code") && !compactWhitespace(patchValue.code)) {
      prepared.code = current.code;
    }
    const validation = validateRisk(prepared, { requireProjectId: true });
    if (!validation.valid) {
      return validation;
    }

    const timestamp = nowIso();
    const id = current.id || validation.value.id || createId();
    const wasClosed = current.status === "Đã đóng";
    const isClosed = validation.value.status === "Đã đóng";
    const auditAction = !wasClosed && isClosed
      ? "Đóng rủi ro"
      : wasClosed && !isClosed
        ? "Mở lại rủi ro"
        : "Cập nhật rủi ro";
    const risk = Object.assign({}, validation.value, {
      id: id,
      code: validation.value.code || current.code || createRiskCode(timestamp),
      createdAt: current.createdAt || validation.value.createdAt || timestamp,
      createdBy: current.createdBy || validation.value.createdBy,
      updatedAt: timestamp,
      updatedBy: compactWhitespace(actor.actor || actor.by || validation.value.updatedBy),
      closedAt: isClosed ? current.closedAt || validation.value.closedAt || timestamp : "",
      closedBy: isClosed
        ? current.closedBy || compactWhitespace(actor.actor || actor.by || validation.value.closedBy)
        : "",
      closeReason: isClosed ? current.closeReason || validation.value.closeReason : "",
      audit: current.audit.concat([
        makeAuditEntry(auditAction, { by: actor.actor || actor.by, note: actor.note })
      ])
    });

    return { valid: true, errors: [], value: normalizeRisk(risk) };
  }

  function closeRisk(currentRisk, metadata) {
    const current = normalizeRisk(currentRisk);
    const actor = isObject(metadata) ? metadata : {};
    const timestamp = nowIso();
    const risk = Object.assign({}, current, {
      status: "Đã đóng",
      closedAt: timestamp,
      closedBy: compactWhitespace(actor.actor || actor.by),
      closeReason: compactWhitespace(actor.reason || actor.note || current.closeReason),
      updatedAt: timestamp,
      updatedBy: compactWhitespace(actor.actor || actor.by),
      audit: current.audit.concat([
        makeAuditEntry("Đóng rủi ro", { by: actor.actor || actor.by, note: actor.reason || actor.note })
      ])
    });

    return { valid: true, errors: [], value: normalizeRisk(risk) };
  }

  function localDate() {
    const date = new Date();
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, "0"),
      String(date.getDate()).padStart(2, "0")
    ].join("-");
  }

  function resolveProjectDeadline(project, stepId) {
    const source = isObject(project) ? project : {};
    const key = asString(stepId);
    const schedules = [source.deadlines, source.dueDates, source.milestones, source.schedule];

    for (const schedule of schedules) {
      if (Array.isArray(schedule)) {
        const matched = schedule.find(function findStepMilestone(item) {
          return isObject(item) && asString(item.stepId || item.id || item.key) === key;
        });
        if (matched) {
          const date = normalizeDate(matched.dueDate || matched.deadline || matched.date || matched.targetDate);
          if (date) {
            return date;
          }
        }
      } else if (isObject(schedule) && key) {
        const entry = schedule[key];
        const date = normalizeDate(isObject(entry)
          ? entry.dueDate || entry.deadline || entry.date || entry.targetDate
          : entry);
        if (date) {
          return date;
        }
      }
    }
    return "";
  }

  function resolveProjectStepOwner(project, stepId) {
    const source = isObject(project) ? project : {};
    const assignees = isObject(source.stepAssignees) ? source.stepAssignees : {};
    return compactWhitespace(assignees[asString(stepId)] || source.owner || source.assignee);
  }

  function normalizeSteps(steps) {
    const seen = Object.create(null);
    return (Array.isArray(steps) ? steps : [])
      .map(function normalizeStep(step) {
        if (!isObject(step)) {
          return null;
        }
        const id = asString(firstDefined(step, ["id", "stepId", "code", "key"], ""));
        if (!id || seen[id]) {
          return null;
        }
        seen[id] = true;
        return {
          id: id,
          title: compactWhitespace(firstDefined(step, ["title", "name", "label", "text"], "")),
          raw: step
        };
      })
      .filter(Boolean);
  }

  function getStepLabel(steps, stepId) {
    const id = asString(stepId);
    if (!id) {
      return "";
    }
    const step = normalizeSteps(steps).find(function findStep(item) {
      return item.id === id;
    });
    return step && step.title ? "Bước " + step.id + " - " + step.title : "Bước " + id;
  }

  function bottleneckScale(source) {
    const likelihood = source.likelihood !== undefined && isRiskScaleValue(source.likelihood)
      ? Number(source.likelihood)
      : null;
    const impact = source.impact !== undefined && isRiskScaleValue(source.impact)
      ? Number(source.impact)
      : null;
    if (likelihood && impact) {
      return { likelihood: likelihood, impact: impact };
    }

    const signal = foldVietnamese([
      source.severity,
      source.status,
      source.type,
      source.tone,
      source.priority,
      source.urgency
    ].filter(Boolean).join(" "));
    if (/overdue|critical|urgent|red|khan cap|qua han|nghiem trong/.test(signal)) {
      return { likelihood: 4, impact: 5 };
    }
    if (/warning|orange|yellow|canh bao|theo doi/.test(signal)) {
      return { likelihood: 3, impact: 3 };
    }
    return { likelihood: 2, impact: 2 };
  }

  /**
   * Builds a valid, unsaved risk record from a tracker bottleneck. The caller
   * can pass a project/step object directly, so no tracker dependency leaks
   * into this standalone module.
   */
  function createDraftFromBottleneck(input, options) {
    const source = isObject(input) ? input : {};
    const config = isObject(options) ? options : {};
    const project = isObject(source.project)
      ? source.project
      : isObject(source.proj)
        ? source.proj
        : isObject(config.project)
          ? config.project
          : {};
    const step = isObject(source.step) ? source.step : {};
    const projectId = asString(firstDefined(source, ["projectId", "project_id", "maDuAn"], "")) ||
      asString(firstDefined(project, ["id", "projectId", "code"], config.projectId || ""));
    const stepId = asString(firstDefined(source, ["stepId", "step_id", "workflowStepId", "activeStep"], "")) ||
      asString(firstDefined(step, ["id", "stepId", "code"], "")) ||
      asString(firstDefined(project, ["activeStep", "stepId"], config.stepId || ""));
    const steps = Array.isArray(config.steps) ? config.steps : [];
    const stepLabel = compactWhitespace(firstDefined(source, ["stepTitle", "milestone", "mocTienDo"], "")) ||
      compactWhitespace(firstDefined(step, ["title", "name", "label"], "")) ||
      getStepLabel(steps, stepId);
    const dueDate = normalizeDate(firstDefined(source, ["dueDate", "deadline", "targetDate", "date"], "")) ||
      resolveProjectDeadline(project, stepId);
    const scale = bottleneckScale(source);
    const days = Number(firstDefined(source, ["scheduleImpactWorkingDays", "scheduleImpactDays", "days", "delayDays"], 0));
    const legalBasis = firstDefined(source, ["legalBasis", "legalBases", "basis", "canCuPhapLy"], []);
    const title = compactWhitespace(firstDefined(source, ["riskTitle", "title", "name"], "")) ||
      (stepLabel ? "Điểm nghẽn: " + stepLabel : "Điểm nghẽn dự án cần xử lý");
    const description = compactWhitespace(firstDefined(source, ["description", "message", "note", "details"], ""));
    const cause = compactWhitespace(firstDefined(source, ["cause", "reason", "note"], ""));

    return normalizeRisk({
      projectId: projectId,
      stepId: stepId || null,
      category: compactWhitespace(source.category) || "Tiến độ",
      title: title,
      description: description || "Khởi tạo từ điểm nghẽn theo dõi của dự án.",
      detectedDate: normalizeDate(source.detectedDate) || localDate(),
      cause: cause,
      legalBasis: legalBasis,
      likelihood: scale.likelihood,
      impact: scale.impact,
      scheduleImpactWorkingDays: Number.isFinite(days) && days > 0 ? Math.round(days) : 0,
      milestone: stepLabel,
      owner: compactWhitespace(firstDefined(source, ["owner", "assignee", "phuTrach"], "")) ||
        resolveProjectStepOwner(project, stepId),
      dueDate: dueDate,
      mitigation: compactWhitespace(firstDefined(source, ["mitigation", "responsePlan", "recommendedAction"], "")),
      status: "Mở",
      sourceLinks: firstDefined(source, ["sourceLinks", "evidenceLinks", "sources"], [])
    });
  }

  function summarizeRisks(risks) {
    const normalized = (Array.isArray(risks) ? risks : []).map(function mapRisk(risk) {
      return normalizeRisk(risk);
    });
    const summary = {
      total: normalized.length,
      open: 0,
      closed: 0,
      critical: 0,
      high: 0,
      scheduleImpactWorkingDays: 0
    };

    normalized.forEach(function countRisk(risk) {
      if (risk.status === "Đã đóng") {
        summary.closed += 1;
      } else {
        summary.open += 1;
      }
      if (risk.level === "critical") {
        summary.critical += 1;
      }
      if (risk.level === "high") {
        summary.high += 1;
      }
      summary.scheduleImpactWorkingDays += risk.scheduleImpactWorkingDays;
    });

    return summary;
  }

  function buildRiskMatrix(risks) {
    const cells = Array.from({ length: 5 }, function makeRow() {
      return Array.from({ length: 5 }, function makeCell() {
        return [];
      });
    });

    (Array.isArray(risks) ? risks : []).map(normalizeRisk).forEach(function placeRisk(risk) {
      cells[5 - risk.likelihood][risk.impact - 1].push(risk);
    });

    return {
      likelihoods: [5, 4, 3, 2, 1],
      impacts: [1, 2, 3, 4, 5],
      cells: cells
    };
  }

  function compareRisks(left, right) {
    const levelOrder = { critical: 4, high: 3, medium: 2, low: 1 };
    const levelDifference = (levelOrder[right.level] || 0) - (levelOrder[left.level] || 0);
    if (levelDifference) {
      return levelDifference;
    }
    const dueLeft = left.dueDate || "9999-12-31";
    const dueRight = right.dueDate || "9999-12-31";
    if (dueLeft !== dueRight) {
      return dueLeft.localeCompare(dueRight);
    }
    return left.title.localeCompare(right.title, "vi");
  }

  function filterRisks(risks, filters) {
    const source = isObject(filters) ? filters : {};
    const query = foldVietnamese(source.query);
    const score = Number(source.score);
    const hasScoreFilter = Number.isInteger(score) && score >= 1 && score <= 25;
    return (Array.isArray(risks) ? risks : [])
      .map(normalizeRisk)
      .filter(function includesRisk(risk) {
        if (source.projectId && risk.projectId !== source.projectId) {
          return false;
        }
        if (source.category && risk.category !== source.category) {
          return false;
        }
        if (source.status && risk.status !== source.status) {
          return false;
        }
        if (hasScoreFilter && risk.score !== score) {
          return false;
        }
        if (!query) {
          return true;
        }
        const searchable = [
          risk.code,
          risk.projectId,
          risk.stepId,
          risk.category,
          risk.title,
          risk.description,
          risk.detectedDate,
          risk.cause,
          risk.owner,
          risk.milestone,
          risk.mitigation,
          risk.sourceLinks.map(function mapSource(item) {
            return [item.label, item.url].join(" ");
          }).join(" "),
          risk.legalBasis.map(function mapBasis(item) {
            return [item.document, item.article, item.clause, item.page].join(" ");
          }).join(" ")
        ].join(" ");
        return foldVietnamese(searchable).includes(query);
      })
      .sort(compareRisks);
  }

  function hasDuplicateRiskCode(risks, code, excludedId) {
    const normalizedCode = foldVietnamese(code);
    if (!normalizedCode) {
      return false;
    }
    return (Array.isArray(risks) ? risks : []).some(function matchesCode(risk) {
      const normalizedRisk = normalizeRisk(risk);
      return normalizedRisk.id !== excludedId && foldVietnamese(normalizedRisk.code) === normalizedCode;
    });
  }

  function escapeHtml(value) {
    return asString(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function optionMarkup(value, label, selected) {
    return "<option value=\"" + escapeHtml(value) + "\"" + (value === selected ? " selected" : "") + ">" +
      escapeHtml(label) +
      "</option>";
  }

  function riskLevelMarkup(risk) {
    const level = getRiskLevel(risk.score);
    return "<span class=\"prr-level prr-level--" + level.id + "\">" +
      escapeHtml(level.label) +
      " " +
      risk.score +
      "/25</span>";
  }

  function projectLabel(project, fallbackId) {
    if (!project) {
      return fallbackId || "Chưa chọn dự án";
    }
    const projectId = asString(project.id || project.projectId || fallbackId);
    const name = compactWhitespace(project.name || project.projectName || project.title);
    return name ? projectId + " - " + name : projectId || "Chưa chọn dự án";
  }

  function parseBasisInput(value) {
    return asString(value)
      .split(/\r?\n/)
      .map(function parseLine(line) {
        const parts = line.split("|").map(compactWhitespace);
        if (!parts[0]) {
          return null;
        }
        return {
          document: parts[0],
          article: parts[1] || "",
          clause: parts[2] || "",
          page: parts[3] || "",
          url: parts[4] || ""
        };
      })
      .filter(Boolean);
  }

  function parseEvidenceInput(value) {
    return asString(value)
      .split(/\r?\n/)
      .map(function parseLine(line) {
        const parts = line.split("|").map(compactWhitespace);
        if (!parts[0]) {
          return null;
        }
        return {
          label: parts.length > 1 ? parts[0] : parts[0],
          url: parts.length > 1 ? parts[1] : parts[0]
        };
      })
      .filter(Boolean);
  }

  function basisInputValue(items) {
    return (Array.isArray(items) ? items : []).map(function formatBasis(item) {
      const basis = isObject(item) ? item : {};
      return [basis.document, basis.article, basis.clause, basis.page, basis.url]
        .map(asString)
        .join(" | ");
    }).join("\n");
  }

  function evidenceInputValue(items) {
    return (Array.isArray(items) ? items : []).map(function formatEvidence(item) {
      return item.label && item.label !== item.url ? item.label + " | " + item.url : item.url;
    }).join("\n");
  }

  function historyActionLabel(entry) {
    if (entry && entry.action) {
      return entry.action;
    }
    return {
      create: "Tạo rủi ro",
      update: "Cập nhật rủi ro",
      close: "Đóng rủi ro",
      rollback: "Khôi phục phiên bản",
      migrate: "Chuyển dữ liệu lịch sử"
    }[entry && entry.operation] || "Cập nhật rủi ro";
  }

  function renderRiskHistoryMarkup(risk, history) {
    if (!history) {
      return "";
    }
    const entries = Array.isArray(history.entries) ? history.entries : [];
    const entryMarkup = entries.map(function renderHistoryEntry(entry) {
      const revision = Number.isInteger(entry.revision) && entry.revision > 0
        ? "Phiên bản " + entry.revision
        : "Nhật ký cục bộ";
      const at = entry.snapshotAt || entry.at;
      const by = entry.snapshotBy || entry.by;
      const canRollback = Number.isInteger(entry.revision) && entry.revision > 0 && entry.revision < risk.revision;
      return [
        "<li class=\"prr-history__entry\">",
        "<div><strong>" + escapeHtml(revision) + " - " + escapeHtml(historyActionLabel(entry)) + "</strong>",
        "<span>" + escapeHtml(at ? formatAuditTime(at) : "Chưa xác định thời điểm") +
          (by ? " - " + escapeHtml(by) : "") + "</span>",
        entry.note ? "<p>" + escapeHtml(entry.note) + "</p>" : "",
        "</div>",
        canRollback
          ? "<button class=\"prr-button prr-button--quiet\" type=\"button\" data-prr-action=\"rollback\" data-risk-id=\"" + escapeHtml(risk.id) + "\" data-revision=\"" + entry.revision + "\" data-snapshot-id=\"" + escapeHtml(entry.snapshotId || "") + "\">Khôi phục</button>"
          : "",
        "</li>"
      ].join("");
    }).join("");

    return [
      "<section class=\"prr-history\" aria-live=\"polite\">",
      "<div class=\"prr-history__heading\"><h4>Lịch sử kiểm toán</h4>",
      "<button class=\"prr-button prr-button--quiet\" type=\"button\" data-prr-action=\"close-history\" data-risk-id=\"" + escapeHtml(risk.id) + "\">Đóng lịch sử</button></div>",
      history.loading ? "<p>Đang tải lịch sử thay đổi...</p>" : "",
      history.error ? "<p class=\"prr-history__error\">" + escapeHtml(history.error) + "</p>" : "",
      !history.loading && !history.error && !entries.length ? "<p>Chưa có lịch sử thay đổi.</p>" : "",
      entryMarkup ? "<ol class=\"prr-history__list\">" + entryMarkup + "</ol>" : "",
      "</section>"
    ].join("");
  }

  function localAuditHistory(risk, options) {
    const normalized = normalizeRisk(risk);
    const limit = normalizeHistoryLimit(isObject(options) ? options.limit : undefined);
    return normalized.audit.slice().reverse().slice(0, limit).map(function mapAuditEntry(entry) {
      return {
        snapshotId: "",
        revision: 0,
        operation: "",
        snapshotAt: entry.at,
        snapshotBy: entry.by,
        restoredFromRevision: null,
        action: entry.action,
        note: entry.note,
        risk: normalized
      };
    });
  }

  function riskMetaMarkup(risk, controller) {
    const basis = risk.legalBasis.length
      ? risk.legalBasis.map(function renderBasis(item) {
        const citation = [item.document, item.article, item.clause, item.page ? "trang " + item.page : ""]
          .filter(Boolean)
          .join(", ");
        if (item.url) {
          return "<a href=\"" + escapeHtml(item.url) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" +
            escapeHtml(citation || "Mở căn cứ") +
            "</a>";
        }
        return "<span>" + escapeHtml(citation) + "</span>";
      }).join("; ")
      : "<span>Chưa gắn căn cứ pháp lý.</span>";

    const sources = risk.sourceLinks.length
      ? risk.sourceLinks.map(function renderSource(item) {
        return "<a href=\"" + escapeHtml(item.url) + "\" target=\"_blank\" rel=\"noopener noreferrer\">" +
          escapeHtml(item.label) +
          "</a>";
      }).join("; ")
      : "<span>Chưa có nguồn liên kết.</span>";

    return [
      "<div class=\"prr-risk-detail__grid\">",
      "<p><strong>Ngày phát hiện:</strong> " + escapeHtml(formatDate(risk.detectedDate)) + "</p>",
      "<p><strong>Bước liên quan:</strong> " + escapeHtml(controller ? controller.getStepLabel(risk.stepId) : risk.stepId || "Chưa gắn bước") + "</p>",
      "<p><strong>Mô tả:</strong> " + escapeHtml(risk.description || "Chưa cập nhật.") + "</p>",
      "<p><strong>Nguyên nhân:</strong> " + escapeHtml(risk.cause || "Chưa cập nhật.") + "</p>",
      "<p><strong>Mốc ảnh hưởng:</strong> " + escapeHtml(risk.milestone || "Chưa xác định.") + "</p>",
      "<p><strong>Phương án xử lý:</strong> " + escapeHtml(risk.mitigation || "Chưa cập nhật.") + "</p>",
      "<p><strong>Căn cứ pháp lý:</strong> " + basis + "</p>",
      "<p><strong>Nguồn liên kết:</strong> " + sources + "</p>",
      "</div>"
    ].join("");
  }

  function renderCompactMarkup(state, controller) {
    const risks = controller.getVisibleRisks();
    const summary = summarizeRisks(risks);
    const scopeLabel = controller.getScopeLabel();
    const topRisks = risks.slice(0, state.compactLimit);

    return [
      "<section class=\"prr-panel prr-compact\" aria-labelledby=\"prr-compact-title\">",
      "<div class=\"prr-panel__header\">",
      "<div>",
      "<p class=\"prr-panel__eyebrow\">Rủi ro dự án</p>",
      "<h2 id=\"prr-compact-title\">Theo dõi rủi ro pháp lý</h2>",
      "<p class=\"prr-panel__scope\">" + escapeHtml(scopeLabel) + "</p>",
      "</div>",
      "<button class=\"prr-button prr-button--secondary\" type=\"button\" data-prr-action=\"view-register\">Mở sổ rủi ro</button>",
      "</div>",
      "<div class=\"prr-summary-grid\" aria-label=\"Tổng quan rủi ro\">",
      "<div class=\"prr-summary\"><span>Đang mở</span><strong>" + summary.open + "</strong></div>",
      "<div class=\"prr-summary\"><span>Cao / nghiêm trọng</span><strong>" + (summary.high + summary.critical) + "</strong></div>",
      "<div class=\"prr-summary\"><span>Ảnh hưởng tiến độ</span><strong>" + summary.scheduleImpactWorkingDays + " ngày</strong></div>",
      "</div>",
      topRisks.length
        ? "<div class=\"prr-compact-list\">" + topRisks.map(function renderCompactRisk(risk) {
          return [
            "<button class=\"prr-compact-item\" type=\"button\" data-prr-action=\"select\" data-risk-id=\"",
            escapeHtml(risk.id),
            "\">",
            "<span class=\"prr-compact-item__level prr-compact-item__level--",
            escapeHtml(risk.level),
            "\"></span>",
            "<span class=\"prr-compact-item__content\"><strong>",
            escapeHtml(risk.title),
            "</strong><small>",
            escapeHtml(risk.code),
            " · ",
            escapeHtml(risk.category),
            risk.owner ? " · " + escapeHtml(risk.owner) : "",
            "</small></span>",
            riskLevelMarkup(risk),
            "</button>"
          ].join("");
        }).join("") + "</div>"
        : "<p class=\"prr-empty\">Chưa ghi nhận rủi ro trong phạm vi đang chọn.</p>",
      "</section>"
    ].join("");
  }

  function renderMatrixMarkup(risks, selectedScore) {
    const matrix = buildRiskMatrix(risks);
    const activeScore = Number(selectedScore);
    const cells = [];
    cells.push("<div class=\"prr-matrix__corner\">Khả năng / Ảnh hưởng</div>");
    matrix.impacts.forEach(function addImpact(impact) {
      cells.push("<div class=\"prr-matrix__axis\">" + impact + "</div>");
    });
    matrix.likelihoods.forEach(function addRow(likelihood, rowIndex) {
      cells.push("<div class=\"prr-matrix__axis\">" + likelihood + "</div>");
      matrix.impacts.forEach(function addCell(impact, columnIndex) {
        const risksInCell = matrix.cells[rowIndex][columnIndex];
        const score = likelihood * impact;
        const level = getRiskLevel(score);
        const isSelected = activeScore === score;
        const labels = risksInCell.map(function getTitle(risk) {
          return risk.title;
        }).join("\n");
        cells.push(
          "<button type=\"button\" class=\"prr-matrix__cell prr-level-bg--" + level.id +
          (isSelected ? " prr-matrix__cell--selected" : "") +
          "\" data-prr-filter-score=\"" + score +
          "\" title=\"" + escapeHtml(labels || ("Điểm " + score + " - " + level.label)) +
          "\" aria-label=\"Khả năng " + likelihood + ", ảnh hưởng " + impact +
          ", " + risksInCell.length + " rủi ro\" aria-pressed=\"" + (isSelected ? "true" : "false") + "\">" +
          "<span>" + risksInCell.length + "</span></button>"
        );
      });
    });

    return [
      "<section class=\"prr-matrix-panel\" aria-labelledby=\"prr-matrix-title\">",
      "<div class=\"prr-section-heading\">",
      "<div><h3 id=\"prr-matrix-title\">Ma trận rủi ro 5 x 5</h3>",
      "<p>Điểm = Khả năng x Ảnh hưởng</p></div>",
      "<div class=\"prr-level-legend\">",
      RISK_LEVELS.map(function renderLevel(level) {
        return "<span class=\"prr-level prr-level--" + level.id + "\">" + escapeHtml(level.label) + "</span>";
      }).join(""),
      "</div>",
      "</div>",
      "<div class=\"prr-matrix\" role=\"grid\" aria-label=\"Ma trận rủi ro 5 x 5\">",
      cells.join(""),
      "</div>",
      "</section>"
    ].join("");
  }

  function renderRiskCardMarkup(risk, controller) {
    const level = getRiskLevel(risk.score);
    const isClosed = risk.status === "Đã đóng";
    const history = controller.state.history.riskId === risk.id ? controller.state.history : null;
    return [
      "<article class=\"prr-risk-card prr-risk-card--" + escapeHtml(level.id) + "\">",
      "<div class=\"prr-risk-card__main\">",
      "<div class=\"prr-risk-card__heading\">",
      "<div class=\"prr-risk-card__labels\"><span class=\"prr-code\">" + escapeHtml(risk.code) + "</span>",
      "<span class=\"prr-category\">" + escapeHtml(risk.category) + "</span></div>",
      riskLevelMarkup(risk),
      "</div>",
      "<h3>" + escapeHtml(risk.title) + "</h3>",
      "<div class=\"prr-risk-card__facts\">",
      "<span>Dự án: " + escapeHtml(risk.projectId) + "</span>",
      risk.stepId ? "<span>" + escapeHtml(controller.getStepLabel(risk.stepId)) + "</span>" : "",
      "<span>Khả năng " + risk.likelihood + "/5</span>",
      "<span>Ảnh hưởng " + risk.impact + "/5</span>",
      "<span>Tiến độ +" + risk.scheduleImpactWorkingDays + " ngày làm việc</span>",
      risk.owner ? "<span>Phụ trách: " + escapeHtml(risk.owner) + "</span>" : "",
      risk.detectedDate ? "<span>Phát hiện: " + escapeHtml(formatDate(risk.detectedDate)) + "</span>" : "",
      risk.dueDate ? "<span>Hạn: " + escapeHtml(formatDate(risk.dueDate)) + "</span>" : "",
      "</div>",
      "</div>",
      "<div class=\"prr-risk-card__actions\">",
      "<label class=\"prr-status-control\"><span>Trạng thái</span><select data-prr-status-id=\"" +
        escapeHtml(risk.id) + "\">" +
        STATUSES.map(function renderStatus(status) {
          return optionMarkup(status, status, status === risk.status);
        }).join("") +
      "</select></label>",
      "<button class=\"prr-button prr-button--quiet\" type=\"button\" data-prr-action=\"edit\" data-risk-id=\"" + escapeHtml(risk.id) + "\">Chỉnh sửa</button>",
      "<button class=\"prr-button prr-button--quiet\" type=\"button\" data-prr-action=\"history\" data-risk-id=\"" + escapeHtml(risk.id) + "\">Lịch sử</button>",
      isClosed
        ? ""
        : "<button class=\"prr-button prr-button--quiet\" type=\"button\" data-prr-action=\"close\" data-risk-id=\"" + escapeHtml(risk.id) + "\">Đóng</button>",
      "</div>",
      "<details class=\"prr-risk-detail\"><summary>Chi tiết và căn cứ</summary>",
      riskMetaMarkup(risk, controller),
      "</details>",
      renderRiskHistoryMarkup(risk, history),
      "</article>"
    ].join("");
  }

  function renderRiskFormMarkup(controller) {
    const state = controller.state;
    if (!state.showForm) {
      return "";
    }

    const editing = state.editingId
      ? state.risks.find(function findRisk(risk) { return risk.id === state.editingId; })
      : null;
    const risk = editing || state.draftRisk || normalizeRisk({ projectId: state.scopeProjectId || "", status: "Mở" });
    const projectOptions = controller.getProjectOptions();
    const stepOptions = controller.getStepOptions(risk.projectId, risk.stepId);
    const canSelectProject = !state.scopeProjectId && projectOptions.length > 0;
    const projectControl = canSelectProject
      ? [
        "<label class=\"prr-field\"><span>Dự án áp dụng *</span>",
        "<select name=\"projectId\" required>",
        "<option value=\"\">Chọn dự án</option>",
        projectOptions.map(function renderProject(project) {
          return optionMarkup(project.id, projectLabel(project, project.id), project.id === risk.projectId);
        }).join(""),
        "</select></label>"
      ].join("")
      : state.scopeProjectId
        ? [
        "<input type=\"hidden\" name=\"projectId\" value=\"" + escapeHtml(risk.projectId || state.scopeProjectId) + "\">",
        "<p class=\"prr-form-project\">Dự án áp dụng: <strong>" + escapeHtml(controller.getScopeLabel()) + "</strong></p>"
        ].join("")
        : "<label class=\"prr-field\"><span>Mã dự án áp dụng *</span><input name=\"projectId\" required value=\"" +
          escapeHtml(risk.projectId) + "\" placeholder=\"Ví dụ: DA-0001\"></label>";

    return [
      "<section class=\"prr-editor\" aria-labelledby=\"prr-editor-title\">",
      "<div class=\"prr-section-heading\">",
      "<div><h3 id=\"prr-editor-title\">" + (editing ? "Cập nhật rủi ro" : "Ghi nhận rủi ro mới") + "</h3>",
      "<p>Điểm rủi ro được tự tính từ Khả năng x Ảnh hưởng.</p></div>",
      "<button class=\"prr-button prr-button--quiet\" type=\"button\" data-prr-action=\"cancel-form\">Đóng biểu mẫu</button>",
      "</div>",
      "<form class=\"prr-form\" data-prr-form=\"risk\">",
      projectControl,
      "<div class=\"prr-form-grid prr-form-grid--three\">",
      "<label class=\"prr-field\"><span>Mã rủi ro</span><input name=\"code\" value=\"" + escapeHtml(risk.code) + "\" placeholder=\"Tự tạo khi lưu\"></label>",
      "<label class=\"prr-field\"><span>Nhóm rủi ro</span><select name=\"category\">",
      CATEGORIES.map(function renderCategory(category) {
        return optionMarkup(category, category, risk.category);
      }).join(""),
      "</select></label>",
      stepOptions.length
        ? "<label class=\"prr-field\"><span>Bước liên quan</span><select name=\"stepId\"><option value=\"\">Chưa gắn bước</option>" + stepOptions.map(function renderStep(step) {
          return optionMarkup(step.id, step.title ? "Bước " + step.id + " - " + step.title : "Bước " + step.id, step.id === risk.stepId);
        }).join("") + "</select></label>"
        : "<label class=\"prr-field\"><span>Mã bước liên quan</span><input name=\"stepId\" value=\"" + escapeHtml(risk.stepId || "") + "\" placeholder=\"Ví dụ: quy-hoach-1500\"></label>",
      "</div>",
      "<label class=\"prr-field\"><span>Tiêu đề rủi ro *</span><input name=\"title\" required value=\"" + escapeHtml(risk.title) + "\" placeholder=\"Mô tả ngắn gọn rủi ro\"></label>",
      "<div class=\"prr-form-grid prr-form-grid--two\">",
      "<label class=\"prr-field\"><span>Mô tả</span><textarea name=\"description\" rows=\"3\" placeholder=\"Tình huống hoặc hệ quả dự kiến\">" + escapeHtml(risk.description) + "</textarea></label>",
      "<label class=\"prr-field\"><span>Nguyên nhân</span><textarea name=\"cause\" rows=\"3\" placeholder=\"Nguyên nhân gốc hoặc điều kiện phát sinh\">" + escapeHtml(risk.cause) + "</textarea></label>",
      "</div>",
      "<div class=\"prr-form-grid prr-form-grid--four\">",
      "<label class=\"prr-field\"><span>Khả năng (1-5)</span><select name=\"likelihood\">",
      [1, 2, 3, 4, 5].map(function renderLikelihood(value) {
        return optionMarkup(String(value), String(value), String(value) === String(risk.likelihood));
      }).join(""),
      "</select></label>",
      "<label class=\"prr-field\"><span>Ảnh hưởng (1-5)</span><select name=\"impact\">",
      [1, 2, 3, 4, 5].map(function renderImpact(value) {
        return optionMarkup(String(value), String(value), String(value) === String(risk.impact));
      }).join(""),
      "</select></label>",
      "<label class=\"prr-field\"><span>Ảnh hưởng tiến độ (ngày làm việc)</span><input type=\"number\" min=\"0\" step=\"1\" name=\"scheduleImpactWorkingDays\" value=\"" + risk.scheduleImpactWorkingDays + "\"></label>",
      "<label class=\"prr-field\"><span>Trạng thái</span><select name=\"status\">",
      STATUSES.map(function renderStatus(status) {
        return optionMarkup(status, status, status === risk.status);
      }).join(""),
      "</select></label>",
      "</div>",
      "<div class=\"prr-form-grid prr-form-grid--four\">",
      "<label class=\"prr-field\"><span>Mốc ảnh hưởng</span><input name=\"milestone\" value=\"" + escapeHtml(risk.milestone) + "\" placeholder=\"Ví dụ: phê duyệt BCNCKT\"></label>",
      "<label class=\"prr-field\"><span>Phụ trách</span><input name=\"owner\" value=\"" + escapeHtml(risk.owner) + "\" placeholder=\"Người phụ trách\"></label>",
      "<label class=\"prr-field\"><span>Ngày phát hiện</span><input type=\"date\" name=\"detectedDate\" value=\"" + escapeHtml(risk.detectedDate) + "\"></label>",
      "<label class=\"prr-field\"><span>Hạn xử lý</span><input type=\"date\" name=\"dueDate\" value=\"" + escapeHtml(risk.dueDate) + "\"></label>",
      "</div>",
      "<label class=\"prr-field\"><span>Phương án giảm thiểu / xử lý</span><textarea name=\"mitigation\" rows=\"3\" placeholder=\"Hành động, thời hạn, điều kiện kiểm soát\">" + escapeHtml(risk.mitigation) + "</textarea></label>",
      "<label class=\"prr-field\"><span>Căn cứ pháp lý</span><textarea name=\"legalBasisText\" rows=\"3\" placeholder=\"Mỗi dòng: Tên văn bản | Điều | Khoản | Trang | đường dẫn\">" + escapeHtml(basisInputValue(risk.legalBasis)) + "</textarea></label>",
      "<label class=\"prr-field\"><span>Nguồn liên kết</span><textarea name=\"sourceText\" rows=\"2\" placeholder=\"Mỗi dòng: Nhãn nguồn | đường dẫn\">" + escapeHtml(evidenceInputValue(risk.sourceLinks)) + "</textarea></label>",
      "<div class=\"prr-form__footer\">",
      "<p class=\"prr-form__hint\">Dữ liệu được lưu cục bộ và tự đồng bộ khi Firebase sẵn sàng.</p>",
      "<button class=\"prr-button prr-button--primary\" type=\"submit\">" + (editing ? "Lưu thay đổi" : "Tạo rủi ro") + "</button>",
      "</div>",
      "</form>",
      "</section>"
    ].join("");
  }

  function renderRegisterMarkup(state, controller) {
    const risks = controller.getVisibleRisks();
    const matrixRisks = controller.getMatrixRisks();
    const summary = summarizeRisks(risks);
    const selectedScore = Number(state.filters.score);
    const hasMatrixScoreFilter = Number.isInteger(selectedScore) && selectedScore >= 1 && selectedScore <= 25;
    const projectOptions = controller.getProjectOptions();
    const projectSelector = projectOptions.length > 0
      ? [
        "<label class=\"prr-project-select\"><span>Dự án</span><select data-prr-filter=\"projectId\">",
        optionMarkup("", "Tất cả dự án", !state.scopeProjectId),
        projectOptions.map(function renderProject(project) {
          return optionMarkup(project.id, projectLabel(project, project.id), project.id === state.scopeProjectId);
        }).join(""),
        "</select></label>"
      ].join("")
      : "<p class=\"prr-panel__scope\">" + escapeHtml(controller.getScopeLabel()) + "</p>";

    return [
      "<section class=\"prr-panel prr-register\" aria-labelledby=\"prr-register-title\">",
      "<div class=\"prr-panel__header\">",
      "<div><p class=\"prr-panel__eyebrow\">Quản trị rủi ro</p><h2 id=\"prr-register-title\">Sổ đăng ký rủi ro dự án</h2>",
      "<p class=\"prr-panel__scope\">Ghi nhận, phân loại, xử lý và lưu vết rủi ro pháp lý theo từng dự án.</p></div>",
      "<button class=\"prr-button prr-button--primary\" type=\"button\" data-prr-action=\"open-form\">Ghi nhận rủi ro</button>",
      "</div>",
      "<div class=\"prr-summary-grid\" aria-label=\"Tổng quan rủi ro\">",
      "<div class=\"prr-summary\"><span>Tổng rủi ro</span><strong>" + summary.total + "</strong></div>",
      "<div class=\"prr-summary\"><span>Đang mở</span><strong>" + summary.open + "</strong></div>",
      "<div class=\"prr-summary\"><span>Nghiêm trọng</span><strong>" + summary.critical + "</strong></div>",
      "<div class=\"prr-summary\"><span>Ảnh hưởng tiến độ</span><strong>" + summary.scheduleImpactWorkingDays + " ngày</strong></div>",
      "</div>",
      renderRiskFormMarkup(controller),
      "<div class=\"prr-toolbar\" aria-label=\"Bộ lọc sổ rủi ro\">",
      projectSelector,
      "<label class=\"prr-search\"><span class=\"prr-visually-hidden\">Tìm rủi ro</span><input type=\"search\" data-prr-filter=\"query\" value=\"" + escapeHtml(state.filters.query) + "\" placeholder=\"Tìm tiêu đề, căn cứ, phụ trách...\"></label>",
      "<label class=\"prr-filter\"><span>Trạng thái</span><select data-prr-filter=\"status\">",
      optionMarkup("", "Tất cả trạng thái", !state.filters.status),
      STATUSES.map(function renderStatus(status) {
        return optionMarkup(status, status, status === state.filters.status);
      }).join(""),
      "</select></label>",
      "<label class=\"prr-filter\"><span>Nhóm</span><select data-prr-filter=\"category\">",
      optionMarkup("", "Tất cả nhóm", !state.filters.category),
      CATEGORIES.map(function renderCategory(category) {
        return optionMarkup(category, category, category === state.filters.category);
      }).join(""),
      "</select></label>",
      "<button class=\"prr-button prr-button--secondary\" type=\"button\" data-prr-action=\"clear-filters\">Xóa lọc</button>",
      "</div>",
      renderMatrixMarkup(matrixRisks, state.filters.score),
      "<section class=\"prr-list-section\" aria-live=\"polite\">",
      "<div class=\"prr-section-heading\"><div><h3>Danh sách rủi ro</h3><p>" +
      (hasMatrixScoreFilter
        ? risks.length + " rủi ro có điểm " + selectedScore + "/25 từ ma trận"
        : risks.length + " rủi ro trong phạm vi hiển thị") +
      "</p></div></div>",
      hasMatrixScoreFilter
        ? "<p class=\"prr-notice prr-notice--info\" role=\"status\">Đang hiển thị tất cả rủi ro khớp ô ma trận điểm " + selectedScore + "/25. <button class=\"prr-button prr-button--quiet\" type=\"button\" data-prr-action=\"clear-score-filter\">Bỏ lọc ma trận</button></p>"
        : "",
      risks.length
        ? "<div class=\"prr-risk-list\">" + risks.map(function renderRisk(risk) {
          return renderRiskCardMarkup(risk, controller);
        }).join("") + "</div>"
        : "<p class=\"prr-empty\">Không có rủi ro phù hợp với bộ lọc hiện tại.</p>",
      "</section>",
      state.notice
        ? "<p class=\"prr-notice prr-notice--" + escapeHtml(state.notice.type) + "\" role=\"status\">" + escapeHtml(state.notice.text) + "</p>"
        : "",
      "</section>"
    ].join("");
  }

  function getContainer(container) {
    if (typeof container === "string" && typeof document !== "undefined") {
      return document.querySelector(container);
    }
    return container && typeof container.innerHTML === "string" ? container : null;
  }

  function normalizeProjects(projects) {
    return (Array.isArray(projects) ? projects : [])
      .map(function normalizeProject(project) {
        if (!isObject(project)) {
          return null;
        }
        const id = asString(project.id || project.projectId || project.code);
        if (!id) {
          return null;
        }
        return {
          id: id,
          name: compactWhitespace(project.name || project.projectName || project.title),
          raw: project
        };
      })
      .filter(Boolean);
  }

  function persistenceError(message) {
    const error = new Error(message);
    error.code = "PROJECT_RISK_REGISTER_PERSISTENCE";
    return error;
  }

  function hasRecordValue(record, keys) {
    return keys.some(function hasValue(key) {
      return Object.prototype.hasOwnProperty.call(record, key) &&
        record[key] !== undefined &&
        record[key] !== null &&
        asString(record[key]) !== "";
    });
  }

  function requirePersistedRisk(result, operation, expectedRisk) {
    const record = isObject(result) && isObject(result.risk) ? result.risk : result;
    if (!isObject(record)) {
      throw persistenceError("Callback lưu rủi ro phải trả về toàn bộ bản ghi đã lưu, gồm id.");
    }

    const requiredFields = [
      { label: "id", keys: ["id", "riskId"] },
      { label: "projectId", keys: ["projectId", "project_id", "maDuAn"] },
      { label: "title", keys: ["title", "name", "tenRuiRo"] },
      { label: "likelihood", keys: ["likelihood", "xacSuat", "probability"] },
      { label: "impact", keys: ["impact", "anhHuong"] },
      { label: "status", keys: ["status", "trangThai"] }
    ];
    const missing = requiredFields
      .filter(function isMissing(field) {
        return !hasRecordValue(record, field.keys);
      })
      .map(function getLabel(field) {
        return field.label;
      });

    if (missing.length) {
      throw persistenceError("Bản ghi đã lưu thiếu trường bắt buộc: " + missing.join(", ") + ".");
    }

    const normalized = normalizeRisk(Object.assign({}, record,
      expectedRisk && !hasRecordValue(record, ["code", "riskCode", "maRuiRo"])
        ? { code: expectedRisk.code }
        : {}
    ));
    if (!normalized.id) {
      throw persistenceError("Bản ghi đã lưu không có id hợp lệ.");
    }
    if (operation !== "create" && expectedRisk && normalized.id !== expectedRisk.id) {
      throw persistenceError("Bản ghi trả về không khớp id rủi ro đang cập nhật.");
    }
    return normalized;
  }

  function normalizeRiskList(risks) {
    return (Array.isArray(risks) ? risks : [])
      .filter(isObject)
      .slice(0, MAX_STORED_RISKS)
      .map(normalizeRisk)
      .filter(function hasId(risk) {
        return Boolean(risk.id);
      });
  }

  function riskUpdatedAt(risk) {
    const timestamp = normalizeTimestamp(risk && (risk.updatedAt || risk.createdAt));
    return timestamp ? new Date(timestamp).getTime() : 0;
  }

  function mergeRiskCollections(baseRisks, incomingRisks) {
    const byId = new Map();

    function addRisk(candidate) {
      const risk = normalizeRisk(candidate);
      if (!risk.id) {
        return;
      }
      const current = byId.get(risk.id);
      if (!current || riskUpdatedAt(risk) >= riskUpdatedAt(current)) {
        byId.set(risk.id, risk);
      }
    }

    (Array.isArray(baseRisks) ? baseRisks : []).forEach(addRisk);
    (Array.isArray(incomingRisks) ? incomingRisks : []).forEach(addRisk);
    return Array.from(byId.values()).slice(0, MAX_STORED_RISKS);
  }

  function getLocalStorage() {
    try {
      const storage = global && global.localStorage;
      return storage && typeof storage.getItem === "function" && typeof storage.setItem === "function"
        ? storage
        : null;
    } catch (error) {
      return null;
    }
  }

  function readLocalRisks(storageKey) {
    const storage = getLocalStorage();
    if (!storage) {
      return [];
    }
    try {
      const raw = storage.getItem(storageKey);
      if (!raw) {
        return [];
      }
      const parsed = JSON.parse(raw);
      const risks = Array.isArray(parsed)
        ? parsed
        : isObject(parsed) && Array.isArray(parsed.risks)
          ? parsed.risks
          : [];
      return normalizeRiskList(risks);
    } catch (error) {
      return [];
    }
  }

  function writeLocalRisks(storageKey, risks) {
    const storage = getLocalStorage();
    if (!storage) {
      return false;
    }
    try {
      storage.setItem(storageKey, JSON.stringify({
        schemaVersion: 1,
        updatedAt: nowIso(),
        risks: normalizeRiskList(risks)
      }));
      return true;
    } catch (error) {
      return false;
    }
  }

  async function getDLegalCloudContext() {
    try {
      const cloudStore = global && global.dLegalCloudStore;
      if (!cloudStore || typeof cloudStore.isEnabled !== "function" || !cloudStore.isEnabled()) {
        return null;
      }

      // The existing helper owns initialization and anonymous authentication.
      // Its project-read result is intentionally not used here: risk storage is
      // independent of whether the legacy project-state document exists.
      if (typeof cloudStore.loadProjects === "function") {
        await cloudStore.loadProjects();
      }

      const firebase = global.firebase;
      const app = firebase && Array.isArray(firebase.apps)
        ? firebase.apps.find(function findClient(item) {
          return item && item.name === CLOUD_CLIENT_APP_NAME;
        })
        : null;
      const db = app && typeof app.firestore === "function" ? app.firestore() : null;
      const auth = app && typeof app.auth === "function" ? app.auth() : null;
      const user = auth && auth.currentUser;
      return db && user && user.uid ? { db: db, firebase: firebase, uid: user.uid } : null;
    } catch (error) {
      return null;
    }
  }

  function readLegacyCloudRisks(data) {
    const register = isObject(data && data.riskRegister)
      ? data.riskRegister
      : isObject(data && data.projectRiskRegister)
        ? data.projectRiskRegister
        : {};
    return normalizeRiskList(register.risks);
  }

  function cloudServerTimestamp(firebase) {
    const fieldValue = firebase && firebase.firestore && firebase.firestore.FieldValue;
    if (!fieldValue || typeof fieldValue.serverTimestamp !== "function") {
      throw persistenceError("Firebase không hỗ trợ server timestamp cho sổ rủi ro.");
    }
    return fieldValue.serverTimestamp();
  }

  function cloudRiskDocument(context, risk, options) {
    const config = isObject(options) ? options : {};
    const source = normalizeRisk(risk);
    const existing = isObject(config.existing) ? config.existing : null;
    const existingRisk = existing ? normalizeRisk(existing) : null;
    const isClosed = source.status === "Đã đóng";
    const wasClosed = existingRisk && existingRisk.status === "Đã đóng";
    const serverTimestamp = cloudServerTimestamp(context.firebase);
    const revision = normalizeInteger(config.revision, 1, 1, MAX_CLOUD_REVISION);

    return {
      schemaVersion: CLOUD_SCHEMA_VERSION,
      id: source.id,
      code: source.code,
      projectId: source.projectId,
      stepId: source.stepId,
      category: source.category,
      title: source.title,
      description: source.description,
      detectedDate: source.detectedDate,
      cause: source.cause,
      legalBasis: source.legalBasis,
      likelihood: source.likelihood,
      impact: source.impact,
      score: source.score,
      level: source.level,
      scheduleImpactWorkingDays: source.scheduleImpactWorkingDays,
      milestone: source.milestone,
      owner: source.owner,
      dueDate: source.dueDate,
      mitigation: source.mitigation,
      status: source.status,
      sourceLinks: source.sourceLinks,
      createdAt: existing ? existing.createdAt : serverTimestamp,
      createdBy: existing ? existing.createdBy : context.uid,
      updatedAt: serverTimestamp,
      updatedBy: context.uid,
      closedAt: isClosed
        ? wasClosed && existing.closedAt
          ? existing.closedAt
          : serverTimestamp
        : null,
      closedBy: isClosed
        ? wasClosed && existing.closedBy
          ? existing.closedBy
          : context.uid
        : "",
      closeReason: isClosed ? source.closeReason : "",
      revision: revision,
      snapshotId: snapshotDocumentId(revision)
    };
  }

  function snapshotDocumentId(revision) {
    return "r" + String(revision).padStart(6, "0");
  }

  function cloudSnapshotDocument(context, riskDocument, operation, restoredFromRevision) {
    return Object.assign({}, riskDocument, {
      operation: operation,
      snapshotAt: cloudServerTimestamp(context.firebase),
      snapshotBy: context.uid,
      restoredFromRevision: Number.isInteger(restoredFromRevision) ? restoredFromRevision : null
    });
  }

  function persistedCloudRisk(risk, options) {
    const config = isObject(options) ? options : {};
    const existing = isObject(config.existing) ? normalizeRisk(config.existing) : null;
    const source = normalizeRisk(risk);
    const timestamp = nowIso();
    const isClosed = source.status === "Đã đóng";
    return normalizeRisk(Object.assign({}, source, {
      createdAt: existing ? existing.createdAt : source.createdAt || timestamp,
      createdBy: existing ? existing.createdBy : config.uid,
      updatedAt: timestamp,
      updatedBy: config.uid,
      closedAt: isClosed
        ? existing && existing.status === "Đã đóng"
          ? existing.closedAt
          : source.closedAt || timestamp
        : "",
      closedBy: isClosed
        ? existing && existing.status === "Đã đóng"
          ? existing.closedBy
          : config.uid
        : "",
      closeReason: isClosed ? source.closeReason : "",
      revision: config.revision
    }));
  }

  function dedicatedRiskRef(context, riskId) {
    return context.db.collection(CLOUD_RISK_COLLECTION).doc(riskId);
  }

  function mergeDedicatedAndLegacyRisks(dedicatedRisks, legacyRisks) {
    const byId = new Map();
    normalizeRiskList(legacyRisks).forEach(function addLegacyRisk(risk) {
      byId.set(risk.id, risk);
    });
    normalizeRiskList(dedicatedRisks).forEach(function addDedicatedRisk(risk) {
      // A dedicated document is authoritative once it exists, even if an old
      // device still holds a legacy app_state array with a newer wall clock.
      byId.set(risk.id, risk);
    });
    return Array.from(byId.values()).slice(0, MAX_STORED_RISKS);
  }

  async function loadDedicatedCloudRisks(context) {
    const snapshot = await context.db.collection(CLOUD_RISK_COLLECTION)
      .limit(MAX_STORED_RISKS)
      .get();
    const documents = snapshot && Array.isArray(snapshot.docs) ? snapshot.docs : [];
    return normalizeRiskList(documents.map(function readRiskDocument(item) {
      return item.data();
    }));
  }

  async function loadLegacyCloudRisks(context) {
    const snapshot = await context.db.doc(LEGACY_CLOUD_STATE_DOC_PATH).get();
    return snapshot && snapshot.exists ? readLegacyCloudRisks(snapshot.data() || {}) : [];
  }

  function riskOperation(value) {
    return ["create", "update", "close", "rollback", "migrate"].includes(value)
      ? value
      : "update";
  }

  async function writeCloudRisk(payload, suppliedContext) {
    const context = suppliedContext || await getDLegalCloudContext();
    if (!context || !context.db || typeof context.db.runTransaction !== "function") {
      throw persistenceError("Không thể tạo giao dịch Firebase cho sổ rủi ro.");
    }

    const source = isObject(payload) ? payload : {};
    const requestedRisk = normalizeRisk(source.risk);
    const operation = riskOperation(source.operation);
    if (!requestedRisk.id) {
      throw persistenceError("Rủi ro cần có id trước khi đồng bộ Firebase.");
    }

    const riskRef = dedicatedRiskRef(context, requestedRisk.id);
    return context.db.runTransaction(async function writeRiskTransaction(transaction) {
      const currentSnapshot = await transaction.get(riskRef);
      const currentData = currentSnapshot && currentSnapshot.exists ? currentSnapshot.data() || {} : null;
      const currentRisk = currentData ? normalizeRisk(currentData) : null;

      if (operation === "create" && currentData) {
        throw persistenceError("Mã rủi ro đã tồn tại trên Firebase. Vui lòng tạo lại.");
      }
      if (operation !== "create" && operation !== "migrate" && !currentData) {
        throw persistenceError("Không tìm thấy rủi ro trên Firebase để cập nhật.");
      }
      if (operation === "migrate" && currentData) {
        return currentRisk;
      }

      const expectedRevision = source.previousRisk
        ? normalizeInteger(source.previousRisk.revision, 0, 0, MAX_CLOUD_REVISION)
        : 0;
      if (
        currentRisk &&
        expectedRevision > 0 &&
        currentRisk.revision !== expectedRevision
      ) {
        throw persistenceError("Rủi ro đã được thay đổi trên Firebase. Hãy tải lại trước khi lưu.");
      }

      const nextRevision = currentRisk ? currentRisk.revision + 1 : 1;
      if (nextRevision > MAX_CLOUD_REVISION) {
        throw persistenceError("Rủi ro đã đạt giới hạn lịch sử thay đổi.");
      }

      const document = cloudRiskDocument(context, requestedRisk, {
        existing: currentData,
        revision: nextRevision
      });
      const snapshotRef = riskRef.collection(CLOUD_SNAPSHOT_SUBCOLLECTION)
        .doc(snapshotDocumentId(nextRevision));
      transaction.set(riskRef, document);
      transaction.set(snapshotRef, cloudSnapshotDocument(context, document, operation));
      return persistedCloudRisk(requestedRisk, {
        existing: currentData,
        uid: context.uid,
        revision: nextRevision
      });
    });
  }

  async function migrateLegacyCloudRisks(context, legacyRisks, dedicatedRisks) {
    const resolved = new Map();
    normalizeRiskList(dedicatedRisks).forEach(function addDedicatedRisk(risk) {
      resolved.set(risk.id, risk);
    });
    const dedicatedIds = new Set(Array.from(resolved.keys()));
    const pending = normalizeRiskList(legacyRisks).filter(function isNotDedicated(risk) {
      return !dedicatedIds.has(risk.id);
    });

    for (const risk of pending) {
      try {
        const stored = await writeCloudRisk({ operation: "migrate", risk: risk }, context);
        if (stored && stored.id) {
          resolved.set(stored.id, stored);
        }
      } catch (error) {
        // Keep the legacy record visible in this session. A later load can
        // retry a transient migration failure without changing app_state.
      }
    }
    return Array.from(resolved.values()).slice(0, MAX_STORED_RISKS);
  }

  async function loadCloudRisks() {
    const context = await getDLegalCloudContext();
    if (!context) {
      return null;
    }
    try {
      const dedicatedRisks = await loadDedicatedCloudRisks(context);
      const legacyRisks = await loadLegacyCloudRisks(context);
      const resolvedRisks = legacyRisks.length
        ? await migrateLegacyCloudRisks(context, legacyRisks, dedicatedRisks)
        : dedicatedRisks;
      return mergeDedicatedAndLegacyRisks(resolvedRisks, legacyRisks);
    } catch (error) {
      return null;
    }
  }

  function normalizeHistoryLimit(value) {
    return normalizeInteger(value, 20, 1, MAX_HISTORY_RESULTS);
  }

  async function loadCloudRiskHistory(riskId, options) {
    const context = await getDLegalCloudContext();
    const id = asString(riskId);
    if (!context || !id) {
      return [];
    }
    const limit = normalizeHistoryLimit(isObject(options) ? options.limit : undefined);
    const snapshot = await dedicatedRiskRef(context, id)
      .collection(CLOUD_SNAPSHOT_SUBCOLLECTION)
      .orderBy("revision", "desc")
      .limit(limit)
      .get();
    const documents = snapshot && Array.isArray(snapshot.docs) ? snapshot.docs : [];
    return documents.map(function mapHistoryDocument(item) {
      const data = item.data() || {};
      return {
        snapshotId: item.id,
        revision: normalizeInteger(data.revision, 0, 0, MAX_CLOUD_REVISION),
        operation: compactWhitespace(data.operation),
        snapshotAt: normalizeTimestamp(data.snapshotAt),
        snapshotBy: compactWhitespace(data.snapshotBy),
        restoredFromRevision: normalizeInteger(data.restoredFromRevision, 0, 0, MAX_CLOUD_REVISION) || null,
        risk: normalizeRisk(data)
      };
    });
  }

  function historyRevision(target) {
    const source = isObject(target) ? target : { revision: target };
    const revision = Number(source.revision);
    return Number.isInteger(revision) && revision >= 1 && revision <= MAX_CLOUD_REVISION
      ? revision
      : 0;
  }

  async function rollbackCloudRisk(riskId, target) {
    const context = await getDLegalCloudContext();
    const id = asString(riskId);
    const revision = historyRevision(target);
    if (!context || !id || !revision || typeof context.db.runTransaction !== "function") {
      throw persistenceError("Không thể khôi phục phiên bản rủi ro này.");
    }

    const riskRef = dedicatedRiskRef(context, id);
    const targetRef = riskRef.collection(CLOUD_SNAPSHOT_SUBCOLLECTION)
      .doc(isObject(target) && asString(target.snapshotId) || snapshotDocumentId(revision));
    return context.db.runTransaction(async function rollbackRiskTransaction(transaction) {
      const currentSnapshot = await transaction.get(riskRef);
      const targetSnapshot = await transaction.get(targetRef);
      if (!currentSnapshot || !currentSnapshot.exists || !targetSnapshot || !targetSnapshot.exists) {
        throw persistenceError("Không tìm thấy phiên bản rủi ro cần khôi phục.");
      }

      const currentData = currentSnapshot.data() || {};
      const targetData = targetSnapshot.data() || {};
      if (targetData.id !== id || Number(targetData.revision) !== revision) {
        throw persistenceError("Phiên bản khôi phục không khớp với rủi ro đã chọn.");
      }

      const currentRisk = normalizeRisk(currentData);
      const nextRevision = currentRisk.revision + 1;
      if (nextRevision > MAX_CLOUD_REVISION) {
        throw persistenceError("Rủi ro đã đạt giới hạn lịch sử thay đổi.");
      }

      const restoredRisk = normalizeRisk(targetData);
      const document = cloudRiskDocument(context, restoredRisk, {
        existing: currentData,
        revision: nextRevision
      });
      const nextSnapshotRef = riskRef.collection(CLOUD_SNAPSHOT_SUBCOLLECTION)
        .doc(snapshotDocumentId(nextRevision));
      transaction.set(riskRef, document);
      transaction.set(nextSnapshotRef, cloudSnapshotDocument(context, document, "rollback", revision));
      return persistedCloudRisk(restoredRisk, {
        existing: currentData,
        uid: context.uid,
        revision: nextRevision
      });
    });
  }

  function createRiskStore(options) {
    const config = isObject(options) ? options : {};
    const storageKey = compactWhitespace(config.storageKey) || DEFAULT_STORAGE_KEY;
    const mode = ["auto", "local", "cloud", "none"].includes(config.persistence)
      ? config.persistence
      : "auto";
    const useLocal = mode === "auto" || mode === "local" || mode === "cloud";
    const useCloud = mode === "auto" || mode === "cloud";
    let cloudQueue = Promise.resolve();

    function enqueueCloudSync(payload) {
      const task = cloudQueue
        .catch(function continueAfterCloudFailure() {
          return null;
        })
        .then(function syncQueuedRisk() {
          return writeCloudRisk(payload);
        });
      // Keep the queue usable after a failed offline write, while returning the
      // original task to callers that must surface the persistence failure.
      cloudQueue = task.catch(function retainQueueAvailability() {
        return null;
      });
      return task;
    }

    return {
      storageKey: storageKey,
      readLocal: function readLocal() {
        return useLocal ? readLocalRisks(storageKey) : [];
      },
      writeLocal: function writeLocal(risks) {
        return useLocal ? writeLocalRisks(storageKey, risks) : true;
      },
      loadCloud: function loadCloud() {
        return useCloud ? loadCloudRisks() : Promise.resolve(null);
      },
      getHistory: function getHistory(riskId, options) {
        return useCloud ? loadCloudRiskHistory(riskId, options) : Promise.resolve([]);
      },
      rollback: function rollback(riskId, target) {
        if (!useCloud) {
          return Promise.reject(persistenceError("Khôi phục phiên bản cần đồng bộ Firebase."));
        }
        return rollbackCloudRisk(riskId, target);
      },
      persist: async function persist(payload, risks) {
        const localSaved = useLocal ? writeLocalRisks(storageKey, risks) : false;
        if (!useCloud) {
          if (useLocal && !localSaved) {
            throw persistenceError("Không thể lưu sổ rủi ro trên thiết bị này.");
          }
          return payload.risk;
        }

        const cloudSaved = enqueueCloudSync(payload);
        if (!localSaved) {
          return cloudSaved;
        }
        return payload.risk;
      }
    };
  }

  function RiskRegisterController(container, options) {
    this.container = getContainer(container);
    if (!this.container) {
      throw new Error("Không tìm thấy vùng hiển thị ProjectRiskRegister.");
    }

    const suppliedOptions = isObject(options) ? options : {};
    this.options = Object.assign({
      variant: "register",
      risks: [],
      projects: [],
      steps: Array.isArray(global.STEPS_DATA) ? global.STEPS_DATA : [],
      projectId: "",
      compactLimit: 4,
      actor: "",
      persistence: "auto",
      storageKey: DEFAULT_STORAGE_KEY,
      loadPersisted: undefined,
      onCreate: null,
      onUpdate: null,
      onClose: null,
      onSelect: null,
      onViewRegister: null,
      onHydrated: null,
      onError: null
    }, suppliedOptions);

    this.destroyed = false;
    this.publicApi = null;
    this.hasExplicitRisks = Object.prototype.hasOwnProperty.call(suppliedOptions, "risks");
    this.shouldLoadPersisted = this.options.loadPersisted !== false &&
      (!this.hasExplicitRisks || this.options.loadPersisted === true);
    this.store = createRiskStore(this.options);
    this.projects = normalizeProjects(this.options.projects);
    this.steps = normalizeSteps(this.options.steps);
    this.state = {
      risks: this.hasExplicitRisks
        ? normalizeRiskList(this.options.risks)
        : this.store.readLocal(),
      scopeProjectId: asString(this.options.projectId),
      compactLimit: normalizeInteger(this.options.compactLimit, 4, 1, 20),
      filters: { query: "", status: "", category: "", score: "" },
      showForm: false,
      editingId: "",
      draftRisk: null,
      history: { riskId: "", entries: [], loading: false, error: "" },
      notice: null,
      busy: false
    };

    this.onClick = this.onClick.bind(this);
    this.onInput = this.onInput.bind(this);
    this.onChange = this.onChange.bind(this);
    this.onSubmit = this.onSubmit.bind(this);
    this.container.addEventListener("click", this.onClick);
    this.container.addEventListener("input", this.onInput);
    this.container.addEventListener("change", this.onChange);
    this.container.addEventListener("submit", this.onSubmit);
    this.render();
    this.ready = this.hydratePersistedRisks();
  }

  RiskRegisterController.prototype.getScopeLabel = function getScopeLabel() {
    if (!this.state.scopeProjectId) {
      return "Tất cả dự án";
    }
    const project = this.getProjectOptions().find(function findProject(item) {
      return item.id === this.state.scopeProjectId;
    }, this);
    return projectLabel(project, this.state.scopeProjectId);
  };

  RiskRegisterController.prototype.getProjectOptions = function getProjectOptions() {
    const seen = Object.create(null);
    const projects = this.projects.slice();
    projects.forEach(function markProject(project) {
      seen[project.id] = true;
    });
    this.state.risks.forEach(function addRiskProject(risk) {
      if (risk.projectId && !seen[risk.projectId]) {
        projects.push({ id: risk.projectId, name: "", raw: null });
        seen[risk.projectId] = true;
      }
    });
    return projects;
  };

  RiskRegisterController.prototype.getStepOptions = function getStepOptions(projectId, selectedStepId) {
    const project = this.getProjectOptions().find(function findProject(item) {
      return item.id === asString(projectId);
    });
    const projectSteps = project && project.raw && Array.isArray(project.raw.steps) ? project.raw.steps : [];
    const options = normalizeSteps(this.steps.concat(projectSteps));
    const selectedId = asString(selectedStepId);
    if (selectedId && !options.some(function hasStep(step) { return step.id === selectedId; })) {
      options.push({ id: selectedId, title: "", raw: null });
    }
    return options;
  };

  RiskRegisterController.prototype.getStepLabel = function getStepLabelForController(stepId) {
    return getStepLabel(this.steps, stepId) || "Chưa gắn bước";
  };

  RiskRegisterController.prototype.getVisibleRisks = function getVisibleRisks() {
    return filterRisks(this.state.risks, {
      projectId: this.state.scopeProjectId,
      query: this.state.filters.query,
      status: this.state.filters.status,
      category: this.state.filters.category,
      score: this.state.filters.score
    });
  };

  RiskRegisterController.prototype.getMatrixRisks = function getMatrixRisks() {
    return filterRisks(this.state.risks, {
      projectId: this.state.scopeProjectId,
      query: this.state.filters.query,
      status: this.state.filters.status,
      category: this.state.filters.category
    });
  };

  RiskRegisterController.prototype.getPublicApi = function getPublicApi() {
    if (this.publicApi) {
      return this.publicApi;
    }
    const controller = this;
    this.publicApi = Object.freeze({
      getRisks: function getRisks() {
        return controller.state.risks.slice();
      },
      ready: controller.ready,
      setRisks: function setRisks(risks) {
        return controller.setRisks(risks);
      },
      refresh: function refresh(options) {
        return controller.refresh(options);
      },
      reload: function reload() {
        return controller.refresh({ reload: true });
      },
      setProjectScope: function setProjectScope(projectId) {
        controller.setProjectScope(projectId);
      },
      create: function create(record) {
        return controller.create(record);
      },
      update: function update(id, patch) {
        return controller.update(id, patch);
      },
      close: function close(id, metadata) {
        return controller.close(id, metadata);
      },
      createDraftFromBottleneck: function createDraftFromBottleneck(bottleneck, options) {
        return controller.createDraftFromBottleneck(bottleneck, options);
      },
      openHistory: function openHistory(id, options) {
        return controller.openHistory(id, options);
      },
      getHistory: function getHistory(id, options) {
        return controller.getHistory(id, options);
      },
      rollback: function rollback(id, target) {
        return controller.rollback(id, target);
      },
      render: function render() {
        controller.render();
      },
      destroy: function destroy() {
        controller.destroy();
      }
    });
    return this.publicApi;
  };

  RiskRegisterController.prototype.setRisks = function setRisks(risks) {
    if (this.destroyed) {
      return [];
    }
    this.state.risks = normalizeRiskList(risks);
    this.render();
    return this.state.risks.slice();
  };

  /**
   * Updates caller-owned context without remounting or losing local UI state.
   * Pass reload: true only when a fresh cloud hydration is required.
   */
  RiskRegisterController.prototype.refresh = function refresh(options) {
    if (this.destroyed) {
      return Promise.resolve([]);
    }
    const config = isObject(options) ? options : {};
    if (Object.prototype.hasOwnProperty.call(config, "projects")) {
      this.projects = normalizeProjects(config.projects);
    }
    if (Object.prototype.hasOwnProperty.call(config, "steps")) {
      this.steps = normalizeSteps(config.steps);
    }
    if (Object.prototype.hasOwnProperty.call(config, "risks")) {
      this.state.risks = normalizeRiskList(config.risks);
    }
    if (Object.prototype.hasOwnProperty.call(config, "projectId")) {
      this.state.scopeProjectId = asString(config.projectId);
    }
    if (Object.prototype.hasOwnProperty.call(config, "actor")) {
      this.options.actor = compactWhitespace(config.actor);
    }
    this.render();
    return config.reload === true
      ? this.hydratePersistedRisks()
      : Promise.resolve(this.state.risks.slice());
  };

  RiskRegisterController.prototype.hydratePersistedRisks = async function hydratePersistedRisks() {
    if (!this.shouldLoadPersisted || this.destroyed) {
      return this.state.risks.slice();
    }

    const cloudRisks = await this.store.loadCloud();
    if (this.destroyed || !Array.isArray(cloudRisks)) {
      return this.state.risks.slice();
    }

    const mergedRisks = mergeRiskCollections(cloudRisks, this.state.risks);
    this.state.risks = mergedRisks;
    this.store.writeLocal(mergedRisks);
    this.render();
    if (typeof this.options.onHydrated === "function") {
      this.options.onHydrated({ risks: mergedRisks.slice(), controller: this.getPublicApi() });
    }
    return mergedRisks.slice();
  };

  RiskRegisterController.prototype.setProjectScope = function setProjectScope(projectId) {
    if (this.destroyed) {
      return;
    }
    this.state.scopeProjectId = asString(projectId);
    this.render();
  };

  RiskRegisterController.prototype.createDraftFromBottleneck = function createDraftFromBottleneckForController(bottleneck, options) {
    if (this.destroyed) {
      return null;
    }
    const config = Object.assign({}, isObject(options) ? options : {});
    if (!Array.isArray(config.steps)) {
      config.steps = this.steps;
    }
    if (!config.project && isObject(bottleneck)) {
      const projectId = asString(bottleneck.projectId || bottleneck.project_id);
      const project = this.projects.find(function findProject(item) { return item.id === projectId; });
      if (project && project.raw) {
        config.project = project.raw;
      }
    }
    const draft = createDraftFromBottleneck(bottleneck, config);
    this.state.editingId = "";
    this.state.draftRisk = draft;
    this.state.showForm = true;
    if (draft.projectId) {
      this.state.scopeProjectId = draft.projectId;
    }
    this.setNotice("", "");
    this.render();
    return draft;
  };

  RiskRegisterController.prototype.setNotice = function setNotice(type, text) {
    if (this.destroyed) {
      return;
    }
    this.state.notice = text ? { type: type, text: text } : null;
  };

  RiskRegisterController.prototype.openHistory = async function openHistory(id, options) {
    if (this.destroyed) {
      return [];
    }
    const risk = this.state.risks.find(function findRisk(item) { return item.id === id; });
    if (!risk) {
      return [];
    }
    this.state.history = { riskId: id, entries: [], loading: true, error: "" };
    this.render();
    try {
      const entries = await this.getHistory(id, options);
      if (!this.destroyed && this.state.history.riskId === id) {
        this.state.history = { riskId: id, entries: entries, loading: false, error: "" };
        this.render();
      }
      return entries;
    } catch (error) {
      const message = error && error.message ? error.message : "Không thể tải lịch sử thay đổi.";
      if (!this.destroyed && this.state.history.riskId === id) {
        this.state.history = { riskId: id, entries: [], loading: false, error: message };
        this.render();
      }
      return [];
    }
  };

  RiskRegisterController.prototype.emit = function emit(name, payload, nextRisks) {
    const hook = this.options[name];
    if (typeof hook === "function") {
      return Promise.resolve(hook(payload));
    }
    return this.store.persist(payload, nextRisks);
  };

  RiskRegisterController.prototype.commit = async function commit(type, risk, previousRisk) {
    if (this.destroyed) {
      throw persistenceError("Không thể lưu vì vùng quản trị rủi ro đã được hủy.");
    }
    const hookName = type === "create" ? "onCreate" : type === "update" ? "onUpdate" : "onClose";
    const requestedRisk = normalizeRisk(risk);
    const requestedPreviousRisk = previousRisk ? normalizeRisk(previousRisk) : null;
    const payload = {
      operation: type,
      risk: requestedRisk,
      previousRisk: requestedPreviousRisk,
      projectId: requestedRisk.projectId,
      controller: this.getPublicApi()
    };
    const nextRisks = type === "create"
      ? this.state.risks.concat([requestedRisk])
      : this.state.risks.map(function replaceRequestedRisk(item) {
        return item.id === requestedRisk.id ? requestedRisk : item;
      });

    this.state.busy = true;
    this.render();
    try {
      const persisted = await this.emit(hookName, payload, nextRisks);
      const nextRisk = requirePersistedRisk(persisted, type, requestedRisk);

      if (type === "create") {
        this.state.risks = this.state.risks.concat([nextRisk]);
      } else {
        this.state.risks = this.state.risks.map(function replaceRisk(item) {
          return item.id === requestedRisk.id ? nextRisk : item;
        });
      }
      this.setNotice("success", type === "create" ? "Đã ghi nhận rủi ro." : type === "close" ? "Đã đóng rủi ro." : "Đã cập nhật rủi ro.");
      this.state.showForm = false;
      this.state.editingId = "";
      this.state.draftRisk = null;
      this.dispatchChange(type, nextRisk, requestedPreviousRisk);
      return nextRisk;
    } catch (error) {
      const message = error && error.message
        ? error.message
        : "Không thể lưu thay đổi rủi ro. Vui lòng thử lại.";
      this.setNotice("error", message);
      if (typeof this.options.onError === "function") {
        this.options.onError(error, { type: type, risk: requestedRisk, previousRisk: requestedPreviousRisk });
      }
      throw error;
    } finally {
      this.state.busy = false;
      this.render();
    }
  };

  RiskRegisterController.prototype.dispatchChange = function dispatchChange(type, risk, previousRisk) {
    if (typeof CustomEvent !== "function") {
      return;
    }
    this.container.dispatchEvent(new CustomEvent("project-risk-register:change", {
      bubbles: true,
      detail: { type: type, risk: risk, previousRisk: previousRisk || null }
    }));
  };

  RiskRegisterController.prototype.create = function create(record) {
    if (this.destroyed) {
      return Promise.reject(persistenceError("Không thể tạo rủi ro vì vùng quản trị rủi ro đã được hủy."));
    }
    const result = createRisk(record, { actor: this.options.actor, projectId: this.state.scopeProjectId });
    if (!result.valid) {
      this.setNotice("error", result.errors.map(function getMessage(error) { return error.message; }).join(" "));
      this.render();
      return Promise.resolve(result);
    }
    if (hasDuplicateRiskCode(this.state.risks, result.value.code, "")) {
      const duplicate = {
        valid: false,
        errors: [{ field: "code", message: "Mã rủi ro đã tồn tại trong sổ đăng ký." }]
      };
      this.setNotice("error", duplicate.errors[0].message);
      this.render();
      return Promise.resolve(duplicate);
    }
    return this.commit("create", result.value, null).then(function complete(risk) {
      return { valid: true, errors: [], value: risk };
    });
  };

  RiskRegisterController.prototype.update = function update(id, patch) {
    if (this.destroyed) {
      return Promise.reject(persistenceError("Không thể cập nhật rủi ro vì vùng quản trị rủi ro đã được hủy."));
    }
    const current = this.state.risks.find(function findRisk(risk) {
      return risk.id === id;
    });
    if (!current) {
      const result = { valid: false, errors: [{ field: "id", message: "Không tìm thấy rủi ro để cập nhật." }] };
      this.setNotice("error", result.errors[0].message);
      this.render();
      return Promise.resolve(result);
    }
    const result = updateRisk(current, patch, { actor: this.options.actor });
    if (!result.valid) {
      this.setNotice("error", result.errors.map(function getMessage(error) { return error.message; }).join(" "));
      this.render();
      return Promise.resolve(result);
    }
    if (hasDuplicateRiskCode(this.state.risks, result.value.code, current.id)) {
      const duplicate = {
        valid: false,
        errors: [{ field: "code", message: "Mã rủi ro đã tồn tại trong sổ đăng ký." }]
      };
      this.setNotice("error", duplicate.errors[0].message);
      this.render();
      return Promise.resolve(duplicate);
    }
    return this.commit("update", result.value, current).then(function complete(risk) {
      return { valid: true, errors: [], value: risk };
    });
  };

  RiskRegisterController.prototype.close = function close(id, metadata) {
    if (this.destroyed) {
      return Promise.reject(persistenceError("Không thể đóng rủi ro vì vùng quản trị rủi ro đã được hủy."));
    }
    const current = this.state.risks.find(function findRisk(risk) {
      return risk.id === id;
    });
    if (!current) {
      const result = { valid: false, errors: [{ field: "id", message: "Không tìm thấy rủi ro để đóng." }] };
      this.setNotice("error", result.errors[0].message);
      this.render();
      return Promise.resolve(result);
    }
    const result = closeRisk(current, Object.assign({ actor: this.options.actor }, metadata || {}));
    return this.commit("close", result.value, current).then(function complete(risk) {
      return { valid: true, errors: [], value: risk };
    });
  };

  RiskRegisterController.prototype.getHistory = function getHistory(id, options) {
    if (this.destroyed) {
      return Promise.resolve([]);
    }
    const risk = this.state.risks.find(function findRisk(item) { return item.id === id; });
    return this.store.getHistory(id, options).then(function useCloudHistory(entries) {
      return Array.isArray(entries) && entries.length ? entries : risk ? localAuditHistory(risk, options) : [];
    });
  };

  RiskRegisterController.prototype.rollback = async function rollback(id, target) {
    if (this.destroyed) {
      throw persistenceError("Không thể khôi phục vì vùng quản trị rủi ro đã được hủy.");
    }
    const current = this.state.risks.find(function findRisk(risk) {
      return risk.id === id;
    });
    if (!current) {
      throw persistenceError("Không tìm thấy rủi ro để khôi phục.");
    }

    this.state.busy = true;
    this.render();
    try {
      const restored = requirePersistedRisk(await this.store.rollback(id, target), "update", current);
      this.state.risks = this.state.risks.map(function replaceRestoredRisk(risk) {
        return risk.id === id ? restored : risk;
      });
      this.store.writeLocal(this.state.risks);
      this.state.history = { riskId: "", entries: [], loading: false, error: "" };
      this.setNotice("success", "Đã khôi phục phiên bản rủi ro.");
      this.dispatchChange("rollback", restored, current);
      return restored;
    } catch (error) {
      this.setNotice("error", error && error.message
        ? error.message
        : "Không thể khôi phục phiên bản rủi ro.");
      if (typeof this.options.onError === "function") {
        this.options.onError(error, { type: "rollback", risk: current, previousRisk: current });
      }
      throw error;
    } finally {
      this.state.busy = false;
      this.render();
    }
  };

  RiskRegisterController.prototype.render = function render(renderOptions) {
    if (this.destroyed) {
      return;
    }
    if (this.options.variant === "compact") {
      this.container.innerHTML = renderCompactMarkup(this.state, this);
    } else {
      this.container.innerHTML = renderRegisterMarkup(this.state, this);
    }
    this.container.classList.add("prr-host");
    if (typeof this.container.toggleAttribute === "function") {
      this.container.toggleAttribute("aria-busy", this.state.busy);
    } else if (this.state.busy && typeof this.container.setAttribute === "function") {
      this.container.setAttribute("aria-busy", "");
    } else if (typeof this.container.removeAttribute === "function") {
      this.container.removeAttribute("aria-busy");
    }

    const options = isObject(renderOptions) ? renderOptions : {};
    if (options.focusFilter && typeof this.container.querySelector === "function") {
      const field = this.container.querySelector("[data-prr-filter=\"" + options.focusFilter + "\"]");
      if (field && typeof field.focus === "function") {
        field.focus();
        if (
          typeof field.setSelectionRange === "function" &&
          Number.isInteger(options.selectionStart) &&
          Number.isInteger(options.selectionEnd)
        ) {
          field.setSelectionRange(options.selectionStart, options.selectionEnd);
        }
      }
    }
  };

  RiskRegisterController.prototype.destroy = function destroy() {
    if (this.destroyed) {
      return;
    }

    const ownsContainer = this.container[CONTROLLER_KEY] === this;
    this.destroyed = true;
    this.container.removeEventListener("click", this.onClick);
    this.container.removeEventListener("input", this.onInput);
    this.container.removeEventListener("change", this.onChange);
    this.container.removeEventListener("submit", this.onSubmit);

    // A stale API can be destroyed after a newer controller has remounted.
    // In that case, leave the current UI and its host marker untouched.
    if (!ownsContainer) {
      return;
    }

    this.container.innerHTML = "";
    this.container.classList.remove("prr-host");
    try {
      delete this.container[CONTROLLER_KEY];
    } catch (error) {
      this.container[CONTROLLER_KEY] = null;
    }
  };

  RiskRegisterController.prototype.onClick = async function onClick(event) {
    if (this.destroyed || !event || !event.target || typeof event.target.closest !== "function") {
      return;
    }
    const actionTarget = event.target.closest("[data-prr-action]");
    const matrixTarget = event.target.closest("[data-prr-filter-score]");
    if (matrixTarget) {
      const score = Number(matrixTarget.getAttribute("data-prr-filter-score"));
      const matchingRisks = this.getMatrixRisks().filter(function matchesScore(risk) {
        return risk.score === score;
      });
      if (!matchingRisks.length) {
        return;
      }
      const wasSelected = this.state.filters.score === String(score);
      this.state.filters.score = wasSelected ? "" : String(score);
      this.render();
      if (!wasSelected && typeof this.options.onSelect === "function") {
        this.options.onSelect({
          risk: matchingRisks.length === 1 ? matchingRisks[0] : null,
          risks: matchingRisks,
          score: score,
          controller: this.getPublicApi()
        });
      }
      return;
    }
    if (!actionTarget || this.state.busy) {
      return;
    }

    const action = actionTarget.getAttribute("data-prr-action");
    const riskId = actionTarget.getAttribute("data-risk-id");
    if (action === "open-form") {
      this.state.showForm = true;
      this.state.editingId = "";
      this.state.draftRisk = null;
      this.setNotice("", "");
      this.render();
      return;
    }
    if (action === "cancel-form") {
      this.state.showForm = false;
      this.state.editingId = "";
      this.state.draftRisk = null;
      this.render();
      return;
    }
    if (action === "clear-filters") {
      this.state.filters = { query: "", status: "", category: "", score: "" };
      this.render();
      return;
    }
    if (action === "clear-score-filter") {
      this.state.filters.score = "";
      this.render();
      return;
    }
    if (action === "edit") {
      this.state.showForm = true;
      this.state.editingId = riskId;
      this.state.draftRisk = null;
      this.render();
      return;
    }
    if (action === "select") {
      const selected = this.state.risks.find(function findRisk(risk) { return risk.id === riskId; });
      if (selected && typeof this.options.onSelect === "function") {
        this.options.onSelect({ risk: selected, controller: this.getPublicApi() });
      }
      return;
    }
    if (action === "view-register") {
      if (typeof this.options.onViewRegister === "function") {
        this.options.onViewRegister({ controller: this.getPublicApi(), projectId: this.state.scopeProjectId });
      }
      return;
    }
    if (action === "history") {
      await this.openHistory(riskId);
      return;
    }
    if (action === "close-history") {
      this.state.history = { riskId: "", entries: [], loading: false, error: "" };
      this.render();
      return;
    }
    if (action === "rollback") {
      const revision = Number(actionTarget.getAttribute("data-revision"));
      const snapshotId = asString(actionTarget.getAttribute("data-snapshot-id"));
      if (!Number.isInteger(revision) || revision < 1) {
        return;
      }
      if (typeof global.confirm === "function" && !global.confirm("Khôi phục phiên bản " + revision + " của rủi ro này?")) {
        return;
      }
      try {
        await this.rollback(riskId, { revision: revision, snapshotId: snapshotId });
      } catch (error) {
        // rollback() renders a safe error notice for persistence failures.
      }
      return;
    }
    if (action === "close") {
      const selected = this.state.risks.find(function findRisk(risk) { return risk.id === riskId; });
      if (!selected) {
        return;
      }
      const message = "Đóng rủi ro \"" + selected.title + "\"?";
      if (typeof global.confirm === "function" && !global.confirm(message)) {
        return;
      }
      try {
        await this.close(riskId);
      } catch (error) {
        // The render path already exposes a safe error message through the notice.
      }
    }
  };

  RiskRegisterController.prototype.onInput = function onInput(event) {
    if (
      this.destroyed ||
      !event ||
      !event.target ||
      typeof event.target.getAttribute !== "function" ||
      event.target.getAttribute("data-prr-filter") !== "query"
    ) {
      return;
    }
    const value = asString(event.target.value);
    if (value === this.state.filters.query) {
      return;
    }
    const selectionStart = Number.isInteger(event.target.selectionStart)
      ? event.target.selectionStart
      : undefined;
    const selectionEnd = Number.isInteger(event.target.selectionEnd)
      ? event.target.selectionEnd
      : selectionStart;
    this.state.filters.query = value;
    this.render({
      focusFilter: "query",
      selectionStart: selectionStart,
      selectionEnd: selectionEnd
    });
  };

  RiskRegisterController.prototype.onChange = async function onChange(event) {
    if (
      this.destroyed ||
      !event ||
      !event.target ||
      typeof event.target.getAttribute !== "function"
    ) {
      return;
    }
    const statusRiskId = event.target.getAttribute("data-prr-status-id");
    if (statusRiskId) {
      if (this.state.busy) {
        return;
      }
      const status = asString(event.target.value);
      const current = this.state.risks.find(function findRisk(risk) {
        return risk.id === statusRiskId;
      });
      if (!current || current.status === status) {
        return;
      }
      try {
        await this.update(statusRiskId, { status: status });
      } catch (error) {
        // commit() renders persistence errors in the module itself.
      }
      return;
    }
    const filter = event.target.getAttribute("data-prr-filter");
    if (!filter) {
      return;
    }
    const value = asString(event.target.value);
    if (filter === "projectId") {
      this.state.scopeProjectId = value;
    } else {
      this.state.filters[filter] = value;
    }
    this.render();
  };

  RiskRegisterController.prototype.onSubmit = async function onSubmit(event) {
    if (this.destroyed || !event || !event.target || typeof event.target.closest !== "function") {
      return;
    }
    const form = event.target.closest("[data-prr-form=\"risk\"]");
    if (!form || this.state.busy) {
      return;
    }
    event.preventDefault();
    const values = new FormData(form);
    const record = {
      code: values.get("code"),
      projectId: values.get("projectId"),
      stepId: values.get("stepId"),
      category: values.get("category"),
      title: values.get("title"),
      description: values.get("description"),
      cause: values.get("cause"),
      likelihood: values.get("likelihood"),
      impact: values.get("impact"),
      scheduleImpactWorkingDays: values.get("scheduleImpactWorkingDays"),
      milestone: values.get("milestone"),
      owner: values.get("owner"),
      detectedDate: values.get("detectedDate"),
      dueDate: values.get("dueDate"),
      mitigation: values.get("mitigation"),
      status: values.get("status"),
      legalBasis: parseBasisInput(values.get("legalBasisText")),
      sourceLinks: parseEvidenceInput(values.get("sourceText"))
    };

    try {
      if (this.state.editingId) {
        await this.update(this.state.editingId, record);
      } else {
        await this.create(record);
      }
    } catch (error) {
      // commit() has already rendered an accessible error notice.
    }
  };

  function mount(container, options) {
    const target = getContainer(container);
    if (!target) {
      throw new Error("Không tìm thấy vùng hiển thị ProjectRiskRegister.");
    }
    const previous = target[CONTROLLER_KEY];
    if (previous && typeof previous.destroy === "function") {
      previous.destroy();
    }
    const controller = new RiskRegisterController(target, options);
    target[CONTROLLER_KEY] = controller;
    return controller.getPublicApi();
  }

  /**
   * Refreshes an existing host in place. It creates a controller only when
   * needed, so application code can use one integration path for rerenders.
   */
  function refresh(container, options) {
    const target = getContainer(container);
    if (!target) {
      throw new Error("Không tìm thấy vùng hiển thị ProjectRiskRegister.");
    }
    const controller = target[CONTROLLER_KEY];
    if (!controller || typeof controller.getPublicApi !== "function") {
      return mount(target, options);
    }
    controller.refresh(options);
    return controller.getPublicApi();
  }

  function renderCompact(container, options) {
    return mount(container, Object.assign({}, options || {}, { variant: "compact" }));
  }

  function renderRegister(container, options) {
    return mount(container, Object.assign({}, options || {}, { variant: "register" }));
  }

  function mountInternalData(container, options) {
    return renderRegister(container, options);
  }

  const api = Object.freeze({
    VERSION: VERSION,
    CATEGORIES: CATEGORIES,
    STATUSES: STATUSES,
    RISK_LEVELS: RISK_LEVELS,
    DEFAULT_STORAGE_KEY: DEFAULT_STORAGE_KEY,
    normalizeRisk: normalizeRisk,
    validateRisk: validateRisk,
    createRisk: createRisk,
    updateRisk: updateRisk,
    closeRisk: closeRisk,
    calculateScore: calculateScore,
    getRiskLevel: getRiskLevel,
    buildRiskMatrix: buildRiskMatrix,
    summarizeRisks: summarizeRisks,
    filterRisks: filterRisks,
    mergeRiskCollections: mergeRiskCollections,
    createDraftFromBottleneck: createDraftFromBottleneck,
    mount: mount,
    refresh: refresh,
    mountInternalData: mountInternalData,
    renderCompact: renderCompact,
    renderRegister: renderRegister
  });

  global.ProjectRiskRegister = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof window !== "undefined" ? window : globalThis);
