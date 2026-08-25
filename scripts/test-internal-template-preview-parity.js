"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const { INTERNAL_TEMPLATE_FILES, INTERNAL_TEMPLATE_STAGE_ORDER } = require("../assets/js/internal-data.js");

const librarySource = fs.readFileSync("assets/js/library.js", "utf8");
const internalDataSource = fs.readFileSync("assets/js/internal-data.js", "utf8");

function sliceBetween(source, startMarker, endMarker) {
  const start = source.indexOf(startMarker);
  const end = source.indexOf(endMarker, start);
  assert.ok(start >= 0 && end > start, `Không tìm thấy đoạn mã từ ${startMarker} đến ${endMarker}.`);
  return source.slice(start, end);
}

const viewerRuntime = [
  sliceBetween(librarySource, "function getFileExtension(path)", "function inferDocIssuer(doc)"),
  sliceBetween(librarySource, "function renderViewerFrame(doc, file, fileIndex, pageNumber = null)", "async function loadDocxViewer(encodedPath, label)")
].join("\n");

const templateRuntime = sliceBetween(
  internalDataSource,
  "function getAllInternalTemplates()",
  "const INTERNAL_ORGANIZATION_TYPES"
);

function element(value = "") {
  return { value, innerHTML: "", innerText: "", style: {} };
}

const elements = {
  internalSearchInput: element(""),
  internalStageFilter: element("all"),
  internalGroupFilter: element("all"),
  internalTemplateGrid: element(),
  internalTemplateCount: element(),
  viewerDocTitle: element(),
  viewerDocSubtitle: element(),
  viewerFileTabs: element(),
  viewerFrameWrap: element(),
  viewerHeaderActions: element(),
  docViewerModal: element()
};

let localDocxRenderCount = 0;
const context = {
  URL,
  Number,
  encodeURI,
  encodeURIComponent,
  INTERNAL_TEMPLATE_FILES,
  INTERNAL_TEMPLATE_STAGE_ORDER,
  document: {
    getElementById(id) {
      return elements[id] || null;
    }
  },
  window: {
    location: {
      origin: "https://legal.dacvn.top",
      protocol: "https:",
      hostname: "legal.dacvn.top"
    }
  },
  escapeHtml(value) {
    return String(value ?? "");
  },
  getUploadedInternalTemplates() {
    return [];
  },
  setTimeout() {
    localDocxRenderCount += 1;
  }
};

vm.runInNewContext(`${viewerRuntime}\n${templateRuntime}`, context, {
  filename: "internal-template-preview-parity-runtime.js"
});

context.renderInternalTemplates();
const downloadPaths = [...elements.internalTemplateGrid.innerHTML.matchAll(
  /<a class="law-open-btn" href="([^"]+)" download/g
)].map(match => decodeURI(match[1]));

assert.deepEqual(
  downloadPaths.sort(),
  INTERNAL_TEMPLATE_FILES.map(template => template.path).sort(),
  "Danh mục phải tạo đúng một liên kết tải cho từng tệp DOCX nguồn."
);

INTERNAL_TEMPLATE_FILES.forEach((template, index) => {
  context.openInternalTemplate(index);
  const frameHtml = elements.viewerFrameWrap.innerHTML;
  const sourceMatch = frameHtml.match(/<iframe[^>]+src="([^"]+)"/);
  assert.ok(sourceMatch, `${template.code} phải mở bằng iframe của Office Viewer trên Production.`);

  const viewerUrl = new URL(sourceMatch[1]);
  assert.equal(viewerUrl.origin, "https://view.officeapps.live.com");
  assert.equal(viewerUrl.pathname, "/op/embed.aspx");
  assert.equal(
    viewerUrl.searchParams.get("src"),
    new URL(template.path, "https://legal.dacvn.top/").href,
    `${template.code}: bản xem online và bản tải xuống phải dùng cùng một tệp DOCX.`
  );

  const modalDownloadMatch = elements.viewerHeaderActions.innerHTML.match(/href="([^"]+)" download/);
  assert.ok(modalDownloadMatch, `${template.code}: cửa sổ xem phải giữ nút tải DOCX nguồn.`);
  assert.equal(
    decodeURI(modalDownloadMatch[1]),
    `/${template.path}`,
    `${template.code}: nút tải trong cửa sổ xem phải trỏ về đúng tệp đang hiển thị.`
  );
});

assert.equal(
  localDocxRenderCount,
  0,
  "Production không được chuyển DOCX sang HTML bằng Mammoth vì sẽ làm sai bố cục tệp tải xuống."
);

context.window.location = {
  origin: "http://localhost:3000",
  protocol: "http:",
  hostname: "localhost"
};
context.openInternalTemplate(0);
assert.match(
  elements.viewerFrameWrap.innerHTML,
  /class="docx-viewer-container"/,
  "Localhost phải giữ trình xem DOCX nội bộ để không phụ thuộc Office Viewer công khai."
);
assert.equal(localDocxRenderCount, 1, "Localhost phải gọi đúng một lần trình chuyển DOCX nội bộ.");

console.log(`Internal template preview/download parity checks passed: ${INTERNAL_TEMPLATE_FILES.length} templates.`);
