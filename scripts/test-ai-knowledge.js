const fs = require('fs');
const { retrieveKnowledge, getKnowledgeStats } = require('../api/knowledge');

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

function hasSource(question, predicate) {
    return retrieveKnowledge(question).sources.some(predicate);
}

function run() {
    const stats = getKnowledgeStats();
    assert(stats.chunkCount > 0, 'Knowledge index is empty. Run npm run build:knowledge first.');

    assert(
        hasSource('doi tuong ap dung Luat Dau tu 143/2025/QH15', source => source.documentId === '143/2025/QH15'),
        'Could not retrieve Luat Dau tu 143/2025/QH15.'
    );
    assert(
        hasSource('QCVN PCCC ap dung cong trinh', source => /^QCVN/i.test(source.documentId)),
        'Could not retrieve a QCVN source for a PCCC query.'
    );
    assert(
        hasSource('Mau 01 tham dinh bao cao nghien cuu kha thi', source => /Mau 01/i.test(source.documentTitle.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))),
        'Could not retrieve Mau 01 thẩm định BCNCKT.'
    );

    const missing = retrieveKnowledge('van ban khong co trong thu vien xyz');
    assert(!missing.matched, 'An unrelated question should not return an internal citation.');

    const ocr = retrieveKnowledge('168/2025/ND-CP');
    assert(!ocr.matched && /OCR/i.test(ocr.warning || ''), 'A non-extractable PDF must report the OCR status.');

    const index = JSON.parse(fs.readFileSync(require.resolve('../assets/js/data/ai-knowledge-index.json'), 'utf8'));
    for (const type of ['pdf', 'docx', 'xlsx', 'csv', 'md']) {
        assert(index.chunks.some(chunk => chunk.sourceType === type), `No ${type.toUpperCase()} content was indexed.`);
    }

    console.log(`AI knowledge tests passed: ${stats.chunkCount} chunks, ${stats.sourceCount} sources.`);
}

run();
