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
testHttpDelivery();
console.log('PASS investor signature document');
