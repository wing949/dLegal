const fs = require('node:fs');
const path = require('node:path');
const AdmZip = require('adm-zip');

const SIGNATURE_DOCUMENTS = Object.freeze({
    en: 'FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_EN.docx',
    zh: 'FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_CN.docx'
});

const SIGNATURE_PROCEDURE_IDS = Object.freeze(['CP1', 'CP2', 'CP3', 'CP4', 'CP5', 'CP6', 'CP7', 'CP8']);

const SIGNATURE_STAGE_MATCHERS = Object.freeze([
    { id: 'CP1', pattern: /giay to phap ly cua chu dau tu/iu },
    { id: 'CP2', pattern: /quy hoach 1\s*\/\s*500/iu },
    { id: 'CP3', pattern: /dau noi ha tang/iu },
    { id: 'CP4', pattern: /moi truong dtm/iu },
    { id: 'CP5', pattern: /tham dinh bcnckt/iu },
    { id: 'CP7', pattern: /tham dinh pccc/iu },
    { id: 'CP8', pattern: /giay phep xd|khoi cong xd/iu },
    { id: 'CP6', pattern: /thiet ke sau phe duyet/iu },
    // Các nhóm sau bảng CP1–CP8 không thuộc checklist ký, đóng dấu của thủ tục.
    // Đánh dấu riêng để không bị giữ lại sau hàng CP8 khi người dùng lọc tài liệu.
    { id: 'OTHER', pattern: /nghiem thu|so hong tai san/iu }
]);

function normalizeLocale(locale) {
    return String(locale || '').trim().toLowerCase().startsWith('zh') ? 'zh' : 'en';
}

function normalizeText(value) {
    return String(value || '')
        .replace(/<[^>]+>/gu, ' ')
        .replace(/&amp;/giu, '&')
        .replace(/&lt;/giu, '<')
        .replace(/&gt;/giu, '>')
        .replace(/&quot;/giu, '"')
        .replace(/&apos;/giu, "'")
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/gu, '')
        .replace(/đ/giu, 'd')
        .replace(/\s+/gu, ' ')
        .trim()
        .toLowerCase();
}

function normalizeSignatureProcedureIds(procedureIds) {
    const rawValues = Array.isArray(procedureIds)
        ? procedureIds
        : String(procedureIds || '').split(',');
    const requested = new Set(rawValues.map(value => String(value || '').trim().toUpperCase()));
    return SIGNATURE_PROCEDURE_IDS.filter(id => requested.has(id));
}

function getSignatureDocumentFileName(locale, procedureIds) {
    const normalizedLocale = normalizeLocale(locale);
    const selected = normalizeSignatureProcedureIds(procedureIds);
    const baseName = SIGNATURE_DOCUMENTS[normalizedLocale].replace(/\.docx$/iu, '');
    return `${baseName}_${selected.length ? selected.join('-') : 'NONE'}.docx`;
}

function getSignatureDocumentPath(locale) {
    return path.join(
        process.cwd(),
        'assets',
        'downloads',
        SIGNATURE_DOCUMENTS[normalizeLocale(locale)]
    );
}

function getStageProcedureId(rowXml) {
    const rowText = normalizeText(rowXml);
    return SIGNATURE_STAGE_MATCHERS.find(entry => entry.pattern.test(rowText))?.id || null;
}

function filterSignatureTable(tableXml, selectedProcedureIds) {
    const selected = new Set(normalizeSignatureProcedureIds(selectedProcedureIds));
    const rows = [...tableXml.matchAll(/<w:tr\b[\s\S]*?<\/w:tr>/gu)];
    if (!rows.length) return tableXml;

    let activeProcedureId = null;
    const retainedRows = rows
        .map((match, index) => {
            const rowXml = match[0];
            const stageProcedureId = getStageProcedureId(rowXml);
            if (stageProcedureId) activeProcedureId = stageProcedureId;
            const shouldKeep = index === 0 || (activeProcedureId && selected.has(activeProcedureId));
            return shouldKeep ? rowXml : '';
        })
        .join('');
    const firstRow = rows[0];
    const lastRow = rows.at(-1);
    return `${tableXml.slice(0, firstRow.index)}${retainedRows}${tableXml.slice(lastRow.index + lastRow[0].length)}`;
}

function filterSignatureDocumentXml(documentXml, selectedProcedureIds) {
    const tables = [...documentXml.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>/gu)];
    const signatureTable = tables.find(match => /danh muc ho so|ky\s*&amp;\s*dong dau|ky\s*&\s*dong dau/iu.test(normalizeText(match[0])));
    if (!signatureTable) {
        throw new Error('Không tìm thấy bảng hồ sơ cần ký, đóng dấu trong tệp Word nguồn.');
    }
    const filteredTable = filterSignatureTable(signatureTable[0], selectedProcedureIds);
    return `${documentXml.slice(0, signatureTable.index)}${filteredTable}${documentXml.slice(signatureTable.index + signatureTable[0].length)}`;
}

function createFilteredSignatureDocument({ locale = 'en', procedureIds = SIGNATURE_PROCEDURE_IDS } = {}) {
    const sourcePath = getSignatureDocumentPath(locale);
    const source = fs.readFileSync(sourcePath);
    const zip = new AdmZip(source);
    const documentXml = zip.readAsText('word/document.xml');
    const filteredDocumentXml = filterSignatureDocumentXml(documentXml, procedureIds);
    zip.updateFile('word/document.xml', Buffer.from(filteredDocumentXml, 'utf8'));
    return zip.toBuffer();
}

function getRequestProcedureIds(query = {}) {
    if (!Object.prototype.hasOwnProperty.call(query, 'procedures')) return SIGNATURE_PROCEDURE_IDS;
    return normalizeSignatureProcedureIds(query.procedures);
}

function isDownloadRequest(query = {}) {
    return String(query.download || '').trim() === '1';
}

function setResponseStatus(response, statusCode) {
    if (typeof response.status === 'function') response.status(statusCode);
    else response.statusCode = statusCode;
}

function sendJson(response, statusCode, body) {
    setResponseStatus(response, statusCode);
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.end(JSON.stringify(body));
}

function handler(request, response) {
    response.setHeader('Cache-Control', 'no-store, max-age=0');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    if (request.method !== 'GET') {
        response.setHeader('Allow', 'GET');
        sendJson(response, 405, { error: 'method_not_allowed' });
        return;
    }

    try {
        const locale = normalizeLocale(request.query?.locale);
        const procedureIds = getRequestProcedureIds(request.query || {});
        const file = createFilteredSignatureDocument({ locale, procedureIds });
        response.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
        const disposition = isDownloadRequest(request.query) ? 'attachment' : 'inline';
        response.setHeader('Content-Disposition', `${disposition}; filename="${getSignatureDocumentFileName(locale, procedureIds)}"`);
        response.setHeader('Content-Length', String(file.length));
        setResponseStatus(response, 200);
        response.end(file);
    } catch (error) {
        sendJson(response, 500, { error: 'signature_document_unavailable' });
    }
}

module.exports = {
    SIGNATURE_PROCEDURE_IDS,
    createFilteredSignatureDocument,
    filterSignatureDocumentXml,
    getSignatureDocumentFileName,
    getSignatureDocumentPath,
    handler,
    normalizeLocale,
    normalizeSignatureProcedureIds
};
