"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("assets/js/i18n.js", "utf8");
const storage = new Map();
const window = {
  localStorage: {
    getItem: key => storage.get(key) || null,
    setItem: (key, value) => storage.set(key, String(value)),
  },
  Intl,
  Date,
};
vm.runInNewContext(source, { window }, { filename: "assets/js/i18n.js" });

const i18n = window.DLegalI18n;
assert.equal(typeof i18n?.t, "function");
assert.equal(typeof i18n?.setLocale, "function");
assert.equal(typeof i18n?.getLocale, "function");
assert.equal(i18n.getLocale(), "vi");

const referenceKeys = Object.keys(i18n.__catalog.vi).sort();
for (const locale of ["en", "zh-CN"]) {
  assert.deepEqual(Object.keys(i18n.__catalog[locale]).sort(), referenceKeys, `${locale} thiếu hoặc thừa key i18n.`);
}

i18n.setLocale("en");
assert.equal(i18n.getLocale(), "en");
assert.equal(storage.get("dlegal:locale"), "en");
assert.equal(i18n.t("workflow.confirmCheckIn", { revision: "R2" }), "Confirm check-in R2");
i18n.setLocale("zh-CN");
assert.equal(i18n.t("auth.login"), "登录");
assert.equal(i18n.setLocale("unsupported"), "vi");
assert.equal(i18n.t("role.moderator"), "Kiểm duyệt viên");

for (const file of ["app.html", "index.html", "auth-action.html", "admin-users.html"]) {
  const html = fs.readFileSync(file, "utf8");
  assert.match(html, /data-language-switcher/, `${file} phải có bộ chọn ngôn ngữ.`);
  assert.match(html, /assets\/js\/i18n[.]js/, `${file} phải tải DLegalI18n.`);
}

console.log("I18n contract tests passed.");
