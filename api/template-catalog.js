const { INTERNAL_TEMPLATE_FILES } = require('../assets/js/internal-data.js');

const TEMPLATE_REQUEST_PATTERN = /\b(?:mau|bieu mau|to trinh)\b/i;
const PLANNING_PATTERN = /\b(?:quy hoach|tong mat bang|1\s*500)\b/i;
const MISSION_PATTERN = /\bnhiem vu\b/i;

function normalizeSearchText(value) {
    return String(value || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .replace(/[^a-z0-9\s]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function normalizeTemplate(template) {
    if (!template || typeof template !== 'object') return null;
    const fields = ['code', 'group', 'type', 'title', 'source', 'stage', 'path'];
    const normalized = Object.fromEntries(fields.map(field => [field, String(template[field] || '').trim()]));
    if (!normalized.code || !normalized.title || !normalized.path || !normalized.path.startsWith('Tai_lieu_phap_ly_du_an/')) {
        return null;
    }
    return Object.freeze(normalized);
}

const TRUSTED_TEMPLATES = Object.freeze((Array.isArray(INTERNAL_TEMPLATE_FILES) ? INTERNAL_TEMPLATE_FILES : [])
    .map(normalizeTemplate)
    .filter(Boolean));

function findTemplateMatches(question) {
    const query = normalizeSearchText(question);
    if (!TEMPLATE_REQUEST_PATTERN.test(query)) return [];

    const exactCodeMatches = TRUSTED_TEMPLATES.filter(template => (
        query.includes(normalizeSearchText(template.code))
    ));
    if (exactCodeMatches.length) return exactCodeMatches.slice(0, 4);

    const isPlanningRequest = PLANNING_PATTERN.test(query);
    const isMissionRequest = MISSION_PATTERN.test(query);
    const candidates = TRUSTED_TEMPLATES.filter(template => {
        const search = normalizeSearchText(`${template.code} ${template.type} ${template.title} ${template.stage}`);
        if (!search.includes('to trinh') && !search.includes('mau')) return false;
        if (!isPlanningRequest) return search.includes('to trinh');
        if (!/thong tu 43 2025 tt bxd/.test(normalizeSearchText(template.source))) return false;
        if (!search.includes('to trinh') || !search.includes('quy hoach')) return false;
        return isMissionRequest || !search.includes('nhiem vu');
    });

    return candidates.slice(0, 4);
}

function createTemplateAnswer(templates) {
    if (!Array.isArray(templates) || !templates.length) return '';
    const heading = templates.length === 1
        ? 'Dưới đây là biểu mẫu phù hợp trong hệ thống:'
        : 'Dưới đây là các biểu mẫu phù hợp trong hệ thống:';
    const items = templates.map((template, index) => [
        `${index + 1}. ${template.title}`,
        `- Biểu mẫu: ${template.code}`,
        `- Nguồn: ${template.source}`,
        `- Giai đoạn: ${template.stage}`,
        `- Tải về: [Tải ${template.code}](/${template.path})`
    ].join('\n'));
    return [heading, ...items].join('\n\n');
}

module.exports = {
    findTemplateMatches,
    createTemplateAnswer,
    __test__: { normalizeSearchText, TRUSTED_TEMPLATES }
};
