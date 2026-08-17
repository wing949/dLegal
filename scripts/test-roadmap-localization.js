"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function loadRoadmapSteps() {
  const sandbox = {};
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync("assets/js/data/roadmap-steps.js", "utf8"), sandbox, {
    filename: "assets/js/data/roadmap-steps.js",
  });
  vm.runInContext("globalThis.__steps = STEPS_DATA", sandbox);
  return sandbox.__steps;
}

function loadTrackerWorkItems() {
  const source = fs.readFileSync("assets/js/tracker.js", "utf8");
  const match = source.match(/const STEP_DOCUMENTS = ([\s\S]*?);\r?\n\r?\nconst TRACKER_STEP_IDS/);
  assert.ok(match, "Không đọc được danh sách đầu việc chuẩn.");
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(`globalThis.__items = ${match[1]}`, sandbox, { filename: "assets/js/tracker.js" });
  return sandbox.__items;
}

function collectRoadmapSources(steps) {
  const sources = new Set();
  const add = value => {
    const text = String(value || "").trim();
    if (text) sources.add(text);
  };
  const visit = items => (items || []).forEach(item => {
    add(item.text);
    add(item.law_basis);
    visit(item.children);
  });
  steps.forEach(step => {
    add(step.title);
    visit(step.items);
  });
  return sources;
}

function collectTrackerSources(stepDocuments) {
  const sources = new Set();
  const add = value => {
    const text = String(value || "").trim();
    if (text) sources.add(text);
  };
  Object.values(stepDocuments).flat().forEach(item => {
    add(item.text);
    add(item.templateRef);
    add(item.legalRef);
    add(item.note);
    (item.templateFiles || []).forEach(file => add(file.label));
  });
  return sources;
}

const storage = new Map();
const window = {
  localStorage: {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, String(value)),
  },
  Intl,
  Date,
};
vm.runInNewContext(fs.readFileSync("assets/js/i18n.js", "utf8"), { window }, { filename: "assets/js/i18n.js" });
vm.runInNewContext(fs.readFileSync("assets/js/i18n-app-catalog.js", "utf8"), { window }, { filename: "assets/js/i18n-app-catalog.js" });
vm.runInNewContext(fs.readFileSync("assets/js/i18n-roadmap-catalog.js", "utf8"), { window }, { filename: "assets/js/i18n-roadmap-catalog.js" });

const i18n = window.DLegalI18n;
const sources = new Set([
  ...collectRoadmapSources(loadRoadmapSteps()),
  ...collectTrackerSources(loadTrackerWorkItems()),
]);

assert.ok(sources.size >= 300, "Bộ kiểm thử phải bao phủ toàn bộ nội dung chuẩn của roadmap và đầu việc.");
for (const locale of ["en", "zh-CN"]) {
  i18n.setLocale(locale);
  for (const source of sources) {
    const translated = i18n.translateText(source);
    assert.ok(translated, `${locale} thiếu bản dịch: ${source}`);
    assert.notEqual(translated, source, `${locale} chưa đổi sang ngôn ngữ đích: ${source}`);
    if (locale === "en") {
      const withoutVietnameseDocumentCodes = translated.replaceAll("NĐ", "").replaceAll("TT", "");
      assert.doesNotMatch(withoutVietnameseDocumentCodes, /[À-ỹĐđ]/, `en còn nội dung tiếng Việt: ${source}`);
    } else {
      assert.match(translated, /[\u3400-\u9FFF]/, `zh-CN thiếu nội dung tiếng Trung: ${source}`);
    }
  }
}

i18n.setLocale("en");
assert.equal(i18n.translateText("Rà soát địa điểm, hiện trạng hạ tầng, quy hoạch và pháp lý khu đất"), "Review the site, infrastructure conditions, planning and land legal status");
assert.equal(i18n.translateText("IRC (Chấp thuận chủ trương đầu tư)"), "IRC (Investment policy approval)");
i18n.setLocale("zh-CN");
assert.equal(i18n.translateText("Quy hoạch chi tiết 1/500 hoặc quy hoạch tổng mặt bằng"), "1/500详细规划或总平面规划");
assert.equal(i18n.translateText("Hồ sơ quản lý chất lượng công trình"), "工程质量管理文件");
i18n.setLocale("en");
assert.equal(
  i18n.translateText("NĐ 217/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15"),
  "Decree 217/2026/NĐ-CP; Construction Law 135/2025/QH15",
  "Căn cứ tóm tắt sinh từ các đầu việc cũng phải dùng ngôn ngữ đích.",
);
assert.equal(i18n.t("roadmap.flow.current"), "In progress");

console.log(`Roadmap localization contract passed for ${sources.size} standard strings.`);
