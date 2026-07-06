const INTERNAL_TEMPLATE_FILES = [
    {
        code: 'Mẫu 01 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Tờ trình',
        title: 'Tờ trình thẩm định Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_01_To_trinh_tham_dinh_BC_nghien_cuu_kha_thi.docx'
    },
    {
        code: 'Mẫu 02 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Báo cáo',
        title: 'Báo cáo kết quả thẩm tra thiết kế xây dựng trong Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_02_Bao_cao_kq_tham_tra_tk_xay_dung_trong_BCNCKT.docx'
    },
    {
        code: 'Mẫu 04 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Văn bản đề nghị',
        title: 'Văn bản đề nghị thẩm định Báo cáo kinh tế - kỹ thuật',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCKTKT',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_04_Van_ban_de_nghi_tham_dinh_BC_kt_ky_thuat.docx'
    },
    {
        code: 'Mẫu 05 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Văn bản đề nghị',
        title: 'Văn bản đề nghị thẩm định Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_05_Van_ban_de_nghi_tham_dinh_BCNCKT.docx'
    },
    {
        code: 'Mẫu 09 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt dự án đầu tư xây dựng công trình theo Báo cáo nghiên cứu khả thi',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCNCKT và phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_09_Quyet_dinh_phe_duyet_du_an_BCNCKT.docx'
    },
    {
        code: 'Mẫu 10 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt dự án đầu tư xây dựng công trình theo Báo cáo kinh tế - kỹ thuật',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thẩm định BCKTKT',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_10_Quyet_dinh_phe_duyet_du_an_BCKTKT.docx'
    },
    {
        code: 'Mẫu 11 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Báo cáo',
        title: 'Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thiết kế sau phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_11_Bao_cao_kq_tham_tra_tkxd_sau_phe_duyet.docx'
    },
    {
        code: 'Mẫu 12 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Thông báo',
        title: 'Thông báo kết quả thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thiết kế sau phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_12_Thong_bao_kq_tham_dinh_tkxd_sau_phe_duyet.docx'
    },
    {
        code: 'Mẫu 13 - Phụ lục I',
        group: 'Phụ lục I',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Thiết kế sau phê duyệt dự án',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_13_Quyet_dinh_phe_duyet_tkxd_sau_phe_duyet.docx'
    },
    {
        code: 'Mẫu 01 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Đơn đề nghị',
        title: 'Đơn đề nghị cấp giấy phép xây dựng mới',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng và thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_01_Don_de_nghi_cap_giay_phep_xay_dung_moi.docx'
    },
    {
        code: 'Mẫu 02 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Đơn đề nghị',
        title: 'Đơn đề nghị điều chỉnh, gia hạn, cấp lại giấy phép xây dựng',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng và thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_02_Don_de_nghi_dieu_chinh_gia_han_cap_lai_GPXD.docx'
    },
    {
        code: 'Mẫu 03 - Phụ lục II',
        group: 'Phụ lục II',
        type: 'Giấy phép',
        title: 'Giấy phép xây dựng mới, điều chỉnh, gia hạn',
        source: 'Nghị định 217/2026/NĐ-CP',
        stage: 'Giấy phép xây dựng và thông báo khởi công',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_03_Giay_phep_xay_dung_moi_dieu_chinh_gia_han.docx'
    },
    {
        code: 'Mẫu 01 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình thẩm định nhiệm vụ quy hoạch',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch dự án 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_01_To_trinh_tham_dinh_nhiem_vu_quy_hoach.docx'
    },
    {
        code: 'Mẫu 03 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình phê duyệt nhiệm vụ quy hoạch',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch dự án 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_03_To_trinh_phe_duyet_nhiem_vu_quy_hoach.docx'
    },
    {
        code: 'Mẫu 05 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình thẩm định quy hoạch đô thị và nông thôn',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch dự án 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_05_To_trinh_tham_dinh_quy_hoach_DT_NT.docx'
    },
    {
        code: 'Mẫu 07 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Tờ trình',
        title: 'Tờ trình phê duyệt quy hoạch đô thị và nông thôn',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch dự án 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_07_To_trinh_phe_duyet_quy_hoach_DT_NT.docx'
    },
    {
        code: 'Mẫu 08 - Phụ lục III',
        group: 'Phụ lục III',
        type: 'Quyết định',
        title: 'Quyết định phê duyệt quy hoạch đô thị và nông thôn',
        source: 'Thông tư 43/2025/TT-BXD',
        stage: 'Quy hoạch dự án 1/500',
        path: 'Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_08_Quyet_dinh_phe_duyet_quy_hoach_DT_NT.docx'
    }
];

function getFilteredInternalTemplates() {
    const searchValue = document.getElementById('internalSearchInput')?.value.toLowerCase().trim() || '';
    const groupValue = document.getElementById('internalGroupFilter')?.value || 'all';

    return INTERNAL_TEMPLATE_FILES.filter(template => {
        if (groupValue !== 'all' && template.group !== groupValue) return false;
        if (!searchValue) return true;

        return [
            template.code,
            template.group,
            template.type,
            template.title,
            template.source,
            template.stage
        ].some(value => value.toLowerCase().includes(searchValue));
    });
}

function openInternalTemplate(index) {
    const template = INTERNAL_TEMPLATE_FILES[index];
    if (!template) return;

    const file = {
        label: template.code,
        path: template.path
    };

    document.getElementById('viewerDocTitle').innerText = template.code;
    document.getElementById('viewerDocSubtitle').innerText = `${template.title} - ${template.source}`;
    document.getElementById('viewerFileTabs').innerHTML = `
        <button class="viewer-file-tab active">${escapeHtml(template.code)}</button>
    `;
    document.getElementById('viewerFrameWrap').innerHTML = renderViewerFrame(
        { id: template.code, title: template.title },
        file,
        0
    );
    document.getElementById('docViewerModal').style.display = 'flex';
}

function renderInternalData() {
    const grid = document.getElementById('internalTemplateGrid');
    if (!grid) return;

    const templates = getFilteredInternalTemplates();
    const count = document.getElementById('internalTemplateCount');
    if (count) count.innerText = `${templates.length} biểu mẫu`;

    if (!templates.length) {
        grid.innerHTML = `
            <div class="internal-empty-state">
                Không có biểu mẫu phù hợp với bộ lọc hiện tại.
            </div>
        `;
        return;
    }

    grid.innerHTML = templates.map(template => {
        const originalIndex = INTERNAL_TEMPLATE_FILES.indexOf(template);
        return `
            <article class="internal-template-card">
                <div class="internal-template-icon"><i class="fa-regular fa-file-word"></i></div>
                <div class="internal-template-body">
                    <div class="internal-template-meta">
                        <span>${escapeHtml(template.type)}</span>
                        <span>${escapeHtml(template.group)}</span>
                        <span>${escapeHtml(template.source)}</span>
                    </div>
                    <h4>${escapeHtml(template.title)}</h4>
                    <p>${escapeHtml(template.stage)}</p>
                    <div class="internal-template-actions">
                        <button type="button" class="law-open-btn" onclick="openInternalTemplate(${originalIndex})">
                            <i class="fa-solid fa-up-right-from-square"></i> Mở biểu mẫu
                        </button>
                        <a class="law-open-btn" href="${encodeURI(template.path)}" download onclick="event.stopPropagation()">
                            <i class="fa-solid fa-download"></i> Tải file
                        </a>
                    </div>
                </div>
            </article>
        `;
    }).join('');
}
