const assert = require('node:assert/strict');
const AdmZip = require('adm-zip');

const {
    createFilteredSignatureDocument,
    getSignatureDocumentFileName,
    normalizeSignatureProcedureIds,
    handler
} = require('../api/_investor-signature-document');

function getDocumentText(buffer) {
    const zip = new AdmZip(buffer);
    return zip.readAsText('word/document.xml')
        .replace(/<[^>]+>/gu, ' ')
        .replace(/\s+/gu, ' ');
}

function getRunXml(buffer, text) {
    const zip = new AdmZip(buffer);
    const documentXml = zip.readAsText('word/document.xml');
    const encodedText = String(text)
        .replace(/&/gu, '&amp;')
        .replace(/</gu, '&lt;')
        .replace(/>/gu, '&gt;');
    const escapedText = encodedText.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&');
    const textPattern = new RegExp(`<w:t(?:\\s[^>]*)?>${escapedText}\\s*</w:t>`, 'u');
    const run = [...documentXml.matchAll(/<w:r(?:\s[^>]*)?>[\s\S]*?<\/w:r>/gu)]
        .map(match => match[0])
        .find(runXml => textPattern.test(runXml));
    assert.ok(run, `Không tìm thấy run Word cho: ${text}`);
    return run;
}

function createResponse() {
    return {
        statusCode: 200,
        headers: {},
        body: null,
        setHeader(name, value) { this.headers[String(name).toLowerCase()] = value; },
        status(code) { this.statusCode = code; return this; },
        end(body) { this.body = body; },
        json(body) { this.body = body; }
    };
}

function testFilterByProcedure() {
    assert.deepEqual(normalizeSignatureProcedureIds(['CP8', 'invalid', 'cp4', 'CP8']), ['CP4', 'CP8']);
    assert.equal(getSignatureDocumentFileName('zh', ['CP4']), 'FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_CN_CP4.docx');

    const investorLegalOnly = getDocumentText(createFilteredSignatureDocument({ locale: 'en', procedureIds: ['CP1'] }));
    assert.match(investorLegalOnly, /Giấy tờ pháp lý của Chủ đầu tư/);
    assert.match(investorLegalOnly, /Hồ sơ đề nghị cấp\/điều chỉnh IRC/);
    assert.match(investorLegalOnly, /Hợp đồng thuê đất\/thuê lại đất/);
    assert.doesNotMatch(investorLegalOnly, /Quy hoạch 1\/500/);

    const environmentOnly = getDocumentText(createFilteredSignatureDocument({ locale: 'en', procedureIds: ['CP4'] }));
    assert.match(environmentOnly, /Môi trường/);
    assert.doesNotMatch(environmentOnly, /Quy hoạch 1\/500/);
    assert.doesNotMatch(environmentOnly, /Thẩm định BCNCKT/);
    assert.doesNotMatch(environmentOnly, /Giấy phép XD/);

    const infrastructureOnly = getDocumentText(createFilteredSignatureDocument({ locale: 'en', procedureIds: ['CP3'] }));
    assert.match(infrastructureOnly, /Đấu nối hạ tầng/);
    assert.match(infrastructureOnly, /đấu nối hạ tầng kỹ thuật/);
    assert.doesNotMatch(infrastructureOnly, /Môi trường/);

    const postApprovalDesignOnly = getDocumentText(createFilteredSignatureDocument({ locale: 'en', procedureIds: ['CP6'] }));
    assert.match(postApprovalDesignOnly, /Thiết kế sau phê duyệt/);
    assert.match(postApprovalDesignOnly, /Tờ trình đề nghị thẩm định thiết kế/);
    assert.doesNotMatch(postApprovalDesignOnly, /Hợp đồng Tư vấn QLDA/);

    const constructionOnly = getDocumentText(createFilteredSignatureDocument({ locale: 'zh', procedureIds: ['CP8'] }));
    assert.match(constructionOnly, /Giấy phép XD/);
    assert.match(constructionOnly, /Khởi công XD/);
    assert.match(constructionOnly, /chỉ khi thuộc diện xin GPXD/);
    assert.doesNotMatch(constructionOnly, /Hợp đồng Tổng thầu/);
    assert.doesNotMatch(constructionOnly, /Môi trường/);
    assert.doesNotMatch(constructionOnly, /Nghiệm thu \(Inspection\)/);
    assert.doesNotMatch(constructionOnly, /Sổ hồng tài sản/);
}

function testBilingualSignatureTypography() {
    const document = createFilteredSignatureDocument({ locale: 'en', procedureIds: ['CP1'] });
    const vietnameseRun = getRunXml(document, 'Giấy tờ pháp lý của Chủ đầu tư');
    const englishRun = getRunXml(document, '(Investor legal documents)');
    const vietnameseBasisRun = getRunXml(document, 'Theo pháp luật đầu tư, doanh nghiệp, đất đai và yêu cầu cơ quan tiếp nhận,');
    const englishBasisRun = getRunXml(document, 'Investment, enterprise and land law, plus receiving-authority requirements');

    assert.doesNotMatch(vietnameseRun, /<w:i(?:\s|\/|>)/u, 'Dòng tiếng Việt phải dùng chữ thường, không nghiêng.');
    assert.match(vietnameseRun, /<w:color w:val="000000"\/>/u, 'Dòng tiếng Việt phải dùng màu đen.');
    assert.match(englishRun, /<w:i(?:\s|\/|>)/u, 'Dòng tiếng Anh phải in nghiêng.');
    assert.match(englishRun, /<w:color w:val="7F7F7F"\/>/u, 'Dòng tiếng Anh phải dùng màu nhạt.');
    assert.doesNotMatch(vietnameseBasisRun, /<w:i(?:\s|\/|>)/u, 'Phần tiếng Việt trong run song ngữ phải không nghiêng.');
    assert.match(englishBasisRun, /<w:i(?:\s|\/|>)/u, 'Phần tiếng Anh trong run song ngữ phải được tách và in nghiêng.');

    const chineseDocument = createFilteredSignatureDocument({ locale: 'zh', procedureIds: ['CP1'] });
    const chineseRun = getRunXml(chineseDocument, '(投资方法律文件)');
    assert.match(chineseRun, /<w:i(?:\s|\/|>)/u, 'Dòng tiếng Trung phải in nghiêng.');
    assert.match(chineseRun, /<w:color w:val="7F7F7F"\/>/u, 'Dòng tiếng Trung phải dùng màu nhạt.');
}

function testHttpDelivery() {
    const response = createResponse();
    handler({ method: 'GET', query: { locale: 'en', procedures: 'CP4,CP8' } }, response);
    assert.equal(response.statusCode, 200);
    assert.equal(response.headers['content-type'], 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    assert.match(response.headers['content-disposition'], /FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_EN_CP4-CP8\.docx/);
    assert.ok(Buffer.isBuffer(response.body));

    const downloadResponse = createResponse();
    handler({ method: 'GET', query: { locale: 'en', procedures: 'CP4', download: '1' } }, downloadResponse);
    assert.equal(downloadResponse.statusCode, 200);
    assert.match(downloadResponse.headers['content-disposition'], /^attachment; filename="FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_EN_CP4\.docx"$/);

    const wrongMethod = createResponse();
    handler({ method: 'POST', query: {} }, wrongMethod);
    assert.equal(wrongMethod.statusCode, 405);
    assert.equal(wrongMethod.headers.allow, 'GET');
}

testFilterByProcedure();
testBilingualSignatureTypography();
testHttpDelivery();
console.log('PASS investor signature document');
