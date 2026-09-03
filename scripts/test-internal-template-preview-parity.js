"use strict";

const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const vm = require("node:vm");
const { INTERNAL_TEMPLATE_FILES, INTERNAL_TEMPLATE_STAGE_ORDER } = require("../assets/js/internal-data.js");

const librarySource = fs.readFileSync("assets/js/library.js", "utf8");
const internalDataSource = fs.readFileSync("assets/js/internal-data.js", "utf8");
const vercelConfig = JSON.parse(fs.readFileSync("vercel.json", "utf8"));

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

assert.equal(
  INTERNAL_TEMPLATE_FILES.length,
  34,
  "Thư viện phải giữ đủ 34 biểu mẫu chuẩn để kiểm tra parity xem/tải."
);

assert.ok(
  vercelConfig.rewrites?.some(rewrite => (
    rewrite.source === "/_document-preview/:version/Tai_lieu_phap_ly_du_an/:path*"
    && rewrite.destination === "/Tai_lieu_phap_ly_du_an/:path*"
  )),
  "Vercel phải ánh xạ đường dẫn xem có phiên bản về đúng thư mục DOCX nguồn."
);

INTERNAL_TEMPLATE_FILES.forEach((template, index) => {
  const sourceHash = crypto
    .createHash("sha256")
    .update(fs.readFileSync(template.path))
    .digest("hex");
  assert.equal(
    template.contentVersion,
    sourceHash,
    `${template.code}: phiên bản nội dung phải là SHA-256 của đúng tệp DOCX nguồn.`
  );

  context.openInternalTemplate(index);
  const frameHtml = elements.viewerFrameWrap.innerHTML;
  const sourceMatch = frameHtml.match(/<iframe[^>]+src="([^"]+)"/);
  assert.ok(sourceMatch, `${template.code} phải mở bằng iframe của Office Viewer trên Production.`);

  const viewerUrl = new URL(sourceMatch[1]);
  assert.equal(viewerUrl.origin, "https://view.officeapps.live.com");
  assert.equal(viewerUrl.pathname, "/op/embed.aspx");
  const officeSourceUrl = new URL(viewerUrl.searchParams.get("src"));
  const expectedDownloadUrl = new URL(template.path, "https://legal.dacvn.top/");
  assert.equal(officeSourceUrl.origin, expectedDownloadUrl.origin);
  assert.equal(
    decodeURI(officeSourceUrl.pathname),
    `/_document-preview/${sourceHash}${decodeURI(expectedDownloadUrl.pathname)}`,
    `${template.code}: URL xem phải mang SHA-256 trong đường dẫn để Office Viewer không dùng bản cache cũ.`
  );
  assert.equal(officeSourceUrl.search, "", `${template.code}: URL xem không được chỉ dựa vào query để phá cache.`);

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
