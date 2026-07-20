let trackerChartProgressPage = 1;
let trackerChartHeatmapPage = 1;
let trackerChartMobileProjectId = null;
let trackerChartMobileHeatmapPage = 1;
let trackerChartGanttProjectId = null;
let trackerChartGanttGranularity = localStorage.getItem('tracker_chart_gantt_granularity') || 'day';
let trackerChartGanttPendingScrollRatio = null;
let trackerChartViewMode = localStorage.getItem('tracker_chart_view_mode') || 'progress';

if (!['day', 'week', 'month'].includes(trackerChartGanttGranularity)) {
    trackerChartGanttGranularity = 'day';
}

function getLocalToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

function formatDateInputValue(date) {
    if (!(date instanceof Date) || Number.isNaN(date.getTime())) return '';
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function parseDateInput(value) {
    if (!value) return null;
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
    }
    const slashParts = String(value).split('/').map(Number);
    if (slashParts.length === 3 && slashParts.every(Number.isFinite)) {
        const [day, month, year] = slashParts;
        const date = new Date(year, month - 1, day);
        if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
            return date;
        }
        return null;
    }
    const parts = String(value).split('-').map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite)) {
        const [year, month, day] = parts;
        const date = new Date(year, month - 1, day);
        if (date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day) {
            return date;
        }
        return null;
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
}

function formatVietnamDate(value) {
    const date = parseDateInput(value);
    if (!date) return '';
    return `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`;
}

function addCalendarDays(date, days) {
    const next = new Date(date);
    next.setDate(next.getDate() + days);
    return next;
}

function getDateKey(date) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function getVietnamHolidayDates(year) {
    const holidays = new Set();
    const addHoliday = value => holidays.add(value);
    const addObservedHoliday = (month, day) => {
        const holiday = new Date(year, month - 1, day);
        addHoliday(getDateKey(holiday));
        if (holiday.getDay() === 6) addHoliday(getDateKey(addCalendarDays(holiday, 2)));
        if (holiday.getDay() === 0) addHoliday(getDateKey(addCalendarDays(holiday, 1)));
    };

    addObservedHoliday(1, 1);
    addObservedHoliday(4, 30);
    addObservedHoliday(5, 1);
    addObservedHoliday(9, 2);

    const lunarHolidayTable = {
        2026: [
            '2026-02-14',
            '2026-02-15',
            '2026-02-16',
            '2026-02-17',
            '2026-02-18',
            '2026-02-19',
            '2026-02-20',
            '2026-02-21',
            '2026-02-22',
            '2026-04-25',
            '2026-04-26',
            '2026-04-27',
            '2026-08-29',
            '2026-08-30',
            '2026-08-31',
            '2026-09-01',
            '2026-09-02'
        ],
        2027: [
            '2027-02-05',
            '2027-02-06',
            '2027-02-07',
            '2027-02-08',
            '2027-02-09',
            '2027-02-10',
            '2027-02-11',
            '2027-04-16',
            '2027-05-03',
            '2027-09-03'
        ]
    };
    (lunarHolidayTable[year] || []).forEach(date => holidays.add(date));
    return holidays;
}

function isVietnamNonWorkingDay(date) {
    const day = date.getDay();
    if (day === 0 || day === 6) return true;
    const years = [date.getFullYear() - 1, date.getFullYear(), date.getFullYear() + 1];
    return years.some(year => getVietnamHolidayDates(year).has(getDateKey(date)));
}

function countWorkingDaysInclusive(startDate, endDate) {
    if (!startDate || !endDate || endDate < startDate) return 0;
    let count = 0;
    for (let cursor = new Date(startDate); cursor <= endDate; cursor = addCalendarDays(cursor, 1)) {
        if (!isVietnamNonWorkingDay(cursor)) count += 1;
    }
    return count;
}

function addWorkingDays(startDate, workingDays) {
    const total = Math.max(1, Number(workingDays) || 1);
    let cursor = new Date(startDate);
    let counted = isVietnamNonWorkingDay(cursor) ? 0 : 1;
    while (counted < total) {
        cursor = addCalendarDays(cursor, 1);
        if (!isVietnamNonWorkingDay(cursor)) counted += 1;
    }
    return cursor;
}

function renderStepDatePicker(projectId, stepId, value, updateFnName, extraClass = '', disabled = false) {
    const nativeValue = formatDateInputValue(parseDateInput(value));
    const displayValue = formatVietnamDate(value);
    const className = `tracker-date-input step-date-input ${extraClass}`.trim();
    const disabledAttr = disabled ? ' disabled' : '';
    const openPicker = "const picker = this.parentElement.querySelector('.tracker-date-native-picker'); picker.focus({ preventScroll: true }); if (typeof picker.showPicker === 'function') { picker.showPicker(); } else { picker.click(); }";
    return `
        <div class="tracker-date-picker-wrap">
            <input type="text" inputmode="numeric" placeholder="dd/mm/yyyy" class="${className}" value="${escapeHtml(displayValue)}"${disabledAttr} onclick="event.stopPropagation(); ${openPicker}" onchange="event.stopPropagation(); ${updateFnName}(${projectId}, ${stepId}, this.value);">
            <input type="date" class="tracker-date-native-picker" value="${escapeHtml(nativeValue)}"${disabledAttr} tabindex="-1" aria-hidden="true" onchange="event.stopPropagation(); ${updateFnName}(${projectId}, ${stepId}, this.value);">
            <button type="button" class="tracker-date-picker-btn" aria-label="Chọn ngày"${disabledAttr} onclick="event.stopPropagation(); ${openPicker}">
                <i class="fa-regular fa-calendar"></i>
            </button>
        </div>
    `;
}

function getStepDurationValue(project, stepId, startDate, deadline) {
    const savedDuration = Number(project.stepDurations?.[stepId]);
    if (Number.isFinite(savedDuration) && savedDuration > 0) return savedDuration;
    const start = parseDateInput(startDate);
    const end = parseDateInput(deadline);
    return countWorkingDaysInclusive(start, end) || '';
}

function renderStepDurationInput(project, stepId, startDate, deadline, disabled = false) {
    const value = getStepDurationValue(project, stepId, startDate, deadline);
    return `
        <input
            type="number"
            min="1"
            max="365"
            step="1"
            class="step-duration-input"
            value="${escapeHtml(String(value || ''))}"
            placeholder="Số ngày"
            ${disabled ? 'disabled' : ''}
            onclick="event.stopPropagation();"
            onchange="event.stopPropagation(); updateStepDuration(${project.id}, ${stepId}, this.value);"
        >
    `;
}

function syncStepDurationFromDates(project, stepId) {
    if (!project.stepDurations) project.stepDurations = {};
    const start = parseDateInput(project.startDates?.[stepId]);
    const end = parseDateInput(project.deadlines?.[stepId]);
    if (!start || !end || end < start) {
        delete project.stepDurations[stepId];
        return;
    }
    const duration = countWorkingDaysInclusive(start, end);
    if (duration > 0) {
        project.stepDurations[stepId] = duration;
    } else {
        delete project.stepDurations[stepId];
    }
}

function setTrackerChartPage(kind, page) {
    if (kind === 'heatmap') {
        trackerChartHeatmapPage = Math.max(1, Number(page) || 1);
    } else if (kind === 'mobileHeatmap') {
        trackerChartMobileHeatmapPage = Math.max(1, Number(page) || 1);
    } else {
        trackerChartProgressPage = Math.max(1, Number(page) || 1);
    }
    renderTrackerChartView(getTrackerProcedureStats(projects));
}

function selectTrackerMobileChartProject(projectId) {
    trackerChartMobileProjectId = projectId ? Number(projectId) : null;
    renderTracker();
}

function selectTrackerGanttProject(projectId) {
    trackerChartGanttProjectId = projectId ? Number(projectId) : null;
    renderTrackerChartView(getTrackerProcedureStats(projects));
}

function setTrackerGanttGranularity(value) {
    const supportedGranularities = ['day', 'week', 'month'];
    const wrap = document.querySelector('.tracker-chart-gantt-wrap');
    if (wrap && wrap.scrollWidth > wrap.clientWidth) {
        trackerChartGanttPendingScrollRatio = wrap.scrollLeft / (wrap.scrollWidth - wrap.clientWidth);
    }
    trackerChartGanttGranularity = supportedGranularities.includes(value) ? value : 'day';
    localStorage.setItem('tracker_chart_gantt_granularity', trackerChartGanttGranularity);
    renderTrackerChartView(getTrackerProcedureStats(projects));
}

// Phần mũi tên là pseudo-element của nhãn, nên chủ động mở select khi bấm
// vào bất kỳ vùng nào ngoài chính ô select.
function openTrackerGanttSelect(control, event) {
    if (event?.target?.tagName === 'SELECT') return;
    event?.preventDefault();
    const select = control?.querySelector('select');
    if (!select) return;
    select.focus({ preventScroll: true });
    if (typeof select.showPicker === 'function') {
        try {
            select.showPicker();
            return;
        } catch (error) {
            // Một số trình duyệt chỉ cho phép click mặc định trên select.
        }
    }
    select.click();
}

function resetTrackerChartPaging() {
    trackerChartProgressPage = 1;
    trackerChartHeatmapPage = 1;
    trackerChartMobileHeatmapPage = 1;
}

function setTrackerChartViewMode(mode) {
    trackerChartViewMode = mode === 'heatmap' ? 'heatmap' : 'progress';
    localStorage.setItem('tracker_chart_view_mode', trackerChartViewMode);
    renderTrackerChartView(getTrackerProcedureStats(projects));
}

const STEP_DOCUMENTS = {
    1: [
        { text: "IRC (Chấp thuận chủ trương đầu tư)", key: "irc" },
        { text: "ERC (Giấy chứng nhận đăng ký doanh nghiệp)", key: "erc" },
        { text: "Hợp đồng thuê đất", key: "land_contract" }
    ],
    2: [
        {
            text: "Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết hoặc Tổng mặt bằng 1/500",
            key: "submission",
            templateRef: "Mẫu số 05, 07 Phụ lục III",
            legalRef: "Thông tư 43/2025/TT-BXD",
            note: "Dự án trong KCN/CCN đã có quy hoạch phân khu thường không phải lập Nhiệm vụ quy hoạch.",
            templateFiles: [
                {
                    label: "Mẫu 05 - Tờ trình thẩm định quy hoạch đô thị và nông thôn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_05_To_trinh_tham_dinh_quy_hoach_DT_NT.docx"
                },
                {
                    label: "Mẫu 07 - Tờ trình phê duyệt quy hoạch đô thị và nông thôn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_07_To_trinh_phe_duyet_quy_hoach_DT_NT.docx"
                }
            ]
        },
        { text: "Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500", key: "drawings_1_500" },
        { text: "Thuyết minh Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500", key: "explanation_1_500" },
        { text: "Công văn tổ chức lấy ý kiến cộng đồng dân cư hoặc Lấy ý kiến các doanh nghiệp lân cận", key: "consultation_request" },
        {
            text: "Dự thảo quyết định phê duyệt Quy hoạch tổng mặt bằng hoặc quy hoạch chi tiết xây dựng của cơ quan chuyên môn",
            key: "draft_approval",
            templateRef: "Mẫu số 08 Phụ lục III",
            legalRef: "Thông tư 43/2025/TT-BXD",
            templateFiles: [
                {
                    label: "Mẫu 08 - Quyết định phê duyệt quy hoạch đô thị và nông thôn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_III/TT_43_2025_PLIII_Mau_08_Quyet_dinh_phe_duyet_quy_hoach_DT_NT.docx"
                }
            ]
        },
        { text: "Quyết định chỉ định đơn vị tư vấn lập quy hoạch", key: "consultant_decision" },
        { text: "Báo cáo tổng hợp lấy ý kiến cộng đồng dân cư trong vùng quy hoạch xây dựng hoặc biên bản lấy ý kiến các DN lân cận", key: "consultation_report" },
        { text: "Chứng chỉ hành nghề chủ trì các bộ môn", key: "certificates" },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Cơ sở dữ liệu GIS", key: "gis_database" }
    ],
    3: [
        {
            text: "Tờ trình phê duyệt bản vẽ đấu nối hoặc văn bản xin chấp thuận đấu nối hạ tầng kỹ thuật",
            key: "infra_submission",
            templateRef: "Mẫu HTKT",
            legalRef: "Hồ sơ đấu nối"
        },
        { text: "Bản vẽ thỏa thuận TMB và đấu nối HTKT", key: "infra_drawings" }
    ],
    4: [
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Hồ sơ bản vẽ Thiết kế cơ sở của dự án", key: "basic_design_drawings" },
        { text: "Các công việc khác thuộc trách nhiệm của Tư vấn độc lập", key: "consultant_tasks" }
    ],
    5: [
        { text: "Giấy Ủy quyền", key: "power_of_attorney" },
        { text: "Hồ sơ khảo sát địa chất", key: "geology_report" },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Hồ sơ pháp lý của đơn vị Tư vấn thiết kế, Tư vấn thẩm tra, Đơn vị khảo sát địa chất,...", key: "partners_legal" },
        {
            text: "Tờ trình thẩm định Báo cáo nghiên cứu khả thi",
            key: "feasibility_submission",
            templateRef: "Mẫu số 01 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 01 - Tờ trình thẩm định BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_01_To_trinh_tham_dinh_BC_nghien_cuu_kha_thi.docx"
                },
                {
                    label: "Mẫu 05 - Văn bản đề nghị thẩm định BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_05_Van_ban_de_nghi_tham_dinh_BCNCKT.docx"
                }
            ]
        },
        { text: "Bản vẽ thiết kế cơ sở (Kiến trúc + Kết cấu + Hạ tầng + MEP)", key: "basic_design_docs" },
        { text: "Thuyết minh Thiết kế cơ sở (Kiến trúc + Kết cấu + Hạ tầng + MEP)", key: "basic_design_explanation" },
        { text: "Thuyết minh báo cáo nghiên cứu khả thi", key: "feasibility_report" },
        {
            text: "Báo cáo kết quả thẩm tra thiết kế cơ sở",
            key: "basic_design_review_report",
            templateRef: "Mẫu số 02 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 02 - Báo cáo kết quả thẩm tra thiết kế xây dựng trong BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_02_Bao_cao_kq_tham_tra_tk_xay_dung_trong_BCNCKT.docx"
                }
            ]
        },
        { text: "Bản vẽ thiết kế cơ sở đã được thẩm tra", key: "basic_design_reviewed_drawings" },
        { text: "Văn bản chấp thuận Quy hoạch 1/500 + bản vẽ Quy hoạch được chấp thuận", key: "approval_1_500" },
        { text: "Văn bản thỏa thuận, xác nhận về việc đấu nối hạ tầng kỹ thuật của dự án (điện, nước, giao thông...)", key: "technical_infrastructure_connection_agreement" },
        { text: "Dữ liệu BIM (Cấp II trở lên, nhóm B)", key: "bim_data" }
    ],
    6: [
        {
            text: "Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án",
            key: "construction_review_report",
            templateRef: "Mẫu số 11 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 11 - Báo cáo kết quả thẩm tra TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_11_Bao_cao_kq_tham_tra_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        {
            text: "Thông báo kết quả thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
            key: "post_approval_design_appraisal_notice",
            templateRef: "Mẫu số 12 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 12 - Thông báo kết quả thẩm định TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_12_Thong_bao_kq_tham_dinh_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        { text: "Bản vẽ thiết kế xây dựng sau phê duyệt đã được thẩm tra", key: "construction_reviewed_drawings" },
        { text: "Thuyết minh thiết kế đã được thẩm tra", key: "post_approval_design_reviewed_explanation" },
        {
            text: "Quyết định phê duyệt dự án đầu tư xây dựng công trình",
            key: "project_approval",
            templateRef: "Mẫu số 09, 10 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 09 - Quyết định phê duyệt dự án BCNCKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_09_Quyet_dinh_phe_duyet_du_an_BCNCKT.docx"
                },
                {
                    label: "Mẫu 10 - Quyết định phê duyệt dự án BCKTKT",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_10_Quyet_dinh_phe_duyet_du_an_BCKTKT.docx"
                }
            ]
        },
        {
            text: "Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
            key: "drawing_approval",
            templateRef: "Mẫu số 13 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 13 - Quyết định phê duyệt TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_13_Quyet_dinh_phe_duyet_tkxd_sau_phe_duyet.docx"
                }
            ]
        }
    ],
    7: [
        {
            text: "Văn bản đề nghị thẩm duyệt thiết kế về phòng cháy và chữa cháy",
            key: "fire_request",
            templateRef: "Mẫu PC11",
            legalRef: "Nghị định 105/2025/NĐ-CP"
        },
        { text: "Giấy tờ đất đai hợp pháp hoặc văn bản chủ trương đầu tư/xây dựng", key: "land_docs" },
        { text: "Hồ sơ thiết kế kỹ thuật / thi công thể hiện chi tiết PCCC", key: "fire_design" }
    ],
    8: [
        {
            text: "Đơn đề nghị cấp giấy phép xây dựng mới",
            key: "permit_request",
            isConditionalPermit: true,
            templateRef: "Mẫu số 01 Phụ lục II",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 01 - Đơn đề nghị cấp giấy phép xây dựng mới",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_01_Don_de_nghi_cap_giay_phep_xay_dung_moi.docx"
                },
                {
                    label: "Mẫu 02 - Đơn đề nghị điều chỉnh, gia hạn, cấp lại GPXD",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_02_Don_de_nghi_dieu_chinh_gia_han_cap_lai_GPXD.docx"
                }
            ]
        },
        {
            text: "Giấy phép xây dựng mới/điều chỉnh/gia hạn",
            key: "construction_permit_certificate",
            templateRef: "Mẫu số 03 Phụ lục II",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 03 - Giấy phép xây dựng mới, điều chỉnh, gia hạn",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_II/ND_217_2026_PLII_Mau_03_Giay_phep_xay_dung_moi_dieu_chinh_gia_han.docx"
                }
            ]
        },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Hồ sơ pháp lý của đơn vị Tư vấn thiết kế, Tư vấn thẩm tra, Đơn vị khảo sát địa chất,...", key: "partners_legal" },
        {
            text: "Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án",
            key: "construction_review_report",
            templateRef: "Mẫu số 11 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 11 - Báo cáo kết quả thẩm tra TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_11_Bao_cao_kq_tham_tra_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        { text: "Thuyết minh thiết kế đã được thẩm tra", key: "construction_design_reviewed_explanation" },
        { text: "Bản vẽ thiết kế xây dựng sau phê duyệt đã được thẩm tra", key: "construction_reviewed_drawings" },
        {
            text: "Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
            key: "drawing_approval",
            templateRef: "Mẫu số 13 Phụ lục I",
            legalRef: "Nghị định 217/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Mẫu 13 - Quyết định phê duyệt TKXD sau phê duyệt",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_I/ND_217_2026_PLI_Mau_13_Quyet_dinh_phe_duyet_tkxd_sau_phe_duyet.docx"
                }
            ]
        },
        { text: "Văn bản chấp thuận Quy hoạch 1/500 + bản vẽ Quy hoạch được chấp thuận", key: "approval_1_500" },
        { text: "Văn bản thỏa thuận, xác nhận về việc đấu nối hạ tầng kỹ thuật của dự án (điện, nước, giao thông...)", key: "permit_technical_infrastructure_connection_agreement" },
        { text: "Hồ sơ khảo sát địa chất", key: "geology_report" },
        { text: "DTM/ Giấy phép môi trường/ Giấy tiếp nhận hồ sơ đăng ký môi trường", key: "env_permit" },
        { text: "Thẩm định thiết kế hệ thống PCCC kèm bản vẽ thẩm định", key: "fire_approval" },
        { text: "Thông báo khởi công gửi cơ quan thẩm quyền", key: "start_notice" }
    ],
    9: [
        { text: "Hồ sơ quản lý chất lượng công trình", key: "quality_docs" },
        { text: "Hồ sơ hoàn công", key: "as_built_drawings" },
        { text: "Văn bản chấp thuận nghiệm thu PCCC", key: "fire_acceptance" },
        { text: "Giấy phép/Văn bản chấp thuận nghiệm thu bảo vệ môi trường", key: "env_acceptance" },
        { text: "Báo cáo kết quả kiểm tra công tác nghiệm thu của Cơ quan chuyên môn", key: "inspection_report" },
        { text: "Bàn giao đưa công trình vào vận hành", key: "handover" }
    ]
};

const PROJECT_ASSIGNEES = [
    'Chưa phân công',
    'Mr.Kim',
    'Ms.GIang',
    'Mr.Phương',
    'Mr.Phúc KC',
    'Mr.Nhật KC',
    'Mr.Long KC',
    'Mr.Hoàng',
    'Mr. Phong',
    'Mr.Phúc KT',
    'Mr.Danh',
    'Mr.Chuong',
    'Mr.Thế',
    'Mr.Hùng',
    'Ms.Nguyên',
    'Mr.Tuấn',
    'Mr.Hiệp',
    'Mr.Nhân',
    'Mr.Long MEP',
    'Mr.Nhật MEP'
];

const TRACKER_STEP_IDS = [1, 2, 3, 4, 5, 6, 7, 8];

function getTrackerSteps() {
    return STEPS_DATA.filter(step => TRACKER_STEP_IDS.includes(step.id));
}

function getTrackerStepTitle(step) {
    if (step.id === 1) return 'Giấy tờ pháp lý của Chủ đầu tư';
    if (step.id === 2) return 'Quy hoạch dự án 1/500';
    if (step.id === 8) return 'Giấy phép xây dựng và Thông báo khởi công';
    return step.title;
}

function isItemCompleted(project, stepId, itemIndex, item) {
    if (project.completedSteps.includes(stepId)) return true;
    if (item.isAutoFromStep1 && project.completedSteps.includes(1)) {
        return true;
    }
    if (stepId === 8 && item.isConditionalPermit && project.appraisalType === 'cqcm') {
        return true;
    }
    if (project.checkedItems && project.checkedItems[stepId]) {
        return project.checkedItems[stepId].includes(itemIndex);
    }
    return false;
}

function getProjectProcedureSummary(project) {
    const total = TRACKER_STEP_IDS.reduce((sum, stepId) => sum + (STEP_DOCUMENTS[stepId] || []).length, 0);
    let done = 0;

    TRACKER_STEP_IDS.forEach(stepId => {
        const items = STEP_DOCUMENTS[stepId] || [];
        items.forEach((item, idx) => {
            if (isItemCompleted(project, stepId, idx, item)) done += 1;
        });
    });

    const remainingActive = Math.max(0, (STEP_DOCUMENTS[project.activeStep] || []).length - (project.checkedItems?.[project.activeStep]?.length || 0));
    const status = calculateProjectStatus(project);
    const overdue = status === 'overdue' ? remainingActive : 0;
    const dueSoon = status === 'warning' ? remainingActive : 0;
    const inProgress = Math.max(0, total - done - overdue - dueSoon);

    return {
        total,
        done,
        inProgress,
        overdue,
        dueSoon,
        progress: total ? Math.round((done / total) * 100) : 0
    };
}

function getStepAssignee(project, stepId, isDone, isActive) {
    const assigned = project.stepAssignees?.[stepId];
    if (assigned && PROJECT_ASSIGNEES.includes(assigned)) return assigned;
    return 'Chưa phân công';
}

function getChecklistComment(project, stepId, itemIndex) {
    const value = project.itemComments?.[stepId]?.[itemIndex];
    if (!value) return null;
    if (typeof value === 'string') {
        return { text: value, done: false };
    }
    return {
        text: value.text || '',
        done: Boolean(value.done)
    };
}

function renderAssigneeOptions(value) {
    return PROJECT_ASSIGNEES.map(name =>
        `<option value="${escapeHtml(name)}" ${name === value ? 'selected' : ''}>${escapeHtml(name)}</option>`
    ).join('');
}

function getTrackerProcedureStats(projectList = projects) {
    return projectList.reduce((acc, project) => {
        const summary = getProjectProcedureSummary(project);
        acc.total += summary.total;
        acc.done += summary.done;
        acc.inProgress += summary.inProgress;
        acc.overdue += summary.overdue;
        acc.dueSoon += summary.dueSoon;
        return acc;
    }, { total: 0, done: 0, inProgress: 0, overdue: 0, dueSoon: 0 });
}

function getTrackerProjectStats(projectList = projects) {
    return projectList.reduce((acc, project) => {
        const summary = getProjectProcedureSummary(project);
        const status = calculateProjectStatus(project);
        acc.total += 1;
        if (summary.progress >= 100) {
            acc.done += 1;
        } else if (status === 'overdue') {
            acc.overdue += 1;
        } else if (status === 'warning') {
            acc.dueSoon += 1;
        } else {
            acc.inProgress += 1;
        }
        return acc;
    }, { total: 0, done: 0, inProgress: 0, overdue: 0, dueSoon: 0 });
}

function updateDashboardDonutChart(stats) {
    const totalCount = stats.total || 0;
    const parts = [
        { value: stats.done || 0, color: 'var(--accent-green)' },
        { value: stats.inProgress || 0, color: 'var(--accent-orange)' },
        { value: stats.overdue || 0, color: 'var(--accent-red)' },
        { value: stats.dueSoon || 0, color: 'var(--accent-purple)' }
    ];

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.textContent = value;
    };

    setText('donutTotalCount', totalCount);
    setText('donutDoneProcedures', `${stats.done} (${formatPercent(stats.done, totalCount)})`);
    setText('donutInProgressProcedures', `${stats.inProgress} (${formatPercent(stats.inProgress, totalCount)})`);
    setText('donutOverdue', `${stats.overdue} (${formatPercent(stats.overdue, totalCount)})`);
    setText('donutDueSoonProcedures', `${stats.dueSoon} (${formatPercent(stats.dueSoon, totalCount)})`);
    setText('donutOnTrack', stats.done);
    setText('donutWarning', stats.dueSoon);

    const svgEl = document.getElementById('donutChartSvg');
    if (!svgEl) return;

    if (totalCount === 0) {
        svgEl.innerHTML = `<circle cx="21" cy="21" r="15.915" fill="transparent" stroke="var(--panel-border)" stroke-width="4.5"></circle>`;
        return;
    }

    let offset = 0;
    svgEl.innerHTML = parts.map(part => {
        if (!part.value) return '';
        const percent = (part.value / totalCount) * 100;
        const circle = `<circle cx="21" cy="21" r="15.915" fill="transparent" stroke="${part.color}" stroke-width="5" stroke-dasharray="${percent} ${100 - percent}" stroke-dashoffset="${-offset}" stroke-linecap="round"></circle>`;
        offset += percent;
        return circle;
    }).join('');
}

function formatPercent(value, total) {
    if (!total) return '0%';
    return `${((value / total) * 100).toFixed(1)}%`;
}

function getProjectOwner(project) {
    if (String(project?.investor || '').trim()) return String(project.investor).trim();
    const owners = {
        1: 'Công ty CP Alpha',
        2: 'Công ty TNHH Beta',
        3: 'Công ty CP Gamma'
    };
    return owners[project.id] || 'Chủ đầu tư đang cập nhật';
}

function getLocationLabel(location) {
    return location === 'kcn' ? 'KCN/CCN tập trung' : 'Đất riêng lẻ';
}

function renderProjectRenderings(project) {
    const renderings = Array.isArray(project?.renderings) ? project.renderings.filter(item => item?.storagePath) : [];
    if (!renderings.length) return '';
    return `
        <section class="project-rendering-section" aria-labelledby="projectRenderingTitle">
            <div class="project-detail-section-title" id="projectRenderingTitle">Phối cảnh dự án</div>
            <div class="project-rendering-grid">
                ${renderings.map((item, index) => `
                    <figure class="project-rendering-card">
                        <div class="project-rendering-placeholder" data-rendering-path="${escapeHtml(item.storagePath)}">
                            <i class="fa-regular fa-image" aria-hidden="true"></i>
                            <span>Đang tải ảnh…</span>
                        </div>
                        <figcaption>${escapeHtml(item.name || `Phối cảnh ${index + 1}`)}</figcaption>
                    </figure>
                `).join('')}
            </div>
        </section>
    `;
}

async function hydrateProjectRenderings(container) {
    const placeholders = Array.from(container?.querySelectorAll?.('[data-rendering-path]') || []);
    await Promise.all(placeholders.map(async placeholder => {
        const url = await window.dLegalCloudStore?.getProjectRenderingUrl?.(placeholder.dataset.renderingPath);
        if (!url || !placeholder.isConnected) {
            if (placeholder.isConnected) placeholder.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i><span>Không tải được ảnh</span>';
            return;
        }
        const image = document.createElement('img');
        image.src = url;
        image.alt = placeholder.closest('figure')?.querySelector('figcaption')?.textContent || 'Phối cảnh dự án';
        image.loading = 'lazy';
        placeholder.replaceWith(image);
    }));
}

function getConstructionLevelLabel(level) {
    const labels = {
        'cap-i': 'Cấp I',
        'cap-ii': 'Cấp II',
        'cap-iii': 'Cấp III',
        'cap-iv': 'Cấp IV',
        'cap-v': 'Cấp V'
    };
    return labels[level] || 'Cấp II';
}

function getProjectProvince(project) {
    return project?.province || 'Thành phố Hồ Chí Minh';
}

function populateProvinceSelects() {
    if (!Array.isArray(VIETNAM_PROVINCES)) return;

    document.querySelectorAll('[data-province-filter]').forEach(select => {
        const currentValue = select.value || 'all';
        select.innerHTML = '<option value="all">Tất cả tỉnh/thành</option>' +
            VIETNAM_PROVINCES.map(province => `<option value="${escapeHtml(province)}">${escapeHtml(province)}</option>`).join('');
        select.value = VIETNAM_PROVINCES.includes(currentValue) ? currentValue : 'all';
    });

    document.querySelectorAll('[data-province-select]').forEach(select => {
        const currentValue = select.value || '';
        select.innerHTML = '<option value="">Chọn tỉnh/thành</option>' +
            VIETNAM_PROVINCES.map(province => `<option value="${escapeHtml(province)}">${escapeHtml(province)}</option>`).join('');
        select.value = VIETNAM_PROVINCES.includes(currentValue) ? currentValue : '';
    });
}

function getStatusText(status) {
    if (status === 'overdue') return 'Quá hạn';
    if (status === 'warning') return 'Sắp đến hạn';
    return 'Đang thực hiện';
}

function getTrackerSearchTerm() {
    const topSearch = document.getElementById('trackerSearchInput')?.value || '';
    const tableSearch = document.getElementById('trackerTableSearchInput')?.value || '';
    return `${topSearch} ${tableSearch}`.trim().toLowerCase();
}

function hasProjectAssignmentGap(project) {
    const assignees = Object.values(project.stepAssignees || {});
    return assignees.length === 0 || assignees.some(value => !value || value === 'Chưa phân công');
}

function hasLowProjectProgress(project) {
    return getProjectProcedureSummary(project).progress < 25;
}

function hasUnstartedProject(project) {
    return getProjectProcedureSummary(project).done === 0;
}

function hasProjectIssue(project) {
    return calculateProjectStatus(project) === 'overdue'
        || hasProjectAssignmentGap(project)
        || hasLowProjectProgress(project)
        || hasUnstartedProject(project);
}

function hasProjectInProgressProcedures(project) {
    return getProjectProcedureSummary(project).inProgress > 0;
}

function getFilteredTrackerProjects() {
    const statusFilter = document.getElementById('trackerStatusFilter')?.value || currentProjFilter || 'all';
    const locationFilter = document.getElementById('trackerLocationFilter')?.value || 'all';
    const constructionLevelFilter = document.getElementById('trackerScaleFilter')?.value || 'all';
    const search = getTrackerSearchTerm();

    return projects.filter(project => {
        const status = calculateProjectStatus(project);
        const activeStep = STEPS_DATA.find(s => s.id === project.activeStep);
        const activeStepTitle = activeStep ? getTrackerStepTitle(activeStep) : '';
        const projectProvince = getProjectProvince(project);
        const constructionLevel = project.constructionLevel || 'cap-ii';
        const projectCode = project.code || `DA-${String(project.id).padStart(4, '0')}`;
        const haystack = `${projectCode} ${project.name} ${getProjectOwner(project)} ${activeStepTitle} ${projectProvince} ${getConstructionLevelLabel(constructionLevel)}`.toLowerCase();
        if (statusFilter !== 'all' && status !== statusFilter) return false;
        if (currentBottleneckFilter === 'unassigned' && !hasProjectAssignmentGap(project)) return false;
        if (currentBottleneckFilter === 'low-progress' && !hasLowProjectProgress(project)) return false;
        if (currentBottleneckFilter === 'unstarted' && !hasUnstartedProject(project)) return false;
        if (currentBottleneckFilter === 'issues' && !hasProjectIssue(project)) return false;
        if (currentBottleneckFilter === 'in-progress' && !hasProjectInProgressProcedures(project)) return false;
        if (locationFilter !== 'all' && projectProvince !== locationFilter) return false;
        if (constructionLevelFilter !== 'all' && constructionLevel !== constructionLevelFilter) return false;
        if (search && !haystack.includes(search)) return false;
        return true;
    });
}

function handleTrackerFilters() {
    const statusFilter = document.getElementById('trackerStatusFilter')?.value;
    if (statusFilter) currentProjFilter = statusFilter;
    currentBottleneckFilter = 'all';
    resetTrackerChartPaging();
    renderTracker();
    renderGlobalSearchResults();
}

function resetTrackerFilters() {
    ['trackerStatusFilter', 'trackerLocationFilter', 'trackerScaleFilter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = 'all';
    });
    ['trackerSearchInput', 'trackerTableSearchInput'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.value = '';
    });
    currentProjFilter = 'all';
    currentBottleneckFilter = 'all';
    resetTrackerChartPaging();
    renderTracker();
}

function syncTrackerTableSearch(value) {
    const tableSearch = document.getElementById('trackerTableSearchInput');
    if (tableSearch) tableSearch.value = value;
    resetTrackerChartPaging();
    renderTracker();
}

function syncTrackerChartFiltersFromMain() {
    const pairs = [
        ['trackerStatusFilter', 'trackerChartStatusFilter'],
        ['trackerLocationFilter', 'trackerChartLocationFilter']
    ];

    pairs.forEach(([sourceId, targetId]) => {
        const source = document.getElementById(sourceId);
        const target = document.getElementById(targetId);
        if (source && target) target.value = source.value || 'all';
    });
}

function handleTrackerChartFilters() {
    const pairs = [
        ['trackerChartStatusFilter', 'trackerStatusFilter'],
        ['trackerChartLocationFilter', 'trackerLocationFilter']
    ];

    pairs.forEach(([sourceId, targetId]) => {
        const source = document.getElementById(sourceId);
        const target = document.getElementById(targetId);
        if (source && target) target.value = source.value || 'all';
    });

    const scaleFilter = document.getElementById('trackerScaleFilter');
    if (scaleFilter) scaleFilter.value = 'all';

    handleTrackerFilters();
}

function showTrackerAlerts() {
    const statusFilter = document.getElementById('trackerStatusFilter');
    if (statusFilter) statusFilter.value = 'overdue';
    currentProjFilter = 'overdue';
    resetTrackerChartPaging();
    renderTracker();
}

function getReadNotificationIds() {
    try {
        return JSON.parse(localStorage.getItem('tracker_read_notifications') || '[]');
    } catch (e) {
        return [];
    }
}

function saveReadNotificationIds(ids) {
    localStorage.setItem('tracker_read_notifications', JSON.stringify([...new Set(ids)]));
}

function getTrackerNotifications() {
    return projects
        .map(project => {
            const status = calculateProjectStatus(project);
            if (status !== 'overdue' && status !== 'warning') return null;

            const days = getDaysToDeadline(project);
            const step = STEPS_DATA.find(item => item.id === project.activeStep);
            const deadline = project.deadlines?.[project.activeStep] || '';
            return {
                id: `${project.id}-${project.activeStep}-${deadline}-${status}`,
                project,
                status,
                days,
                step,
                title: status === 'overdue' ? 'Dự án quá hạn xử lý' : 'Dự án sắp đến hạn',
                message: `${step?.title || 'Thủ tục pháp lý'} - ${project.name}`,
                badge: days < 0 ? `${Math.abs(days)} ngày trễ` : days === 0 ? 'Đến hạn hôm nay' : `Còn ${days} ngày`
            };
        })
        .filter(Boolean)
        .sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
}

function getUnreadNotifications() {
    const readIds = new Set(getReadNotificationIds());
    return getTrackerNotifications().filter(item => !readIds.has(item.id));
}

function updateNotificationBadge() {
    const badge = document.getElementById('trackerAlertCount');
    if (!badge) return;
    const count = getUnreadNotifications().length;
    badge.textContent = count;
    badge.hidden = count === 0;
}

function renderNotificationPanel() {
    const panel = document.getElementById('notificationPanel');
    if (!panel) return;

    const readIds = new Set(getReadNotificationIds());
    const notifications = getTrackerNotifications();
    const unreadCount = notifications.filter(item => !readIds.has(item.id)).length;
    panel.innerHTML = `
        <div class="popover-head">
            <strong>Thông báo pháp lý</strong>
            <button type="button" onclick="markAllNotificationsRead()" ${unreadCount ? '' : 'disabled'}>Đánh dấu đã đọc tất cả</button>
        </div>
        <div class="popover-list">
            ${notifications.length ? notifications.map(item => {
        const isRead = readIds.has(item.id);
        return `
                <button type="button" class="popover-item ${isRead ? 'read' : 'unread'}" onclick="openNotificationProject(${item.project.id}, '${item.id}')">
                    <span class="popover-item-icon"><i class="fa-solid ${item.status === 'overdue' ? 'fa-triangle-exclamation' : 'fa-clock'}"></i></span>
                    <span>
                        <span class="popover-item-title">${escapeHtml(item.title)} · ${escapeHtml(item.badge)}${isRead ? '<small>Đã đọc</small>' : '<small>Mới</small>'}</span>
                        <span class="popover-item-meta">${escapeHtml(item.message)}</span>
                    </span>
                </button>
            `;
    }).join('') : '<div class="popover-empty">Không có thông báo.</div>'}
        </div>
    `;
}

function toggleNotificationPanel() {
    const panel = document.getElementById('notificationPanel');
    if (!panel) return;
    document.getElementById('globalSearchResults')?.setAttribute('hidden', '');
    renderNotificationPanel();
    panel.hidden = !panel.hidden;
}

function markAllNotificationsRead() {
    saveReadNotificationIds(getTrackerNotifications().map(item => item.id));
    updateNotificationBadge();
    renderNotificationPanel();
}

function markNotificationRead(notificationId) {
    if (!notificationId) return;
    saveReadNotificationIds([...getReadNotificationIds(), notificationId]);
    updateNotificationBadge();
}

function openNotificationProject(projectId, notificationId = '') {
    markNotificationRead(notificationId);
    const panel = document.getElementById('notificationPanel');
    if (panel) panel.hidden = true;
    selectProject(projectId);
}

function getGlobalSearchMatches() {
    const input = document.getElementById('trackerSearchInput');
    const term = (input?.value || '').trim().toLowerCase();
    if (!term) return [];

    const projectMatches = projects
        .map(project => {
            const step = STEPS_DATA.find(item => item.id === project.activeStep);
            const projectCode = project.code || `DA-${String(project.id).padStart(4, '0')}`;
            const text = `${projectCode} ${project.name} ${getProjectOwner(project)} ${getProjectProvince(project)} ${step?.title || ''}`.toLowerCase();
            if (!text.includes(term)) return null;
            return {
                type: 'Dự án',
                icon: 'fa-folder-open',
                title: project.name,
                meta: `${projectCode} · ${getProjectProvince(project)} · ${step?.title || 'Chưa có bước hiện tại'}`,
                action: `openSearchProject(${project.id})`
            };
        })
        .filter(Boolean);

    const stepMatches = STEPS_DATA
        .filter(step => `${step.title} ${step.summary || ''}`.toLowerCase().includes(term))
        .slice(0, 4)
        .map(step => ({
            type: 'Quy trình',
            icon: 'fa-route',
            title: step.title,
            meta: `Giai đoạn ${step.id}`,
            action: `openSearchStep(${step.id})`
        }));

    const docMatches = (Array.isArray(LEGAL_DOCS) ? LEGAL_DOCS : [])
        .filter(doc => `${doc.id} ${doc.title} ${doc.field} ${doc.summary}`.toLowerCase().includes(term))
        .slice(0, 5)
        .map(doc => ({
            type: 'Văn bản',
            icon: 'fa-book-open-reader',
            title: doc.id,
            meta: `${doc.title} · ${doc.field}`,
            action: `openSearchDoc(${doc.stt})`
        }));

    return [...projectMatches, ...stepMatches, ...docMatches].slice(0, 10);
}

function renderGlobalSearchResults() {
    const panel = document.getElementById('globalSearchResults');
    const input = document.getElementById('trackerSearchInput');
    if (!panel || !input) return;

    const term = input.value.trim();
    if (!term) {
        panel.hidden = true;
        panel.innerHTML = '';
        return;
    }

    const matches = getGlobalSearchMatches();
    document.getElementById('notificationPanel')?.setAttribute('hidden', '');
    panel.hidden = false;
    panel.innerHTML = `
        <div class="popover-head"><strong>Kết quả tìm kiếm</strong><span>${matches.length} kết quả</span></div>
        <div class="popover-list">
            ${matches.length ? matches.map(item => `
                <button type="button" class="popover-item" onclick="${item.action}">
                    <span class="popover-item-icon"><i class="fa-solid ${item.icon}"></i></span>
                    <span>
                        <span class="popover-item-title">${escapeHtml(item.title)} <small>${escapeHtml(item.type)}</small></span>
                        <span class="popover-item-meta">${escapeHtml(item.meta)}</span>
                    </span>
                </button>
            `).join('') : '<div class="popover-empty">Không tìm thấy nội dung phù hợp.</div>'}
        </div>
    `;
}

function closeGlobalSearchResults() {
    const panel = document.getElementById('globalSearchResults');
    if (panel) panel.hidden = true;
}

function openSearchProject(projectId) {
    closeGlobalSearchResults();
    selectProject(projectId);
}

function openSearchStep(stepId) {
    closeGlobalSearchResults();
    switchTab('roadmap');
    selectStep(stepId);
}

function openSearchDoc(sttId) {
    closeGlobalSearchResults();
    switchTab('library');
    openDocModal(sttId);
}

function showTrackerSchedule() {
    const statusFilter = document.getElementById('trackerStatusFilter');
    if (statusFilter) statusFilter.value = 'warning';
    currentProjFilter = 'warning';
    renderTracker();
}

function showTrackerHelp() {
    alert('Dashboard Tổng quan dự án cho phép lọc dự án theo trạng thái, vị trí, quy mô; bấm từng dòng dự án để mở hồ sơ chi tiết; dùng form bên trái để khởi tạo dự án mới.');
}

function openProjectActions(projId) {
    const project = projects.find(item => item.id === projId);
    if (!project) return;

    openProjectDeleteConfirm(project);
}

function closeProjectDeleteConfirm() {
    document.getElementById('projectDeleteConfirmModal')?.remove();
}

function openProjectDeleteConfirm(project) {
    closeProjectDeleteConfirm();

    const modal = document.createElement('div');
    modal.id = 'projectDeleteConfirmModal';
    modal.className = 'project-delete-modal';
    modal.innerHTML = `
        <div class="project-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="projectDeleteTitle">
            <button type="button" class="project-delete-close" aria-label="Đóng" onclick="closeProjectDeleteConfirm()">
                <i class="fa-solid fa-xmark"></i>
            </button>
            <div class="project-delete-icon"><i class="fa-solid fa-shield-halved"></i></div>
            <h3 id="projectDeleteTitle">Xác nhận xóa dự án</h3>
            <p>Bạn có chắc muốn xóa dự án <strong>${escapeHtml(project.name)}</strong> khỏi danh sách đang theo dõi?</p>
            <div class="project-delete-actions">
                <button type="button" class="project-delete-cancel" onclick="closeProjectDeleteConfirm()">Hủy</button>
                <button type="button" class="project-delete-submit" onclick="confirmProjectDelete(${project.id})">
                    <i class="fa-regular fa-trash-can"></i> Xóa dự án
                </button>
            </div>
        </div>
    `;

    modal.addEventListener('click', event => {
        if (event.target === modal) closeProjectDeleteConfirm();
    });
    document.body.appendChild(modal);

    const submitButton = modal.querySelector('.project-delete-submit');
    submitButton?.focus();
    modal.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeProjectDeleteConfirm();
    });
}

function confirmProjectDelete(projId) {
    const project = projects.find(item => item.id === projId);
    if (!project) return;

    closeProjectDeleteConfirm();
    deleteProject(projId);
}

function renderTracker() {
    const tableBody = document.getElementById('projectsTableBody');
    if (!tableBody) return;

    populateProvinceSelects();
    const filteredProjects = getFilteredTrackerProjects();
    const countAll = projects.length;
    const countOnTrack = projects.filter(project => calculateProjectStatus(project) === 'on-track').length;
    const countWarning = projects.filter(project => calculateProjectStatus(project) === 'warning').length;
    const countOverdue = projects.filter(project => calculateProjectStatus(project) === 'overdue').length;
    const stats = getTrackerProcedureStats(projects);

    const setText = (id, value) => {
        const el = document.getElementById(id);
        if (el) el.innerText = value;
    };

    setText('statTotal', countAll);
    setText('statOnTrack', countOnTrack);
    setText('statWarning', countWarning);
    setText('statOverdue', countOverdue);
    setText('trackerOverdueBadge', countOverdue);
    updateNotificationBadge();
    setText('statProcedureTotal', stats.total);
    setText('statDoneProcedures', stats.done);
    setText('statDonePercent', formatPercent(stats.done, stats.total));
    setText('statInProgressProcedures', stats.inProgress);
    setText('statInProgressPercent', formatPercent(stats.inProgress, stats.total));
    setText('statOverdueProcedures', stats.overdue);
    setText('statOverduePercent', formatPercent(stats.overdue, stats.total));
    setText('statDueSoonProcedures', stats.dueSoon);
    setText('statDueSoonPercent', formatPercent(stats.dueSoon, stats.total));

    renderTrackerChartView(stats);
    renderTrackerStageProgressList();
    renderTrackerUpcomingList();
    renderTrackerRiskList(stats);
    updateTrackerOverviewModeUI();
    updateNotificationBadge();
    if (!document.getElementById('notificationPanel')?.hidden) renderNotificationPanel();

    if (!filteredProjects.length) {
        const emptyMessage = projects.length
            ? 'Không có dự án phù hợp với bộ lọc hiện tại.'
            : 'Chưa có dự án nào. Hãy thêm dự án mới để bắt đầu theo dõi pháp lý.';
        tableBody.innerHTML = `
                    <tr>
                        <td colspan="11" class="tracker-empty-projects">${emptyMessage}</td>
                    </tr>
                `;
    } else {
        tableBody.innerHTML = filteredProjects.map(project => {
            const status = calculateProjectStatus(project);
            const summary = getProjectProcedureSummary(project);
            const activeStep = STEPS_DATA.find(s => s.id === project.activeStep);
            const activeStepTitle = activeStep ? getTrackerStepTitle(activeStep) : `Bước ${project.activeStep}`;
            const statusClass = status === 'overdue' ? 'red' : status === 'warning' ? 'yellow' : 'green';
            const dueSoonCount = status === 'warning' ? Math.max(1, summary.dueSoon) : 0;
            const overdueCount = status === 'overdue' ? Math.max(1, summary.overdue) : 0;

            return `
                        <tr onclick="selectProject(${project.id})" class="${project.id === currentActiveProjectId ? 'active-row' : ''}">
                            <td class="tracker-code-cell">${escapeHtml(project.code || `DA-${String(project.id).padStart(4, '0')}`)}</td>
                            <td>
                                <div class="tracker-project-name-cell">
                                    <div>
                                        <strong>${escapeHtml(project.name)}</strong>
                                        <small>${escapeHtml(getProjectProvince(project))}</small>
                                    </div>
                                </div>
                            </td>
                            <td class="tracker-level-cell">${escapeHtml(getConstructionLevelLabel(project.constructionLevel))}</td>
                            <td class="tracker-count-cell"><strong>${summary.total}</strong></td>
                            <td class="tracker-num green"><strong>${summary.done}</strong><small>${formatPercent(summary.done, summary.total)}</small></td>
                            <td class="tracker-num orange"><strong>${summary.inProgress}</strong><small>${formatPercent(summary.inProgress, summary.total)}</small></td>
                            <td class="tracker-num red"><strong>${overdueCount}</strong><small>${formatPercent(overdueCount, summary.total)}</small></td>
                            <td class="tracker-num purple"><strong>${dueSoonCount}</strong><small>${formatPercent(dueSoonCount, summary.total)}</small></td>
                            <td class="tracker-progress-td">
                                <div class="tracker-progress-cell">
                                    <span>${summary.progress}%</span>
                                    <div><i style="width:${summary.progress}%"></i></div>
                                </div>
                            </td>
                            <td class="tracker-status-cell"><span class="tracker-status-pill ${statusClass}">${getStatusText(status)}</span></td>
                            <td class="tracker-action-cell">
                                <div class="tracker-row-actions">
                                    ${canEditProjectWorkspace() ? `<button type="button" class="tracker-delete-btn" title="Xóa dự án" aria-label="Xóa dự án ${escapeHtml(project.name)}" onclick="event.stopPropagation(); openProjectActions(${project.id})"><i class="fa-regular fa-trash-can"></i></button>` : ''}
                                </div>
                            </td>
                        </tr>
                    `;
        }).join('');
    }

    document.querySelectorAll('.tracker-kpi-card').forEach(card => card.classList.remove('active-filter'));
    const activeCardId = currentProjFilter === 'all' ? 'statTotal' :
        currentProjFilter === 'on-track' ? 'statDoneProcedures' :
            currentProjFilter === 'warning' ? 'statInProgressProcedures' : 'statOverdueProcedures';
    document.getElementById(activeCardId)?.closest('.tracker-kpi-card')?.classList.add('active-filter');

    renderProjectHealthCards();
    renderPriorityActionCenter();
}

function toggleTrackerOverviewMode() {
    trackerOverviewMode = trackerOverviewMode === 'chart' ? 'detail' : 'chart';
    localStorage.setItem('tracker_overview_mode', trackerOverviewMode);
    updateTrackerOverviewModeUI();
    renderTrackerChartView(getTrackerProcedureStats(projects));
}

function updateTrackerOverviewModeUI() {
    const btn = document.getElementById('trackerOverviewModeBtn');
    const icon = document.getElementById('trackerOverviewModeIcon');
    const dashboard = document.getElementById('trackerDashboardView');
    const chartView = document.getElementById('trackerChartView');
    const isTrackerTab = currentTab === 'tracker';
    const isChartMode = trackerOverviewMode === 'chart';

    if (btn) {
        btn.hidden = !isTrackerTab;
        btn.classList.toggle('active', isTrackerTab && isChartMode);
        btn.title = isChartMode ? 'Chuyển sang dạng chi tiết' : 'Chuyển sang dạng biểu đồ';
        btn.setAttribute('aria-label', btn.title);
    }
    if (icon) {
        icon.className = isChartMode ? 'fa-solid fa-table-list' : 'fa-solid fa-chart-pie';
    }
    if (dashboard) {
        dashboard.classList.toggle('chart-mode', isTrackerTab && isChartMode);
    }
    if (chartView) {
        chartView.classList.toggle('hidden', !isChartMode);
    }
}

function buildConicGradient(parts) {
    const activeParts = parts.filter(part => part.value > 0);
    const total = activeParts.reduce((sum, part) => sum + part.value, 0);
    if (!total) return 'var(--progress-track)';

    let cursor = 0;
    return `conic-gradient(${activeParts.map(part => {
        const start = cursor;
        const end = cursor + (part.value / total) * 100;
        cursor = end;
        return `${part.color} ${start}% ${end}%`;
    }).join(', ')})`;
}

function renderTrackerChartView(stats = getTrackerProcedureStats(projects)) {
    const holder = document.getElementById('trackerChartView');
    if (!holder) return;

    const scaleFilter = document.getElementById('trackerScaleFilter');
    if (scaleFilter && scaleFilter.value !== 'all') scaleFilter.value = 'all';

    const projectStats = getTrackerProjectStats(projects);
    const completedPct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
    const inProgressPct = stats.total ? Math.round((stats.inProgress / stats.total) * 100) : 0;
    const overduePct = stats.total ? Math.round((stats.overdue / stats.total) * 100) : 0;
    const dueSoonPct = stats.total ? Math.round((stats.dueSoon / stats.total) * 100) : 0;
    const projectRows = projects.map(project => {
        const summary = getProjectProcedureSummary(project);
        const status = calculateProjectStatus(project);
        const code = project.code || `DA-${String(project.id).padStart(4, '0')}`;
        return { project, code, summary, status };
    });
    const procedureParts = [
        { label: 'Hoàn thành', value: stats.done, pct: completedPct, color: 'var(--accent-green)' },
        { label: 'Đang thực hiện', value: stats.inProgress, pct: inProgressPct, color: 'var(--accent-blue)' },
        { label: 'Sắp đến hạn', value: stats.dueSoon, pct: dueSoonPct, color: 'var(--accent-gold)' },
        { label: 'Quá hạn', value: stats.overdue, pct: overduePct, color: 'var(--accent-red)' }
    ];
    const riskRows = [
        { label: 'Dự án trễ hạn', value: projects.filter(project => calculateProjectStatus(project) === 'overdue').length, color: 'var(--accent-red)', action: "filterProjects('overdue')" },
        { label: 'Thiếu người phụ trách', value: projects.filter(hasProjectAssignmentGap).length, color: 'var(--accent-orange)', action: "filterProjectBottleneck('unassigned')" },
        { label: 'Tiến độ dưới 25%', value: projects.filter(hasLowProjectProgress).length, color: '#f5b82e', action: "filterProjectBottleneck('low-progress')" },
        { label: 'Chưa khởi động hồ sơ', value: projects.filter(hasUnstartedProject).length, color: 'var(--accent-blue)', action: "filterProjectBottleneck('unstarted')" }
    ];
    const riskTotal = riskRows.reduce((sum, item) => sum + item.value, 0);
    const matrixSteps = getTrackerSteps();
    const matrixRows = projectRows.map(row => ({
        ...row,
        steps: matrixSteps.map(step => {
            const items = STEP_DOCUMENTS[step.id] || [];
            const checkedItems = row.project.checkedItems?.[step.id] || [];
            const done = items.reduce((sum, item, index) => sum + (isItemCompleted(row.project, step.id, index, item) ? 1 : 0), 0);
            const total = items.length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            const isComplete = pct >= 100 || (row.project.completedSteps || []).includes(step.id);
            const isActive = row.project.activeStep === step.id;
            const isStarted = done > 0 || checkedItems.length > 0;
            let state = 'idle';
            let label = 'Chưa chạy';
            if (isComplete) {
                state = 'complete';
                label = 'Hoàn thành';
            } else if (isActive && row.status === 'overdue') {
                state = 'overdue';
                label = 'Quá hạn';
            } else if (isActive && row.status === 'warning') {
                state = 'warning';
                label = 'Sắp đến hạn';
            } else if (isActive) {
                state = 'active';
                label = 'Đang thực hiện';
            } else if (isStarted) {
                state = 'started';
                label = 'Đã khởi động';
            }
            const startDate = row.project.startDates?.[step.id] || '';
            const deadline = row.project.deadlines?.[step.id] || '';
            const assignee = getStepAssignee(row.project, step.id, isComplete, isActive);
            return { step, title: getTrackerStepTitle(step), done, total, pct, state, label, startDate, deadline, assignee };
        })
    }));
    const today = getLocalToday();
    const upcoming = projects
        .flatMap(project => getTrackerSteps()
            .filter(step => !project.completedSteps.includes(step.id))
            .map(step => {
                const deadline = project.deadlines?.[step.id] || '';
                if (!deadline) return null;
                const date = parseDateInput(deadline);
                if (!date) return null;
                const days = Math.ceil((date.getTime() - today.getTime()) / (1000 * 3600 * 24));
                return { project, step, deadline, date, days };
            })
            .filter(Boolean))
        .filter(item => item.days >= 0)
        .sort((a, b) => a.days - b.days)
        .slice(0, 5);
    const formatCompact = value => new Intl.NumberFormat('vi-VN').format(value || 0);
    const formatDate = value => formatVietnamDate(value);
    const renderTimelineDate = value => {
        const date = parseDateInput(value);
        if (!date) return '<strong>--</strong><span>THG --</span>';
        return `<strong>${date.getDate()}</strong><span>THG ${date.getMonth() + 1}</span>`;
    };
    const getStepTone = cell => {
        if (cell.state === 'complete') return 'done';
        if (cell.state === 'overdue') return 'danger';
        if (cell.state === 'warning') return 'warn';
        if (cell.state === 'idle') return 'zero';
        return 'active';
    };
    const getHeatTone = cell => {
        if (cell.state === 'complete') return 'hg';
        if (cell.state === 'overdue') return 'hr';
        if (cell.state === 'warning') return 'ho';
        if (cell.state === 'idle') return 'hx';
        return 'hb';
    };
    const getOverallTone = progress => {
        if (progress >= 100) return 'done';
        if (progress > 0 && progress < 25) return 'warn';
        return progress ? 'active' : 'zero';
    };
    const getStepIcon = stepId => {
        const icons = {
            1: 'fa-scale-balanced',
            2: 'fa-map-location-dot',
            3: 'fa-plug-circle-bolt',
            4: 'fa-leaf',
            5: 'fa-clipboard-check',
            6: 'fa-drafting-compass',
            7: 'fa-fire-extinguisher',
            8: 'fa-file-signature',
            9: 'fa-helmet-safety'
        };
        return icons[stepId] || 'fa-folder-open';
    };
    const getCompactStepTitle = title => title
        .replace('Giấy tờ pháp lý của ', 'Giấy tờ pháp lý<br>')
        .replace('Giấy phép xây dựng và Thông báo khởi công', 'GPXD &<br>TB khởi công')
        .replace('Thẩm định BCNCKT và phê duyệt dự án', 'Thẩm định<br>BCNCKT')
        .replace('Thiết kế sau phê duyệt dự án', 'Thiết kế<br>sau phê duyệt')
        .replace('Thi công, nghiệm thu, vận hành', 'Thi công<br>nghiệm thu')
        .replace('Quy hoạch dự án 1/500', 'Quy hoạch<br>1/500')
        .replace('Đấu nối hạ tầng', 'Đấu nối<br>hạ tầng')
        .replace('Thẩm định PCCC', 'PCCC');
    const emptyState = '<div class="tracker-chart-empty">Chưa có dữ liệu dự án.</div>';
    const filteredProjectIds = new Set(getFilteredTrackerProjects().map(project => project.id));
    const visibleMatrixRows = matrixRows.filter(row => filteredProjectIds.has(row.project.id));
    const progressPageSize = 5;
    const heatmapPageSize = 10;
    const mobileHeatmapPageSize = 3;
    const progressTotalPages = Math.max(1, Math.ceil(visibleMatrixRows.length / progressPageSize));
    const heatmapTotalPages = Math.max(1, Math.ceil(visibleMatrixRows.length / heatmapPageSize));
    const mobileHeatmapTotalPages = Math.max(1, Math.ceil(visibleMatrixRows.length / mobileHeatmapPageSize));
    trackerChartProgressPage = Math.min(Math.max(1, trackerChartProgressPage || 1), progressTotalPages);
    trackerChartHeatmapPage = Math.min(Math.max(1, trackerChartHeatmapPage || 1), heatmapTotalPages);
    trackerChartMobileHeatmapPage = Math.min(Math.max(1, trackerChartMobileHeatmapPage || 1), mobileHeatmapTotalPages);
    const progressStart = (trackerChartProgressPage - 1) * progressPageSize;
    const heatmapStart = (trackerChartHeatmapPage - 1) * heatmapPageSize;
    const mobileHeatmapStart = (trackerChartMobileHeatmapPage - 1) * mobileHeatmapPageSize;
    const pagedProgressRows = visibleMatrixRows.slice(progressStart, progressStart + progressPageSize);
    const heatProjects = visibleMatrixRows.slice(heatmapStart, heatmapStart + heatmapPageSize);
    const mobileHeatProjects = visibleMatrixRows.slice(mobileHeatmapStart, mobileHeatmapStart + mobileHeatmapPageSize);
    const hasProgressPages = visibleMatrixRows.length > progressPageSize;
    const hasHeatmapPages = visibleMatrixRows.length > heatmapPageSize;
    const hasMobileHeatmapPages = visibleMatrixRows.length > mobileHeatmapPageSize;
    if (trackerChartMobileProjectId && !visibleMatrixRows.some(row => row.project.id === trackerChartMobileProjectId)) {
        trackerChartMobileProjectId = null;
    }
    const mobileSelectedRow = visibleMatrixRows.find(row => row.project.id === trackerChartMobileProjectId) || visibleMatrixRows[0] || null;
    if (mobileSelectedRow && trackerChartMobileProjectId !== mobileSelectedRow.project.id) {
        trackerChartMobileProjectId = mobileSelectedRow.project.id;
    }
    if (trackerChartGanttProjectId && !visibleMatrixRows.some(row => row.project.id === trackerChartGanttProjectId)) {
        trackerChartGanttProjectId = null;
    }
    const selectedGanttRow = visibleMatrixRows.find(row => row.project.id === trackerChartGanttProjectId) || visibleMatrixRows[0] || null;
    if (selectedGanttRow && trackerChartGanttProjectId !== selectedGanttRow.project.id) {
        trackerChartGanttProjectId = selectedGanttRow.project.id;
    }
    const ganttRows = selectedGanttRow ? [selectedGanttRow] : [];
    const chartEmptyMessage = projects.length
        ? 'Không có dự án phù hợp với bộ lọc hiện tại.'
        : 'Chưa có dự án nào. Hãy thêm dự án mới để bắt đầu theo dõi pháp lý.';
    const renderChartPager = (kind, currentPage, totalPages) => {
        if (totalPages <= 1) return '';
        const pageSet = new Set([1, totalPages, currentPage - 1, currentPage, currentPage + 1]
            .filter(page => page >= 1 && page <= totalPages));
        const pages = Array.from(pageSet).sort((a, b) => a - b);
        let previousPage = 0;
        const buttons = pages.map(page => {
            const gap = page - previousPage > 1 ? '<span class="tracker-chart-pager-gap">...</span>' : '';
            previousPage = page;
            return `${gap}<button type="button" class="${page === currentPage ? 'active' : ''}" onclick="setTrackerChartPage('${kind}', ${page})">${page}</button>`;
        }).join('');
        return `
                    <button type="button" ${currentPage <= 1 ? 'disabled' : ''} onclick="setTrackerChartPage('${kind}', ${currentPage - 1})">‹</button>
                    ${buttons}
                    <button type="button" ${currentPage >= totalPages ? 'disabled' : ''} onclick="setTrackerChartPage('${kind}', ${currentPage + 1})">›</button>
                `;
    };
    const parseLocalDate = value => {
        if (!value) return null;
        if (value instanceof Date) {
            return Number.isNaN(value.getTime()) ? null : new Date(value.getFullYear(), value.getMonth(), value.getDate());
        }
        const parts = String(value).split('-').map(Number);
        if (parts.length === 3 && parts.every(Number.isFinite)) {
            return new Date(parts[0], parts[1] - 1, parts[2]);
        }
        const parsed = new Date(value);
        return Number.isNaN(parsed.getTime()) ? null : new Date(parsed.getFullYear(), parsed.getMonth(), parsed.getDate());
    };
    const toDateKey = date => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    const addDays = (date, days) => {
        const next = new Date(date);
        next.setDate(next.getDate() + days);
        return next;
    };
    const diffDays = (start, end) => Math.max(0, Math.round((end.getTime() - start.getTime()) / (1000 * 3600 * 24)));
    const clampPercent = value => Math.max(0, Math.min(100, value));
    const buildVietnamHolidayMap = years => {
        const holidayMap = new Map();
        const addHoliday = (date, name) => {
            const parsed = parseLocalDate(date);
            if (parsed) holidayMap.set(toDateKey(parsed), name);
        };
        years.forEach(year => {
            addHoliday(`${year}-01-01`, 'Tết Dương lịch');
            addHoliday(`${year}-04-30`, 'Ngày Giải phóng miền Nam');
            addHoliday(`${year}-05-01`, 'Ngày Quốc tế Lao động');
            addHoliday(`${year}-09-02`, 'Quốc khánh');
            addHoliday(`${year}-09-03`, 'Nghỉ Quốc khánh');
        });
        const lunarHolidayTable = {
            2026: [
                ['2026-02-16', 'Nghỉ Tết Nguyên đán'],
                ['2026-02-17', 'Tết Nguyên đán'],
                ['2026-02-18', 'Nghỉ Tết Nguyên đán'],
                ['2026-02-19', 'Nghỉ Tết Nguyên đán'],
                ['2026-02-20', 'Nghỉ Tết Nguyên đán'],
                ['2026-04-26', 'Giỗ Tổ Hùng Vương']
            ],
            2027: [
                ['2027-02-05', 'Nghỉ Tết Nguyên đán'],
                ['2027-02-06', 'Tết Nguyên đán'],
                ['2027-02-07', 'Nghỉ Tết Nguyên đán'],
                ['2027-02-08', 'Nghỉ Tết Nguyên đán'],
                ['2027-02-09', 'Nghỉ Tết Nguyên đán'],
                ['2027-04-16', 'Giỗ Tổ Hùng Vương']
            ]
        };
        years.forEach(year => (lunarHolidayTable[year] || []).forEach(([date, name]) => addHoliday(date, name)));
        return holidayMap;
    };
    const validGanttStartDates = ganttRows
        .flatMap(row => row.steps.map(cell => cell.startDate))
        .map(value => parseLocalDate(value))
        .filter(Boolean);
    const validGanttEndDates = ganttRows
        .flatMap(row => row.steps.map(cell => cell.deadline))
        .map(value => parseLocalDate(value))
        .filter(Boolean);
    const validGanttDates = [...validGanttStartDates, ...validGanttEndDates];
    const fallbackGanttStart = addDays(today, -7);
    const ganttMin = validGanttStartDates.length
        ? new Date(Math.min(...validGanttStartDates.map(date => date.getTime())))
        : (validGanttDates.length ? new Date(Math.min(...validGanttDates.map(date => date.getTime()))) : fallbackGanttStart);
    const ganttMax = validGanttEndDates.length
        ? new Date(Math.max(...validGanttEndDates.map(date => date.getTime())))
        : (validGanttDates.length ? addDays(new Date(Math.max(...validGanttDates.map(date => date.getTime()))), 28) : addDays(fallbackGanttStart, 126));
    const startOfWeek = date => {
        const start = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        start.setDate(start.getDate() - ((start.getDay() + 6) % 7));
        return start;
    };
    const endOfWeek = date => addDays(startOfWeek(date), 6);
    const startOfMonth = date => new Date(date.getFullYear(), date.getMonth(), 1);
    const endOfMonth = date => new Date(date.getFullYear(), date.getMonth() + 1, 0);
    const ganttRangeStart = trackerChartGanttGranularity === 'week'
        ? startOfWeek(ganttMin)
        : (trackerChartGanttGranularity === 'month' ? startOfMonth(ganttMin) : ganttMin);
    const ganttRangeEnd = trackerChartGanttGranularity === 'week'
        ? endOfWeek(ganttMax)
        : (trackerChartGanttGranularity === 'month' ? endOfMonth(ganttMax) : ganttMax);
    const holidayYears = Array.from({ length: ganttRangeEnd.getFullYear() - ganttRangeStart.getFullYear() + 3 }, (_, index) => ganttRangeStart.getFullYear() - 1 + index);
    const vietnamHolidayMap = buildVietnamHolidayMap(holidayYears);
    const isWeekend = date => date.getDay() === 0 || date.getDay() === 6;
    const getHolidayName = date => vietnamHolidayMap.get(toDateKey(date)) || '';
    const isNonWorkingDay = date => isWeekend(date) || Boolean(getHolidayName(date));
    const countWorkingDays = (start, end) => {
        let days = 0;
        for (let cursor = new Date(start); cursor <= end; cursor = addDays(cursor, 1)) {
            if (!isNonWorkingDay(cursor)) days += 1;
        }
        return days;
    };
    const getMonthLabel = date => date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    const getDayLabel = date => date.toLocaleDateString('en-US', { weekday: 'short' });
    const formatGanttDate = date => formatVietnamDate(date);
    const getIsoWeek = date => {
        const value = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
        const day = value.getUTCDay() || 7;
        value.setUTCDate(value.getUTCDate() + 4 - day);
        const yearStart = new Date(Date.UTC(value.getUTCFullYear(), 0, 1));
        return Math.ceil((((value - yearStart) / 86400000) + 1) / 7);
    };
    const ganttPeriods = [];
    if (trackerChartGanttGranularity === 'month') {
        for (let cursor = startOfMonth(ganttRangeStart); cursor <= ganttRangeEnd; cursor = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1)) {
            ganttPeriods.push({ start: cursor, end: endOfMonth(cursor), label: `Tháng ${cursor.getMonth() + 1}`, detail: String(cursor.getFullYear()) });
        }
    } else if (trackerChartGanttGranularity === 'week') {
        for (let cursor = startOfWeek(ganttRangeStart); cursor <= ganttRangeEnd; cursor = addDays(cursor, 7)) {
            ganttPeriods.push({ start: cursor, end: addDays(cursor, 6), label: `Tuần ${getIsoWeek(cursor)}`, detail: formatGanttDate(cursor) });
        }
    } else {
        for (let cursor = new Date(ganttRangeStart); cursor <= ganttRangeEnd; cursor = addDays(cursor, 1)) {
            ganttPeriods.push({ start: cursor, end: cursor, label: getDayLabel(cursor), detail: String(cursor.getDate()) });
        }
    }
    const ganttDayCount = ganttPeriods.length;
    const ganttCellWidth = trackerChartGanttGranularity === 'month' ? 144 : (trackerChartGanttGranularity === 'week' ? 92 : 28);
    const ganttTimelineDaySpan = Math.max(1, diffDays(ganttRangeStart, addDays(ganttRangeEnd, 1)));
    const ganttTodayVisible = today >= ganttRangeStart && today <= ganttRangeEnd;
    const ganttTodayOffset = ((diffDays(ganttRangeStart, today) + 0.5) / ganttTimelineDaySpan) * 100;
    const ganttMonthGroups = ganttPeriods.reduce((groups, period) => {
        const key = `${period.start.getFullYear()}-${period.start.getMonth()}`;
        const lastGroup = groups[groups.length - 1];
        if (lastGroup && lastGroup.key === key) {
            lastGroup.span += 1;
        } else {
            groups.push({ key, label: getMonthLabel(period.start), span: 1 });
        }
        return groups;
    }, []);
    const periodContains = (period, date) => date >= period.start && date <= period.end;
    const getGanttPeriodClass = period => {
        const classes = [];
        if (trackerChartGanttGranularity === 'day' && isWeekend(period.start)) classes.push('weekend');
        if (ganttPeriods.length <= 38 && Array.from({ length: diffDays(period.start, period.end) + 1 }, (_, index) => addDays(period.start, index)).some(date => getHolidayName(date))) classes.push('holiday');
        if (periodContains(period, today)) classes.push('today');
        return classes.join(' ');
    };
    const getGanttCellDates = (cell, index) => {
        const startDate = parseLocalDate(cell.startDate);
        const deadline = parseLocalDate(cell.deadline);
        const hasStart = Boolean(startDate);
        const hasDeadline = Boolean(deadline);
        const duration = Math.max(12, Math.min(28, 10 + (cell.total || 1) * 2));
        let start = hasStart ? startDate : null;
        let end = hasDeadline ? deadline : null;
        if (!start && end) start = addDays(end, -duration);
        if (start && !end) end = addDays(start, duration);
        if (!start && !end) {
            end = addDays(ganttMin, 18 + index * 14);
            start = addDays(end, -duration);
        }
        if (end < start) end = addDays(start, duration);
        return { start, end };
    };
    const getGanttTone = cell => {
        if (cell.state === 'complete') return 'complete';
        if (cell.state === 'overdue') return 'overdue';
        if (cell.state === 'warning') return 'warning';
        if (cell.state === 'idle') return 'idle';
        return 'active';
    };
    const renderGantt = () => {
        if (!ganttRows.length) {
            return `<div class="tracker-chart-empty tracker-chart-gantt-empty">${chartEmptyMessage}</div>`;
        }
        return `
                    <div class="tracker-chart-gantt-table gantt-scale-${trackerChartGanttGranularity}" style="--gantt-day-count:${ganttDayCount};--gantt-day-min:${ganttCellWidth}px;--gantt-time-width:${ganttDayCount * ganttCellWidth}px;--gantt-today-offset:${ganttTodayOffset}%;">
                        <div class="tracker-chart-gantt-head project">STT</div>
                        <div class="tracker-chart-gantt-head tasks">Nhóm thủ tục</div>
                        <div class="tracker-chart-gantt-head duration">Số ngày</div>
                        <div class="tracker-chart-gantt-head start">Ngày bắt đầu</div>
                        <div class="tracker-chart-gantt-head finish">Ngày kết thúc</div>
                        <div class="tracker-chart-gantt-head timeline">
                            <div class="tracker-chart-gantt-months">
                                ${ganttMonthGroups.map(group => `<span style="grid-column: span ${group.span};">${group.label}</span>`).join('')}
                            </div>
                            <div class="tracker-chart-gantt-days">
                                ${ganttPeriods.map(period => {
            const holiday = getHolidayName(period.start);
            return `
                                        <span class="${getGanttPeriodClass(period)}" title="${escapeHtml(holiday || `${formatGanttDate(period.start)} - ${formatGanttDate(period.end)}`)}">
                                            <b>${escapeHtml(period.label)}</b>
                                            <em>${escapeHtml(period.detail)}</em>
                                        </span>
                                    `;
        }).join('')}
                            </div>
                        </div>
                        ${ganttRows.map(row => {
            const activeSteps = row.steps.filter(cell => cell.total || cell.pct || cell.state !== 'idle').slice(0, 8);
            const displaySteps = activeSteps.length ? activeSteps : row.steps.slice(0, 8);
            return `
                                <div class="tracker-chart-gantt-project">
                                    ${displaySteps.map((cell, index) => `
                                        <button type="button" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})" aria-label="Chọn thủ tục ${index + 1}">
                                            <span>${index + 1}</span>
                                        </button>
                                    `).join('')}
                                </div>
                                <div class="tracker-chart-gantt-tasks">
                                    ${displaySteps.map((cell, index) => `
                                        <button type="button" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})">
                                            <span>${escapeHtml(cell.title)}</span>
                                        </button>
                                    `).join('')}
                                </div>
                                <div class="tracker-chart-gantt-meta duration">
                                    ${displaySteps.map((cell, index) => {
                const range = getGanttCellDates(cell, index);
                return `
                                            <button type="button" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})">
                                                ${countWorkingDays(range.start, range.end)}
                                            </button>
                                        `;
            }).join('')}
                                </div>
                                <div class="tracker-chart-gantt-meta start">
                                    ${displaySteps.map((cell, index) => {
                const range = getGanttCellDates(cell, index);
                return `
                                            <button type="button" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})">
                                                ${escapeHtml(formatGanttDate(range.start))}
                                            </button>
                                        `;
            }).join('')}
                                </div>
                                <div class="tracker-chart-gantt-meta finish">
                                    ${displaySteps.map((cell, index) => {
                const range = getGanttCellDates(cell, index);
                return `
                                            <button type="button" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})">
                                                ${escapeHtml(formatGanttDate(range.end))}
                                            </button>
                                        `;
            }).join('')}
                                </div>
                                <div class="tracker-chart-gantt-bars">
                                    <div class="tracker-chart-gantt-calendar-bg">
                                        ${ganttPeriods.map(period => `<span class="${getGanttPeriodClass(period)}" title="${escapeHtml(getHolidayName(period.start) || '')}"></span>`).join('')}
                                    </div>
                                    ${ganttTodayVisible ? '<div class="tracker-chart-gantt-today-line" aria-hidden="true"></div>' : ''}
                                    ${displaySteps.map((cell, index) => {
                const range = getGanttCellDates(cell, index);
                const workingDays = countWorkingDays(range.start, range.end);
                const left = clampPercent((diffDays(ganttRangeStart, range.start) / ganttTimelineDaySpan) * 100);
                const rawWidth = (Math.max(1, diffDays(range.start, addDays(range.end, 1))) / ganttTimelineDaySpan) * 100;
                const width = Math.max(3, Math.min(100 - left, rawWidth));
                const fill = clampPercent(cell.pct || 0);
                return `
                                            <div class="tracker-chart-gantt-bar-row">
                                                <button type="button" class="tracker-chart-gantt-bar ${getGanttTone(cell)}" style="--left:${left}%;--width:${width}%;--fill:${fill}%;" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})" title="${escapeHtml(`${row.code} - ${cell.title}: ${cell.pct}%${cell.startDate ? ` - Bắt đầu ${formatDate(cell.startDate)}` : ''}${cell.deadline ? ` - Kết thúc ${formatDate(cell.deadline)}` : ''} - ${workingDays} ngày làm việc`)}">
                                                    <i></i><span>${cell.pct}%</span>
                                                </button>
                                            </div>
                                        `;
            }).join('')}
                                </div>
                            `;
        }).join('')}
                    </div>
                `;
    };
    const getProjectIssueCount = row => [
        row.status === 'overdue',
        hasProjectAssignmentGap(row.project),
        hasLowProjectProgress(row.project),
        hasUnstartedProject(row.project)
    ].filter(Boolean).length;
    const getIssueToneClass = count => {
        if (count >= 3) return 'danger';
        if (count > 0) return 'warn';
        return 'done';
    };
    const upcomingPreview = upcoming.slice(0, 3);
    const chartViewSelect = `
                <label class="tracker-chart-view-select-wrap" aria-label="Chọn kiểu xem tiến độ">
                    <i class="fa-solid ${trackerChartViewMode === 'heatmap' ? 'fa-table-cells-large' : 'fa-bars-progress'}"></i>
                    <select class="tracker-chart-view-select" onchange="setTrackerChartViewMode(this.value)">
                        <option value="progress" ${trackerChartViewMode !== 'heatmap' ? 'selected' : ''}>Tiến độ thực hiện các thủ tục theo từng dự án (%)</option>
                        <option value="heatmap" ${trackerChartViewMode === 'heatmap' ? 'selected' : ''}>Ma trận tiến độ tổng quan (Dự án x Thủ tục)</option>
                    </select>
                </label>
            `;

    holder.innerHTML = `
                <div class="tracker-chart-dashboard">
                    <div class="tracker-chart-kpi-grid">
                        <article class="tracker-chart-kpi"><i class="fa-regular fa-folder-open"></i><div><span>Tổng số dự án</span><strong>${formatCompact(projectStats.total)}</strong><small>Dự án</small></div></article>
                        <article class="tracker-chart-kpi blue"><i class="fa-regular fa-file-lines"></i><div><span>Tổng thủ tục</span><strong>${formatCompact(stats.total)}</strong><small>Thủ tục</small></div></article>
                        <article class="tracker-chart-kpi green"><i class="fa-regular fa-circle-check"></i><div><span>Đã hoàn thành</span><strong>${formatCompact(stats.done)}</strong><small>${formatPercent(stats.done, stats.total)}</small></div></article>
                        <article class="tracker-chart-kpi blue"><i class="fa-regular fa-clock"></i><div><span>Đang thực hiện</span><strong>${formatCompact(stats.inProgress)}</strong><small>${formatPercent(stats.inProgress, stats.total)}</small></div></article>
                        <article class="tracker-chart-kpi red"><i class="fa-solid fa-triangle-exclamation"></i><div><span>Quá hạn</span><strong>${formatCompact(stats.overdue)}</strong><small>${formatPercent(stats.overdue, stats.total)}</small></div></article>
                        <article class="tracker-chart-kpi orange"><i class="fa-regular fa-calendar-plus"></i><div><span>Sắp đến hạn (7 ngày)</span><strong>${formatCompact(stats.dueSoon)}</strong><small>${formatPercent(stats.dueSoon, stats.total)}</small></div></article>
                    </div>

                    <section class="tracker-chart-focus-layout">
                        <div class="tracker-chart-focus-left">
                            <article class="tracker-chart-card tracker-chart-progress-card tracker-chart-view-panel ${trackerChartViewMode === 'heatmap' ? 'is-hidden' : ''}">
                                <div class="tracker-chart-head">
                                    <div class="tracker-chart-title-row">
                                        ${chartViewSelect}
                                    </div>
                                    <div class="tracker-chart-head-actions">
                                        <div class="tracker-chart-table-tools">
                                            <div class="tracker-inline-filters" aria-label="Bộ lọc dự án">
                                                <select id="trackerChartStatusFilter" onchange="handleTrackerChartFilters()" class="tracker-filter-select" aria-label="Trạng thái dự án">
                                                    <option value="all">Tất cả trạng thái</option>
                                                    <option value="on-track">Đúng tiến độ</option>
                                                    <option value="warning">Sắp đến hạn</option>
                                                    <option value="overdue">Quá hạn</option>
                                                </select>
                                                <select id="trackerChartLocationFilter" onchange="handleTrackerChartFilters()" class="tracker-filter-select" aria-label="Tỉnh thành dự án" data-province-filter>
                                                    <option value="all">Tất cả tỉnh/thành</option>
                                                </select>
                                                <button class="tracker-clear-filter" onclick="resetTrackerFilters()">Xóa lọc</button>
                                            </div>
                                            ${hasProgressPages ? `
                                                <div class="tracker-chart-pager">
                                                    ${renderChartPager('progress', trackerChartProgressPage, progressTotalPages)}
                                                </div>
                                            ` : ''}
                                        </div>
                                    </div>
                                </div>
                                <div class="tracker-chart-progress-wrap">
                                    <table class="tracker-chart-progress-table">
                                        <thead>
                                            <tr>
                                                <th class="project-code-col">Mã dự án</th>
                                                <th class="project-col">Dự án</th>
                                                <th>Tiến độ chung</th>
                                                ${matrixSteps.map(step => `
                                                    <th title="${escapeHtml(getTrackerStepTitle(step))}">
                                                        <span>${getCompactStepTitle(escapeHtml(getTrackerStepTitle(step)))}</span>
                                                    </th>
                                                `).join('')}
                                                <th class="issue-col">Vấn đề</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${pagedProgressRows.map(row => `
                                                <tr>
                                                    <td class="project-code-col">${escapeHtml(row.code)}</td>
                                                    <td class="project-col">
                                                        <button type="button" class="tracker-chart-project-link" onclick="openDashboardProject(${row.project.id})" aria-label="Xem chi tiết dự án ${escapeHtml(row.project.name)}">
                                                            <b>${escapeHtml(row.project.name)}</b>
                                                            <small>${escapeHtml(getProjectProvince(row.project))}</small>
                                                        </button>
                                                    </td>
                                                    <td class="tracker-chart-progress-cell overall ${getOverallTone(row.summary.progress)}">
                                                        <strong>${row.summary.progress}%</strong>
                                                        <div><i style="width:${row.summary.progress}%"></i></div>
                                                    </td>
                                                    ${row.steps.map(cell => `
                                                        <td class="tracker-chart-progress-cell ${getStepTone(cell)}" title="${escapeHtml(`${cell.title}: ${cell.label} - ${cell.done}/${cell.total} hồ sơ - ${cell.pct}%${cell.startDate ? ` - Ngày bắt đầu ${formatDate(cell.startDate)}` : ''}${cell.deadline ? ` - Ngày kết thúc ${formatDate(cell.deadline)}` : ''} - Phụ trách ${cell.assignee}`)}">
                                                            <strong>${cell.pct}%</strong>
                                                            <div><i style="width:${cell.pct}%"></i></div>
                                                        </td>
                                                    `).join('')}
                                                    <td class="tracker-chart-issue-cell ${getIssueToneClass(getProjectIssueCount(row))}">
                                                        <i></i><strong>${getProjectIssueCount(row)}</strong>
                                                    </td>
                                                </tr>
                                            `).join('') || `<tr><td colspan="${matrixSteps.length + 4}" class="tracker-empty-projects tracker-chart-empty-row">${chartEmptyMessage}</td></tr>`}
                                        </tbody>
                                    </table>
                                    <div class="tracker-chart-mobile-project-list">
                                        ${mobileSelectedRow ? `
                                            <label class="tracker-chart-mobile-project-picker">
                                                <span>Chọn dự án</span>
                                                <select onchange="selectTrackerMobileChartProject(this.value)" aria-label="Chọn dự án xem tiến độ">
                                                    ${visibleMatrixRows.map(row => `
                                                        <option value="${row.project.id}" ${row.project.id === mobileSelectedRow.project.id ? 'selected' : ''}>
                                                            ${escapeHtml(row.code)} - ${escapeHtml(row.project.name)}
                                                        </option>
                                                    `).join('')}
                                                </select>
                                            </label>
                                            <article class="tracker-chart-mobile-project-card">
                                                <button type="button" class="tracker-chart-mobile-project-head" onclick="openDashboardProject(${mobileSelectedRow.project.id})">
                                                    <span>
                                                        <strong>${escapeHtml(mobileSelectedRow.code)}</strong>
                                                        <b>${escapeHtml(mobileSelectedRow.project.name)}</b>
                                                        <small>${escapeHtml(getProjectProvince(mobileSelectedRow.project))}</small>
                                                    </span>
                                                    <em class="${getOverallTone(mobileSelectedRow.summary.progress)}">${mobileSelectedRow.summary.progress}%</em>
                                                </button>
                                                <div class="tracker-chart-mobile-step-list">
                                                    ${mobileSelectedRow.steps.map(cell => `
                                                        <button type="button" class="tracker-chart-mobile-step ${getStepTone(cell)}" onclick="selectComplianceStep(${mobileSelectedRow.project.id}, ${cell.step.id})">
                                                            <span>
                                                                <i class="fa-solid ${getStepIcon(cell.step.id)}"></i>
                                                                <b>${escapeHtml(cell.title)}</b>
                                                                <small>${cell.done}/${cell.total} hồ sơ · ${escapeHtml(cell.label)}</small>
                                                            </span>
                                                            <strong>${cell.pct}%</strong>
                                                            <div><i style="width:${cell.pct}%"></i></div>
                                                        </button>
                                                    `).join('')}
                                                </div>
                                            </article>
                                        ` : `<div class="tracker-chart-empty">${chartEmptyMessage}</div>`}
                                    </div>
                                </div>
                            </article>

                            <article class="tracker-chart-card tracker-chart-heatmap-card tracker-chart-view-panel ${trackerChartViewMode === 'heatmap' ? '' : 'is-hidden'}">
                                <div class="tracker-chart-head">
                                    <div class="tracker-chart-title-row">
                                        ${chartViewSelect}
                                    </div>
                                    <div class="tracker-chart-project-legend tracker-chart-status-legend tracker-chart-heatmap-legend">
                                        <span><i class="green"></i> Hoàn thành (100%)</span>
                                        <span><i class="blue"></i> Đang thực hiện</span>
                                        <span><i class="orange"></i> Sắp đến hạn</span>
                                        <span><i class="red"></i> Quá hạn</span>
                                        <span><i class="gray"></i> Chưa bắt đầu</span>
                                    </div>
                                </div>
                                <div class="tracker-chart-heatmap-wrap">
                                    <table class="tracker-chart-heatmap-table">
                                        <thead>
                                            <tr>
                                                <th class="stt-col">STT</th>
                                                <th>Nhóm thủ tục</th>
                                                ${heatProjects.map(row => `<th>${escapeHtml(row.code)}</th>`).join('')}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            ${heatProjects.length ? matrixSteps.map((step, index) => `
                                                <tr>
                                                    <td class="stt-col">${index + 1}</td>
                                                    <td>${escapeHtml(getTrackerStepTitle(step))}</td>
                                                    ${heatProjects.map(row => {
        const cell = row.steps.find(item => item.step.id === step.id);
        return `<td class="${getHeatTone(cell)}" title="${escapeHtml(`${row.code} - ${cell.title}: ${cell.pct}%`)}">${cell.pct}%</td>`;
    }).join('')}
                                                </tr>
                                            `).join('') : `<tr><td colspan="2" class="tracker-empty-projects tracker-chart-empty-row">${chartEmptyMessage}</td></tr>`}
                                        </tbody>
                                    </table>
                                    <div class="tracker-chart-mobile-matrix">
                                        ${mobileHeatProjects.length ? `
                                            <div class="tracker-chart-mobile-matrix-grid" style="--project-count:${mobileHeatProjects.length}">
                                                <div class="tracker-chart-mobile-matrix-corner">Thủ tục</div>
                                                ${mobileHeatProjects.map(row => `
                                                    <button type="button" class="tracker-chart-mobile-matrix-code" onclick="openDashboardProject(${row.project.id})" title="${escapeHtml(row.project.name)}">
                                                        ${escapeHtml(row.code)}
                                                    </button>
                                                `).join('')}
                                                ${matrixSteps.map((step, index) => `
                                                    <div class="tracker-chart-mobile-matrix-label">
                                                        <strong>${index + 1}</strong>
                                                        <span>${escapeHtml(getTrackerStepTitle(step))}</span>
                                                    </div>
                                                    ${mobileHeatProjects.map(row => {
        const cell = row.steps.find(item => item.step.id === step.id);
        return `
                                                            <button type="button" class="tracker-chart-mobile-matrix-cell ${getHeatTone(cell)}" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})" title="${escapeHtml(`${row.code} - ${cell.title}: ${cell.pct}%`)}">
                                                                ${cell.pct}%
                                                            </button>
                                                        `;
    }).join('')}
                                                `).join('')}
                                            </div>
                                            ${hasMobileHeatmapPages ? `<div class="tracker-chart-pager tracker-chart-mobile-matrix-pager">${renderChartPager('mobileHeatmap', trackerChartMobileHeatmapPage, mobileHeatmapTotalPages)}</div>` : ''}
                                        ` : `<div class="tracker-chart-empty">${chartEmptyMessage}</div>`}
                                    </div>
                                </div>
                                ${hasHeatmapPages ? `<div class="tracker-chart-pager tracker-chart-heatmap-desktop-pager">${renderChartPager('heatmap', trackerChartHeatmapPage, heatmapTotalPages)}</div>` : ''}
                            </article>

                        </div>
                        <aside class="tracker-chart-focus-side">
                            <article class="tracker-chart-card">
                                <div class="tracker-chart-head"><span>Điểm nghẽn dự án</span><button type="button" class="tracker-chart-inline-link" onclick="filterProjectBottleneck('issues')">Xem chi tiết <i class="fa-solid fa-chevron-right"></i></button></div>
                                <div class="tracker-chart-risk-layout">
                                    <div class="tracker-chart-donut risk" style="--chart:${buildConicGradient(riskRows)}">
                                        <div><strong>${formatCompact(riskTotal)}</strong><span>điểm nghẽn<br>cần xử lý</span></div>
                                    </div>
                                    <div class="tracker-chart-risk-list">
                                        ${riskRows.map(row => `
                                            <button type="button" class="tracker-chart-risk-item" onclick="${row.action}" aria-label="Lọc ${escapeHtml(row.label)}">
                                                <i style="background:${row.color}"></i>
                                                <span>${row.label}</span>
                                                <strong>${formatCompact(row.value)}</strong>
                                            </button>
                                        `).join('')}
                                    </div>
                                </div>
                            </article>

                            <article class="tracker-chart-card tracker-chart-upcoming-card">
                                <div class="tracker-chart-head"><span>Lịch sắp tới <small>(${upcomingPreview.length || 0} mục)</small></span><button type="button" class="tracker-chart-inline-link" onclick="filterProjects('warning')">Xem tất cả <i class="fa-solid fa-chevron-right"></i></button></div>
                                <div class="tracker-chart-timeline">
                                    ${upcomingPreview.map(item => `
                                        <button type="button" class="tracker-chart-timeline-item" onclick="openDashboardProject(${item.project.id})" aria-label="Mở dự án ${escapeHtml(item.project.name)}">
                                            <div class="tracker-chart-date">${renderTimelineDate(item.deadline)}</div>
                                            <div>
                                                <strong>${escapeHtml(getTrackerStepTitle(item.step))}</strong>
                                                <span>${escapeHtml(item.project.name)}</span>
                                            </div>
                                            <em>Còn ${item.days} ngày</em>
                                        </button>
                                    `).join('') || emptyState}
                                </div>
                            </article>
                        </aside>

                        <article class="tracker-chart-card tracker-chart-gantt-card">
                            <div class="tracker-chart-head">
                                <span>Tiến độ tổng quan theo thời gian <small>(Gantt Chart)</small></span>
                                <div class="tracker-chart-gantt-head-tools">
                                    <label class="tracker-chart-gantt-scale-select" onclick="openTrackerGanttSelect(this, event)">
                                        <span>Hiển thị:</span>
                                        <select onchange="setTrackerGanttGranularity(this.value)" aria-label="Chọn mức hiển thị timeline">
                                            <option value="day" ${trackerChartGanttGranularity === 'day' ? 'selected' : ''}>Ngày</option>
                                            <option value="week" ${trackerChartGanttGranularity === 'week' ? 'selected' : ''}>Tuần</option>
                                            <option value="month" ${trackerChartGanttGranularity === 'month' ? 'selected' : ''}>Tháng</option>
                                        </select>
                                    </label>
                                    ${visibleMatrixRows.length ? `<label class="tracker-chart-gantt-project-select" onclick="openTrackerGanttSelect(this, event)">
                                        <select onchange="selectTrackerGanttProject(this.value)" aria-label="Chọn dự án hiển thị Gantt Chart">
                                            ${visibleMatrixRows.map(row => `
                                                <option value="${row.project.id}" ${selectedGanttRow && row.project.id === selectedGanttRow.project.id ? 'selected' : ''}>
                                                    ${escapeHtml(row.code)} - ${escapeHtml(row.project.name)}
                                                </option>
                                            `).join('')}
                                        </select>
                                    </label>` : ''}
                                </div>
                            </div>
                            <div class="tracker-chart-gantt-wrap">
                                ${renderGantt()}
                            </div>
                        </article>
                    </section>
                </div>
            `;
    populateProvinceSelects();
    syncTrackerChartFiltersFromMain();
    requestAnimationFrame(initTrackerGanttPan);
}

function initTrackerGanttPan() {
    const wrap = document.querySelector('.tracker-chart-gantt-wrap');
    if (!wrap) return;

    if (Number.isFinite(trackerChartGanttPendingScrollRatio)) {
        const maxScroll = Math.max(0, wrap.scrollWidth - wrap.clientWidth);
        wrap.scrollLeft = maxScroll * trackerChartGanttPendingScrollRatio;
        trackerChartGanttPendingScrollRatio = null;
    }

    let isPanning = false;
    let startX = 0;
    let startScrollLeft = 0;

    const stopPan = () => {
        if (!isPanning) return;
        isPanning = false;
        wrap.classList.remove('is-panning');
    };

    wrap.onpointerdown = event => {
        if (event.button !== 0 || event.target.closest('select, button, input, a')) return;
        isPanning = true;
        startX = event.clientX;
        startScrollLeft = wrap.scrollLeft;
        wrap.classList.add('is-panning');
        wrap.setPointerCapture?.(event.pointerId);
    };

    wrap.onpointermove = event => {
        if (!isPanning) return;
        event.preventDefault();
        wrap.scrollLeft = startScrollLeft - (event.clientX - startX);
    };

    wrap.onpointerup = stopPan;
    wrap.onpointercancel = stopPan;
    wrap.onlostpointercapture = stopPan;
}

function renderTrackerProgressBreakdown(stats) {
    const holder = document.getElementById('trackerProgressBreakdown');
    if (!holder) return;

    const rows = [
        { label: 'Đã hoàn thành', value: stats.done, color: 'green' },
        { label: 'Đang thực hiện', value: stats.inProgress, color: 'orange' },
        { label: 'Quá hạn', value: stats.overdue, color: 'red' },
        { label: 'Sắp đến hạn (7 ngày)', value: stats.dueSoon, color: 'purple' }
    ];

    holder.innerHTML = rows.map(row => {
        const pct = stats.total ? Math.round((row.value / stats.total) * 100) : 0;
        return `
                    <div class="tracker-progress-row">
                        <span>${row.label}</span>
                        <div class="tracker-progress-track"><i class="${row.color}" style="width:${pct}%"></i></div>
                        <strong>${formatPercent(row.value, stats.total)}</strong>
                    </div>
                `;
    }).join('');
}

function getStepProcedureProgress(stepId, projectList = projects) {
    return projectList.reduce((acc, project) => {
        const items = STEP_DOCUMENTS[stepId] || [];
        acc.total += items.length;
        items.forEach((item, idx) => {
            if (isItemCompleted(project, stepId, idx, item)) acc.done += 1;
        });
        return acc;
    }, { total: 0, done: 0 });
}

function renderTrackerStageProgressList() {
    const holder = document.getElementById('trackerStageProgressList');
    if (!holder) return;

    if (projects.length && !projects.some(project => project.id === currentStageProjectId)) {
        currentStageProjectId = currentActiveProjectId || projects[0].id;
    }

    const selectedProject = projects.find(project => project.id === currentStageProjectId) || projects[0] || null;
    const projectList = selectedProject ? [selectedProject] : [];
    const optionsHtml = projects.map(project => `
                <option value="${project.id}" ${selectedProject?.id === project.id ? 'selected' : ''}>
                    ${escapeHtml(project.code || `DA-${String(project.id).padStart(4, '0')}`)} - ${escapeHtml(project.name)}
                </option>
            `).join('');

    const stages = getTrackerSteps()
        .map(step => {
            const progress = getStepProcedureProgress(step.id, projectList);
            const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
            const title = getTrackerStepTitle(step);
            return { title, done: progress.done, total: progress.total, pct };
        });

    holder.innerHTML = `
                <div class="tracker-stage-project-select">
                    <select id="trackerStageProjectSelect" onchange="changeStageProject(this.value)" aria-label="Chọn dự án để xem tình trạng pháp lý">
                        ${optionsHtml}
                    </select>
                </div>
                <div class="tracker-stage-progress-grid">
                    ${stages.map(stage => `
                        <div class="tracker-stage-progress-item" title="${escapeHtml(stage.title)}">
                            <div class="tracker-stage-progress-head">
                                <span>${escapeHtml(stage.title)}</span>
                                <strong>${stage.pct}%</strong>
                            </div>
                            <div class="tracker-stage-progress-track"><i style="width:${stage.pct}%"></i></div>
                            <small>${stage.done}/${stage.total} hồ sơ hoàn thành</small>
                        </div>
                    `).join('')}
                </div>
            `;
}

function changeStageProject(projectId) {
    currentStageProjectId = Number(projectId);
    renderTrackerStageProgressList();
}

function renderTrackerUpcomingList() {
    const holder = document.getElementById('trackerUpcomingList');
    if (!holder) return;

    const today = getLocalToday();
    const upcoming = projects
        .flatMap(project => {
            return getTrackerSteps()
                .filter(step => !project.completedSteps.includes(step.id))
                .map(step => {
                    const deadline = project.deadlines?.[step.id] || '';
                    if (!deadline) return null;
                    const date = parseDateInput(deadline);
                    if (!date) return null;
                    const days = Math.ceil((date.getTime() - today.getTime()) / (1000 * 3600 * 24));
                    return { project, days, step, deadline };
                })
                .filter(Boolean);
        })
        .filter(item => item.days !== null)
        .sort((a, b) => a.days - b.days)
        .slice(0, 4);

    holder.innerHTML = upcoming.map(item => {
        const deadline = item.deadline || '';
        const date = deadline ? parseDateInput(deadline) : null;
        const day = date ? String(date.getDate()).padStart(2, '0') : '--';
        const month = date ? `THG ${date.getMonth() + 1}` : '---';
        const badge = item.days < 0 ? `${Math.abs(item.days)} ngày trễ` : item.days === 0 ? 'Hôm nay' : `Còn ${item.days} ngày`;
        const tone = item.days < 0 ? 'red' : item.days <= 7 ? 'orange' : 'blue';
        return `
                    <button type="button" class="tracker-upcoming-item" onclick="openDashboardProject(${item.project.id})">
                        <div class="tracker-date-tile ${tone}"><strong>${day}</strong><span>${month}</span></div>
                        <div>
                            <strong>${escapeHtml(getTrackerStepTitle(item.step) || 'Thủ tục pháp lý')}</strong>
                            <span>${escapeHtml(item.project.name)}</span>
                        </div>
                        <em class="${tone}">${badge}</em>
                    </button>
                `;
    }).join('');
}

function renderTrackerRiskList() {
    const holder = document.getElementById('trackerRiskList');
    if (!holder) return;

    const overdueProjects = projects.filter(project => calculateProjectStatus(project) === 'overdue').length;
    const unassignedProjects = projects.filter(hasProjectAssignmentGap).length;
    const lowProgressProjects = projects.filter(hasLowProjectProgress).length;
    const unstartedProjects = projects.filter(hasUnstartedProject).length;

    const registerRisks = window.projectRiskRegisterController?.getRisks?.() || [];
    const urgentRisks = registerRisks.filter(risk => risk.status !== 'Đã đóng' && (risk.level === 'critical' || (risk.dueDate && parseDateInput(risk.dueDate) < getLocalToday())));
    const rows = [
        ...(urgentRisks.length ? [{
            type: 'red', icon: 'fa-shield-heart', title: `${urgentRisks.length} rủi ro Đỏ/quá hạn`,
            note: urgentRisks.slice(0, 2).map(risk => `${risk.code}: ${risk.milestone || `Bước ${risk.stepId || '?'}`}`).join(' · '),
            action: "switchTab('internal')"
        }] : []),
        {
            type: 'red',
            icon: 'fa-circle-exclamation',
            title: `${overdueProjects} dự án đang trễ hạn`,
            note: 'Cần rà soát hạn chốt và đầu việc bị kẹt',
            action: "filterProjects('overdue')"
        },
        {
            type: 'orange',
            icon: 'fa-user-clock',
            title: `${unassignedProjects} dự án chưa rõ phụ trách`,
            note: 'Cần phân công nhân sự để tránh đứt luồng xử lý',
            action: "filterProjectBottleneck('unassigned')"
        },
        {
            type: 'orange',
            icon: 'fa-chart-line',
            title: `${lowProgressProjects} dự án tiến độ dưới 25%`,
            note: 'Cần ưu tiên tháo gỡ các hồ sơ đầu tuyến',
            action: "filterProjectBottleneck('low-progress')"
        },
        {
            type: 'red',
            icon: 'fa-hourglass-start',
            title: `${unstartedProjects} dự án chưa khởi động hồ sơ`,
            note: 'Cần kiểm tra dữ liệu đầu vào và người phụ trách',
            action: "filterProjectBottleneck('unstarted')"
        }
    ];

    holder.innerHTML = rows.map(row => `
                <button type="button" class="tracker-risk-item ${row.type}" onclick="${row.action}">
                    <span class="tracker-risk-icon"><i class="fa-solid ${row.icon}"></i></span>
                    <span>
                        <strong>${row.title}</strong>
                        <small>${row.note}</small>
                    </span>
                    <i class="fa-solid fa-chevron-right"></i>
                </button>
            `).join('');
}

function getStatusLabel(status) {
    if (status === 'overdue') return 'Rủi ro cao';
    if (status === 'warning') return 'Cần theo dõi';
    return 'Ổn định';
}

function getStatusBadgeClass(status) {
    if (status === 'overdue') return 'red';
    if (status === 'warning') return 'yellow';
    return 'green';
}

function getDaysToDeadline(project) {
    const deadlineStr = project.deadlines?.[project.activeStep];
    if (!deadlineStr) return null;
    const today = getLocalToday();
    const deadline = parseDateInput(deadlineStr);
    if (!deadline) return null;
    return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 3600 * 24));
}

function renderProjectHealthCards() {
    const grid = document.getElementById('projectHealthGrid');
    if (!grid) return;

    const filteredProjects = projects.filter(p => currentProjFilter === 'all' || calculateProjectStatus(p) === currentProjFilter);
    grid.innerHTML = filteredProjects.map(proj => {
        const status = calculateProjectStatus(proj);
        const progress = Math.round((TRACKER_STEP_IDS.filter(stepId => proj.completedSteps.includes(stepId)).length / TRACKER_STEP_IDS.length) * 100);
        const days = getDaysToDeadline(proj);
        const schedule = days == null ? 'Chưa đặt' : days < 0 ? `${Math.abs(days)} ngày trễ` : days === 0 ? 'Hôm nay' : `${days} ngày`;
        const risk = status === 'overdue' ? 'Cao' : status === 'warning' ? 'Trung bình' : 'Thấp';
        const badge = getStatusLabel(status);
        return `
                    <article class="project-health-card ${status}" onclick="selectProject(${proj.id})">
                        <div class="project-health-head">
                            <div>
                                <div class="project-health-title">${escapeHtml(proj.name)}</div>
                                <div class="project-health-id">Mã: ${escapeHtml(proj.code || `DA-${String(proj.id).padStart(4, '0')}`)}</div>
                            </div>
                            <span class="status-badge ${getStatusBadgeClass(status)}">${badge}</span>
                        </div>
                        <div class="project-health-metrics">
                            <div class="project-health-metric"><span>Tiến độ</span><strong>${progress}%</strong></div>
                            <div class="project-health-metric"><span>Hạn bước</span><strong>${schedule}</strong></div>
                            <div class="project-health-metric"><span>Rủi ro</span><strong>${risk}</strong></div>
                        </div>
                    </article>
                `;
    }).join('');
}

function renderPriorityActionCenter() {
    const body = document.getElementById('priorityActionBody');
    if (!body) return;

    const rows = projects
        .map(proj => {
            const status = calculateProjectStatus(proj);
            const activeStep = STEPS_DATA.find(s => s.id === proj.activeStep);
            const context = {
                location: proj.location,
                scale: proj.scale,
                wastewater: proj.wastewater || (proj.location === 'kcn' ? 'kcn-system' : 'direct'),
                air: proj.air || 'small'
            };
            const firstTask = activeStep ? collectVisibleLegalTasks(activeStep, context)[0] : null;
            const days = getDaysToDeadline(proj);
            return { proj, status, activeStep, firstTask, days };
        })
        .filter(row => row.status !== 'on-track' || row.days <= 14)
        .sort((a, b) => (a.days ?? 999) - (b.days ?? 999))
        .slice(0, 6);

    document.getElementById('prioritySummary').innerText = `${rows.length} đầu việc cần chú ý`;

    // Cập nhật header của table động theo góc nhìn
    const tableEl = document.querySelector('.priority-table');
    if (tableEl) {
        const thead = tableEl.querySelector('thead');
        if (thead) {
            thead.innerHTML = `
                        <tr>
                            <th style="width: 120px;">Tình trạng</th>
                            <th style="width: 300px;">Dự án</th>
                            <th>Việc cần xử lý</th>
                            <th style="width: 120px;">Hạn xử lý</th>
                            ${isManagerView ? '' : '<th style="width: 320px;">Căn cứ pháp lý</th>'}
                        </tr>
                    `;
        }
    }

    body.innerHTML = rows.map(row => {
        const urgency = row.status === 'overdue' ? 'Khẩn cấp' : row.status === 'warning' ? 'Cảnh báo' : 'Thông tin';
        const sla = row.days == null ? 'Chưa đặt' : row.days < 0 ? `${Math.abs(row.days)} ngày trễ` : `${row.days} ngày`;
        const basis = row.firstTask?.basis || '';
        const taskText = row.activeStep ? `${row.activeStep.title}: ${row.firstTask?.task || 'Rà soát hồ sơ bước hiện tại'}` : 'Rà soát hồ sơ';
        return `
                    <tr onclick="selectProject(${row.proj.id})">
                        <td><span class="status-badge ${getStatusBadgeClass(row.status)}">${urgency}</span></td>
                        <td><strong>${escapeHtml(row.proj.name)}</strong></td>
                        <td>${renderTaskCell(taskText, basis)}</td>
                        <td><strong style="color: ${row.days < 0 ? 'var(--accent-red)' : 'var(--text-primary)'}">${escapeHtml(sla)}</strong></td>
                        ${isManagerView ? '' : `<td>${renderBasisCell(basis)}</td>`}
                    </tr>
                `;
    }).join('');
}

function filterProjects(filterType) {
    currentProjFilter = filterType;
    currentBottleneckFilter = 'all';
    resetTrackerChartPaging();
    const statusFilter = document.getElementById('trackerStatusFilter');
    if (statusFilter) statusFilter.value = filterType;

    // Cập nhật trạng thái active cho các thẻ stat-card ở panel chính
    const cards = document.querySelectorAll('.stat-card');
    cards.forEach(card => card.classList.remove('active-filter'));

    if (filterType === 'all') {
        document.getElementById('statTotal')?.closest('.stat-card')?.classList.add('active-filter');
    } else if (filterType === 'on-track') {
        document.getElementById('statOnTrack')?.closest('.stat-card')?.classList.add('active-filter');
    } else if (filterType === 'warning') {
        document.getElementById('statWarning')?.closest('.stat-card')?.classList.add('active-filter');
    } else if (filterType === 'overdue') {
        document.getElementById('statOverdue')?.closest('.stat-card')?.classList.add('active-filter');
    }

    renderTracker();
}

function filterProjectBottleneck(filterType) {
    currentBottleneckFilter = filterType;
    currentProjFilter = 'all';
    resetTrackerChartPaging();
    const statusFilter = document.getElementById('trackerStatusFilter');
    if (statusFilter) statusFilter.value = 'all';
    renderTracker();
}

function openDashboardProject(projectId) {
    selectProject(projectId);
}

function renderTaskCell(task, basis, isBold = false) {
    return isBold ? `<strong>${escapeHtml(task)}</strong>` : escapeHtml(task);
}

function toggleViewMode() {
    isManagerView = !isManagerView;

    // Update button UI
    const btnIcon = document.getElementById('viewModeIcon');
    const btnText = document.getElementById('viewModeText');
    if (btnIcon && btnText) {
        if (isManagerView) {
            btnIcon.className = 'fa-solid fa-user-tie';
            btnText.innerText = 'Góc nhìn: Quản lý';
        } else {
            btnIcon.className = 'fa-solid fa-gavel';
            btnText.innerText = 'Góc nhìn: Chi tiết';
        }
    }

    // Re-render
    renderTracker();
    renderPriorityActionCenter();
    renderRoadmapWorkMatrix();
    if (currentActiveProjectId) {
        selectProject(currentActiveProjectId);
    }
    if (currentActiveStepId) {
        selectStep(currentActiveStepId);
    }
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

function escapeJsString(value) {
    return String(value ?? '')
        .replace(/\\/g, '\\\\')
        .replace(/'/g, "\\'")
        .replace(/\r/g, '\\r')
        .replace(/\n/g, '\\n');
}

function getSimulationContext() {
    return {
        location: document.getElementById('simLocation')?.value || 'all',
        scale: document.getElementById('simScale')?.value || 'nhom-b',
        wastewater: document.getElementById('simWastewater')?.value || 'all',
        air: document.getElementById('simAir')?.value || 'small'
    };
}

function shouldShowLegalItem(text, stepId, context) {
    const lower = String(text || '').toLowerCase();
    if (context.location === 'kcn' && lower.includes('ngoài kcn')) return false;
    if (context.location === 'non-kcn' && lower.includes('trong kcn')) return false;
    if (stepId === 2 && context.location === 'kcn') {
        if (lower.includes('lập quy hoạch chi tiết') || lower.includes('nhiệm vụ quy hoạch')) return false;
    }
    if (stepId === 9 && context.location === 'kcn' && context.wastewater === 'kcn-system') {
        if (lower.includes('ngoài kcn') || lower.includes('quan trắc nước thải định kỳ')) return false;
    }
    return true;
}

function collectVisibleLegalTasks(step, context = getSimulationContext()) {
    const rows = [];
    if (!step || !step.items) return rows;
    let mainIndex = 0;

    step.items.forEach((item, itemIdx) => {
        if (!shouldShowLegalItem(item.text, step.id, context)) return;
        mainIndex += 1;
        const itemId = `step-${step.id}-item-${itemIdx}`;
        const visibleChildren = (item.children || [])
            .filter(child => shouldShowLegalItem(child.text, step.id, context));

        rows.push({
            id: itemId,
            parentId: '',
            stepId: step.id,
            stepTitle: step.title,
            level: 1,
            mainIndex,
            task: item.text,
            basis: item.law_basis || '',
            hasChildren: visibleChildren.length > 0
        });

        visibleChildren.forEach((child, childIdx) => {
            const childId = `${itemId}-child-${childIdx}`;
            const visibleGrandChildren = (child.children || [])
                .filter(grandChild => shouldShowLegalItem(grandChild.text, step.id, context));

            rows.push({
                id: childId,
                parentId: itemId,
                stepId: step.id,
                stepTitle: step.title,
                level: 2,
                mainIndex: '',
                task: child.text,
                basis: child.law_basis || item.law_basis || '',
                hasChildren: false,
                subItems: visibleGrandChildren.map(grandChild => ({
                    task: grandChild.text,
                    basis: grandChild.law_basis || child.law_basis || item.law_basis || ''
                }))
            });
        });
    });
    return rows;
}

function findDocForBasis(basis) {
    const basisText = String(basis || '');
    if (!basisText) return null;

    if (typeof findDocumentMentions === 'function') {
        return findDocumentMentions(basisText, LEGAL_DOCS)
            .map(mention => mention.doc)
            .find(Boolean) || null;
    }

    const compactBasis = basisText.toUpperCase().replace(/\s+/g, '');
    return LEGAL_DOCS.find(doc => compactBasis.includes(String(doc.id || '').toUpperCase().replace(/\s+/g, ''))) || null;
}

function renderBasisCell(basis) {
    if (!basis) return '<span style="color:var(--text-muted)">Chưa gắn căn cứ riêng</span>';
    return `
                <span class="law-basis-cell">${escapeHtml(basis)}</span>
                <button type="button" class="basis-popup-btn" onclick="event.stopPropagation(); openBasisPopup('${encodeURIComponent(basis)}')" title="Xem đầy đủ căn cứ pháp lý">
                    <i class="fa-solid fa-circle-info"></i>
                </button>
            `;
}

function renderRoadmapWorkMatrixLegacy() {
    const holder = document.getElementById('roadmapWorkMatrix');
    if (!holder) return;

    const context = getSimulationContext();
    let totalTasks = 0;
    const groupColspan = isManagerView ? 1 : 2;

    const tableBodyParts = STEPS_DATA.map(step => {
        const stepRows = collectVisibleLegalTasks(step, context);
        if (stepRows.length === 0) return '';

        totalTasks += stepRows.length;

        const groupHeader = `
                    <tr class="matrix-group-row" onclick="selectStep(${step.id})">
                        <td colspan="${groupColspan}">
                            <div style="display: flex; align-items: center; justify-content: space-between;">
                                <span>
                                    <i class="fa-solid fa-folder-open" style="margin-right: 8px; color: var(--accent-blue);"></i>
                                    Giai đoạn 0${step.id}: ${escapeHtml(step.title)}
                                </span>
                                <span class="matrix-step-chip" style="font-size: var(--font-size-xs); padding: 2px 8px;">
                                    ${stepRows.length} đầu việc
                                </span>
                            </div>
                        </td>
                    </tr>
                `;

        const rowsHtml = stepRows.map(row => {
            let indentClass = 'matrix-task-level-1';
            let icon = '';
            if (row.level === 2) {
                indentClass = 'matrix-task-level-2';
                icon = '<i class="fa-solid fa-chevron-right" style="font-size: var(--font-size-xs); color: var(--accent-blue); margin-right: 8px; opacity: 0.8;"></i>';
            } else if (row.level === 3) {
                indentClass = 'matrix-task-level-3';
                icon = '<i class="fa-solid fa-circle" style="font-size: 0.4rem; color: var(--text-muted); margin-right: 8px; vertical-align: middle; opacity: 0.6;"></i>';
            }

            return `
                        <tr class="matrix-data-row" onclick="selectStep(${row.stepId})">
                            <td class="${indentClass}">${icon}${renderTaskCell(row.task, row.basis)}</td>
                            ${isManagerView ? '' : `<td>${renderBasisCell(row.basis)}</td>`}
                        </tr>
                    `;
        }).join('');

        return groupHeader + rowsHtml;
    }).join('');

    holder.innerHTML = `
                <section class="legal-work-matrix">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Ma trận đầu việc và căn cứ pháp lý</h4>
                            <span>Tóm tắt danh mục ${totalTasks} đầu việc quy trình đầu tư công nghiệp</span>
                        </div>
                    </div>
                    <div class="legal-matrix-scroll">
                        <table class="legal-matrix-table">
                            <thead>
                                <tr>
                                    <th>Đầu việc pháp lý</th>
                                    ${isManagerView ? '' : '<th style="width: 320px;">Căn cứ pháp lý</th>'}
                                </tr>
                            </thead>
                            <tbody>
                                ${tableBodyParts || `<tr><td colspan="${groupColspan}" style="text-align:center; padding: 20px; color: var(--text-secondary);">Không có dữ liệu phù hợp với bộ lọc hiện tại.</td></tr>`}
                            </tbody>
                        </table>
                    </div>
                </section>
            `;
}

function renderRoadmapWorkMatrix() {
    const holder = document.getElementById('roadmapWorkMatrix');
    if (!holder) return;

    const context = getSimulationContext();
    let totalTasks = 0;

    const stepNodes = STEPS_DATA.map(step => {
        const stepRows = collectVisibleLegalTasks(step, context);
        if (stepRows.length === 0) return '';

        totalTasks += stepRows.length;

        const branchRows = stepRows
            .filter(row => row.level <= 2)
            .slice(0, 4);

        const branchHtml = branchRows.map(row => {
            const summarizedBasis = row.basis || (typeof summarizeRoadmapParentBasis === 'function'
                ? summarizeRoadmapParentBasis(row, stepRows)
                : '');
            const basis = summarizedBasis ? escapeHtml(summarizedBasis) : 'Căn cứ tại các đầu việc chi tiết';
            return `
                        <div class="mindmap-task">
                            <strong>${escapeHtml(row.task)}</strong>
                            <span><i class="fa-solid fa-scale-balanced"></i> ${basis}</span>
                        </div>
                    `;
        }).join('');

        const moreCount = stepRows.length - branchRows.length;

        return `
                    <article class="mindmap-step" onclick="selectStep(${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectStep(${step.id}); }">
                        <div class="mindmap-step-head">
                            <span class="mindmap-step-index">${step.id}</span>
                            <div>
                                <div class="mindmap-step-title">${escapeHtml(getTrackerStepTitle(step))}</div>
                                <div class="mindmap-step-count">${stepRows.length} đầu việc áp dụng</div>
                            </div>
                        </div>
                        <div class="mindmap-task-list">
                            ${branchHtml || '<div class="mindmap-task"><strong>Không có đầu việc phù hợp bộ lọc</strong></div>'}
                            ${moreCount > 0 ? `<div class="mindmap-more">+ ${moreCount} đầu việc khác, bấm để xem chi tiết</div>` : ''}
                        </div>
                    </article>
                `;
    }).join('');

    holder.innerHTML = `
                <section class="legal-work-matrix">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>Quy trình pháp lý đầu tư dự án xây dựng</h4>
                            <span>Mindmap ${totalTasks} đầu việc và căn cứ pháp lý theo giai đoạn.</span>
                        </div>
                        <a class="action-btn-custom roadmap-full-mindmap-btn" href="mindmap.html" target="_blank" rel="noopener noreferrer">
                            <i class="fa-solid fa-diagram-project"></i> Mindmap Tổng thể
                        </a>
                    </div>
                    <div class="roadmap-mindmap-scroll">
                        <div class="roadmap-mindmap">
                            <div class="mindmap-root">
                                <h5>Quy trình đầu tư xây dựng</h5>
                                <span>Luồng pháp lý dự án từ chuẩn bị đầu tư đến thi công, nghiệm thu và vận hành.</span>
                            </div>
                            <div class="mindmap-branches">
                                ${stepNodes || '<div class="mindmap-step"><div class="mindmap-step-title">Không có dữ liệu phù hợp với bộ lọc hiện tại.</div></div>'}
                            </div>
                        </div>
                    </div>
                </section>
            `;
}



function renderFlowBoard(options = {}) {
    const {
        project = null,
        activeStepId = null,
        status = 'on-track',
        title = 'Sơ đồ khối quy trình pháp lý',
        compact = false,
        steps = null
    } = options;

    const currentStep = activeStepId || project?.activeStep || currentActiveStepId || 1;
    const completed = new Set(project?.completedSteps || []);
    const isProjectProgress = Boolean(project);
    const flowSteps = steps || (isProjectProgress ? getTrackerSteps() : STEPS_DATA);

    const nodes = flowSteps.map(step => {
        let nodeState = isProjectProgress ? 'pending' : 'overview';
        let meta = isProjectProgress ? 'Chưa tới bước' : 'Bước quy trình';
        const stepIcons = ['file-shield', 'clipboard-list', 'comments', 'seedling', 'shield-halved', 'compass-drafting', 'magnifying-glass', 'helmet-safety', 'industry'];
        const stepIcon = stepIcons[step.id - 1] || 'route';
        const nodeTitle = getTrackerStepTitle(step);

        if (isProjectProgress) {
            const stepState = getComplianceStepViewState(project, step, status);
            if (stepState.isDone) {
                nodeState = 'done';
                meta = 'Đã hoàn thành';
            } else if (stepState.isOverdue) {
                nodeState = 'overdue';
                meta = 'Đang bị trễ';
            } else if (stepState.isActive) {
                nodeState = 'current';
                meta = 'Đang thực hiện';
            }
        } else {
            nodeState = activeStepId && step.id === currentStep ? 'viewing' : 'overview';
            meta = activeStepId && step.id === currentStep ? 'Đang xem' : 'Bước quy trình';
        }

        const isSelected = step.id === currentStep;
        const roadmapClickAttrs = isProjectProgress
            ? `onclick="selectComplianceStep(${project.id}, ${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectComplianceStep(${project.id}, ${step.id}); }"`
            : `onclick="selectStep(${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectStep(${step.id}); }"`;

        return `
                    <div class="flow-node ${nodeState} ${isSelected ? 'selected' : ''}" data-step-id="${step.id}" title="${nodeTitle}" ${roadmapClickAttrs}>
                        <div class="flow-node-header">
                            <span class="flow-node-badge">${step.id}</span>
                            <span class="flow-node-icon"><i class="fa-solid fa-${stepIcon}"></i></span>
                        </div>
                        <div class="flow-node-title">${nodeTitle}</div>
                        <div class="flow-node-meta">${meta}</div>
                    </div>
                `;
    }).join('');

    return `
                <section class="flow-board ${compact ? 'compact' : ''}">
                    <div class="flow-board-title">
                        <h4>${title}</h4>
                        ${isProjectProgress ? `
                            <div class="flow-legend">
                                <span><i class="legend-dot done"></i> Xong</span>
                                <span><i class="legend-dot current"></i> Đang thực hiện</span>
                                <span><i class="legend-dot warning"></i> Cảnh báo</span>
                                <span><i class="legend-dot overdue"></i> Trễ</span>
                            </div>
                        ` : `
                            <div class="flow-legend">
                                <span>Bấm vào từng khối để xem đầu việc và căn cứ pháp lý; sơ đồ này không thể hiện tiến độ dự án</span>
                            </div>
                        `}
                    </div>
                    <div class="flow-strip">${nodes}</div>
                </section>
            `;
}

function showProjectDashboard() {
    const dashboard = document.getElementById('trackerDashboardView');
    if (typeof canAccessProjectWorkspace !== 'function' || !canAccessProjectWorkspace()) {
        if (dashboard) dashboard.hidden = true;
        const accessGate = document.getElementById('projectAccessGate');
        if (accessGate) accessGate.hidden = false;
        return;
    }
    if (dashboard) {
        dashboard.hidden = false;
        dashboard.classList.remove('hidden');
    }
    const detailView = document.getElementById('trackerProjectDetailView');
    if (detailView) {
        detailView.classList.remove('active');
        detailView.innerHTML = '';
    }
    renderTracker();
}

function requireProjectEditAccess() {
    if (typeof canEditProjectWorkspace === 'function' && canEditProjectWorkspace()) return true;
    window.dLegalAuthUI?.openModal?.();
    return false;
}

function getStepProgressForProject(project, stepId) {
    if (project.completedSteps.includes(stepId) || stepId < project.activeStep) return 100;

    const items = STEP_DOCUMENTS[stepId] || [];
    if (items.length === 0) return 0;

    let completedCount = 0;
    items.forEach((item, idx) => {
        if (isItemCompleted(project, stepId, idx, item)) {
            completedCount++;
        }
    });

    return Math.round((completedCount / items.length) * 100);
}

function getComplianceStepViewState(project, step, status) {
    const isDone = project.completedSteps.includes(step.id) || step.id < project.activeStep;
    const progress = getStepProgressForProject(project, step.id);
    const isProgressing = progress > 0 && progress < 100;
    const isComplete = isDone || progress >= 100;
    const isActive = (step.id === project.activeStep || isProgressing) && !isComplete;
    const startDate = project.startDates?.[step.id] || '';
    const deadline = project.deadlines?.[step.id] || '';
    const today = getLocalToday();
    const deadlineDate = deadline ? parseDateInput(deadline) : null;
    const isOverdue = !isComplete && deadlineDate && deadlineDate < today;
    const items = STEP_DOCUMENTS[step.id] || [];
    const assignee = getStepAssignee(project, step.id, isDone, isActive);
    const cardClass = isComplete ? 'done' : isOverdue ? 'overdue' : isActive ? 'active' : '';
    const badgeText = isComplete ? 'Hoàn thành' : isOverdue ? 'Đang bị trễ' : isActive ? 'Đang thực hiện' : 'Chờ xử lý';
    const statusTone = isComplete ? 'green' : isOverdue ? 'red' : isActive ? 'blue' : 'pale';
    return { isDone: isComplete, isActive, isOverdue, progress, startDate, deadline, items, assignee, cardClass, badgeText, statusTone };
}

function renderChecklistTemplateMeta(item) {
    const parts = [item.templateRef, item.legalRef, item.note].filter(Boolean);
    return parts.length ? `<span class="checklist-template-meta">(${escapeHtml(parts.join(' - '))})</span>` : '';
}

function openChecklistTemplateFile(stepId, itemIndex, fileIndex = 0) {
    const item = STEP_DOCUMENTS[stepId]?.[itemIndex];
    const files = item?.templateFiles || [];
    const file = files[fileIndex];
    if (!file) return;

    document.getElementById('viewerDocTitle').innerText = item.templateRef || item.text;
    document.getElementById('viewerDocSubtitle').innerText = `${file.label} - ${item.legalRef || 'Biểu mẫu nội bộ'}`;
    document.getElementById('viewerFileTabs').innerHTML = files.map((templateFile, index) => `
                <button class="viewer-file-tab ${index === fileIndex ? 'active' : ''}" onclick="openChecklistTemplateFile(${stepId}, ${itemIndex}, ${index})">
                    ${escapeHtml(templateFile.label)}
                </button>
            `).join('');
    document.getElementById('viewerFrameWrap').innerHTML = renderViewerFrame(
        { id: item.templateRef || item.key, title: item.text },
        file,
        fileIndex
    );
    document.getElementById('docViewerModal').style.display = 'flex';
}

function renderChecklistTemplateActions(stepId, itemIndex, item) {
    const files = item.templateFiles || [];
    if (!files.length) return '';

    return `
                <div class="checklist-template-actions">
                    ${files.map((file, fileIndex) => `
                        <button type="button" class="checklist-template-btn" onclick="event.stopPropagation(); openChecklistTemplateFile(${stepId}, ${itemIndex}, ${fileIndex})">
                            <i class="fa-regular fa-file-word"></i> ${escapeHtml(file.label)}
                        </button>
                        <a class="checklist-template-btn" href="${encodeURI(file.path)}" download onclick="event.stopPropagation()">
                            <i class="fa-solid fa-download"></i> Tải
                        </a>
                    `).join('')}
                </div>
            `;
}

function renderComplianceStepChecklist(project, step, state) {
    const items = state.items || [];
    if (items.length === 0) {
        return '<div class="checklist-empty-state">Chưa có hồ sơ chi tiết cho bước này.</div>';
    }

    const itemsListHtml = items.map((item, idx) => {
        const completed = isItemCompleted(project, step.id, idx, item);
        const isLocked = (item.isAutoFromStep1 && project.completedSteps.includes(1)) ||
            (step.id === 8 && item.isConditionalPermit && project.appraisalType === 'cqcm');
        const comment = getChecklistComment(project, step.id, idx);

        let note = '';
        if (item.isAutoFromStep1 && project.completedSteps.includes(1)) {
            note = ' <span class="checklist-note-inline">(Tự động đồng bộ từ GĐ 1)</span>';
        } else if (step.id === 8 && item.isConditionalPermit && project.appraisalType === 'cqcm') {
            note = ' <span class="checklist-note-inline">(Miễn cấp phép)</span>';
        }

        return `
                    <div class="checklist-item-block ${completed ? 'checked' : ''} ${isLocked ? 'locked' : ''}">
                        <div class="checklist-row compliance-detail-checklist-row"
                             onclick="event.stopPropagation(); ${isLocked ? '' : `toggleChecklistItem(${project.id}, ${step.id}, ${idx})`}">
                            <span class="checklist-checkbox-custom ${completed ? 'checked' : ''}">
                                <i class="fa-solid fa-check"></i>
                            </span>
                            <div class="checklist-text ${completed ? 'checked' : ''}">
                                <div class="checklist-text-body">
                                    <div class="checklist-text-main">${escapeHtml(item.text)}${note}</div>
                                    ${renderChecklistTemplateMeta(item)}
                                </div>
                            </div>
                            <button type="button" class="checklist-comment-btn" title="${comment ? 'Sửa comment' : 'Thêm comment'}" onclick="event.stopPropagation(); openChecklistCommentModal(${project.id}, ${step.id}, ${idx});">
                                <i class="fa-solid fa-plus"></i>
                            </button>
                        </div>
                        ${renderChecklistTemplateActions(step.id, idx, item)}
                        ${comment ? `
                            <div class="checklist-comment-child ${comment.done ? 'done' : ''}">
                                <button type="button" class="comment-check-btn" title="Đánh dấu comment đã xử lý" onclick="event.stopPropagation(); toggleChecklistCommentDone(${project.id}, ${step.id}, ${idx});">
                                    <i class="fa-solid fa-check"></i>
                                </button>
                                <span>${escapeHtml(comment.text)}</span>
                                <button type="button" class="comment-edit-btn" title="Sửa comment" onclick="event.stopPropagation(); openChecklistCommentModal(${project.id}, ${step.id}, ${idx});">
                                    <i class="fa-regular fa-pen-to-square"></i>
                                </button>
                                <button type="button" class="comment-delete-btn" title="Xóa comment" onclick="event.stopPropagation(); deleteChecklistComment(${project.id}, ${step.id}, ${idx});">
                                    <i class="fa-regular fa-trash-can"></i>
                                </button>
                            </div>
                        ` : ''}
                    </div>
                `;
    }).join('');

    let extraOptionsHtml = '';
    if (step.id === 5) {
        extraOptionsHtml = `
                    <div class="appraisal-toggle compliance-detail-option">
                        <label>Hình thức thẩm định BCNCKT</label>
                        <div>
                            <label>
                                <input type="radio" name="appraisalType_${project.id}_${step.id}" value="cdt" ${project.appraisalType !== 'cqcm' ? 'checked' : ''} onchange="updateAppraisalType(${project.id}, 'cdt')">
                                Chủ đầu tư tự thẩm định
                            </label>
                            <label>
                                <input type="radio" name="appraisalType_${project.id}_${step.id}" value="cqcm" ${project.appraisalType === 'cqcm' ? 'checked' : ''} onchange="updateAppraisalType(${project.id}, 'cqcm')">
                                Cơ quan chuyên môn thẩm định
                            </label>
                        </div>
                    </div>
                `;
    }

    if (step.id === 8) {
        extraOptionsHtml = project.appraisalType === 'cqcm' ? `
                    <div class="permit-exemption-notice compliance-detail-notice success">
                        <i class="fa-solid fa-circle-check"></i>
                        <div><strong>Miễn Giấy phép xây dựng:</strong> Dự án đã được Cơ quan chuyên môn về xây dựng thẩm định thiết kế cơ sở ở Bước 5.</div>
                    </div>
                ` : `
                    <div class="permit-required-notice compliance-detail-notice warning">
                        <i class="fa-solid fa-circle-exclamation"></i>
                        <div><strong>Yêu cầu Giấy phép xây dựng:</strong> Dự án cần xin cấp giấy phép xây dựng bình thường (Bước 5 chọn CĐT tự thẩm định).</div>
                    </div>
                `;
    }

    return `
                ${extraOptionsHtml}
                <div class="checklist-table-card compliance-detail-checklist">
                    ${itemsListHtml}
                </div>
            `;
}

function renderComplianceRoadmap(project, status) {
    const steps = getTrackerSteps();
    if (!steps.length) return '';

    const selectedStepId = steps.some(step => step.id === currentActiveStepId) ? currentActiveStepId : project.activeStep;
    const selectedStep = steps.find(step => step.id === selectedStepId) || steps[0];
    currentActiveStepId = selectedStep.id;
    const selectedState = getComplianceStepViewState(project, selectedStep, status);
    const planVersions = Array.isArray(project.schedule?.planVersions) ? project.schedule.planVersions : [];
    const hasInitialPlan = planVersions.length > 0 || Array.isArray(project.schedule?.baselines) && project.schedule.baselines.length > 0;
    const isAdjustingSchedule = Boolean(project.schedule?.draft?.adjustingSteps?.[selectedStep.id]);
    const planLabel = !hasInitialPlan ? 'Chưa chốt' : (isAdjustingSchedule ? 'Đang sửa' : (planVersions.length > 1 ? `ĐC ${planVersions.length - 1}` : 'KH gốc'));

    const timelineHtml = steps.map(step => {
        const state = getComplianceStepViewState(project, step, status);
        const selected = step.id === selectedStep.id;
        return `
                    <button type="button" class="compliance-timeline-step ${state.cardClass} ${selected ? 'selected' : ''}" onclick="selectComplianceStep(${project.id}, ${step.id})">
                        <span class="compliance-timeline-marker">${step.id}</span>
                        <span class="compliance-timeline-main">
                            <span class="compliance-timeline-title">${escapeHtml(getTrackerStepTitle(step))}</span>
                            <span class="compliance-timeline-meta">${state.items.length} hồ sơ · ${state.progress}%</span>
                            <span class="compliance-timeline-bar"><span style="width:${state.progress}%;"></span></span>
                        </span>
                        <span class="compliance-timeline-status ${state.statusTone}">${state.badgeText}</span>
                    </button>
                `;
    }).join('');

    return `
                <div class="compliance-split-layout">
                    <aside class="compliance-timeline-panel">
                        <div class="compliance-panel-heading">
                            <span>Các bước pháp lý</span>
                            <small>${steps.length} bước</small>
                        </div>
                        <div class="compliance-timeline-list">
                            ${timelineHtml}
                        </div>
                    </aside>

                    <article class="compliance-detail-panel ${selectedState.cardClass}">
                        <div class="compliance-detail-head">
                            <div class="compliance-detail-title-group">
                                <span class="compliance-detail-number">${selectedStep.id}</span>
                                <div>
                                    <h3>${escapeHtml(getTrackerStepTitle(selectedStep))}</h3>
                                    <p>${selectedState.items.length} hồ sơ · ${selectedState.badgeText} (${selectedState.progress}%)</p>
                                </div>
                            </div>
                            <div class="step-meta-grid compliance-detail-meta">
                                <div class="step-meta-row step-meta-assignee">
                                    <span class="step-meta-label">Phụ trách:</span>
                                    <select class="step-assignee-select" ${isAdjustingSchedule ? '' : 'disabled'} onclick="event.stopPropagation();" onchange="event.stopPropagation(); updateStepAssignee(${project.id}, ${selectedStep.id}, this.value);">
                                        ${renderAssigneeOptions(selectedState.assignee)}
                                    </select>
                                </div>
                                <div class="step-meta-row step-meta-duration">
                                    <span class="step-meta-label step-duration-label">
                                        Số ngày thực hiện:
                                        <span class="step-duration-help" tabindex="0" aria-label="Số ngày làm việc, trừ Thứ 7, Chủ nhật và ngày Lễ">
                                            i
                                            <span class="step-duration-tooltip">Số ngày làm việc, trừ Thứ 7, Chủ nhật và ngày Lễ</span>
                                        </span>
                                    </span>
                                    ${renderStepDurationInput(project, selectedStep.id, selectedState.startDate, selectedState.deadline, !isAdjustingSchedule)}
                                </div>
                                <div class="step-meta-row step-meta-start">
                                    <span class="step-meta-label">Ngày bắt đầu:</span>
                                    ${renderStepDatePicker(project.id, selectedStep.id, selectedState.startDate, 'updateStepStartDate', '', !isAdjustingSchedule)}
                                </div>
                                <div class="step-meta-row step-meta-finish">
                                    <span class="step-meta-label">Ngày kết thúc:</span>
                                    ${renderStepDatePicker(project.id, selectedStep.id, selectedState.deadline, 'updateStepDeadline', 'step-deadline-input', !isAdjustingSchedule)}
                                </div>
                                <div class="step-meta-actions" aria-label="Thao tác lịch của thủ tục">
                                    <span class="step-plan-version ${isAdjustingSchedule ? 'is-adjusting' : ''}">${planLabel}</span>
                                    <button type="button" class="action-btn-custom step-schedule-adjust-btn" onclick="event.stopPropagation(); ${isAdjustingSchedule ? `cancelStepScheduleAdjustment(${project.id}, ${selectedStep.id})` : `beginStepScheduleAdjustment(${project.id}, ${selectedStep.id})`};"><i class="fa-solid ${isAdjustingSchedule ? 'fa-xmark' : 'fa-pen-to-square'}"></i> ${isAdjustingSchedule ? 'Hủy sửa' : 'Sửa lịch'}</button>
                                    <button type="button" class="action-btn-custom primary step-schedule-save-btn" onclick="event.stopPropagation(); saveStepScheduleDraft(${project.id}, ${selectedStep.id});"><i class="fa-solid fa-floppy-disk"></i> Lưu</button>
                                </div>
                            </div>
                        </div>

                        <div class="compliance-detail-progress ${selectedState.statusTone}">
                            <span style="width:${selectedState.progress}%;"></span>
                            <strong>${selectedState.badgeText} (${selectedState.progress}%)</strong>
                        </div>

                        <div class="pending-docs-panel compliance-detail-docs">
                            <div class="pending-docs-head">
                                <span>Danh sách hồ sơ chi tiết (${selectedState.items.length})</span>
                                <button class="law-open-btn step-complete-btn" onclick="event.stopPropagation(); toggleProjectStep(${project.id}, ${selectedStep.id});">
                                    <i class="fa-solid ${selectedState.isDone ? 'fa-rotate-left' : 'fa-check'}"></i> ${selectedState.isDone ? 'Mở lại' : 'Xong'}
                                </button>
                            </div>
                            ${renderComplianceStepChecklist(project, selectedStep, selectedState)}
                        </div>
                    </article>
                </div>
            `;
}

function selectComplianceStep(projId, stepId) {
    currentActiveStepId = stepId;
    selectProject(projId);
}

// Thông số lịch được chỉnh trong phần chi tiết chỉ là bản nháp.  Không ghi vào
// kế hoạch hiện hành cho đến khi người dùng bấm "Lưu kế hoạch".
function getScheduleDraft(project) {
    if (!project.schedule) project.schedule = {};
    if (!project.schedule.draft) {
        project.schedule.draft = { startDates: {}, deadlines: {}, stepDurations: {}, stepAssignees: {} };
    }
    return project.schedule.draft;
}

function getPlanningView(project) {
    const draft = project.schedule?.draft || {};
    return {
        ...project,
        startDates: { ...(project.startDates || {}), ...(draft.startDates || {}) },
        deadlines: { ...(project.deadlines || {}), ...(draft.deadlines || {}) },
        stepDurations: { ...(project.stepDurations || {}), ...(draft.stepDurations || {}) },
        stepAssignees: { ...(project.stepAssignees || {}), ...(draft.stepAssignees || {}) }
    };
}

function markScheduleDraft(project, field, stepId, value) {
    const draft = getScheduleDraft(project);
    if (!draft[field]) draft[field] = {};
    draft[field][stepId] = value;
    draft.updatedAt = new Date().toISOString();
}

function focusStepSchedule(projId, stepId) {
    const panel = document.querySelector(`.compliance-detail-panel[data-step-id="${stepId}"]`) || document.querySelector('.compliance-detail-panel');
    const input = panel?.querySelector('.step-meta-start .tracker-date-input');
    input?.focus({ preventScroll: false });
}

function beginStepScheduleAdjustment(projId, stepId) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(project => project.id === projId);
    if (!proj) return;
    const draft = getScheduleDraft(proj);
    draft.adjustingSteps = draft.adjustingSteps || {};
    draft.adjustingSteps[stepId] = { startedAt: new Date().toISOString() };
    selectProject(projId);
    requestAnimationFrame(() => focusStepSchedule(projId, stepId));
}

function cancelStepScheduleAdjustment(projId, stepId) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(project => project.id === projId);
    if (!proj) return;
    const draft = getScheduleDraft(proj);
    ['startDates', 'deadlines', 'stepDurations', 'stepAssignees'].forEach(field => {
        if (draft[field]) delete draft[field][stepId];
    });
    if (draft.adjustingSteps) delete draft.adjustingSteps[stepId];
    selectProject(projId);
}

function ensureTrackerScheduleNotice() {
    let modal = document.getElementById('trackerScheduleNoticeModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'trackerScheduleNoticeModal';
    modal.className = 'comment-modal-overlay hidden';
    modal.innerHTML = `
        <div class="comment-modal-box tracker-notice-box" role="dialog" aria-modal="true" aria-labelledby="trackerScheduleNoticeTitle">
            <div class="comment-modal-head">
                <div><strong id="trackerScheduleNoticeTitle">Đã lưu bản nháp</strong><span>Tiến độ và kế hoạch dự án</span></div>
                <button type="button" class="comment-modal-close" aria-label="Đóng thông báo"><i class="fa-solid fa-xmark"></i></button>
            </div>
            <div class="comment-modal-body"><p class="tracker-notice-message"></p></div>
            <div class="comment-modal-actions"><button type="button" class="comment-primary-btn">Đã hiểu</button></div>
        </div>`;
    const close = () => modal.classList.add('hidden');
    modal.querySelector('.comment-modal-close')?.addEventListener('click', close);
    modal.querySelector('.comment-primary-btn')?.addEventListener('click', close);
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    document.body.appendChild(modal);
    return modal;
}

function showTrackerScheduleNotice(title, message) {
    const modal = ensureTrackerScheduleNotice();
    modal.querySelector('#trackerScheduleNoticeTitle').textContent = title;
    modal.querySelector('.tracker-notice-message').textContent = message;
    modal.classList.remove('hidden');
    modal.querySelector('.comment-primary-btn')?.focus();
}

function saveStepScheduleDraft(projId, stepId) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(project => project.id === projId);
    if (!proj) return;
    const draft = getScheduleDraft(proj);
    const fields = ['startDates', 'deadlines', 'stepDurations', 'stepAssignees'];
    const changed = fields.some(field => Object.prototype.hasOwnProperty.call(draft[field] || {}, stepId));
    if (!changed) {
        showTrackerScheduleNotice('Chưa có thay đổi', 'Bạn chưa thay đổi lịch của thủ tục này.');
        return;
    }
    const hasPlan = (proj.schedule?.planVersions?.length || 0) > 0 || (proj.schedule?.baselines?.length || 0) > 0;
    const stepName = getTrackerStepTitle(STEPS_DATA.find(step => step.id === stepId) || {});
    const plan = window.ProjectScheduleManager?.saveDraftAsPlan?.(proj, hasPlan ? `Điều chỉnh lịch: ${stepName}` : '');
    if (!plan) {
        saveProjectsState();
        showTrackerScheduleNotice('Đã lưu bản nháp', 'Bản nháp đã được lưu. Bạn có thể chốt kế hoạch chung ở phần Lịch sử kế hoạch & thực tế.');
        return;
    }
    showTrackerScheduleNotice(`Đã tạo ${plan.name}`, hasPlan ? 'Lịch điều chỉnh của bước đã được chốt thành phiên bản mới.' : 'Lịch hiện tại đã được chốt làm kế hoạch ban đầu.');
}

function selectProject(projId) {
    if (typeof canAccessProjectWorkspace !== 'function' || !canAccessProjectWorkspace()) return;
    const previousProjectId = currentActiveProjectId;
    currentActiveProjectId = projId;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;
    if (previousProjectId !== projId || !currentActiveStepId) {
        currentActiveStepId = proj.activeStep;
    }

    const dashboard = document.getElementById('trackerDashboardView');
    const detailView = document.getElementById('trackerProjectDetailView');
    dashboard?.classList.add('hidden');
    detailView?.classList.add('active');

    const planningProj = getPlanningView(proj);
    const status = calculateProjectStatus(proj);
    const statusLabel = status === 'overdue' ? 'Trễ hạn' : status === 'warning' ? 'Cảnh báo' : 'Đúng hạn';
    const progress = Math.round((TRACKER_STEP_IDS.filter(stepId => proj.completedSteps.includes(stepId)).length / TRACKER_STEP_IDS.length) * 100);
    const activeStep = STEPS_DATA.find(s => s.id === proj.activeStep);
    const activeStepTitle = activeStep ? getTrackerStepTitle(activeStep) : '';

    detailView.innerHTML = `
                <div class="tracker-back-row" style="margin-bottom: 12px; flex-shrink: 0;">
                    <button class="action-btn-custom" onclick="showProjectDashboard()">
                        <i class="fa-solid fa-arrow-left"></i> Quay lại tổng quan
                    </button>
                    <button class="action-btn-custom" onclick="openProjectActions(${proj.id})" style="border-color:#ffb4ae; color:var(--accent-red);">
                        <i class="fa-solid fa-trash"></i> Xóa dự án
                    </button>
                </div>

                <!-- Flat Header (No nested card border/background) -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; padding: 0 4px; flex-shrink: 0;">
                    <div>
                        <span class="module-kicker" style="font-size: 11px; font-weight: bold; text-transform: uppercase; color: var(--text-muted); letter-spacing: 0.1em; display: block; margin-bottom: 4px;">Chi tiết dự án</span>
                        <h2 style="font-size: 22px; font-weight: 850; color: var(--text-primary); margin: 0; line-height: 1.25;">${escapeHtml(proj.name)}</h2>
                        <p style="font-size: 12px; color: var(--text-secondary); margin: 4px 0 0 0;">${escapeHtml(getProjectProvince(proj))} · Giai đoạn hiện tại: <strong>${escapeHtml(activeStepTitle)}</strong></p>
                        <p style="font-size: 12px; color: var(--text-secondary); margin: 4px 0 0 0;">Chủ đầu tư: <strong>${escapeHtml(getProjectOwner(proj))}</strong>${proj.industrialPark ? ` · KCN/CCN: <strong>${escapeHtml(proj.industrialPark)}</strong>` : ''}${proj.scaleDescription ? ` · Quy mô: <strong>${escapeHtml(proj.scaleDescription)}</strong>` : ''}</p>
                    </div>
                    <div>
                        <span class="status-badge ${getStatusBadgeClass(status)}">${statusLabel}</span>
                    </div>
                </div>

                <!-- Unified Details Card -->
                <div class="project-detail-unified-panel" style="background: var(--panel-bg); border: 1px solid var(--panel-border); border-radius: 12px; box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15); backdrop-filter: blur(10px); padding: 18px 20px; display: flex; flex-direction: column; gap: 12px; flex-shrink: 0;">

                    <!-- Compliance Roadmap Section -->
                    <div style="display: flex; flex-direction: column; gap: 12px;">
                        <div style="font-weight: 700; font-size: 11px; color: var(--text-secondary); text-transform: uppercase; letter-spacing: 0.05em;">Lộ trình tuân thủ pháp lý</div>
                        <div class="compliance-roadmap" style="padding: 0;">
                            ${renderComplianceRoadmap(planningProj, status)}
                        </div>
                    </div>
                </div>
                ${renderProjectRenderings(proj)}
                <div id="projectSchedulePanel"></div>
            `;
    hydrateProjectRenderings(detailView);
    window.ProjectScheduleManager?.mount(proj, detailView.querySelector('#projectSchedulePanel'));
}

// Toggle state of a project step
function toggleProjectStep(projId, stepId) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;

    const items = STEP_DOCUMENTS[stepId] || [];
    if (!proj.checkedItems) proj.checkedItems = {};
    if (!proj.checkedItems[stepId]) proj.checkedItems[stepId] = [];

    const idx = proj.completedSteps.indexOf(stepId);
    if (idx !== -1) {
        if (proj.checkedItems[stepId].length === 0) {
            proj.checkedItems[stepId] = items.map((_, itemIndex) => itemIndex);
        }
        proj.completedSteps.splice(idx, 1);
        window.ProjectScheduleManager?.markStepReopened?.(proj, stepId);
    } else {
        proj.completedSteps.push(stepId);
        proj.checkedItems[stepId] = items.map((_, itemIndex) => itemIndex);
        window.ProjectScheduleManager?.recordActualCompletion?.(proj, stepId);
    }

    // Recalculate active step: first uncompleted step
    let firstUncompleted = 1;
    for (let i = 1; i <= 9; i++) {
        if (!proj.completedSteps.includes(i)) {
            firstUncompleted = i;
            break;
        }
        if (i === 9) firstUncompleted = 9; // If all completed, set to 9
    }
    proj.activeStep = firstUncompleted;

    saveProjectsState();
    renderTracker();
    selectProject(projId);
}

// Update start date of step
function updateStepStartDate(projId, stepId, dateVal) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;
    const parsedDate = parseDateInput(dateVal);
    if (dateVal && !parsedDate) {
        alert('Vui lòng nhập ngày theo định dạng Ngày/Tháng/Năm, ví dụ 09/07/2026.');
        renderTracker();
        selectProject(projId);
        return;
    }

    markScheduleDraft(proj, 'startDates', stepId, parsedDate ? formatDateInputValue(parsedDate) : '');
    const planningProj = getPlanningView(proj);
    const duration = Number(planningProj.stepDurations?.[stepId]);
    if (parsedDate && Number.isFinite(duration) && duration > 0) {
        markScheduleDraft(proj, 'deadlines', stepId, formatDateInputValue(addWorkingDays(parsedDate, duration)));
    } else {
        const finish = parseDateInput(planningProj.deadlines?.[stepId]);
        if (parsedDate && finish) markScheduleDraft(proj, 'stepDurations', stepId, Math.max(1, countWorkingDaysInclusive(parsedDate, finish)));
    }
    selectProject(projId);
}

function updateStepDuration(projId, stepId, daysVal) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;
    const rawDuration = String(daysVal || '').trim();
    const duration = Number(rawDuration);
    if (!/^\d+$/.test(rawDuration) || !Number.isInteger(duration) || duration < 1 || duration > 365) {
        alert('Vui lòng nhập số ngày thực hiện từ 1 đến 365.');
        renderTracker();
        selectProject(projId);
        return;
    }

    markScheduleDraft(proj, 'stepDurations', stepId, duration);
    const start = parseDateInput(getPlanningView(proj).startDates?.[stepId]);
    if (start) {
        markScheduleDraft(proj, 'deadlines', stepId, formatDateInputValue(addWorkingDays(start, duration)));
    }
    selectProject(projId);
}

// Update deadline date of step
function updateStepDeadline(projId, stepId, dateVal) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;
    const parsedDate = parseDateInput(dateVal);
    if (dateVal && !parsedDate) {
        alert('Vui lòng nhập ngày theo định dạng Ngày/Tháng/Năm, ví dụ 09/07/2026.');
        renderTracker();
        selectProject(projId);
        return;
    }

    const startDate = parseDateInput(getPlanningView(proj).startDates?.[stepId]);
    if (parsedDate && startDate && parsedDate < startDate) {
        alert('Ngày kết thúc phải sau hoặc bằng ngày bắt đầu.');
        renderTracker();
        selectProject(projId);
        return;
    }

    markScheduleDraft(proj, 'deadlines', stepId, parsedDate ? formatDateInputValue(parsedDate) : '');
    if (parsedDate && startDate) markScheduleDraft(proj, 'stepDurations', stepId, Math.max(1, countWorkingDaysInclusive(startDate, parsedDate)));
    selectProject(projId);
}

function updateStepAssignee(projId, stepId, value) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;

    markScheduleDraft(proj, 'stepAssignees', stepId, value);
    selectProject(projId);
}

function generateProjectCode(nextId) {
    const usedCodes = new Set(projects.map(project => String(project.code || '').trim().toUpperCase()).filter(Boolean));
    let counter = nextId;
    let code = `DA-${String(counter).padStart(4, '0')}`;
    while (usedCodes.has(code.toUpperCase())) {
        counter += 1;
        code = `DA-${String(counter).padStart(4, '0')}`;
    }
    return code;
}

// Create new project
async function createNewProject() {
    if (!requireProjectEditAccess()) return;
    const codeInput = document.getElementById('newProjCode');
    const inputCode = codeInput?.value.trim() || '';
    const name = document.getElementById('newProjName').value.trim();
    const investor = document.getElementById('newProjInvestor')?.value.trim() || '';
    const industrialPark = document.getElementById('newProjIndustrialPark')?.value.trim() || '';
    const scaleDescription = document.getElementById('newProjScaleDescription')?.value.trim() || '';
    const province = document.getElementById('newProjProvince')?.value || '';
    const scale = document.getElementById('newProjScale').value;
    const constructionLevel = document.getElementById('newProjConstructionLevel')?.value || 'cap-ii';
    const renderingInput = document.getElementById('newProjRenderings');
    const renderingFiles = Array.from(renderingInput?.files || []);

    if (!name) {
        alert("Vui lòng nhập tên dự án!");
        return;
    }
    if (!province) {
        alert("Vui lòng chọn tỉnh/thành của dự án!");
        return;
    }
    if (renderingFiles.some(file => !['image/png', 'image/jpeg'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024)) {
        alert("Ảnh phối cảnh phải là PNG/JPEG và không vượt quá 10 MB mỗi ảnh.");
        return;
    }

    const newId = projects.length > 0 ? Math.max(...projects.map(p => p.id)) + 1 : 1;
    const newCode = inputCode || generateProjectCode(newId);
    const isDuplicateCode = projects.some(project => String(project.code || '').trim().toUpperCase() === newCode.toUpperCase());
    if (isDuplicateCode) {
        alert("Mã dự án đã tồn tại. Vui lòng nhập mã khác!");
        return;
    }

    // Thiết lập hạn xử lý mặc định: mỗi bước tăng 20 ngày tính từ hôm nay
    const today = getLocalToday();
    const startDates = {};
    const deadlines = {};
    const stepDurations = {};
    for (let i = 1; i <= 9; i++) {
        const start = new Date(today);
        start.setDate(today.getDate() + ((i - 1) * 20));
        const date = new Date(today);
        date.setDate(today.getDate() + (i * 20));
        startDates[i] = formatDateInputValue(start);
        deadlines[i] = formatDateInputValue(date);
        stepDurations[i] = countWorkingDaysInclusive(start, date) || 15;
    }

    const newProj = {
        id: newId,
        code: newCode,
        name: name,
        investor: investor,
        industrialPark: industrialPark,
        scaleDescription: scaleDescription,
        province: province,
        location: industrialPark ? 'kcn' : 'non-kcn',
        scale: scale,
        constructionLevel: constructionLevel,
        activeStep: 1,
        startDate: formatDateInputValue(today),
        wastewater: 'direct',
        air: 'small',
        completedSteps: [],
        startDates: startDates,
        deadlines: deadlines,
        stepDurations: stepDurations,
        stepAssignees: {},
        itemComments: {},
        renderings: []
    };

    if (renderingFiles.length) {
        try {
            newProj.renderings = await Promise.all(renderingFiles.map(file =>
                window.dLegalCloudStore.uploadProjectRendering(String(newId), file)
            ));
        } catch (error) {
            alert(error?.message || 'Không thể tải ảnh phối cảnh. Dự án chưa được tạo.');
            return;
        }
    }

    projects.push(newProj);
    saveProjectsState();

    // Reset input
    if (codeInput) codeInput.value = '';
    document.getElementById('newProjName').value = '';
    document.getElementById('newProjInvestor').value = '';
    document.getElementById('newProjIndustrialPark').value = '';
    document.getElementById('newProjScaleDescription').value = '';
    if (renderingInput) renderingInput.value = '';
    const provinceSelect = document.getElementById('newProjProvince');
    if (provinceSelect) provinceSelect.value = '';
    const constructionLevelSelect = document.getElementById('newProjConstructionLevel');
    if (constructionLevelSelect) constructionLevelSelect.value = 'cap-ii';

    renderTracker();
    selectProject(newId);
}

// Xóa dự án
function deleteProject(projId) {
    if (!requireProjectEditAccess()) return;
    projects = projects.filter(p => p.id !== projId);
    saveProjectsState();

    // Select another project
    currentActiveProjectId = projects.length > 0 ? projects[0].id : null;

    renderTracker();
    if (currentActiveProjectId) {
        showProjectDashboard();
    } else {
        showProjectDashboard();
    }
}

function toggleChecklistItem(projId, stepId, itemIndex) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;

    if (!proj.checkedItems) proj.checkedItems = {};
    if (!proj.checkedItems[stepId]) proj.checkedItems[stepId] = [];

    const item = STEP_DOCUMENTS[stepId]?.[itemIndex];
    if (!item) return;

    if (item.isAutoFromStep1 && proj.completedSteps.includes(1)) return;
    if (stepId === 8 && item.isConditionalPermit && proj.appraisalType === 'cqcm') return;

    const idx = proj.checkedItems[stepId].indexOf(itemIndex);
    if (idx !== -1) {
        proj.checkedItems[stepId].splice(idx, 1);
    } else {
        proj.checkedItems[stepId].push(itemIndex);
    }

    const requiredItems = STEP_DOCUMENTS[stepId] || [];
    const allChecked = requiredItems.length > 0 && requiredItems.every((_, index) => proj.checkedItems[stepId].includes(index));
    if (allChecked) {
        if (!proj.completedSteps.includes(stepId)) proj.completedSteps.push(stepId);
        window.ProjectScheduleManager?.recordActualCompletion?.(proj, stepId);
    } else if (proj.completedSteps.includes(stepId)) {
        proj.completedSteps = proj.completedSteps.filter(id => id !== stepId);
        window.ProjectScheduleManager?.markStepReopened?.(proj, stepId);
    }

    saveProjectsState();
    renderTracker();
    selectProject(projId);
}

let activeCommentTarget = null;

function ensureChecklistCommentModal() {
    let modal = document.getElementById('checklistCommentModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'checklistCommentModal';
    modal.className = 'comment-modal-overlay hidden';
    modal.innerHTML = `
                <div class="comment-modal-box" role="dialog" aria-modal="true" aria-labelledby="commentModalTitle">
                    <div class="comment-modal-head">
                        <div>
                            <strong id="commentModalTitle">Comment hồ sơ</strong>
                            <span id="commentModalSubtitle">Ghi chú xử lý nội bộ</span>
                        </div>
                        <button type="button" class="comment-modal-close" onclick="closeChecklistCommentModal()" aria-label="Đóng popup comment">
                            <i class="fa-solid fa-xmark"></i>
                        </button>
                    </div>
                    <div class="comment-modal-body">
                        <label for="checklistCommentInput">Nội dung comment</label>
                        <textarea id="checklistCommentInput" rows="4" placeholder="Ví dụ: Đã gửi công văn lấy ý kiến, đợi phản hồi"></textarea>
                        <p>Comment sẽ hiển thị như một dòng con dưới hồ sơ chính và có thể đánh dấu đã xử lý.</p>
                    </div>
                    <div class="comment-modal-actions">
                        <button type="button" class="comment-secondary-btn" onclick="closeChecklistCommentModal()">Hủy</button>
                        <button type="button" class="comment-primary-btn" onclick="saveChecklistCommentFromModal()">Lưu comment</button>
                    </div>
                </div>
            `;

    modal.addEventListener('click', event => {
        if (event.target === modal) closeChecklistCommentModal();
    });
    document.body.appendChild(modal);
    return modal;
}

function openChecklistCommentModal(projId, stepId, itemIndex) {
    const proj = projects.find(p => p.id === projId);
    const item = STEP_DOCUMENTS[stepId]?.[itemIndex];
    if (!proj || !item) return;

    activeCommentTarget = { projId, stepId, itemIndex };
    const comment = getChecklistComment(proj, stepId, itemIndex);
    const modal = ensureChecklistCommentModal();
    const subtitle = modal.querySelector('#commentModalSubtitle');
    const input = modal.querySelector('#checklistCommentInput');

    subtitle.textContent = item.text || 'Ghi chú xử lý nội bộ';
    input.value = comment?.text || '';
    modal.classList.remove('hidden');
    requestAnimationFrame(() => {
        input.focus();
        input.setSelectionRange(input.value.length, input.value.length);
    });
}

function closeChecklistCommentModal() {
    const modal = document.getElementById('checklistCommentModal');
    if (modal) modal.classList.add('hidden');
    activeCommentTarget = null;
}

function saveChecklistCommentFromModal() {
    if (!requireProjectEditAccess()) return;
    if (!activeCommentTarget) return;

    const { projId, stepId, itemIndex } = activeCommentTarget;
    const proj = projects.find(p => p.id === projId);
    const input = document.getElementById('checklistCommentInput');
    if (!proj || !input) return;

    const normalized = input.value.trim();
    const existing = getChecklistComment(proj, stepId, itemIndex);

    if (!proj.itemComments) proj.itemComments = {};
    if (!proj.itemComments[stepId]) proj.itemComments[stepId] = {};

    if (normalized) {
        proj.itemComments[stepId][itemIndex] = {
            text: normalized,
            done: existing?.done || false
        };
    } else {
        delete proj.itemComments[stepId][itemIndex];
    }

    closeChecklistCommentModal();
    saveProjectsState();
    renderTracker();
    selectProject(projId);
}

function toggleChecklistCommentDone(projId, stepId, itemIndex) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;

    const comment = getChecklistComment(proj, stepId, itemIndex);
    if (!comment?.text) return;

    if (!proj.itemComments) proj.itemComments = {};
    if (!proj.itemComments[stepId]) proj.itemComments[stepId] = {};

    proj.itemComments[stepId][itemIndex] = {
        text: comment.text,
        done: !comment.done
    };

    saveProjectsState();
    renderTracker();
    selectProject(projId);
}

function deleteChecklistComment(projId, stepId, itemIndex) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj?.itemComments?.[stepId]) return;

    delete proj.itemComments[stepId][itemIndex];
    saveProjectsState();
    renderTracker();
    selectProject(projId);
}

function updateAppraisalType(projId, type) {
    if (!requireProjectEditAccess()) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;

    proj.appraisalType = type;

    saveProjectsState();
    renderTracker();
    selectProject(projId);
}

// -------------------------------------------------------------
