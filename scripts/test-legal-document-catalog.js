const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {
    findLegalDocumentRequest,
    createLegalDocumentAnswer,
    getDocumentFiles,
    __test__
} = require('../api/legal-document-catalog');

const cases = [
    {
        question: 'Gửi tôi 24/2026/TT-BXD',
        expectedId: '24/2026/TT-BXD'
    },
    {
        question: 'Gửi tôi Thông tư số 24/2026/TT-BXD',
        expectedId: '24/2026/TT-BXD'
    },
    {
        question: 'tai giup 24-2026-TT-BXD',
        expectedId: '24/2026/TT-BXD'
    },
    {
        question: 'Mở Nghị định 217/2026/NĐ-CP',
        expectedId: '217/2026/NĐ-CP'
    },
    {
        question: 'Cho tôi Luật Đầu tư 143/2025/QH15',
        expectedId: '143/2025/QH15'
    },
    {
        question: 'Tải QCVN 10:2025/BCA',
        expectedId: 'QCVN 10:2025/BCA'
    },
    {
        question: 'Đưa tôi Thông tư 24/2026/TT-BXD',
        expectedId: '24/2026/TT-BXD'
    },
    {
        question: 'Gởi mình Thông tư 24/2026/TT-BXD',
        expectedId: '24/2026/TT-BXD'
    },
    {
        question: 'Gửi tôi QCVN01:2021/BXD',
        expectedId: 'QCVN 01:2021/BXD'
    },
    {
        question: 'Gửi tôi Nghị định 347/2026/NĐ-CP',
        expectedId: '347/2026/NĐ-CP'
    },
    {
        question: 'Tải 347/2026/NĐ-CP',
        expectedId: '347/2026/NĐ-CP'
    }
];

for (const testCase of cases) {
    const request = findLegalDocumentRequest(testCase.question);
    assert.equal(request.requested, true, `Không nhận ra yêu cầu lấy văn bản: ${testCase.question}`);
    assert.equal(request.matches[0]?.id, testCase.expectedId, `Trả sai văn bản cho: ${testCase.question}`);
    assert(getDocumentFiles(request.matches[0]).length > 0, `Văn bản ${testCase.expectedId} không có tệp tải.`);
}

const uniqueDocumentCodes = new Set(
    __test__.TRUSTED_LEGAL_DOCUMENTS.map(document => __test__.normalizeDocumentCode(document.id))
);
assert.equal(
    uniqueDocumentCodes.size,
    __test__.TRUSTED_LEGAL_DOCUMENTS.length,
    'Danh mục phục vụ AI vẫn còn lặp số hiệu văn bản.'
);

for (const document of __test__.TRUSTED_LEGAL_DOCUMENTS) {
    const request = findLegalDocumentRequest(`Gửi tôi ${document.id}`);
    assert.equal(request.requested, true, `Không nhận ra số hiệu ${document.id}.`);
    assert(
        request.matches.some(match => match.id === document.id),
        `Không trả đúng văn bản ${document.id}.`
    );
    assert(getDocumentFiles(document).length > 0, `Văn bản ${document.id} không có tệp tải.`);
}

const duplicateSourceRequest = findLegalDocumentRequest('Gửi tôi 07/2025/TT-BTNMT');
assert.equal(duplicateSourceRequest.matches.length, 1, 'Một số hiệu bị trả lặp do dữ liệu nguồn trùng.');

const ambiguousTitleRequest = findLegalDocumentRequest('Gửi tôi thông tư quy hoạch đô thị và nông thôn');
assert(ambiguousTitleRequest.matches.length > 1, 'Tên văn bản chưa đủ rõ phải trả danh sách để người dùng chọn.');
assert.match(
    createLegalDocumentAnswer(ambiguousTitleRequest),
    /các văn bản phù hợp/i,
    'Câu trả lời nhiều kết quả không thông báo rõ đây là danh sách phù hợp.'
);

const exactRequest = findLegalDocumentRequest('Gửi tôi Thông tư số 24/2026/TT-BXD');
const exactAnswer = createLegalDocumentAnswer(exactRequest);
assert.match(exactAnswer, /24\/2026\/TT-BXD/);
assert.match(exactAnswer, /24_2026_TT-BXD_707066\.pdf/);
assert.match(exactAnswer, /24_2026_TT-BXD_707066\.docx/);
assert.doesNotMatch(exactAnswer, /Mẫu 01|Phụ lục III/);

const templateRequest = findLegalDocumentRequest('Gửi tôi tờ trình quy hoạch tổng mặt bằng');
assert.equal(templateRequest.requested, false, 'Yêu cầu biểu mẫu bị nhầm thành yêu cầu lấy văn bản.');

const adviceRequest = findLegalDocumentRequest('Thông tư 24/2026/TT-BXD quy định nội dung gì?');
assert.equal(adviceRequest.requested, false, 'Câu hỏi tư vấn bị nhầm thành yêu cầu tải văn bản.');
const politeAdviceRequest = findLegalDocumentRequest('Cho tôi biết Thông tư 24/2026/TT-BXD quy định gì?');
assert.equal(politeAdviceRequest.requested, false, 'Cụm “cho tôi biết” bị nhầm thành lệnh gửi tệp.');
for (const adviceQuestion of [
    'Nội dung tại Thông tư 24/2026/TT-BXD',
    'Quy định tại Điều 22 Thông tư 24/2026/TT-BXD',
    'Mô tả Thông tư 24/2026/TT-BXD'
]) {
    assert.equal(
        findLegalDocumentRequest(adviceQuestion).requested,
        false,
        `Từ có dấu trong câu tư vấn bị nhầm thành lệnh tải/mở: ${adviceQuestion}`
    );
}

for (const wrongCode of ['124/2026/TT-BXD', '224/2026/TT-BXD']) {
    const wrongCodeRequest = findLegalDocumentRequest(`Gửi tôi ${wrongCode}`);
    assert.equal(wrongCodeRequest.requested, true);
    assert.equal(wrongCodeRequest.matches.length, 0, `Mã ${wrongCode} bị khớp chuỗi con với 24/2026/TT-BXD.`);
}

const applicationDocumentRequest = findLegalDocumentRequest('Gửi tôi văn bản đã check-in của dự án D2503');
assert.equal(
    applicationDocumentRequest.requested,
    false,
    'Yêu cầu dữ liệu dự án bị nhầm thành yêu cầu lấy VBQPPL trong Thư viện.'
);

const fullTitleRequest = findLegalDocumentRequest('Gửi tôi Quy chuẩn kỹ thuật quốc gia về Quy hoạch xây dựng');
assert.equal(fullTitleRequest.requested, true, 'Không nhận ra yêu cầu lấy văn bản theo tên Quy chuẩn đầy đủ.');
assert.equal(fullTitleRequest.matches[0]?.id, 'QCVN 01:2021/BXD');

const missingRequest = findLegalDocumentRequest('Gửi tôi Thông tư 999/2099/TT-BXD');
assert.equal(missingRequest.requested, true, 'Số hiệu không có trong thư viện phải được nhận diện là yêu cầu lấy văn bản.');
assert.equal(missingRequest.matches.length, 0, 'Hệ thống tự thay số hiệu không tồn tại bằng văn bản khác.');
assert.match(createLegalDocumentAnswer(missingRequest), /chưa tìm thấy đúng văn bản/i);
assert.match(createLegalDocumentAnswer(missingRequest), /không gửi một biểu mẫu khác thay thế/i);

const noFileAnswer = createLegalDocumentAnswer({
    matches: [{
        stt: 999999,
        id: '01/2099/TT-TEST',
        title: 'Văn bản kiểm thử chưa có tệp',
        status: 'Còn hiệu lực',
        issueDate: '',
        effectiveDate: ''
    }]
});
assert.match(noFileAnswer, /chưa có tệp để tải/i);

assert.equal(
    __test__.normalizeDocumentFile({
        label: 'Tệp không an toàn',
        path: 'Tai_lieu_phap_ly_du_an/../secrets.json'
    }),
    null,
    'Đường dẫn vượt khỏi Thư viện văn bản không bị chặn.'
);
assert.equal(
    __test__.normalizeDocumentFile({
        label: 'Liên kết ngoài',
        path: 'https://example.com/file.pdf'
    }),
    null,
    'Liên kết ngoài không tin cậy bị nhận làm tệp thư viện.'
);
assert.equal(
    __test__.normalizeDocumentFile({
        label: 'Đường dẫn mã hóa không an toàn',
        path: 'Tai_lieu_phap_ly_du_an/%2e%2e/secrets.pdf'
    }),
    null,
    'Đường dẫn vượt thư mục được mã hóa không bị chặn.'
);

for (const document of __test__.TRUSTED_LEGAL_DOCUMENTS) {
    for (const file of getDocumentFiles(document)) {
        assert(file.path.startsWith('Tai_lieu_phap_ly_du_an/'));
        assert(!file.path.includes('..'));
        const absolutePath = path.resolve(__dirname, '..', file.path);
        assert(fs.existsSync(absolutePath), `Tệp thư viện không tồn tại: ${file.path}`);
        assert(fs.statSync(absolutePath).size > 0, `Tệp thư viện rỗng: ${file.path}`);
    }
}

const chatbotSource = fs.readFileSync(path.resolve(__dirname, '..', 'assets/js/chatbot.js'), 'utf8');
const appHtmlSource = fs.readFileSync(path.resolve(__dirname, '..', 'app.html'), 'utf8');
assert.match(chatbotSource, /parsedUrl\.pathname\.startsWith\('\/Tai_lieu_phap_ly_du_an\/'\)/);
assert.match(chatbotSource, /class="chat-download-link"\$\{downloadAttribute\}/);
assert.match(chatbotSource, /'document_catalog'/);
assert.match(appHtmlSource, /assets\/js\/chatbot\.js\?v=\d{8}-\d{2}/);

console.log(
    `Legal document catalog tests passed: ${cases.length} request forms, `
    + `${__test__.TRUSTED_LEGAL_DOCUMENTS.length} library records.`
);
