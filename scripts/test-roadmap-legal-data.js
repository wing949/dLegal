const fs = require('fs');
const path = require('path');
const vm = require('vm');

function assert(condition, message) {
    if (!condition) throw new Error(message);
}

function loadRoadmapSteps() {
    const filePath = path.join(__dirname, '..', 'assets', 'js', 'data', 'roadmap-steps.js');
    const source = fs.readFileSync(filePath, 'utf8');
    const context = {};
    vm.runInNewContext(`${source}\n;globalThis.__ROADMAP_STEPS__ = STEPS_DATA;`, context, {
        filename: filePath
    });
    return context.__ROADMAP_STEPS__;
}

function loadRoadmapHelpers() {
    const filePath = path.join(__dirname, '..', 'assets', 'js', 'roadmap.js');
    const source = fs.readFileSync(filePath, 'utf8');
    const context = {};
    vm.runInNewContext(`${source}\n;globalThis.__EXTRACT_MAIN_LEGAL_DOCS__ = extractMainLegalDocsFromBasis;`, context, {
        filename: filePath
    });
    return context.__EXTRACT_MAIN_LEGAL_DOCS__;
}

function flattenItems(items, stepId, output = []) {
    for (const item of items || []) {
        output.push({ ...item, stepId });
        flattenItems(item.children, stepId, output);
    }
    return output;
}

function assertSchema(steps) {
    assert(Array.isArray(steps), 'STEPS_DATA phải là một mảng.');
    assert(steps.length === 9, `Quy trình phải có đúng 9 bước; hiện có ${steps.length}.`);
    assert(new Set(steps.map(step => step.id)).size === steps.length, 'ID bước bị trùng.');

    for (const step of steps) {
        assert(Number.isInteger(step.id), 'Mỗi bước phải có ID số nguyên.');
        assert(typeof step.title === 'string' && step.title.trim(), `Bước ${step.id} thiếu tiêu đề.`);
        assert(Array.isArray(step.items), `Bước ${step.id} thiếu danh sách đầu việc.`);

        for (const item of flattenItems(step.items, step.id)) {
            assert(typeof item.text === 'string' && item.text.trim(), `Bước ${step.id} có đầu việc trống.`);
            assert(typeof item.law_basis === 'string', `Bước ${step.id} có căn cứ pháp lý không hợp lệ.`);
            assert(['both', 'kcn', 'non-kcn'].includes(item.context), `Bước ${step.id} có context không hợp lệ: ${item.context}`);
            assert(Array.isArray(item.children), `Bước ${step.id} có children không phải mảng.`);
            if (item.children.length === 0) {
                assert(item.law_basis.trim(), `Bước ${step.id} có đầu việc cuối chưa gắn căn cứ: ${item.text}`);
            }
        }
    }
}

function assertLegalCorrections(steps) {
    const rows = steps.flatMap(step => flattenItems(step.items, step.id));
    const corpus = rows.map(item => `${item.text}\n${item.law_basis}`).join('\n');
    const stepCorpus = stepId => rows
        .filter(item => item.stepId === stepId)
        .map(item => `${item.text}\n${item.law_basis}`)
        .join('\n');

    const forbidden = [
        [/Sở KH&ĐT/i, 'Tên cơ quan cũ “Sở KH&ĐT” còn tồn tại.'],
        [/(?:Thông tư|TT)\s*09\/2026\/TT-BTNMT/i, 'Sai mã Thông tư 09/2026/TT-BTNMT; phải là TT-BNNMT.'],
        [/TT-BNNMT\/BTNMT/i, 'Mã văn bản ghép TT-BNNMT/BTNMT còn tồn tại.'],
        [/thẩm duyệt/i, 'Thuật ngữ PCCC cũ “thẩm duyệt” còn tồn tại; phải dùng “thẩm định thiết kế về PCCC”.'],
        [/Luật Xây dựng 2025\b/i, 'Căn cứ Luật Xây dựng chưa có mã 135/2025/QH15.'],
        [/Luật (?:BVMT|Bảo vệ môi trường) 2020\b/i, 'Căn cứ Luật Bảo vệ môi trường chưa có mã 72/2020/QH14.'],
        [/Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 2024\b/i, 'Căn cứ Luật PCCC chưa có mã 55/2024/QH15.'],
        [/75\s*ngày/i, 'Mốc vận hành thử nghiệm 75 ngày đã hết căn cứ.'],
        [/0?7\s*mẫu[^\n]{0,80}đầu ra/i, 'Quy tắc 07 mẫu đầu ra cũ còn tồn tại.'],
        [/(?:GPXD|Giấy phép xây dựng)[^\n]{0,60}\bhoặc\b[^\n]{0,60}thông báo khởi công/i, 'Điều kiện khởi công đang dùng quan hệ “hoặc” sai.'],
        [/điểm b khoản 1 Điều 67/i, 'Dẫn chiếu sai điểm b khoản 1 Điều 67.'],
        [/điểm c khoản 1 Điều 67/i, 'Dẫn chiếu sai điểm c khoản 1 Điều 67.'],
        [/khoản 8 Điều 10/i, 'Dẫn chiếu khoản 8 Điều 10 không còn phù hợp.'],
        [/khoản 9 Điều 10/i, 'Dẫn chiếu khoản 9 Điều 10 không còn phù hợp.'],
        [/Dự án < 10 ha \(Lập Quy hoạch tổng mặt bằng\)/i, 'Ngưỡng 10 ha đang bị áp dụng chung cho mọi loại dự án.'],
        [/Dự án < 200 ha/i, 'Ngưỡng 200 ha cũ còn tồn tại trong quy trình quy hoạch.'],
        [/Dự án >= 200 ha/i, 'Ngưỡng 200 ha cũ còn tồn tại trong quy trình quy hoạch.'],
        [/Không cung cấp dữ liệu đất đai/i, 'Mô tả cũ về cung cấp dữ liệu đất đai còn tồn tại.']
    ];

    for (const [pattern, message] of forbidden) {
        assert(!pattern.test(corpus), message);
    }

    assert(/Sở Tài chính/i.test(stepCorpus(1)), 'Bước 1 chưa cập nhật cơ quan đăng ký đầu tư ngoài khu.');
    for (const stepId of [1, 4, 7, 9]) {
        assert(
            /28\/02\/2027/.test(stepCorpus(stepId)),
            `Bước ${stepId} chưa thể hiện mốc hết hiệu lực 28/02/2027 của quy định tạm thời.`
        );
    }
    assert(/(?:Nghị định|NĐ) 34\/2026\/NĐ-CP/i.test(stepCorpus(2)), 'Bước 2 thiếu Nghị định 34/2026/NĐ-CP.');
    assert(/(?:Thông tư|TT) 24\/2026\/TT-BXD/i.test(stepCorpus(2)), 'Bước 2 thiếu Thông tư 24/2026/TT-BXD.');
    assert(/đơn vị sở hữu, quản lý hoặc vận hành mạng lưới/i.test(stepCorpus(3)), 'Bước 3 còn mặc định sai chủ thể thỏa thuận đấu nối.');
    assert(/văn bản[^\n]+đấu nối[^\n]+nếu có/i.test(stepCorpus(3)), 'Bước 3 chưa thể hiện tài liệu đấu nối chỉ nộp khi có.');
    assert(/Chủ tịch (?:Ủy ban nhân dân|UBND) cấp tỉnh/i.test(stepCorpus(4)), 'Bước 4 chưa cập nhật đúng chủ thể cấp tỉnh.');
    assert(/người quyết định đầu tư giao/i.test(stepCorpus(5)), 'Bước 5 chưa thể hiện đúng chủ thể giao cơ quan chủ trì thẩm định.');
    assert(/đồng thời[^\n]+Phụ lục III/i.test(stepCorpus(5)), 'Bước 5 chưa thể hiện đủ hai điều kiện lồng ghép PCCC.');
    assert(/Mẫu số 02[\s\S]{0,120}\(nếu có\)|\(nếu có\)[\s\S]{0,120}Mẫu số 02/i.test(stepCorpus(5)), 'Bước 5 chưa ghi rõ báo cáo thẩm tra Mẫu số 02 chỉ nộp khi có.');
    assert(/EPC, EC hoặc EP/i.test(stepCorpus(6)), 'Bước 6 thiếu phạm vi hợp đồng EPC/EC/EP.');
    assert(/Bắt buộc thẩm tra thiết kế/i.test(stepCorpus(6)), 'Bước 6 thiếu trường hợp bắt buộc thẩm tra thiết kế.');
    assert(/thẩm định thiết kế về PCCC/i.test(stepCorpus(7)), 'Bước 7 chưa dùng đúng thuật ngữ thẩm định thiết kế về PCCC.');
    assert(/UBND cấp xã cấp GPXD/i.test(stepCorpus(8)), 'Bước 8 chưa thể hiện thẩm quyền cấp GPXD của UBND cấp xã.');
    assert(/kiến trúc mặt ngoài[^\n]+khu vực có yêu cầu quản lý kiến trúc/i.test(stepCorpus(8)), 'Bước 8 thiếu trường hợp điều chỉnh kiến trúc mặt ngoài.');
    assert(/điểm b khoản 2 Điều 67/i.test(stepCorpus(9)), 'Bước 9 thiếu dẫn chiếu điểm b khoản 2 Điều 67.');
    assert(/điểm c khoản 2 Điều 67/i.test(stepCorpus(9)), 'Bước 9 thiếu dẫn chiếu điểm c khoản 2 Điều 67.');
    assert(/(?:Thông tư|TT) 09\/2026\/TT-BNNMT/i.test(stepCorpus(9)), 'Bước 9 thiếu đúng mã Thông tư 09/2026/TT-BNNMT.');
    assert(/03 ngày liên tiếp/i.test(stepCorpus(9)), 'Bước 9 chưa cập nhật chu kỳ lấy mẫu trong 03 ngày liên tiếp.');
    assert(/Luật Xây dựng 135\/2025\/QH15/i.test(corpus), 'Thiếu mã đầy đủ của Luật Xây dựng.');
    assert(/Luật Bảo vệ môi trường 72\/2020\/QH14/i.test(corpus), 'Thiếu mã đầy đủ của Luật Bảo vệ môi trường.');
    assert(/Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55\/2024\/QH15/i.test(corpus), 'Thiếu mã đầy đủ của Luật PCCC.');
}

function main() {
    const steps = loadRoadmapSteps();
    assertSchema(steps);
    assertLegalCorrections(steps);
    const extractMainLegalDocs = loadRoadmapHelpers();
    const extractedLaws = extractMainLegalDocs('Điều 43 Luật Xây dựng 135/2025/QH15; NĐ 217/2026/NĐ-CP');
    assert(
        extractedLaws.includes('Luật Xây dựng 135/2025/QH15'),
        'Bộ tổng hợp căn cứ cha bỏ sót mã Luật có định dạng số/năm/QH.'
    );
    console.log('Roadmap legal data tests passed.');
}

main();
