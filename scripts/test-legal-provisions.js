const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const resolver = require('../assets/js/legal-basis-resolver.js');
const {
    extractArticleCandidates,
    isStructuralHeadingLine,
    assertPublishableCoverage
} = require('./build-legal-provisions.js');

const PROJECT_ROOT = path.join(__dirname, '..');

function readData(filePath, exportExpression) {
    const context = {};
    vm.createContext(context);
    vm.runInContext(
        `${fs.readFileSync(filePath, 'utf8')}\n;globalThis.__DATA__ = ${exportExpression};`,
        context,
        { filename: filePath }
    );
    return context.__DATA__;
}

function collectLawBases(value, results = []) {
    if (Array.isArray(value)) {
        value.forEach(item => collectLawBases(item, results));
    } else if (value && typeof value === 'object') {
        if (typeof value.law_basis === 'string') results.push(value.law_basis);
        Object.values(value).forEach(item => collectLawBases(item, results));
    }
    return results;
}

function loadLibraryTestApi(documents, provisions) {
    const context = {
        console,
        LEGAL_DOCS: documents,
        LEGAL_PROVISIONS: provisions,
        LEGAL_BASIS_EXTRACTS: [],
        URL,
        setTimeout,
        clearTimeout
    };
    context.window = context;
    context.globalThis = context;
    context.document = { getElementById: () => null };
    context.addEventListener = () => {};
    context.escapeHtml = value => String(value || '');
    Object.assign(context, resolver);
    vm.createContext(context);
    vm.runInContext(
        `${fs.readFileSync(path.join(PROJECT_ROOT, 'assets', 'js', 'library.js'), 'utf8')}
        ;globalThis.__LIBRARY_TEST_API__ = { getBasisDetailItems, findDocsForBasisExact };`,
        context,
        { filename: 'assets/js/library.js' }
    );
    return context.__LIBRARY_TEST_API__;
}

function main() {
    const legalDocsPath = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-docs.js');
    const roadmapPath = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'roadmap-steps.js');
    const provisionsPath = path.join(PROJECT_ROOT, 'assets', 'js', 'data', 'legal-provisions.js');
    const documents = readData(legalDocsPath, 'LEGAL_DOCS');
    const steps = readData(roadmapPath, 'STEPS_DATA');
    const provisions = readData(provisionsPath, 'LEGAL_PROVISIONS');
    const provisionIndex = resolver.buildLegalProvisionIndex(provisions);

    const targetBasis = 'Điều 28, Điều 206 Luật Đất đai 31/2024/QH15 và quy định liên quan về giao đất, cho thuê đất, chuyển mục đích sử dụng đất';
    const targetReferences = resolver.parseLegalBasisReferences(targetBasis, documents);
    assert.deepStrictEqual(
        Array.from(targetReferences, item => `${item.docId}::${item.article}`),
        ['31/2024/QH15::28', '31/2024/QH15::206'],
        'Căn cứ nhiều Điều phải được tách thành hai reference đúng văn bản.'
    );

    const article28 = provisionIndex.get(resolver.createLegalProvisionKey('31/2024/QH15', '28'));
    const article206 = provisionIndex.get(resolver.createLegalProvisionKey('31/2024/QH15', '206'));
    assert(article28?.verifiedVerbatim, 'Điều 28 phải là toàn văn đã kiểm chứng.');
    assert(article206?.verifiedVerbatim, 'Điều 206 phải là toàn văn đã kiểm chứng.');
    assert(article28.content.length > 4000, 'Điều 28 có dấu hiệu bị cắt nội dung.');
    assert(article206.content.length > 2000, 'Điều 206 có dấu hiệu bị cắt nội dung.');
    assert(article28.content.includes('3. Đối với khu vực hạn chế tiếp cận đất đai'), 'Điều 28 thiếu khoản cuối.');
    assert(article206.content.includes('Tổ chức kinh tế có vốn đầu tư nước ngoài sử dụng đất thương mại'), 'Điều 206 thiếu phần cuối khoản 3.');
    assert.strictEqual(article28.checksum, 'c9c0bcd43a080f9779ce0aa72237afa93654f708df94e925ff9349d0d19af926', 'Điều 28 khác bản toàn văn đã duyệt.');
    assert.strictEqual(article206.checksum, 'fa47302cecdb5eb6dfa29683c28fe9b67dbb1ce1f7d032199015c00e91353c75', 'Điều 206 khác bản toàn văn đã duyệt.');
    ['1', '2', '3'].forEach(clause => {
        assert(new RegExp(`(?:^|\\n)${clause}\\.\\s`, 'u').test(article28.content), `Điều 28 thiếu khoản ${clause}.`);
        assert(new RegExp(`(?:^|\\n)${clause}\\.\\s`, 'u').test(article206.content), `Điều 206 thiếu khoản ${clause}.`);
    });
    ['a', 'b', 'c', 'd', 'đ', 'e', 'g', 'h', 'i', 'k', 'l', 'm', 'n', 'o'].forEach(point => {
        assert(new RegExp(`(?:^|\\n)${point}\\)\\s`, 'u').test(article28.content), `Điều 28 thiếu điểm ${point}.`);
    });
    assert(!article28.content.includes('CÔNG BÁO/Số'), 'Điều 28 còn lẫn header/footer Công báo.');
    assert.strictEqual(article28.pageStart, 23, 'Sai trang bắt đầu Điều 28.');
    assert.strictEqual(article206.pageStart, 24, 'Sai trang bắt đầu Điều 206.');

    const grouped = resolver.parseLegalBasisReferences('Điều 34, 35, 36, 38 NĐ 207/2026/NĐ-CP', documents);
    assert.deepStrictEqual(Array.from(grouped, item => item.article), ['34', '35', '36', '38']);
    assert(grouped.every(item => item.docId === '207/2026/NĐ-CP'), 'Nhóm Điều phải dùng chung đúng documentId.');

    const amended = resolver.parseLegalBasisReferences(
        'Điều 30 NĐ 08/2022/NĐ-CP được sửa đổi bởi Điều 10 NĐ 48/2026/NĐ-CP',
        documents
    );
    assert.deepStrictEqual(
        Array.from(amended, item => `${item.docId}::${item.article}`),
        ['08/2022/NĐ-CP::30', '48/2026/NĐ-CP::10'],
        'Không được gán Điều sửa đổi nhầm sang văn bản gốc.'
    );

    const complexReferences = resolver.parseLegalBasisReferences(
        'Phụ lục VI phần A mục II NQ 66.19/2026/NQ-CP; khoản 3 Điều 162 Luật Đất đai 31/2024/QH15; Điều 36 NĐ 71/2024/NĐ-CP, sửa đổi bởi NĐ 226/2025/NĐ-CP',
        documents
    );
    assert.deepStrictEqual(
        Array.from(complexReferences, item => `${item.docId}::${item.article}`),
        ['31/2024/QH15::162', '71/2024/NĐ-CP::36'],
        'Điều phải được gắn với văn bản trong đúng mệnh đề, không theo khoảng cách ký tự.'
    );

    const environmentalReferences = resolver.parseLegalBasisReferences(
        'khoản 4 Điều 37 và Điều 44 Luật Bảo vệ môi trường 72/2020/QH14; Điều 27 và khoản 2 Điều 30 NĐ 08/2022/NĐ-CP được sửa đổi bởi Điều 8 và Điều 10 NĐ 48/2026/NĐ-CP',
        documents
    );
    assert.deepStrictEqual(
        Array.from(environmentalReferences, item => `${item.docId}::${item.article}`),
        [
            '72/2020/QH14::37',
            '72/2020/QH14::44',
            '08/2022/NĐ-CP::27',
            '08/2022/NĐ-CP::30',
            '48/2026/NĐ-CP::8',
            '48/2026/NĐ-CP::10'
        ]
    );

    const ranged = resolver.parseLegalBasisReferences('Điều 11 đến Điều 16 NĐ 178/2025/NĐ-CP', documents);
    assert.deepStrictEqual(
        Array.from(ranged, item => `${item.docId}::${item.article}`),
        ['178/2025/NĐ-CP::11', '178/2025/NĐ-CP::12', '178/2025/NĐ-CP::13', '178/2025/NĐ-CP::14', '178/2025/NĐ-CP::15', '178/2025/NĐ-CP::16']
    );

    assert.deepStrictEqual(
        Array.from(
            resolver.parseLegalBasisReferences('Điều 9 NĐ 105/2025/NĐ-CP; Điều 1 NĐ 05/2025/NĐ-CP', documents),
            item => `${item.docId}::${item.article}`
        ),
        ['105/2025/NĐ-CP::9', '05/2025/NĐ-CP::1'],
        'Mã văn bản ngắn không được match chồng trong mã dài.'
    );
    assert.strictEqual(
        resolver.parseLegalBasisReferences('Điều 31/2024/QH15', documents).length,
        0,
        'Không được hiểu phần số của mã văn bản là locator Điều.'
    );

    const syntheticCandidates = extractArticleCandidates([{
        text: 'Điều 1. Nội dung thứ nhất\n1. Khoản duy nhất của Điều 1.\nphần vốn góp của doanh nghiệp vẫn thuộc nội dung Điều.\nPhụ lục II được viện dẫn trong nội dung Điều này.\nmục 2 của Điều này tiếp tục được áp dụng.\nMục 2\nQUY ĐỊNH TIẾP THEO\nĐiều 2. Nội dung thứ hai\n1. Khoản duy nhất của Điều 2.',
        pageNumber: 1,
        sourcePath: 'fixture.txt',
        fileIndex: 0
    }], '01/2026/QH15');
    assert.strictEqual(syntheticCandidates.length, 2);
    assert(!syntheticCandidates[0].content.includes('Mục 2'), 'Toàn văn Điều không được lẫn heading Mục kế tiếp.');
    assert(!syntheticCandidates[0].content.includes('QUY ĐỊNH TIẾP THEO'), 'Toàn văn Điều không được lẫn nội dung ngoài Điều.');
    assert(syntheticCandidates[0].content.includes('phần vốn góp'), 'Không được cắt nhầm dòng nội dung bắt đầu bằng “phần”.');
    assert(syntheticCandidates[0].content.includes('Phụ lục II được viện dẫn'), 'Không được cắt nhầm dẫn chiếu Phụ lục trong nội dung Điều.');
    assert(syntheticCandidates[0].content.includes('mục 2 của Điều này'), 'Không được cắt nhầm từ “mục” viết thường trong nội dung Điều.');
    assert.strictEqual(isStructuralHeadingLine('phần vốn góp của doanh nghiệp'), false);
    assert.strictEqual(isStructuralHeadingLine('Phụ lục II được viện dẫn trong nội dung Điều này.'), false);
    assert.strictEqual(isStructuralHeadingLine('mục 2 của Điều này'), false);
    assert.strictEqual(isStructuralHeadingLine('Mục 2'), true);
    assert.strictEqual(isStructuralHeadingLine('Chương VII QUY ĐỊNH CHUNG'), true);

    [
        ['143/2025/QH15::article::20', 1200, '6a2500eaebb72372aba06c6416a34f8d7dd5b547293baacf671548649429667e'],
        ['16/2025/TT-BXD::article::2', 2500, 'de73fcb446d66b44cc5b4a2e468f0e4322ff6cac4f09dd76357c9e22ac25d196'],
        ['07/2025/TT-BTNMT::article::1', 30000, '09959b388cf06cffcee1eb94ccfe39f2a2d6905ef3b13f8cca8099f505f5587e']
    ].forEach(([key, minimumLength, expectedChecksum]) => {
        const provision = provisionIndex.get(key);
        assert(provision?.content.length >= minimumLength, `${key} có dấu hiệu bị cắt giữa Điều.`);
        assert.strictEqual(provision.checksum, expectedChecksum, `${key} khác bản toàn văn hồi quy đã duyệt.`);
    });

    provisions.forEach(provision => {
        assert(provision.verifiedVerbatim === true, `${provision.key} không có cờ nguyên văn đã kiểm chứng.`);
        assert(provision.content.startsWith(`Điều ${provision.article}`), `${provision.key} không bắt đầu đúng tiêu đề Điều.`);
        assert.strictEqual(
            crypto.createHash('sha256').update(provision.content, 'utf8').digest('hex'),
            provision.checksum,
            `${provision.key} sai checksum.`
        );
        assert(
            fs.existsSync(path.join(PROJECT_ROOT, ...provision.sourcePath.split('/'))),
            `${provision.key} trỏ tới tệp nguồn không tồn tại.`
        );
    });

    const lawBases = [...new Set(collectLawBases(steps).filter(Boolean))];
    const requestedKeys = new Set();
    lawBases.forEach(basis => resolver.parseLegalBasisReferences(basis, documents).forEach(reference => {
        if (reference.docId) requestedKeys.add(resolver.createLegalProvisionKey(reference.docId, reference.article));
    }));
    const coveredCount = [...requestedKeys].filter(key => provisionIndex.has(key)).length;
    assert.strictEqual(coveredCount, provisions.length, 'Kho provision chứa record không còn được roadmap tham chiếu.');
    assert.throws(
        () => assertPublishableCoverage(['missing::article::1'], false),
        /Không ghi đè/u,
        'Build mặc định phải chặn ghi output khi còn thiếu toàn văn.'
    );
    assert.doesNotThrow(() => assertPublishableCoverage(['missing::article::1'], true));
    const packageJson = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'package.json'), 'utf8'));
    assert(!packageJson.scripts['build:legal-provisions'].includes('--allow-partial'), 'Build mặc định không được bỏ qua coverage gate.');
    assert(packageJson.scripts['build:legal-provisions:partial'].includes('--allow-partial'), 'Build kho tạm phải dùng cờ rõ ràng.');

    const libraryApi = loadLibraryTestApi(documents, provisions);
    const popupItems = libraryApi.getBasisDetailItems(targetBasis);
    assert.strictEqual(popupItems.length, 2, 'Popup phải render riêng Điều 28 và Điều 206.');
    assert(popupItems.every(item => item.verifiedVerbatim && item.contentKind === 'verbatim'));
    assert.deepStrictEqual(
        Array.from(libraryApi.findDocsForBasisExact(targetBasis), doc => doc.id),
        ['31/2024/QH15'],
        'Văn bản liên quan phải match chính xác mã số, không match bare prefix.'
    );

    const mixedLocatorItems = libraryApi.getBasisDetailItems('Điều 42, Điều 43 và Phụ lục II TT 16/2025/TT-BXD');
    assert.deepStrictEqual(
        Array.from(mixedLocatorItems.filter(item => item.article), item => `${item.docId}::${item.article}`),
        ['16/2025/TT-BXD::42', '16/2025/TT-BXD::43']
    );
    assert(
        mixedLocatorItems.some(item => item.requestedBasis === 'Phụ lục II TT 16/2025/TT-BXD'),
        'Phụ lục cùng segment với Điều phải có card riêng.'
    );
    const mixedFormItems = libraryApi.getBasisDetailItems('Điều 9 NĐ 105/2025/NĐ-CP và Mẫu PC11');
    assert(mixedFormItems.some(item => item.requestedBasis === 'Mẫu PC11'), 'Mẫu cùng segment với Điều phải được giữ lại.');
    const mixedSectionItems = libraryApi.getBasisDetailItems(
        'Điều 42 TT 16/2025/TT-BXD và khoản 4 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP'
    );
    assert(
        mixedSectionItems.some(item => item.requestedBasis.startsWith('khoản 4 Mục VII')),
        'Mục/Phần/Phụ lục cùng segment với Điều phải được giữ lại.'
    );
    assert.strictEqual(
        libraryApi.getBasisDetailItems('Điều 42 TT 16/2025/TT-BXD về mục tiêu thực hiện').length,
        1,
        'Từ “mục tiêu” không được hiểu là locator Mục.'
    );

    lawBases.filter(basis => /Điều\s+\d/iu.test(basis)).forEach(basis => {
        const refs = resolver.parseLegalBasisReferences(basis, documents);
        if (!refs.length) return;
        const items = libraryApi.getBasisDetailItems(basis);
        const articleItems = items.filter(item => item.article);
        assert.strictEqual(articleItems.length, refs.length, `Thiếu card Điều trong popup: ${basis}`);
        assert(articleItems.every(item => item.contentKind !== 'summary'), `Locator Điều không được hạ thành summary: ${basis}`);
    });

    console.log(`PASS legal provisions: ${provisions.length}/${requestedKeys.size} Điều có toàn văn; target 28/206 đầy đủ.`);
}

main();
