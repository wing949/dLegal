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

function decodeWordText(value) {
    return String(value || '')
        .replace(/&lt;/gu, '<')
        .replace(/&gt;/gu, '>')
        .replace(/&quot;/gu, '"')
        .replace(/&apos;/gu, '\'')
        .replace(/&amp;/gu, '&');
}

function encodeWordText(value) {
    return String(value || '')
        .replace(/&/gu, '&amp;')
        .replace(/</gu, '&lt;')
        .replace(/>/gu, '&gt;')
        .replace(/"/gu, '&quot;')
        .replace(/'/gu, '&apos;');
}

function isVietnameseWordText(value) {
    return /[À-ỹĐđ]/u.test(String(value || ''));
}

function isForeignWordText(value) {
    return /[A-Za-z\p{Script=Han}]/u.test(String(value || ''));
}

function replaceRunProperties(runXml, typography) {
    const style = typography === 'foreign'
        ? '<w:i/><w:iCs/><w:color w:val="7F7F7F"/>'
        : '<w:color w:val="000000"/>';
    const existingProperties = runXml.match(/<w:rPr(?:\s[^>]*)?>[\s\S]*?<\/w:rPr>/u);
    if (!existingProperties) {
        return runXml.replace(/^(<w:r(?:\s[^>]*)?>)/u, `$1<w:rPr>${style}</w:rPr>`);
    }
    const retainedProperties = existingProperties[0]
        .replace(/<w:(?:i|iCs|color)\b[^>]*\/>/gu, '')
        .replace(/<w:(?:i|iCs|color)\b[^>]*>[\s\S]*?<\/w:(?:i|iCs|color)>/gu, '')
        .replace('</w:rPr>', `${style}</w:rPr>`);
    return runXml.replace(existingProperties[0], retainedProperties);
}

function replaceRunText(runXml, text) {
    return runXml.replace(/(<w:t(?:\s[^>]*)?>)[\s\S]*?(<\/w:t>)/u, (match, openingTag, closingTag) => {
        const preservedOpeningTag = /^\s|\s$/u.test(text) && !/\bxml:space=/u.test(openingTag)
            ? openingTag.replace(/>$/u, ' xml:space="preserve">')
            : openingTag;
        return `${preservedOpeningTag}${encodeWordText(text)}${closingTag}`;
    });
}

function splitBilingualWordText(text) {
    const match = String(text || '').match(/^(.*?)(,\s*)(?=(?:\(?[A-Z]|[\p{Script=Han}]))([\s\S]+)$/u);
    if (!match || !isVietnameseWordText(match[1])) return null;
    return [
        { text: `${match[1]}${match[2].trimEnd()} `, typography: 'vietnamese' },
        { text: match[3], typography: 'foreign' }
    ];
}

function normalizeSignatureRunTypography(runXml) {
    const textNodes = [...runXml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/gu)];
    if (textNodes.length !== 1) return runXml;

    const text = decodeWordText(textNodes[0][1]);
    const bilingualParts = splitBilingualWordText(text);
    if (bilingualParts) {
        return bilingualParts
            .map(part => replaceRunProperties(replaceRunText(runXml, part.text), part.typography))
            .join('');
    }

    if (isVietnameseWordText(text)) return replaceRunProperties(runXml, 'vietnamese');
    if (isForeignWordText(text)) return replaceRunProperties(runXml, 'foreign');
    return replaceRunProperties(runXml, 'vietnamese');
}

function normalizeSignatureTableTypography(tableXml) {
    return String(tableXml || '').replace(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/gu, normalizeSignatureRunTypography);
}

function filterSignatureDocumentXml(documentXml, selectedProcedureIds) {
    const tables = [...documentXml.matchAll(/<w:tbl\b[\s\S]*?<\/w:tbl>/gu)];
    const signatureTable = tables.find(match => /danh muc ho so|ky\s*&amp;\s*dong dau|ky\s*&\s*dong dau/iu.test(normalizeText(match[0])));
    if (!signatureTable) {
        throw new Error('Không tìm thấy bảng hồ sơ cần ký, đóng dấu trong tệp Word nguồn.');
    }
    const filteredTable = normalizeSignatureTableTypography(filterSignatureTable(signatureTable[0], selectedProcedureIds));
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
