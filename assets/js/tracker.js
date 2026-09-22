let trackerChartProgressPage = 1;
let trackerChartHeatmapPage = 1;
let trackerChartMobileProjectId = null;
let trackerChartMobileHeatmapPage = 1;
let trackerChartGanttProjectId = null;
let trackerChartGanttGranularity = localStorage.getItem('tracker_chart_gantt_granularity') || 'day';
let trackerChartGanttPendingScrollRatio = null;
let trackerChartViewMode = localStorage.getItem('tracker_chart_view_mode') || 'progress';
let workspaceDeadlineNotifications = [];
let stopWorkspaceDeadlineNotifications = null;
let workspaceDeadlineNotificationsSubscription = null;
let workspaceDeadlineNotificationIds = new Set();
let workspaceDeadlineNotificationsInitialized = false;

if (!['day', 'week', 'month'].includes(trackerChartGanttGranularity)) {
    trackerChartGanttGranularity = 'day';
}

function getLocalToday() {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

if (typeof window !== 'undefined') {
    window.getTrackedProjects = function() {
        return typeof projects !== 'undefined' && Array.isArray(projects) ? projects : [];
    };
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

function getProjectCalendarHolidayDates(project) {
    const holidays = new Set();
    const customHolidays = Array.isArray(project?.schedule?.calendarHolidays)
        ? project.schedule.calendarHolidays.slice(0, 1000)
        : [];
    customHolidays.forEach(item => {
        const value = typeof item === 'string' ? item : item?.date;
        const date = parseDateInput(value);
        if (date) holidays.add(getDateKey(date));
    });
    return holidays;
}

function isProjectNonWorkingDay(project, date, customHolidays = getProjectCalendarHolidayDates(project)) {
    return isVietnamNonWorkingDay(date) || customHolidays.has(getDateKey(date));
}

function countProjectWorkingDaysInclusive(project, startDate, endDate) {
    if (!startDate || !endDate || endDate < startDate) return 0;
    const customHolidays = getProjectCalendarHolidayDates(project);
    let count = 0;
    for (let cursor = new Date(startDate); cursor <= endDate; cursor = addCalendarDays(cursor, 1)) {
        if (!isProjectNonWorkingDay(project, cursor, customHolidays)) count += 1;
    }
    return count;
}

function addProjectWorkingDays(project, startDate, workingDays) {
    const total = Math.max(1, Number(workingDays) || 1);
    const customHolidays = getProjectCalendarHolidayDates(project);
    let cursor = new Date(startDate);
    let counted = isProjectNonWorkingDay(project, cursor, customHolidays) ? 0 : 1;
    while (counted < total) {
        cursor = addCalendarDays(cursor, 1);
        if (!isProjectNonWorkingDay(project, cursor, customHolidays)) counted += 1;
    }
    return cursor;
}

function snapToProjectWorkingDay(project, date, direction = 1) {
    if (!date) return null;
    let cursor = new Date(date);
    const customHolidays = getProjectCalendarHolidayDates(project);
    let iterations = 0;
    while (isProjectNonWorkingDay(project, cursor, customHolidays) && iterations < 3660) {
        cursor = addCalendarDays(cursor, direction >= 0 ? 1 : -1);
        iterations += 1;
    }
    return cursor;
}

function getInlineJavaScriptLiteral(value) {
    const serialized = JSON.stringify(value);
    return escapeHtml(serialized === undefined ? 'null' : serialized);
}

function renderStepDatePicker(projectId, stepId, value, updateFnName, extraClass = '', disabled = false) {
    const nativeValue = formatDateInputValue(parseDateInput(value));
    const displayValue = formatVietnamDate(value);
    const className = `tracker-date-input step-date-input ${extraClass}`.trim();
    const disabledAttr = disabled ? ' disabled' : '';
    const openPicker = "const picker = this.parentElement.querySelector('.tracker-date-native-picker'); picker.focus({ preventScroll: true }); if (typeof picker.showPicker === 'function') { picker.showPicker(); } else { picker.click(); }";
    return `
        <div class="tracker-date-picker-wrap">
            <input type="text" inputmode="numeric" placeholder="dd/mm/yyyy" class="${className}" value="${escapeHtml(displayValue)}"${disabledAttr} onclick="event.stopPropagation(); ${openPicker}" onchange="event.stopPropagation(); ${updateFnName}(${getInlineJavaScriptLiteral(projectId)}, ${stepId}, this.value);">
            <input type="date" class="tracker-date-native-picker" value="${escapeHtml(nativeValue)}"${disabledAttr} tabindex="-1" aria-hidden="true" onchange="event.stopPropagation(); ${updateFnName}(${getInlineJavaScriptLiteral(projectId)}, ${stepId}, this.value);">
            <button type="button" class="tracker-date-picker-btn" aria-label="Chọn ngày"${disabledAttr} onclick="event.stopPropagation(); ${openPicker}">
                <i class="fa-regular fa-calendar" aria-hidden="true"></i>
            </button>
        </div>
    `;
}

function getStepDurationValue(project, stepId, startDate, deadline) {
    const savedDuration = Number(project.stepDurations?.[stepId]);
    if (Number.isFinite(savedDuration) && savedDuration > 0) return savedDuration;
    const start = parseDateInput(startDate);
    const end = parseDateInput(deadline);
    return countProjectWorkingDaysInclusive(project, start, end) || '';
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
            onchange="event.stopPropagation(); updateStepDuration(${getInlineJavaScriptLiteral(project.id)}, ${stepId}, this.value);"
        >
    `;
}

function setTrackerChartPage(kind, page) {
    if (kind === 'heatmap') {
        trackerChartHeatmapPage = Math.max(1, Number(page) || 1);
    } else if (kind === 'mobileHeatmap') {
        trackerChartMobileHeatmapPage = Math.max(1, Number(page) || 1);
    } else {
        trackerChartProgressPage = Math.max(1, Number(page) || 1);
    }
    renderTrackerChartView();
}

function selectTrackerMobileChartProject(projectId) {
    trackerChartMobileProjectId = projectId ? Number(projectId) : null;
    renderTracker();
}

function selectTrackerGanttProject(projectId) {
    trackerChartGanttProjectId = projectId ? Number(projectId) : null;
    renderTrackerChartView();
}

function setTrackerGanttGranularity(value) {
    const supportedGranularities = ['day', 'week', 'month'];
    const wrap = document.querySelector('.tracker-chart-gantt-wrap');
    if (wrap && wrap.scrollWidth > wrap.clientWidth) {
        trackerChartGanttPendingScrollRatio = wrap.scrollLeft / (wrap.scrollWidth - wrap.clientWidth);
    }
    trackerChartGanttGranularity = supportedGranularities.includes(value) ? value : 'day';
    localStorage.setItem('tracker_chart_gantt_granularity', trackerChartGanttGranularity);
    renderTrackerChartView();
}

function closeTrackerDashboardSelects(exceptControl = null) {
    document.querySelectorAll('[data-tracker-dashboard-select].is-open').forEach(control => {
        if (control === exceptControl) return;
        control.classList.remove('is-open');
        control.classList.remove('opens-up');
        control.querySelector('.tracker-dashboard-select-menu')?.style.removeProperty('--tracker-select-available-height');
        control.querySelector('.tracker-dashboard-select-trigger')?.setAttribute('aria-expanded', 'false');
    });
}

function positionTrackerDashboardSelect(control) {
    const menu = control?.querySelector('.tracker-dashboard-select-menu');
    const trigger = control?.querySelector('.tracker-dashboard-select-trigger');
    if (!menu || !trigger) return;
    control.classList.remove('opens-up');
    const triggerRect = trigger.getBoundingClientRect();
    const spaceBelow = Math.max(120, window.innerHeight - triggerRect.bottom - 12);
    const spaceAbove = Math.max(120, triggerRect.top - 12);
    const desiredHeight = Math.min(menu.scrollHeight, 248);
    const opensUp = desiredHeight > spaceBelow && spaceAbove > spaceBelow;
    control.classList.toggle('opens-up', opensUp);
    menu.style.setProperty(
        '--tracker-select-available-height',
        `${Math.floor(opensUp ? spaceAbove : spaceBelow)}px`
    );
}

function toggleTrackerDashboardSelect(trigger, event) {
    event?.preventDefault();
    event?.stopPropagation();
    const control = trigger?.closest('[data-tracker-dashboard-select]');
    if (!control) return;
    const shouldOpen = !control.classList.contains('is-open');
    closeTrackerDashboardSelects(control);
    control.classList.toggle('is-open', shouldOpen);
    trigger.setAttribute('aria-expanded', String(shouldOpen));
    if (shouldOpen) positionTrackerDashboardSelect(control);
}

function handleTrackerDashboardSelectKeydown(control, event) {
    if (!control || !event) return;
    const trigger = control.querySelector('.tracker-dashboard-select-trigger');
    const options = [...control.querySelectorAll('.tracker-dashboard-select-option')];
    if (!trigger || !options.length) return;

    if (event.key === 'Escape') {
        if (!control.classList.contains('is-open')) return;
        event.preventDefault();
        control.classList.remove('is-open');
        trigger.setAttribute('aria-expanded', 'false');
        trigger.focus({ preventScroll: true });
        return;
    }

    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (!control.classList.contains('is-open')) {
        closeTrackerDashboardSelects(control);
        control.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
        positionTrackerDashboardSelect(control);
    }

    const activeIndex = options.indexOf(document.activeElement);
    const selectedIndex = Math.max(0, options.findIndex(option => option.getAttribute('aria-selected') === 'true'));
    let nextIndex = activeIndex >= 0 ? activeIndex : selectedIndex;
    if (event.key === 'ArrowDown') nextIndex = (nextIndex + (activeIndex >= 0 ? 1 : 0)) % options.length;
    if (event.key === 'ArrowUp') nextIndex = (nextIndex - 1 + options.length) % options.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = options.length - 1;
    options[nextIndex].focus({ preventScroll: true });
}

if (!window.__trackerDashboardSelectDismissBound) {
    document.addEventListener('click', event => {
        if (!event.target.closest('[data-tracker-dashboard-select]')) {
            closeTrackerDashboardSelects();
        }
    });
    window.__trackerDashboardSelectDismissBound = true;
}

function resetTrackerChartPaging() {
    trackerChartProgressPage = 1;
    trackerChartHeatmapPage = 1;
    trackerChartMobileHeatmapPage = 1;
}

function setTrackerChartViewMode(mode) {
    trackerChartViewMode = mode === 'heatmap' ? 'heatmap' : 'progress';
    localStorage.setItem('tracker_chart_view_mode', trackerChartViewMode);
    renderTrackerChartView();
}

// Prefer the shared project-overview catalog; keep the inline literal as a compatibility fallback for cached/embedded builds.
const STEP_DOCUMENTS = window.DLEGAL_PROJECT_WORKFLOW_STEPS || {
    1: [
        { text: "IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư", key: "irc" },
        { text: "ERC (Giấy chứng nhận đăng ký doanh nghiệp)", key: "erc" },
        { text: "Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)", key: "land_contract" }
    ],
    2: [
        {
            text: "Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết hoặc Tổng mặt bằng 1/500",
            key: "submission",
            completionRequirement: "final_result",
            templateRef: "Mẫu số 05, 07 Phụ lục III",
            legalRef: "Thông tư 16/2025/TT-BXD",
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
            legalRef: "Thông tư 16/2025/TT-BXD",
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
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Cơ sở dữ liệu GIS (tùy địa phương)", key: "gis_database" }
    ],
    3: [
        {
            text: "Tờ trình phê duyệt bản vẽ đấu nối hoặc văn bản xin chấp thuận đấu nối hạ tầng kỹ thuật",
            key: "infra_submission",
            completionRequirement: "final_result",
            templateRef: "Mẫu HTKT",
            legalRef: "Điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP"
        },
        { text: "Bản vẽ thỏa thuận TMB và đấu nối HTKT", key: "infra_drawings" }
    ],
    4: [
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
        { text: "Hồ sơ bản vẽ Thiết kế cơ sở của dự án", key: "basic_design_drawings" },
        { text: "Các công việc khác thuộc trách nhiệm của Tư vấn độc lập", key: "consultant_tasks" }
    ],
    5: [
        { text: "Giấy Ủy quyền", key: "power_of_attorney" },
        { text: "Hồ sơ khảo sát địa chất", key: "geology_report" },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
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
        { text: "Bản vẽ thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)", key: "basic_design_docs" },
        { text: "Thuyết minh thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)", key: "basic_design_explanation" },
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
        { text: "Quyết định phê duyệt dự án đầu tư xây dựng công trình (kế thừa từ Bước 6)", key: "project_approval", isAutoFromStep6: true },
        { text: "Văn bản thỏa thuận, xác nhận về việc đấu nối hạ tầng kỹ thuật của dự án (điện, nước, giao thông...)", key: "technical_infrastructure_connection_agreement" },
        { text: "Dữ liệu BIM (áp dụng đối với công trình cấp II trở lên)", key: "bim_data" }
    ],
    6: [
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
        { text: "Bản vẽ thiết kế xây dựng sau phê duyệt đã được thẩm tra", key: "construction_reviewed_drawings" },
        { text: "Thuyết minh TKXD sau khi phê duyệt dự án đã được thẩm tra", key: "post_approval_design_reviewed_explanation" },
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
            text: "Văn bản đề nghị thẩm định thiết kế về phòng cháy và chữa cháy",
            key: "fire_request",
            templateRef: "Mẫu PC11",
            legalRef: "Nghị định 105/2025/NĐ-CP"
        },
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "land_docs", isAutoFromStep1: true },
        { text: "Hồ sơ và kết quả Thẩm định BCNCKT (nếu có)", key: "feasibility_appraisal" },
        { text: "Dự toán tổng mức đầu tư", key: "total_investment_estimate" },
        { text: "Hồ sơ thiết kế + thuyết minh bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, hệ thống PCCC)", key: "fire_design" },
        { text: "Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).", key: "fire_related_legal_docs" }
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
        { text: "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)", key: "cdt_legal", isAutoFromStep1: true },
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
        { text: "ĐTM/ Giấy phép môi trường/ Giấy tiếp nhận hồ sơ đăng ký môi trường", key: "env_permit" },
        { text: "Thẩm định thiết kế hệ thống PCCC kèm bản vẽ thẩm định", key: "fire_approval" },
        {
            text: "Thông báo khởi công gửi cơ quan thẩm quyền (gửi trước ngày khởi công tối thiểu 03 ngày làm việc)",
            key: "start_notice",
            templateRef: "Phụ lục V",
            legalRef: "Nghị định 207/2026/NĐ-CP",
            templateFiles: [
                {
                    label: "Phụ lục V - Thông báo khởi công xây dựng công trình",
                    path: "Tai_lieu_phap_ly_du_an/06_Bieu_mau_phu_luc/Phu_luc_V/ND_207_2026_PLV_Thong_bao_khoi_cong_xay_dung_cong_trinh.docx"
                }
            ]
        }
    ],
    9: [
        { text: "Hồ sơ quản lý chất lượng công trình", key: "quality_docs" },
        { text: "Hồ sơ hoàn công", key: "as_built_drawings" },
        { text: "Văn bản nghiệm thu về PCCC của Chủ đầu tư (Mẫu PC18 NĐ 105/2025 / NQ 66.18)", key: "fire_acceptance" },
        { text: "Báo cáo kết quả vận hành thử nghiệm công trình xử lý chất thải theo GPMT", key: "env_acceptance" },
        { text: "Báo cáo kết quả kiểm tra công tác nghiệm thu của Cơ quan chuyên môn", key: "inspection_report" },
        { text: "Bàn giao đưa công trình vào vận hành", key: "handover" }
    ]
};

const TRACKER_STEP_IDS = [1, 2, 3, 4, 5, 6, 7, 8];
// Mã 9 được dành cho checklist thi công/nghiệm thu lịch sử bên dưới.
const CUSTOM_TRACKER_STEP_ID_MIN = 10;
const CUSTOM_TRACKER_STEP_ID_MAX = 99;
const MAX_CUSTOM_TRACKER_STEPS = 12;

const PROJECT_WORK_ITEM_STATUS = Object.freeze({
    NOT_STARTED: 'not_started',
    IN_PROGRESS: 'in_progress',
    AWAITING_RESULT: 'awaiting_result',
    COMPLETED: 'completed',
    REVISION_REQUIRED: 'revision_required',
    NOT_APPLICABLE: 'not_applicable'
});

const PROJECT_WORK_ITEM_SCHEDULE_MODE = Object.freeze({
    INHERIT: 'follow_procedure',
    RELATIVE: 'follow_schedule',
    FIXED: 'fixed'
});

// Chỉ các đầu việc nộp hồ sơ mà kết quả không có một dòng checklist riêng mới
// phải chờ tài liệu kết quả. Các đầu việc như yêu cầu PCCC/giấy phép xây dựng
// đã có dòng kết quả riêng, vì vậy không nhân đôi việc quản lý ở đây.
const PROJECT_WORK_ITEMS_REQUIRING_FINAL_RESULT = Object.freeze(new Set([
    '2:submission',
    '3:infra_submission'
]));

const PROJECT_WORK_ITEM_TABS = Object.freeze([
    { id: 'overview', label: 'Tổng quan', icon: 'fa-circle-info' },
    { id: 'documents', label: 'Hồ sơ', icon: 'fa-folder-open' },
    { id: 'revisions', label: 'Check-in', icon: 'fa-code-branch' },
    { id: 'correspondence', label: 'Văn bản', icon: 'fa-envelopes-bulk' }
]);

const PROJECT_WORK_ITEM_FILE_RULES = Object.freeze({
    maxBytes: 50 * 1024 * 1024,
    maxTotalBytes: 100 * 1024 * 1024,
    maxFiles: 10,
    extensions: new Set(['pdf', 'doc', 'docx', 'xls', 'xlsx', 'png', 'jpg', 'jpeg', 'txt', 'dwg', 'dxf', 'zip'])
});
const PROJECT_WORK_ITEM_QUICK_CHECK_IN_NOTE = 'Check-in nhanh, không có nội dung hoặc tệp thay đổi.';
const PROJECT_WORK_ITEM_LEGACY_QUICK_CHECK_IN_NOTE = 'Hoàn thành nhanh, không có nội dung hoặc tệp thay đổi.';
const PROJECT_ASSIGNABLE_MEMBERS_TTL_MS = 60 * 1000;
const PROJECT_ASSIGNABLE_MEMBERS_REFRESH_VALUE = '__refresh_members__';

const projectWorkflowState = {
    activeProjectId: '',
    isDeleteMode: false,
    deleteModeStepId: null,
    isEditMode: false,
    editModeStepId: null,
    isDeadlineMode: false,
    deadlineModeStepId: null,
    subscriptionProjectId: '',
    subscriptionToken: 0,
    unsubscribe: null,
    subscriptionPending: false,
    subscriptionMode: '',
    refreshTimer: null,
    pendingRefreshProjectIds: new Set(),
    projectStatus: new Map(),
    itemsByProject: (typeof window !== 'undefined' && typeof window.DLegalWorkItemCache?.restore === 'function')
        ? window.DLegalWorkItemCache.restore()
        : new Map(),
    resultPortfoliosByProject: new Map(),
    activityLogsByProject: new Map(),
    detailTabByProject: new Map(),
    scheduleHydrationByProject: new Map(),
    scheduleSubscriptionProjectId: '',
    scheduleSubscriptionPending: false,
    scheduleUnsubscribe: null,
    scheduleSubscriptionToken: 0,
    members: [],
    membersLoading: false,
    membersLoaded: false,
    membersLoadedAt: 0,
    membersError: '',
    membersRequestToken: 0,
    organizationsRefreshPending: false,
    drawer: {
        open: false,
        projectId: '',
        stepId: null,
        itemIndex: null,
        tab: 'overview',
        documentView: 'input',
        focusDocumentId: '',
        focusRevisionId: '',
        openResultForm: false,
        loading: false,
        busy: false,
        draftDirty: false,
        closeAfterBusy: false,
        notice: null,
        history: null,
        returnFocus: null
    }
};

const PROJECT_CREATION_SCHEDULE_MODE = Object.freeze({
    TEMPLATE: 'template'
});

const projectCreationScheduleState = {
    status: 'idle',
    template: null,
    error: '',
    requestToken: 0
};

function getProjectCreationScheduleApi() {
    return window.DLegalScheduleTemplate || globalThis.DLegalScheduleTemplate || null;
}

function getProjectCreationScheduleCalendar(anchorDate) {
    const engine = window.ProjectScheduleEngine || globalThis.ProjectScheduleEngine;
    if (typeof engine?.createVietnamCalendar !== 'function') return null;
    const year = parseDateInput(anchorDate)?.getFullYear() || getLocalToday().getFullYear();
    return engine.createVietnamCalendar({ vietnamHolidayYears: [year - 1, year, year + 1] });
}

function buildProjectWorkflowItemsSnapshot(roadmapTemplate, workflowStepIds) {
    const configuredNodes = Array.isArray(roadmapTemplate?.nodes) ? roadmapTemplate.nodes : [];
    const fallbackCatalog = window.DLEGAL_PROJECT_WORKFLOW_STEPS || {};
    const result = {};
    (Array.isArray(workflowStepIds) ? workflowStepIds : []).forEach(rawStepId => {
        const stepId = String(rawStepId);
        const node = configuredNodes.find(candidate => (
            String(candidate?.id || '') === stepId
            || String(candidate?.code || '').replace(/^CP/i, '') === stepId
        ));
        const configuredItems = node && Array.isArray(node.workItems) ? node.workItems : [];
        const sourceItems = configuredItems.length
            ? configuredItems
            : (Array.isArray(fallbackCatalog[stepId]) ? fallbackCatalog[stepId] : []);
        result[stepId] = sourceItems.map((item, index) => ({
            text: String(item?.text || item?.title || '').trim(),
            key: String(item?.key || `item_${index + 1}`).trim(),
            legalRef: String(item?.legalRef || item?.legalBasis || '').trim(),
            completionRequirement: String(item?.completionRequirement || '').trim(),
            templateRef: String(item?.templateRef || '').trim(),
            templateFiles: Array.isArray(item?.templateFiles) ? item.templateFiles.map(file => ({ ...file })) : [],
            assetIds: Array.isArray(item?.assetIds) ? [...new Set(item.assetIds.map(String).filter(Boolean))] : [],
            isAutoFromStep1: item?.isAutoFromStep1 === true,
            isAutoFromStep6: item?.isAutoFromStep6 === true,
            isConditionalPermit: item?.isConditionalPermit === true,
            active: item?.active !== false,
            order: Number.isInteger(item?.order) ? item.order : index + 1,
        })).filter(item => item.text && item.active !== false);
    });
    return result;
}

function buildProjectCreationScheduleSetup({ mode, template, anchorDate, appliedAt } = {}) {
    const scheduleTemplate = getProjectCreationScheduleApi();
    if (typeof scheduleTemplate?.instantiateScheduleTemplate !== 'function') {
        throw new Error('Mẫu tiến độ chưa sẵn sàng. Vui lòng tải lại trang và thử lại.');
    }
    if (!template || !anchorDate) {
        throw new Error('Vui lòng chọn ngày bắt đầu dự kiến của bước mốc neo.');
    }

    const scheduled = scheduleTemplate.instantiateScheduleTemplate(template, anchorDate, {
        calendar: getProjectCreationScheduleCalendar(anchorDate)
    });
    const tasks = {};
    scheduled.tasks.forEach(task => {
        const id = String(task.id);
        tasks[id] = {
            plannedStart: '',
            plannedFinish: '',
            durationWorkingDays: task.durationWorkingDays,
            dependencies: task.dependencies.map(dependency => ({ ...dependency }))
        };
    });
    const templateSnapshot = {
        id: scheduled.template.id,
        revision: scheduled.template.revision,
        name: scheduled.template.name,
        anchorStepId: scheduled.template.anchorStepId,
        anchorDate: '',
        appliedAt: ''
    };
    const customWorkflowSteps = Object.fromEntries(Object.entries(scheduled.template.customSteps || {})
        .map(([stepId, step]) => [String(stepId), { title: String(step?.title || '').trim() }])
        .filter(([, step]) => step.title));
    return {
        workflowStepIds: scheduled.template.workflowStepIds.map(Number),
        customWorkflowSteps,
        workflowWorkItems: buildProjectWorkflowItemsSnapshot(template.roadmapTemplate, scheduled.template.workflowStepIds),
        roadmapRevision: Number.isInteger(template.roadmapTemplate?.revision)
            ? template.roadmapTemplate.revision
            : 0,
        startDates: {},
        deadlines: {},
        stepDurations: {},
        schedule: {
            mode: PROJECT_CREATION_SCHEDULE_MODE.TEMPLATE,
            template: templateSnapshot,
            tasks,
            // Mẫu chỉ là khung làm việc. Kế hoạch gốc chỉ được tạo khi người dùng
            // chủ động lưu lịch lần đầu và xác nhận Baseline.
            planVersions: [],
            proposals: []
        }
    };
}

function renderProjectCreationSchedulePreview() {
    // Mẫu được áp dụng tự động khi tạo dự án; biểu mẫu không còn hiển thị
    // lựa chọn hoặc ngày mốc nên không có phần xem trước cần render.
}

function buildProjectCreationTemplateForRequirements(template, requirements) {
    if (!template || !requirements) return template;
    const allowedCanonical = new Set((requirements.workflowStepIds || []).map(String));
    const workflowStepIds = (template.workflowStepIds || [])
        .map(String)
        .filter(stepId => !['1', '2', '3', '4', '5', '6', '7', '8'].includes(stepId) || allowedCanonical.has(stepId));
    const safeIds = workflowStepIds.length ? workflowStepIds : ['1'];
    const tasks = Object.fromEntries(safeIds.map(stepId => {
        const task = template.tasks?.[stepId];
        return [stepId, task ? { ...task, dependencies: Array.isArray(task.dependencies) ? task.dependencies.map(dependency => ({ ...dependency })) : [] } : null];
    }).filter(([, task]) => task));
    const enabled = new Set(safeIds);
    Object.values(tasks).forEach(task => {
        task.dependencies = (Array.isArray(task.dependencies) ? task.dependencies : [])
            .filter(dependency => enabled.has(String(dependency.predecessorId)));
    });
    return {
        ...template,
        workflowStepIds: safeIds,
        anchorStepId: safeIds.includes(String(template.anchorStepId)) ? template.anchorStepId : safeIds[0],
        tasks
    };
}

async function ensureProjectCreationScheduleTemplate({ force = false } = {}) {
    if (!force && (projectCreationScheduleState.status === 'loading' || projectCreationScheduleState.status === 'ready')) {
        renderProjectCreationSchedulePreview();
        return projectCreationScheduleState.template;
    }
    const loadTemplate = window.dLegalCloudStore?.getDefaultScheduleTemplate;
    if (typeof loadTemplate !== 'function') {
        projectCreationScheduleState.status = 'error';
        projectCreationScheduleState.error = 'Không thể kết nối tới mẫu tiến độ.';
        renderProjectCreationSchedulePreview();
        return null;
    }
    const requestToken = ++projectCreationScheduleState.requestToken;
    projectCreationScheduleState.status = 'loading';
    projectCreationScheduleState.error = '';
    renderProjectCreationSchedulePreview();
    try {
        const template = await loadTemplate();
        if (requestToken !== projectCreationScheduleState.requestToken) return null;
        let roadmapTemplate = Array.isArray(template.roadmapTemplate?.nodes)
            ? template.roadmapTemplate
            : null;
        const loadRoadmap = window.dLegalCloudStore?.getDefaultProjectWorkflowTemplate;
        if (!roadmapTemplate && typeof loadRoadmap === 'function') {
            try {
                roadmapTemplate = await loadRoadmap();
            } catch (error) {
                // Older deployments may not expose the optional catalog RPC;
                // the bundled project-overview catalog remains a safe fallback.
                console.warn('Không thể tải revision Mẫu Lộ trình, dùng catalog tích hợp.', error);
            }
        }
        if (requestToken !== projectCreationScheduleState.requestToken) return null;
        const mergedTemplate = { ...template, roadmapTemplate };
        projectCreationScheduleState.template = mergedTemplate;
        projectCreationScheduleState.status = 'ready';
        renderProjectCreationSchedulePreview();
        return mergedTemplate;
    } catch (error) {
        if (requestToken !== projectCreationScheduleState.requestToken) return null;
        projectCreationScheduleState.status = 'error';
        projectCreationScheduleState.error = error?.message || 'Không thể tải mẫu tiến độ. Vui lòng thử lại.';
        renderProjectCreationSchedulePreview();
        return null;
    }
}

const trackerMyWorkState = {
    status: window.DLegalUiState?.readUiState?.(window.location.search)?.myWorkStatus || 'open',
    projectId: window.DLegalUiState?.readUiState?.(window.location.search)?.myWorkProject || 'all',
    query: window.DLegalUiState?.readUiState?.(window.location.search)?.myWorkQuery || ''
};

function getProjectWorkItemScheduleHydrationState(projectId) {
    const normalizedProjectId = String(projectId || projectWorkflowState?.activeProjectId || '');
    const state = projectWorkflowState.scheduleHydrationByProject.get(normalizedProjectId);
    if (state === 'error') return 'error';
    if (state === 'loading') return 'loading';
    if (
        projectWorkflowState.scheduleSubscriptionPending
        && projectWorkflowState.scheduleSubscriptionProjectId === normalizedProjectId
    ) {
        return 'loading';
    }
    return 'ready';
}

function isProjectWorkItemScheduleHydrationReady(projectId) {
    return getProjectWorkItemScheduleHydrationState(projectId) === 'ready';
}

const MAX_PERMANENT_DELETE_SELECTION = 25;

const deletedProjectsViewState = {
    projects: [],
    selectedIds: new Set(),
    nextCursor: null,
    loading: false,
    deleting: false,
    error: '',
    requestToken: 0,
    returnFocus: null,
    confirmReturnFocus: null
};

function isProjectArchived(project) {
    const canonical = window.dLegalCloudStore?.isProjectArchivedRecord?.(project);
    if (typeof canonical === 'boolean') return canonical;
    // Fallback only supports legacy data while the Cloud Store is booting.
    // Once initialized, the canonical lifecycle predicate above is authoritative.
    const lifecycleStatus = String(project?.lifecycleStatus || '').trim().toLowerCase();
    if (lifecycleStatus === 'archived') return true;
    if (lifecycleStatus === 'active') return false;
    return project?.archived === true;
}

function getProjectSyncOptions(project) {
    return isProjectArchived(project)
        ? { archivedProjectIds: [String(project?.id || '')] }
        : {};
}

function trackerLifecycleText(key, fallback, params = {}) {
    return window.DLegalI18n?.t?.(key, params, fallback) || fallback;
}

function getTrackerLifecycleProjects(source = projects) {
    const scope = typeof trackerDashboardScope === 'undefined' ? 'portfolio' : trackerDashboardScope;
    if (scope === 'completed') return source.filter(isProjectArchived);
    return source.filter(project => !isProjectArchived(project));
}

function getProjectCustomWorkflowSteps(project) {
    const raw = project?.customWorkflowSteps;
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const normalized = {};
    Object.entries(raw).slice(0, MAX_CUSTOM_TRACKER_STEPS).forEach(([rawStepId, rawStep]) => {
        const stepId = Number(rawStepId);
        const title = String(rawStep?.title || '').trim();
        if (
            Number.isInteger(stepId) &&
            stepId >= CUSTOM_TRACKER_STEP_ID_MIN &&
            stepId <= CUSTOM_TRACKER_STEP_ID_MAX &&
            title.length >= 3 &&
            title.length <= 120 &&
            !/[\u0000-\u001F\u007F]/.test(title)
        ) {
            normalized[stepId] = { title };
        }
    });
    return normalized;
}

function getProjectWorkflowAvailableSteps(project) {
    const customSteps = getProjectCustomWorkflowSteps(project);
    const stepOverrides = project?.workflowStepOverrides && typeof project.workflowStepOverrides === 'object'
        ? project.workflowStepOverrides
        : {};
    return [
        ...STEPS_DATA.filter(step => TRACKER_STEP_IDS.includes(step.id)).map(step => ({
            ...step,
            title: String(stepOverrides[String(step.id)]?.title || step.title || '').trim() || step.title
        })),
        ...Object.keys(customSteps)
            .sort((left, right) => Number(left) - Number(right))
            .map(rawStepId => ({
                id: Number(rawStepId),
                title: customSteps[rawStepId].title,
                isCustomWorkflowStep: true
            }))
    ];
}

function getProjectWorkflowStepIds(project) {
    if (!project || !Array.isArray(project.workflowStepIds)) return [...TRACKER_STEP_IDS];
    const customSteps = getProjectCustomWorkflowSteps(project);
    const normalized = [...new Set(project.workflowStepIds
        .map(Number)
        .filter(stepId => Number.isInteger(stepId) && (
            TRACKER_STEP_IDS.includes(stepId) || Object.hasOwn(customSteps, stepId)
        ))
    )].sort((left, right) => left - right);
    return normalized.length ? normalized : [...TRACKER_STEP_IDS];
}

function isProjectCustomWorkflowStep(project, stepId) {
    return Object.hasOwn(getProjectCustomWorkflowSteps(project), Number(stepId));
}

function normalizeProjectInitialWorkflowStepSelection(selectedStepIds, project = null) {
    const availableStepIds = new Set((project ? getProjectWorkflowAvailableSteps(project) : STEPS_DATA)
        .map(step => Number(step.id)));
    return [...new Set(Array.from(selectedStepIds || [])
        .map(Number)
        .filter(stepId => Number.isInteger(stepId) && availableStepIds.has(stepId))
    )].sort((left, right) => left - right);
}

function applyProjectInitialWorkflowStepSelection(project, selectedStepIds) {
    const stepIds = normalizeProjectInitialWorkflowStepSelection(selectedStepIds, project);
    if (!project || !stepIds.length) {
        return { ok: false, stepIds: getProjectWorkflowStepIds(project) };
    }
    project.workflowStepIds = stepIds;
    return { ok: true, stepIds };
}

function getProjectWorkflowFallbackStepId(project, currentStepId) {
    const stepIds = getProjectWorkflowStepIds(project);
    const normalizedCurrentStepId = Number(currentStepId);
    return stepIds.includes(normalizedCurrentStepId) ? normalizedCurrentStepId : stepIds[0];
}

function getTrackerSteps(project = null) {
    const stepIds = project ? getProjectWorkflowStepIds(project) : TRACKER_STEP_IDS;
    const stepsById = new Map(getProjectWorkflowAvailableSteps(project).map(step => [Number(step.id), step]));
    return stepIds.map(stepId => stepsById.get(stepId)).filter(Boolean);
}

function isProjectWorkflowStepEnabled(project, stepId) {
    return getProjectWorkflowStepIds(project).includes(Number(stepId));
}

function getTrackerStepTitle(step) {
    if (String(step?.title || '').trim()) return String(step.title).trim();
    if (step.id === 1) return 'Giấy tờ pháp lý của Chủ đầu tư';
    if (step.id === 2) return 'Quy hoạch tỷ lệ 1/500';
    if (step.id === 3) return 'Đấu nối hạ tầng kỹ thuật';
    if (step.id === 4) return 'Môi trường';
    if (step.id === 5) return 'Thẩm định BCNCKT và phê duyệt dự án';
    if (step.id === 6) return 'Thẩm định thiết kế sau phê duyệt dự án';
    if (step.id === 7) return 'Thẩm định thiết kế hệ thống PCCC';
    if (step.id === 8) return 'Giấy phép xây dựng/ Thông báo khởi công';
    return step.title;
}

function getStepIterations(project, stepId) {
    if (!project) return ['initial'];
    const key = `step_${stepId}_iterations`;
    const normalized = Array.isArray(project[key])
        ? [...new Set(project[key]
            .map(value => String(value || '').trim())
            .filter(Boolean)
            .map(value => isBaseProcedureIteration(value) ? 'initial' : value)
            .filter(value => isBaseProcedureIteration(value) || isValidProcedureIterationId(value))
        )]
        : [];
    const amendments = normalized.filter(value => !isBaseProcedureIteration(value));
    return ['initial', ...amendments];
}

function getStepActiveIteration(project, stepId) {
    if (!project) return 'initial';
    const key = `step_${stepId}_active_iteration`;
    const iterations = getStepIterations(project, stepId);
    const activeIteration = String(project[key] || '').trim();
    return iterations.includes(activeIteration) ? activeIteration : iterations[0];
}

function isBaseProcedureIteration(iterationId) {
    return iterationId === 'initial' || iterationId === 'original';
}

function isValidProcedureIterationId(iterationId) {
    const match = String(iterationId || '').match(/^amendment_([1-9]\d*)$/);
    const sequence = match ? Number(match[1]) : NaN;
    return Number.isSafeInteger(sequence) && sequence <= 1000000;
}

function getProcedureAmendmentNumber(iterationId) {
    const match = String(iterationId || '').match(/^amendment_([1-9]\d*)$/);
    if (!match) return 0;
    const value = Number(match[1]);
    return Number.isSafeInteger(value) && value <= 1000000 ? value : 0;
}

function getStepIterationSequence(project, stepId) {
    const key = `step_${stepId}_iteration_sequence`;
    const stored = Number(project?.[key]);
    const storedSequence = Number.isSafeInteger(stored) && stored > 0 ? stored : 0;
    return getStepIterations(project, stepId).reduce(
        (maximum, iterationId) => Math.max(maximum, getProcedureAmendmentNumber(iterationId)),
        storedSequence
    );
}

function createNextStepIteration(project, stepId) {
    const nextSequence = getStepIterationSequence(project, stepId) + 1;
    project[`step_${stepId}_iteration_sequence`] = nextSequence;
    return `amendment_${nextSequence}`;
}

function getStepIterationStateKey(project, stepId, iterationId = null) {
    const normalizedStepId = Number(stepId);
    const activeIteration = String(iterationId || getStepActiveIteration(project, normalizedStepId) || '').trim();
    if (isBaseProcedureIteration(activeIteration)) return String(normalizedStepId);
    const safeIteration = activeIteration.replace(/[^A-Za-z0-9_-]/g, '_');
    return `${normalizedStepId}__${safeIteration}`;
}

function cloneIterationScopedValue(value) {
    if (value === undefined) return undefined;
    return JSON.parse(JSON.stringify(value));
}

const ITERATION_SCOPED_PROJECT_FIELDS = Object.freeze({
    customStepItems: [],
    deletedStepItemKeys: [],
    stepItemTitleOverrides: {},
    itemComments: {}
});

function hasIterationScopedProjectState(project, stateKey) {
    return Object.keys(ITERATION_SCOPED_PROJECT_FIELDS).some(field => (
        project?.[field] && typeof project[field] === 'object' &&
        Object.prototype.hasOwnProperty.call(project[field], stateKey)
    ));
}

function materializeIterationScopedProjectState(project, stepId, iterationId = null) {
    const stateKey = getStepIterationStateKey(project, stepId, iterationId);
    const baseKey = String(Number(stepId));
    if (stateKey === baseKey || hasIterationScopedProjectState(project, stateKey)) return stateKey;
    Object.entries(ITERATION_SCOPED_PROJECT_FIELDS).forEach(([field, emptyValue]) => {
        if (!project[field] || typeof project[field] !== 'object' || Array.isArray(project[field])) {
            project[field] = {};
        }
        const inherited = project[field][baseKey];
        project[field][stateKey] = cloneIterationScopedValue(
            inherited === undefined ? emptyValue : inherited
        );
    });
    return stateKey;
}

function getIterationScopedProjectValue(project, field, stepId, iterationId = null) {
    const values = project?.[field];
    if (!values || typeof values !== 'object' || Array.isArray(values)) return undefined;
    const stateKey = getStepIterationStateKey(project, stepId, iterationId);
    if (Object.prototype.hasOwnProperty.call(values, stateKey)) return values[stateKey];
    const baseKey = String(Number(stepId));
    if (stateKey === baseKey) return values[baseKey];
    return hasIterationScopedProjectState(project, stateKey) ? undefined : values[baseKey];
}

function ensureIterationScopedProjectValue(project, field, stepId, iterationId = null, emptyValue = {}) {
    if (!project[field] || typeof project[field] !== 'object' || Array.isArray(project[field])) {
        project[field] = {};
    }
    const stateKey = materializeIterationScopedProjectState(project, stepId, iterationId);
    if (!Object.prototype.hasOwnProperty.call(project[field], stateKey)) {
        const baseKey = String(Number(stepId));
        const inherited = stateKey === baseKey ? undefined : project[field][baseKey];
        project[field][stateKey] = cloneIterationScopedValue(
            inherited === undefined ? emptyValue : inherited
        );
    }
    return project[field][stateKey];
}

function getProcedureIterationLabel(iterId) {
    if (iterId === 'initial' || iterId === 'original') {
        return projectWorkflowText('projectWorkflow.licenseInitial', 'CP lần đầu');
    }
    if (typeof iterId === 'string' && iterId.startsWith('amendment_')) {
        const num = iterId.replace('amendment_', '');
        return projectWorkflowText('projectWorkflow.licenseAmendment', `Điều chỉnh ${num}`, { number: num });
    }
    return iterId || projectWorkflowText('projectWorkflow.licenseInitial', 'CP lần đầu');
}

function getProjectProcedureIterationLabel(project, stepId, iterationId) {
    if (isBaseProcedureIteration(iterationId)) return getProcedureIterationLabel(iterationId);
    const adjustmentIndex = getStepIterations(project, stepId)
        .filter(candidate => !isBaseProcedureIteration(candidate))
        .indexOf(iterationId);
    if (adjustmentIndex < 0) return getProcedureIterationLabel(iterationId);
    const number = adjustmentIndex + 1;
    return projectWorkflowText('projectWorkflow.licenseAmendment', `Điều chỉnh ${number}`, { number });
}

function renderStepIterationControl(project, stepId) {
    const iterations = getStepIterations(project, stepId);
    const activeIter = getStepActiveIteration(project, stepId);
    const canConfig = canConfigureProjectWorkflow(project.id);
    const canDelete = canConfig && !isBaseProcedureIteration(activeIter) && iterations.length > 1;

    return `
        <span class="step-meta-label">${escapeHtml(projectWorkflowText('projectWorkflow.licenseRound', 'Lần cấp phép:'))}</span>
        <div class="pwi-iteration-actions" onclick="event.stopPropagation();">
            <select class="pwi-iteration-select" title="Chọn đợt cấp phép hoặc điều chỉnh thủ tục" onchange="switchStepIteration(${getInlineJavaScriptLiteral(project.id)}, ${stepId}, this.value)">
                ${iterations.map(iter => `
                    <option value="${escapeHtml(iter)}" ${iter === activeIter ? 'selected' : ''}>${escapeHtml(getProcedureIterationLabel(iter))}</option>
                `).join('')}
            </select>
            ${canConfig ? `
                <button type="button" class="pwi-iteration-btn" title="Bổ sung đợt điều chỉnh mới cho thủ tục này" onclick="addStepIteration(${getInlineJavaScriptLiteral(project.id)}, ${stepId})">
                    <i class="fa-solid fa-plus" aria-hidden="true"></i>
                </button>
            ` : ''}
            ${canDelete ? `
                <button type="button" class="pwi-iteration-btn pwi-iteration-btn--danger" title="Xóa đợt điều chỉnh hiện tại" onclick="deleteStepIteration(${getInlineJavaScriptLiteral(project.id)}, ${stepId}, ${getInlineJavaScriptLiteral(activeIter)})">
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                </button>
            ` : ''}
        </div>
    `;
}

function switchStepIteration(projectId, stepId, iterationId) {
    const project = projects.find(p => String(p.id) === String(projectId));
    if (!project) return;
    if (!getStepIterations(project, stepId).includes(iterationId)) {
        showProjectWorkflowToast('Lần xử lý không hợp lệ hoặc không còn tồn tại.', 'warning');
        return;
    }
    project[`step_${stepId}_active_iteration`] = iterationId;
    saveProjectsState();
    selectProject(projectId, { stepId });
    showProjectWorkflowToast(`Đã chuyển sang ${getProcedureIterationLabel(iterationId)}`, 'info');
}

function addStepIteration(projectId, stepId) {
    const project = projects.find(p => String(p.id) === String(projectId));
    if (!project) return;
    const current = getStepIterations(project, stepId);
    const newIterId = createNextStepIteration(project, stepId);
    project[`step_${stepId}_iterations`] = [...current, newIterId];
    project[`step_${stepId}_active_iteration`] = newIterId;
    saveProjectsState();
    selectProject(projectId, { stepId });
    showProjectWorkflowToast(`Đã thêm đợt ${getProcedureIterationLabel(newIterId)} cho thủ tục này.`, 'success');
}

function deleteStepIteration(projectId, stepId, iterationId) {
    const project = projects.find(p => String(p.id) === String(projectId));
    if (!project) return;
    if (isBaseProcedureIteration(iterationId)) {
        showProjectWorkflowToast('Không thể xóa đợt cấp phép ban đầu (Gốc).', 'warning');
        return;
    }
    const currentIterations = getStepIterations(project, stepId);
    if (!currentIterations.includes(iterationId)) {
        showProjectWorkflowToast('Đợt điều chỉnh không còn tồn tại.', 'warning');
        return;
    }
    const label = getProcedureIterationLabel(iterationId);
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${label}" của thủ tục này?`)) return;

    project[`step_${stepId}_iteration_sequence`] = getStepIterationSequence(project, stepId);
    const iterations = currentIterations.filter(iter => iter !== iterationId);
    project[`step_${stepId}_iterations`] = iterations.length ? iterations : ['original'];
    project[`step_${stepId}_active_iteration`] = iterations[iterations.length - 1] || 'original';
    saveProjectsState();
    selectProject(projectId, { stepId });
    showProjectWorkflowToast(`Đã xóa ${label} thành công.`, 'success');
}

function getProjectWorkflowAccessState() {
    return typeof projectAccessState === 'object' && projectAccessState
        ? projectAccessState
        : { canRead: false, canEdit: false, canAdmin: false, permissions: [], role: '', user: null };
}

function getProjectWorkflowPermissionProjectId(projectId = '') {
    return String(projectId || projectWorkflowState?.activeProjectId || (typeof currentActiveProjectId !== 'undefined' ? currentActiveProjectId : '') || projectWorkflowState?.activeProject?.id || '').trim();
}

function hasProjectWorkflowPermission(permission, projectId = '') {
    const access = getProjectWorkflowAccessState();
    const targetProjectId = getProjectWorkflowPermissionProjectId(projectId);
    if (typeof window.hasDLegalProjectPermission === 'function') {
        return window.hasDLegalProjectPermission(permission, targetProjectId);
    }
    return access.role === 'owner' ||
        (Array.isArray(access.permissions) && access.permissions.includes(permission));
}

function canManageProjectWorkItems(projectId = '') {
    const project = projects.find(item => String(item.id) === getProjectWorkflowPermissionProjectId(projectId));
    return !isProjectArchived(project) && hasProjectWorkflowPermission('work_item.assign', projectId);
}

function canCheckInProjectWorkItems(projectId = '') {
    const project = projects.find(item => String(item.id) === getProjectWorkflowPermissionProjectId(projectId));
    return !isProjectArchived(project) && hasProjectWorkflowPermission('work_item.check_in', projectId);
}

function canManageProjectSchedule(projectId = '') {
    const project = projects.find(item => String(item.id) === getProjectWorkflowPermissionProjectId(projectId));
    return !isProjectArchived(project) && hasProjectWorkflowPermission('schedule.manage', projectId);
}

function canDeleteTrackedProject(projectId = '') {
    return hasProjectWorkflowPermission('project.delete', projectId);
}

function canPermanentlyDeleteProjects() {
    const access = getProjectWorkflowAccessState();
    return ['owner', 'admin'].includes(String(access.role || ''))
        && access.canAdmin === true
        && hasProjectWorkflowPermission('project.delete');
}

function canManageProjectResults(projectId = '') {
    const project = projects.find(item => String(item.id) === getProjectWorkflowPermissionProjectId(projectId));
    if (!hasProjectWorkflowPermission('project.update', projectId)) return false;
    if (!isProjectArchived(project)) return true;
    return ['owner', 'admin'].includes(String(getProjectWorkflowAccessState().role || '').trim().toLowerCase());
}

function canEditProjectInfo(projectId = '') {
    const project = projects.find(item => String(item.id) === getProjectWorkflowPermissionProjectId(projectId));
    const access = getProjectWorkflowAccessState();
    const canEditArchived = ['owner', 'admin'].includes(String(access.role || ''));
    return (!isProjectArchived(project) || canEditArchived)
        && hasProjectWorkflowPermission('project.update', projectId);
}

function canConfigureProjectWorkflow(projectId = '') {
    const project = projects.find(item => String(item.id) === getProjectWorkflowPermissionProjectId(projectId));
    return !isProjectArchived(project) && hasProjectWorkflowPermission('project.update', projectId);
}

function renderProjectDetailToolbar(project) {
    if (!project) return '';
    const currentScope = typeof trackerDashboardScope === 'undefined' ? 'portfolio' : trackerDashboardScope;
    const backLabel = currentScope === 'mine'
        ? projectWorkflowText('nav.backToMyProjects', 'Quay lại Công việc của tôi')
        : isProjectArchived(project)
            ? projectWorkflowText('nav.backToCompletedProjects', 'Quay lại Dự án đã thực hiện')
            : projectWorkflowText('nav.backToActiveProjects', 'Quay lại Dự án đang thực hiện');
    return `
        <header class="tracker-project-detail-toolbar">
            <div class="tracker-project-detail-heading">
                <h2>${escapeHtml(project.name || 'Dự án chưa đặt tên')}</h2>
            </div>
            <div class="tracker-project-detail-actions">
                <button class="action-btn-custom" onclick="showProjectDashboard()">
                    <i class="fa-solid fa-arrow-left" aria-hidden="true"></i> ${escapeHtml(backLabel)}
                </button>
                ${canEditProjectInfo(project.id) ? `<button class="action-btn-custom" onclick="openProjectEditModal(${getInlineJavaScriptLiteral(project.id)})">
                    <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('project.action.editInfo', 'Chỉnh sửa thông tin'))}
                </button>` : ''}
                <button class="action-btn-custom" onclick="exportProjectReport(${getInlineJavaScriptLiteral(project.id)})">
                    <i class="fa-solid fa-file-arrow-down" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('project.action.exportReport', 'Xuất báo cáo'))}
                </button>
                ${canDeleteTrackedProject(project.id) ? `<button class="action-btn-custom ${isProjectArchived(project) ? '' : 'tracker-archive-outline'}" onclick="updateProjectArchive(${getInlineJavaScriptLiteral(project.id)}, ${isProjectArchived(project) ? 'false' : 'true'})">
                    <i class="fa-solid ${isProjectArchived(project) ? 'fa-box-open' : 'fa-box-archive'}" aria-hidden="true"></i> ${isProjectArchived(project) ? trackerLifecycleText('project.lifecycle.restore', 'Khôi phục dự án') : trackerLifecycleText('project.lifecycle.archive', 'Lưu trữ dự án')}
                </button>` : ''}
                ${canDeleteTrackedProject(project.id) ? `<button class="action-btn-custom tracker-danger-outline" onclick="openProjectActions(${getInlineJavaScriptLiteral(project.id)})">
                    <i class="fa-solid fa-trash" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('project.action.deleteProject', 'Xóa dự án'))}
                </button>` : ''}
            </div>
        </header>
    `;
}

let projectEditReturnFocus = null;

function renderProjectEditOptions(options, selectedValue) {
    const selected = String(selectedValue || '');
    return options.map(([value, label]) => `
        <option value="${escapeHtml(value)}" ${value === selected ? 'selected' : ''}>${escapeHtml(label)}</option>
    `).join('');
}

function renderProjectEditProvinceOptions(selectedValue) {
    const selected = String(selectedValue || '');
    const provinces = typeof VIETNAM_PROVINCES !== 'undefined' && Array.isArray(VIETNAM_PROVINCES) ? VIETNAM_PROVINCES : [];
    return `
        <option value="">Chọn tỉnh/thành</option>
        ${provinces.map(province => `<option value="${escapeHtml(province)}" ${province === selected ? 'selected' : ''}>${escapeHtml(province)}</option>`).join('')}
    `;
}

function closeProjectEditModal() {
    const modal = document.getElementById('projectEditModal');
    if (!modal) return;
    modal.remove();
    if (projectEditReturnFocus?.isConnected) {
        projectEditReturnFocus.focus({ preventScroll: true });
    }
    projectEditReturnFocus = null;
}

function setProjectEditModalError(message = '') {
    const error = document.querySelector('#projectEditModal [data-project-edit-error]');
    if (!error) return;
    error.textContent = message;
    error.hidden = !message;
}

function formatSquareMetersInput(rawVal) {
    if (rawVal === undefined || rawVal === null) return '';
    let str = String(rawVal).replace(/\s*m²?2?/gi, '').trim();
    if (!str) return '';

    str = str.replace(/\./g, '');
    const parts = str.split(',');
    const integerDigits = parts[0].replace(/\D/g, '');
    const decimalDigits = parts.length > 1 ? parts.slice(1).join('').replace(/\D/g, '') : null;

    if (!integerDigits && decimalDigits === null) return '';

    const formattedInt = integerDigits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    const displayInt = formattedInt || '0';

    const numStr = decimalDigits !== null ? `${displayInt},${decimalDigits}` : displayInt;
    return `${numStr} m²`;
}

function setupSquareMetersInputHandler(inputEl) {
    if (!inputEl || inputEl.dataset.squareMetersHandled === 'true') return;
    inputEl.dataset.squareMetersHandled = 'true';
    inputEl.placeholder = 'Ví dụ: 15.000 m²';

    if (inputEl.value) {
        const initFmt = formatSquareMetersInput(inputEl.value);
        if (initFmt) inputEl.value = initFmt;
    }

    inputEl.addEventListener('input', () => {
        const val = inputEl.value;
        const formatted = formatSquareMetersInput(val);
        if (formatted !== val) {
            inputEl.value = formatted;
        }
    });

    inputEl.addEventListener('blur', () => {
        if (inputEl.value.endsWith(', m²')) {
            inputEl.value = inputEl.value.replace(', m²', ' m²');
        }
    });
}

function getProjectImageFileSelectionLabel(input) {
    const files = Array.from(input?.files || []);
    if (!files.length) return projectWorkflowText('file.noneChosen', 'Chưa chọn tệp');
    if (files.length === 1) return String(files[0]?.name || projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'));
    return projectWorkflowText('file.selectedCount', '{count} tệp đã chọn', { count: files.length });
}

function syncProjectImageFileInputLabel(input) {
    const label = input?.closest?.('.tracker-file-input-control')?.querySelector('.tracker-file-input-name');
    if (label) label.textContent = getProjectImageFileSelectionLabel(input);
}

let industrialZoneCatalog = [];
let industrialZoneCatalogPromise = null;

function normalizeIndustrialZoneSearch(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/gi, 'd')
        .toLocaleLowerCase('vi')
        .replace(/[^\p{L}\p{N}]+/gu, ' ')
        .trim()
        .replace(/\s+/g, ' ');
}

async function loadIndustrialZoneCatalog() {
    if (industrialZoneCatalogPromise) return industrialZoneCatalogPromise;
    const load = window.dLegalCloudStore?.listIndustrialZones;
    if (typeof load !== 'function') return industrialZoneCatalog;
    industrialZoneCatalogPromise = load().then(result => {
        industrialZoneCatalog = (Array.isArray(result?.zones) ? result.zones : [])
            .filter(zone => String(zone?.status || 'approved') === 'approved');
        return industrialZoneCatalog;
    }).catch(error => {
        industrialZoneCatalogPromise = null;
        console.warn('Không thể tải danh mục KCN/CCN.', error);
        return industrialZoneCatalog;
    });
    return industrialZoneCatalogPromise;
}

function rankIndustrialZoneMatches(query, province) {
    const normalizedQuery = normalizeIndustrialZoneSearch(query);
    if (normalizedQuery.length < 2) return [];
    const queryTokens = normalizedQuery.split(' ').filter(Boolean);
    const provinceKey = normalizeIndustrialZoneSearch(province);
    return industrialZoneCatalog.map(zone => {
        const searchable = normalizeIndustrialZoneSearch([zone.name, ...(zone.aliases || [])].join(' '));
        const startsWith = searchable.startsWith(normalizedQuery);
        const includes = searchable.includes(normalizedQuery);
        const hasTokens = queryTokens.every(token => searchable.includes(token));
        if (!startsWith && !includes && !hasTokens) return null;
        const provinceMatch = provinceKey && normalizeIndustrialZoneSearch(zone.province) === provinceKey;
        return { zone, score: (startsWith ? 100 : includes ? 70 : 40) + (provinceMatch ? 25 : 0) };
    }).filter(Boolean).sort((left, right) => (
        right.score - left.score || left.zone.name.localeCompare(right.zone.name, 'vi')
    )).slice(0, 8).map(item => item.zone);
}

function applyIndustrialZoneSelection(input, provinceSelect, zone) {
    const id = String(zone?.id || '').trim();
    const name = String(zone?.name || '').trim();
    const province = String(zone?.province || '').trim();
    if (!input || !id || !name) return false;

    input.value = name;
    input.dataset.industrialZoneId = id;
    input.dataset.industrialZoneName = name;

    if (provinceSelect && province && provinceSelect.value !== province) {
        provinceSelect.value = province;
        if (provinceSelect.value === province && typeof Event === 'function') {
            provinceSelect.dispatchEvent(new Event('change', { bubbles: true }));
        }
    }

    return true;
}

function renderIndustrialZoneMenu(container, input, provinceSelect) {
    const menu = container?.querySelector('.industrial-zone-menu');
    if (!menu) return;
    const matches = rankIndustrialZoneMatches(input.value, provinceSelect?.value || '');
    menu.replaceChildren();
    if (!matches.length) {
        menu.hidden = true;
        input.setAttribute('aria-expanded', 'false');
        return;
    }
    matches.forEach(zone => {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'industrial-zone-option';
        option.setAttribute('role', 'option');
        const name = document.createElement('strong');
        name.textContent = zone.name;
        const location = document.createElement('span');
        location.textContent = `${zone.kind === 'industrial_cluster' ? 'CCN' : 'KCN'} · ${zone.province}`;
        option.append(name, location);
        option.addEventListener('pointerdown', event => {
            event.preventDefault();
            applyIndustrialZoneSelection(input, provinceSelect, zone);
            menu.hidden = true;
            input.setAttribute('aria-expanded', 'false');
            input.dispatchEvent(new Event('change', { bubbles: true }));
        });
        menu.appendChild(option);
    });
    menu.hidden = false;
    input.setAttribute('aria-expanded', 'true');
}

function setupIndustrialZoneAutocomplete(container, provinceSelect) {
    const input = container?.querySelector?.('[data-industrial-zone-input]');
    const menu = container?.querySelector?.('.industrial-zone-menu');
    if (!input || !menu || container.dataset.industrialZoneReady === 'true') return;
    container.dataset.industrialZoneReady = 'true';
    input.setAttribute('aria-expanded', 'false');
    const refresh = () => renderIndustrialZoneMenu(container, input, provinceSelect);
    let izAutocompleteDebounceTimer = null;
    input.addEventListener('input', event => {
        if (input.dataset.industrialZoneName !== input.value) {
            delete input.dataset.industrialZoneId;
            delete input.dataset.industrialZoneName;
        }
        if (event && event.isComposing) return;
        clearTimeout(izAutocompleteDebounceTimer);
        izAutocompleteDebounceTimer = setTimeout(() => {
            void loadIndustrialZoneCatalog().then(refresh);
        }, 150);
    });
    input.addEventListener('compositionend', () => {
        clearTimeout(izAutocompleteDebounceTimer);
        izAutocompleteDebounceTimer = setTimeout(() => {
            void loadIndustrialZoneCatalog().then(refresh);
        }, 50);
    });
    input.addEventListener('focus', () => {
        if (input.value.trim().length >= 2) void loadIndustrialZoneCatalog().then(refresh);
    });
    input.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
            menu.hidden = true;
            input.setAttribute('aria-expanded', 'false');
        }
    });
    input.addEventListener('blur', () => {
        window.setTimeout(() => {
            if (!container.contains(document.activeElement)) {
                menu.hidden = true;
                input.setAttribute('aria-expanded', 'false');
            }
        }, 120);
    });
    provinceSelect?.addEventListener('change', () => {
        const selectedZone = industrialZoneCatalog.find(zone => zone.id === input.dataset.industrialZoneId);
        if (
            selectedZone &&
            normalizeIndustrialZoneSearch(selectedZone.province) !== normalizeIndustrialZoneSearch(provinceSelect.value)
        ) {
            delete input.dataset.industrialZoneId;
            delete input.dataset.industrialZoneName;
        }
        if (document.activeElement === input) refresh();
    });
    // Không tải danh mục khi Auth compat chưa nhận user. Danh mục sẽ được tải
    // khi người dùng focus/nhập vào ô KCN sau khi quyền workspace đã sẵn sàng.
}

function setupProjectIndustrialZoneAutocomplete(root = document, provinceSelect = null) {
    const container = root?.querySelector?.('[data-industrial-zone-autocomplete]');
    const province = provinceSelect || root?.querySelector?.('#newProjProvince, select[name="province"]');
    setupIndustrialZoneAutocomplete(container, province);
}

async function submitIndustrialZoneSuggestionIfNeeded({ industrialPark, province, industrialZoneId }) {
    if (!industrialPark || industrialZoneId || !province) return;
    const submit = window.dLegalCloudStore?.submitIndustrialZoneSuggestion;
    if (typeof submit !== 'function') return;
    try {
        const result = await submit({ name: industrialPark, province });
        if (result?.created) {
            showProjectWorkflowToast('Đã gửi tên KCN/CCN mới để quản trị viên duyệt.', 'info');
        }
    } catch (error) {
        console.warn('Không thể gửi tên KCN/CCN chờ duyệt.', error);
    }
}

if (typeof document !== 'undefined') {
    const initializeProjectIndustrialZoneAutocomplete = () => setupProjectIndustrialZoneAutocomplete(document);
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initializeProjectIndustrialZoneAutocomplete, { once: true });
    } else {
        initializeProjectIndustrialZoneAutocomplete();
    }
}

if (typeof document !== 'undefined' && !window.__trackerProjectImageFileInputListenerAttached) {
    window.__trackerProjectImageFileInputListenerAttached = true;
    document.addEventListener('change', event => {
        const input = event.target;
        if (!input?.matches?.('[data-project-image-file-input]')) return;
        syncProjectImageFileInputLabel(input);
    });
}

function openProjectEditModal(projId) {
    if (!canEditProjectInfo(projId)) {
        showProjectWorkflowToast('Bạn không có quyền chỉnh sửa thông tin dự án.', 'error');
        return;
    }
    const project = projects.find(item => String(item.id) === String(projId));
    if (!project) {
        showProjectWorkflowToast('Không tìm thấy dự án cần cập nhật.', 'error');
        return;
    }

    closeProjectEditModal();
    projectEditReturnFocus = document.activeElement;
    const modal = document.createElement('div');
    modal.id = 'projectEditModal';
    modal.className = 'project-edit-modal';
    const projectArchived = isProjectArchived(project);
    const archivedMediaDisabled = projectArchived
        ? ` disabled title="${escapeHtml('Khôi phục dự án trước khi thay logo hoặc ảnh phối cảnh.')}"`
        : '';
    const industrialParkPlaceholder = escapeHtml(projectWorkflowStaticText('Chọn tên chuẩn hoặc nhập mới để gửi duyệt'));
    modal.innerHTML = `
        <form class="project-edit-dialog" data-project-edit-form aria-modal="true" aria-labelledby="projectEditTitle">
            <button type="button" class="project-edit-close" aria-label="Đóng" onclick="closeProjectEditModal()">
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
            <div class="project-edit-icon"><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i></div>
            <h3 id="projectEditTitle">Chỉnh sửa thông tin dự án</h3>
            <p>Cập nhật thông tin nhận diện dự án. Lộ trình, đầu việc, lịch và lịch sử check-in vẫn được giữ nguyên.</p>
            <div class="project-edit-fields">
                <label class="project-edit-field">
                    <span>Mã dự án</span>
                    <input type="text" name="code" value="${escapeHtml(project.code || '')}" maxlength="64" autocomplete="off">
                </label>
                <label class="project-edit-field">
                    <span>Tên viết tắt</span>
                    <input type="text" name="shortName" value="${escapeHtml(project.shortName || '')}" maxlength="64" autocomplete="off" placeholder="Ví dụ: Relats P02">
                </label>
                <label class="project-edit-field">
                    <span>Tên dự án <b aria-hidden="true">*</b></span>
                    <input type="text" name="name" value="${escapeHtml(project.name || '')}" maxlength="240" required>
                </label>
                <label class="project-edit-field">
                    <span>Chủ đầu tư</span>
                    <input type="text" name="investor" value="${escapeHtml(project.investor || '')}" maxlength="240">
                </label>
                <label class="project-edit-field">
                    <span>Địa chỉ dự án</span>
                    <input type="text" name="address" value="${escapeHtml(project.address || '')}" maxlength="240" placeholder="Địa chỉ chi tiết (xã/phường/huyện/quận…)">
                </label>
                <label class="project-edit-field">
                    <span>Khu công nghiệp</span>
                    <span class="industrial-zone-autocomplete" data-industrial-zone-autocomplete>
                        <input type="text" name="industrialPark" value="${escapeHtml(project.industrialPark || '')}" maxlength="240" autocomplete="off"
                            data-industrial-zone-input data-industrial-zone-id="${escapeHtml(project.industrialZoneId || '')}"
                            data-industrial-zone-name="${escapeHtml(project.industrialPark || '')}"
                            aria-autocomplete="list" aria-controls="projectEditIndustrialZoneResults"
                            placeholder="${industrialParkPlaceholder}">
                        <span class="industrial-zone-menu" id="projectEditIndustrialZoneResults" role="listbox" hidden></span>
                    </span>
                </label>
                <label class="project-edit-field">
                    <span>Vị trí dự án</span>
                    <select name="locationType">${renderProjectEditOptions([
                        ['kcn', 'Khu công nghiệp'],
                        ['ccn', 'Cụm công nghiệp'],
                        ['outside', 'Ngoài KCN/CCN']
                    ], project.locationType || (project.industrialPark ? 'kcn' : 'outside'))}</select>
                </label>
                <label class="project-edit-field">
                    <span>Quy hoạch cấp trên</span>
                    <select name="hasApprovedUpperPlan">${renderProjectEditOptions([
                        ['yes', 'Đã có'],
                        ['no', 'Chưa có']
                    ], project.hasApprovedUpperPlan || 'yes')}</select>
                </label>
                <label class="project-edit-field">
                    <span>Quy mô</span>
                    <input type="text" name="scaleDescription" value="${escapeHtml(formatSquareMetersInput(project.scaleDescription) || project.scaleDescription || '')}" maxlength="240" placeholder="Ví dụ: 15.000 m²">
                </label>
                <label class="project-edit-field">
                    <span>Tỉnh/thành <b aria-hidden="true">*</b></span>
                    <select name="province" required>${renderProjectEditProvinceOptions(project.province || getProjectProvince(project))}</select>
                </label>
                <label class="project-edit-field">
                    <span>Nhóm dự án</span>
                    <select name="scale">${renderProjectEditOptions([
                        ['nhom-a', 'Dự án Nhóm A'],
                        ['nhom-b', 'Dự án Nhóm B'],
                        ['nhom-c', 'Dự án Nhóm C']
                    ], project.scale || 'nhom-b')}</select>
                </label>
                <label class="project-edit-field">
                    <span>Cấp công trình</span>
                    <select name="constructionLevel">${renderProjectEditOptions([
                        ['cap-i', 'Cấp công trình I'],
                        ['cap-ii', 'Cấp công trình II'],
                        ['cap-iii', 'Cấp công trình III'],
                        ['cap-iv', 'Cấp công trình IV'],
                        ['cap-v', 'Cấp công trình V']
                    ], project.constructionLevel || 'cap-ii')}</select>
                </label>
                <label class="project-edit-field tracker-rendering-upload">
                    <span>Thay đổi / Bổ sung ảnh logo</span>
                    <span class="tracker-file-input-control">
                        <input type="file" name="logo" accept="image/png,image/jpeg" aria-label="Chọn ảnh logo dự án" data-project-image-file-input${archivedMediaDisabled}>
                        <span class="tracker-file-input-surface" aria-hidden="true">
                            <span class="tracker-file-input-button">${escapeHtml(projectWorkflowText('file.choose', 'Chọn tệp'))}</span>
                            <span class="tracker-file-input-name">${escapeHtml(projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'))}</span>
                        </span>
                    </span>
                    <small>${hasProjectLogo(project) ? 'Đã có logo (tệp mới sẽ thay thế); PNG/JPEG, tối đa 10 MB.' : 'PNG/JPEG, tối đa 10 MB.'}</small>
                </label>
                <label class="project-edit-field tracker-rendering-upload">
                    <span>Bổ sung ảnh phối cảnh</span>
                    <span class="tracker-file-input-control">
                        <input type="file" name="renderings" accept="image/png,image/jpeg" multiple aria-label="Chọn ảnh phối cảnh dự án" data-project-image-file-input${archivedMediaDisabled}>
                        <span class="tracker-file-input-surface" aria-hidden="true">
                            <span class="tracker-file-input-button">${escapeHtml(projectWorkflowText('file.chooseMultiple', 'Chọn các tệp'))}</span>
                            <span class="tracker-file-input-name">${escapeHtml(projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'))}</span>
                        </span>
                    </span>
                    <small>${Array.isArray(project.renderings) ? project.renderings.length : 0} ảnh đã lưu; PNG/JPEG, tối đa 10 MB mỗi ảnh.</small>
                </label>
            </div>
            <div class="project-edit-error" data-project-edit-error role="alert" hidden></div>
            <div class="project-edit-actions">
                <button type="button" class="project-edit-cancel" onclick="closeProjectEditModal()">Hủy</button>
                <button type="submit" class="project-edit-submit"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Lưu thay đổi</button>
            </div>
        </form>
    `;
    modal.addEventListener('click', event => {
        if (event.target === modal) closeProjectEditModal();
    });
    modal.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeProjectEditModal();
    });
    modal.querySelector('[data-project-edit-form]')?.addEventListener('submit', event => {
        event.preventDefault();
        saveProjectEditModal(projId);
    });
    document.body.appendChild(modal);
    setupSquareMetersInputHandler(modal.querySelector('input[name="scaleDescription"]'));
    setupProjectIndustrialZoneAutocomplete(modal, modal.querySelector('select[name="province"]'));
    modal.querySelector('input[name="name"]')?.focus({ preventScroll: true });
}

function cloneProjectEditSnapshot(project) {
    try {
        return JSON.parse(JSON.stringify(project || {}));
    } catch {
        return { ...(project || {}) };
    }
}

function restoreProjectEditSnapshot(project, snapshot) {
    if (!project || !snapshot) return;
    Object.keys(project).forEach(key => {
        if (!Object.prototype.hasOwnProperty.call(snapshot, key)) delete project[key];
    });
    Object.assign(project, snapshot);
}

async function rollbackProjectEditSnapshot(project, snapshot, syncOptions, flushProjectChanges) {
    restoreProjectEditSnapshot(project, snapshot);
    saveProjectsState();
    if (typeof flushProjectChanges !== 'function') return null;
    const rollbackResult = await flushProjectChanges(syncOptions);
    if (rollbackResult && !rollbackResult.ok) {
        throw rollbackResult.error || new Error('Không thể hoàn tác dữ liệu dự án trên máy chủ.');
    }
    return rollbackResult;
}

async function saveProjectEditModal(projId) {
    if (!canEditProjectInfo(projId)) {
        setProjectEditModalError('Bạn không có quyền chỉnh sửa thông tin dự án.');
        return;
    }
    const modal = document.getElementById('projectEditModal');
    const form = modal?.querySelector('[data-project-edit-form]');
    const submitButton = modal?.querySelector('.project-edit-submit');
    const project = projects.find(item => String(item.id) === String(projId));
    if (!modal || !form || !submitButton || !project || submitButton.disabled) return;

    const fields = new FormData(form);
    const code = String(fields.get('code') || '').trim() || String(project.code || '').trim();
    const shortName = String(fields.get('shortName') || '').trim();
    const name = String(fields.get('name') || '').trim();
    const investor = String(fields.get('investor') || '').trim();
    const address = String(fields.get('address') || '').trim();
    const scaleDescription = String(fields.get('scaleDescription') || '').trim();
    const industrialPark = String(fields.get('industrialPark') || '').trim();
    const industrialZoneId = String(form.querySelector('[data-industrial-zone-input]')?.dataset.industrialZoneId || '').trim();
    const locationType = String(fields.get('locationType') || project.locationType || project.location || (industrialPark ? 'kcn' : 'outside')).trim();
    const hasApprovedUpperPlan = String(fields.get('hasApprovedUpperPlan') || project.hasApprovedUpperPlan || 'yes').trim();
    const province = String(fields.get('province') || '').trim();
    const scale = String(fields.get('scale') || 'nhom-b');
    const constructionLevel = String(fields.get('constructionLevel') || 'cap-ii');
    const legacyPermitExempt = project.isPermitExempt === true || project.permitAssessment === 'exempt_confirmed';
    const permitFields = window.DLegalProjectRequirements?.derivePermitFields?.({
        scaleDescription,
        landAreaHa: scaleDescription ? null : project.landAreaHa,
        constructionGroup: project.constructionGroup || 'industrial',
        constructionLevel,
        location: locationType,
        locationType,
        industrialPark,
        industrialZoneId,
        appraisalType: project.appraisalType,
        permitAssessment: legacyPermitExempt ? 'exempt_confirmed' : 'auto',
        isPermitExempt: legacyPermitExempt,
        hasApprovedUpperPlan,
        singleInvestor: project.singleInvestor
    });
    const permitAssessment = permitFields?.permitAssessment || 'auto';
    const isPermitExempt = permitFields?.isPermitExempt === true;
    const logoFile = form.querySelector('input[name="logo"]')?.files?.[0] || null;
    const renderingFiles = Array.from(form.querySelector('input[name="renderings"]')?.files || []);
    const flushProjectChanges = window.flushDLegalProjectChanges;
    const syncOptions = getProjectSyncOptions(project);
    const projectSnapshot = cloneProjectEditSnapshot(project);

    if (!name) {
        setProjectEditModalError('Vui lòng nhập tên dự án.');
        form.querySelector('input[name="name"]')?.focus();
        return;
    }
    if (!province) {
        setProjectEditModalError('Vui lòng chọn tỉnh/thành của dự án.');
        form.querySelector('select[name="province"]')?.focus();
        return;
    }
    if (projects.some(item => String(item.id) !== String(project.id) && String(item.code || '').trim().toUpperCase() === code.toUpperCase())) {
        setProjectEditModalError('Mã dự án đã tồn tại. Vui lòng nhập mã khác.');
        form.querySelector('input[name="code"]')?.focus();
        return;
    }
    if (logoFile && (!['image/png', 'image/jpeg'].includes(logoFile.type) || logoFile.size <= 0 || logoFile.size > 10 * 1024 * 1024)) {
        setProjectEditModalError('Ảnh logo phải là PNG/JPEG và không vượt quá 10 MB.');
        return;
    }
    if (renderingFiles.some(file => !['image/png', 'image/jpeg'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024)) {
        setProjectEditModalError('Ảnh phối cảnh phải là PNG/JPEG và không vượt quá 10 MB mỗi ảnh.');
        return;
    }
    if (isProjectArchived(project) && (logoFile || renderingFiles.length)) {
        setProjectEditModalError('Khôi phục dự án trước khi thay logo hoặc ảnh phối cảnh.');
        return;
    }

    setProjectEditModalError('');
    const controls = modal.querySelectorAll('button, input, select');
    controls.forEach(control => { control.disabled = true; });
    const initialHtml = submitButton.innerHTML;
    submitButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang lưu...';
    try {
        Object.assign(project, {
            code,
            shortName,
            name,
            investor,
            address,
            scaleDescription,
            industrialPark,
            province,
            scale,
            constructionLevel,
            location: locationType,
            locationType,
            hasApprovedUpperPlan,
            permitAssessment,
            isPermitExempt,
            ...(permitFields?.profile ? {
                workflowRequirementProfile: permitFields.profile,
                workflowStepOverrides: permitFields.profile.workflowStepOverrides,
                landAreaHa: permitFields.profile.input.landAreaHa,
                constructionGroup: permitFields.profile.input.constructionGroup
            } : {})
        });
        if (industrialZoneId) project.industrialZoneId = industrialZoneId;
        else delete project.industrialZoneId;
        saveProjectsState();
        if (typeof flushProjectChanges === 'function') {
            const initialSync = await flushProjectChanges(syncOptions);
            if (initialSync && !initialSync.ok) {
                throw new Error(initialSync?.error?.message || 'Không thể đồng bộ thông tin dự án trước khi tải tệp.');
            }
        }
        await submitIndustrialZoneSuggestionIfNeeded({ industrialPark, province, industrialZoneId });

        if (logoFile || renderingFiles.length) {
            if (typeof flushProjectChanges !== 'function') {
                throw new Error('Dịch vụ đồng bộ dự án chưa sẵn sàng để lưu logo hoặc ảnh phối cảnh.');
            }
            const [newLogo, newRenderings] = await Promise.all([
                logoFile ? window.dLegalCloudStore.uploadProjectLogo(project, logoFile) : Promise.resolve(null),
                renderingFiles.length
                    ? Promise.all(renderingFiles.map(file => window.dLegalCloudStore.uploadProjectRendering(project, file)))
                    : Promise.resolve([])
            ]);
            const updatedProject = applyUploadedProjectImages(project.id, {
                logo: newLogo,
                renderings: newRenderings
            });
            if (!updatedProject) throw new Error('Không tìm thấy dự án để lưu logo hoặc ảnh phối cảnh.');
            saveProjectsState();
            const mediaSync = await flushProjectChanges(syncOptions);
            if (!mediaSync?.ok) {
                throw new Error(mediaSync?.error?.message || 'Không thể lưu liên kết logo hoặc ảnh phối cảnh vào dự án.');
            }
        }

        closeProjectEditModal();
        renderTracker();
        if (currentActiveProjectId) {
            selectProject(project.id);
        }
        showProjectWorkflowToast('Đã cập nhật thông tin dự án.', 'success');
    } catch (error) {
        let rollbackError = null;
        try {
            await rollbackProjectEditSnapshot(project, projectSnapshot, syncOptions, flushProjectChanges);
        } catch (errorDuringRollback) {
            rollbackError = errorDuringRollback;
        }
        controls.forEach(control => { control.disabled = false; });
        if (isProjectArchived(project)) {
            modal.querySelectorAll('input[type="file"]')
                .forEach(control => {
                    control.disabled = true;
                    control.title = 'Khôi phục dự án trước khi thay logo hoặc ảnh phối cảnh.';
                });
        }
        submitButton.innerHTML = initialHtml;
        const message = error?.message || 'Không thể lưu thông tin dự án. Vui lòng thử lại.';
        setProjectEditModalError(rollbackError
            ? `${message} Không thể hoàn tác thay đổi trên máy chủ; vui lòng tải lại trước khi thử lại.`
            : message);
        submitButton.focus();
    }
}

function getProjectWorkflowCurrentUserId() {
    return String(window.dLegalCloudStore?.getCurrentUserId?.() || '');
}

function getProjectWorkItemAssigneeUids(record) {
    const source = record?.assignees && typeof record.assignees === 'object' && !Array.isArray(record.assignees)
        ? Object.keys(record.assignees)
        : Array.isArray(record?.assigneeUids)
            ? record.assigneeUids
            : [record?.assigneeUid];
    return [...new Set(source.map(value => String(value || '').trim()).filter(Boolean))];
}

function getProjectWorkItemAssigneeNames(record) {
    const source = record?.assignees && typeof record.assignees === 'object' && !Array.isArray(record.assignees)
        ? Object.values(record.assignees)
        : Array.isArray(record?.assigneeNames)
            ? record.assigneeNames
            : [record?.assigneeName];
    return [...new Set(source.map(value => String(value || '').trim()).filter(Boolean))];
}

function hasProjectWorkItemAssignees(record) {
    return getProjectWorkItemAssigneeUids(record).length > 0;
}

function isProjectWorkItemAssignedTo(record, uid) {
    const normalizedUid = String(uid || '').trim();
    return Boolean(normalizedUid && getProjectWorkItemAssigneeUids(record).includes(normalizedUid));
}

function normalizeProjectWorkItemAssignees(record) {
    const assigneeUids = getProjectWorkItemAssigneeUids(record);
    const assigneeNames = getProjectWorkItemAssigneeNames(record);
    return {
        ...record,
        assigneeUid: assigneeUids[0] || '',
        assigneeName: assigneeNames[0] || '',
        assignees: Object.fromEntries(assigneeUids.map((uid, index) => [uid, assigneeNames[index] || 'Người phụ trách'])),
        assigneeUids,
        assigneeNames
    };
}

function getProjectWorkItemMap(projectId) {
    const key = String(projectId);
    if (!projectWorkflowState.itemsByProject.has(key)) {
        projectWorkflowState.itemsByProject.set(key, new Map());
    }
    return projectWorkflowState.itemsByProject.get(key);
}

function getProjectResultPortfolioState(projectId) {
    const key = String(projectId || '');
    if (!projectWorkflowState.resultPortfoliosByProject.has(key)) {
        projectWorkflowState.resultPortfoliosByProject.set(key, {
            sourceSignature: '',
            status: 'idle',
            documents: [],
            acceptanceResults: [],
            acceptanceRequestToken: 0,
            acceptanceSourceSignature: '',
            acceptanceLoadPromise: null,
            acceptanceLoaded: false,
            error: '',
            requestToken: 0
        });
    }
    return projectWorkflowState.resultPortfoliosByProject.get(key);
}

function getProjectActivityLogState(projectId) {
    const key = String(projectId || '');
    if (!projectWorkflowState.activityLogsByProject.has(key)) {
        projectWorkflowState.activityLogsByProject.set(key, {
            sourceSignature: '',
            status: 'idle',
            events: [],
            error: '',
            requestToken: 0
        });
    }
    return projectWorkflowState.activityLogsByProject.get(key);
}

function getProjectActivityLogSourceSignature(project) {
    const projectId = String(project?.id || '');
    return [...getProjectWorkItemMap(projectId).values()]
        .filter(record => String(record?.projectId || '') === projectId)
        .map(record => [
            String(record.id || ''),
            Number(record.stateRevision || 0),
            String(record.status || ''),
            String(record.assigneeUid || ''),
            String(record.updatedAt || '')
        ].join(':'))
        .sort((left, right) => left.localeCompare(right, 'vi'))
        .join('|');
}

function getProjectResultPortfolioSourceSignature(project) {
    const projectId = String(project?.id || '');
    return [...getProjectWorkItemMap(projectId).values()]
        .filter(record => String(record?.projectId || '') === projectId)
        .map(record => [
            String(record.id || ''),
            Number(record.stateRevision || 0),
            String(record.status || ''),
            String(record.latestRevisionId || ''),
            String(record.latestResultDocumentId || ''),
            String(record.latestResultRevisionId || '')
        ].join(':'))
        .sort((left, right) => left.localeCompare(right, 'vi'))
        .join('|');
}

function getProjectResultSourceIteration(itemKey) {
    const normalizedKey = String(itemKey || '').trim();
    const match = normalizedKey.match(/^(.*)__(amendment_[1-9]\d*)$/);
    return {
        itemKey: match ? match[1] : normalizedKey,
        iterationId: match ? match[2] : 'initial'
    };
}

function getProjectResultSource(project, workItemId) {
    const projectId = String(project?.id || '');
    const record = getProjectWorkItemMap(projectId).get(String(workItemId || ''));
    if (!record || String(record.projectId || '') !== projectId) return null;
    const stepId = Number(record.stepId);
    if (!Number.isInteger(stepId) || stepId < 1) return null;
    const source = getProjectResultSourceIteration(record.itemKey);
    const iterationId = isValidProcedureIterationId(source.iterationId)
        ? source.iterationId
        : 'initial';
    const iterations = getStepIterations(project, stepId);
    const items = iterations.includes(iterationId)
        ? getStepDocuments(project, stepId, iterationId)
        : [];
    const itemIndex = items.findIndex(item => (
        getProjectWorkItemScopedKey(item?.key, iterationId) === String(record.itemKey || '') ||
        (isBaseProcedureIteration(iterationId) && String(item?.key || '') === String(record.itemKey || ''))
    ));
    return {
        record,
        stepId,
        iterationId,
        itemIndex,
        item: items[itemIndex] || null,
        isAvailable: itemIndex >= 0 && iterations.includes(iterationId)
    };
}

function getProjectResultPortfolioGroups(project, documents) {
    const projectId = String(project?.id || '');
    const stepsById = new Map(getTrackerSteps(project).map(step => [Number(step.id), step]));
    const groupsByKey = new Map();
    (Array.isArray(documents) ? documents : []).forEach(documentItem => {
        if (
            documentItem?.purpose !== 'final_result' ||
            String(documentItem?.projectId || '') !== projectId ||
            !documentItem?.workItemId
        ) return;
        const source = getProjectResultSource(project, documentItem.workItemId);
        if (!source) return;
        const step = stepsById.get(source.stepId) || { id: source.stepId, title: `Thủ tục ${source.stepId}` };
        const isArchivedIteration = !getStepIterations(project, source.stepId).includes(source.iterationId);
        const groupKey = `${source.stepId}::${source.iterationId}`;
        if (!groupsByKey.has(groupKey)) {
            groupsByKey.set(groupKey, {
                stepId: source.stepId,
                stepTitle: step.title || `Thủ tục ${source.stepId}`,
                iterationId: source.iterationId,
                iterationLabel: getProjectProcedureIterationLabel(project, source.stepId, source.iterationId),
                isArchivedIteration,
                requiresFinalResult: false,
                entries: []
            });
        }
        groupsByKey.get(groupKey).entries.push({
            document: documentItem,
            source,
            isFinalResultWorkItem: getProjectWorkItemCompletionRequirement(source.item, source.record) === 'final_result',
            isCurrent: String(source.record.latestResultDocumentId || '') === String(documentItem.id || '')
        });
    });

    const iterationOrder = iterationId => isBaseProcedureIteration(iterationId)
        ? 0
        : getProcedureAmendmentNumber(iterationId) || Number.MAX_SAFE_INTEGER;
    const groups = [...groupsByKey.values()].sort((left, right) => (
        left.stepId - right.stepId ||
        iterationOrder(left.iterationId) - iterationOrder(right.iterationId) ||
        left.iterationLabel.localeCompare(right.iterationLabel, 'vi')
    ));
    const compareResultEntries = (left, right) => {
        if (left.isCurrent !== right.isCurrent) return left.isCurrent ? -1 : 1;
        const rightTime = normalizeProjectWorkflowTimestamp(right.document?.createdAt)?.getTime() || 0;
        const leftTime = normalizeProjectWorkflowTimestamp(left.document?.createdAt)?.getTime() || 0;
        return rightTime - leftTime || String(left.document?.subject || '').localeCompare(String(right.document?.subject || ''), 'vi');
    };
    groups.forEach(group => {
        const groupRecords = [...getProjectWorkItemMap(projectId).values()].filter(record => (
            Number(record?.stepId) === Number(group.stepId)
            && getProjectResultSourceIteration(record?.itemKey).iterationId === group.iterationId
        ));
        group.requiresFinalResult = groupRecords.some(record => {
            const recordSource = getProjectResultSource(project, record.id);
            return getProjectWorkItemCompletionRequirement(recordSource?.item, record) === 'final_result';
        });
        const latestEntryByWorkItem = new Map();
        group.entries.forEach(entry => {
            const workItemKey = String(entry?.source?.record?.id || entry?.document?.workItemId || entry?.document?.id || '');
            if (!workItemKey) return;
            const previous = latestEntryByWorkItem.get(workItemKey);
            if (!previous) {
                latestEntryByWorkItem.set(workItemKey, entry);
                return;
            }
            if (compareResultEntries(entry, previous) < 0) latestEntryByWorkItem.set(workItemKey, entry);
        });
        group.entries = [...latestEntryByWorkItem.values()];
        group.entries = window.DLegalProjectResultLinking?.selectProcedureFinalResultEntries?.(
            group.entries,
            group.requiresFinalResult
        ) || (group.requiresFinalResult
            ? group.entries.filter(entry => entry?.isFinalResultWorkItem === true)
            : group.entries);
        group.entries.sort(compareResultEntries);
        group.result = group.entries[0] || null;
    });
    return groups;
}

function getProjectResultGroupEntries(group) {
    const entries = Array.isArray(group?.entries) ? group.entries.filter(Boolean) : [];
    return entries.length ? entries : (group?.result ? [group.result] : []);
}

const PROJECT_ACCEPTANCE_RESULT_ITEMS = Object.freeze([
    { id: 'acceptance-completion', title: 'Nghiệm thu hoàn thành công trình đưa vào sử dụng' },
    { id: 'acceptance-fire-safety', title: 'Nghiệm thu PCCC' },
    { id: 'acceptance-environment-trial', title: 'Chạy thử môi trường' }
]);

function getProjectProcedureResultItemId(stepId, iterationId = 'initial') {
    const normalizedStepId = Number(stepId);
    const normalizedIterationId = String(iterationId || 'initial').trim();
    if (!Number.isInteger(normalizedStepId) || normalizedStepId < 1) return '';
    if (!isBaseProcedureIteration(normalizedIterationId) && !isValidProcedureIterationId(normalizedIterationId)) return '';
    return `procedure-${normalizedStepId}-${normalizedIterationId}`;
}

function parseProjectProcedureResultItemId(itemId) {
    const match = String(itemId || '').trim().match(/^procedure-([1-9][0-9]{0,5})-(initial|original|amendment_[1-9][0-9]{0,5})$/);
    if (!match) return null;
    return {
        stepId: Number(match[1]),
        iterationId: isBaseProcedureIteration(match[2]) ? 'initial' : match[2]
    };
}

const parseProcedureResultItemId = parseProjectProcedureResultItemId;

function getProjectProcedureResultMetadata(project, itemId) {
    const parsed = parseProjectProcedureResultItemId(itemId);
    if (!parsed) return null;
    const step = getProjectWorkflowAvailableSteps(project).find(candidate => Number(candidate?.id) === parsed.stepId);
    return {
        ...parsed,
        stepTitle: step ? getTrackerStepTitle(step) : `Thủ tục ${parsed.stepId}`,
        iterationLabel: getProjectProcedureIterationLabel(project, parsed.stepId, parsed.iterationId)
    };
}

function getProjectResultLogicalItemId(itemId) {
    const parsed = parseProjectProcedureResultItemId(itemId);
    return parsed ? getProjectProcedureResultItemId(parsed.stepId, parsed.iterationId) : String(itemId || '');
}

function getProjectResultItemDefinition(project, itemId, storedResult = null) {
    const normalizedItemId = String(itemId || '');
    const acceptanceItem = PROJECT_ACCEPTANCE_RESULT_ITEMS.find(candidate => candidate.id === normalizedItemId);
    if (acceptanceItem) return acceptanceItem;

    const parsed = parseProcedureResultItemId(normalizedItemId);
    if (parsed) {
        const availableSteps = getProjectWorkflowAvailableSteps(project);
        const step = availableSteps.find(s => Number(s.id) === parsed.stepId) || { id: parsed.stepId, title: getTrackerStepTitle({ id: parsed.stepId }) };
        const stepTitle = getTrackerStepTitle(step);
        const iterationLabel = getProjectProcedureIterationLabel(project, parsed.stepId, parsed.iterationId);
        return {
            id: normalizedItemId,
            title: `${stepTitle} · ${iterationLabel}`,
            type: 'procedure'
        };
    }

    const historical = getProjectProcedureResultMetadata(project, normalizedItemId);
    if (historical && getProjectResultLogicalItemId(storedResult?.itemId) === getProjectResultLogicalItemId(normalizedItemId)) {
        return {
            id: normalizedItemId,
            title: `${historical.stepTitle} · ${historical.iterationLabel}`,
            type: 'procedure',
            isArchivedIteration: true
        };
    }
    return null;
}

function getProjectResultRowSource(project, stepId, iterationId) {
    const records = [...getProjectWorkItemMap(project?.id).values()];
    const record = records.find(candidate => {
        if (Number(candidate?.stepId) !== Number(stepId)) return false;
        const source = getProjectResultSourceIteration(candidate?.itemKey);
        return source.iterationId === iterationId;
    });
    return record ? getProjectResultSource(project, record.id) : null;
}

function getProjectResultPortfolioRows(project, documents, acceptanceResults = []) {
    const groups = getProjectResultPortfolioGroups(project, documents);
    const groupsByKey = new Map(groups.map(group => [`${group.stepId}::${group.iterationId}`, group]));
    const rows = [];
    const directResultsByItemId = new Map((Array.isArray(acceptanceResults) ? acceptanceResults : [])
        .filter(item => String(item?.projectId || '') === String(project?.id || ''))
        .map(item => [getProjectResultLogicalItemId(item.itemId), item]));
    getTrackerSteps(project).forEach(step => {
        getStepIterations(project, step.id).forEach(iterationId => {
            const key = `${step.id}::${iterationId}`;
            const group = groupsByKey.get(key) || {
                stepId: step.id,
                stepTitle: step.title || `Thủ tục ${step.id}`,
                iterationId,
                iterationLabel: getProjectProcedureIterationLabel(project, step.id, iterationId),
                isArchivedIteration: false,
                entries: []
            };
            groupsByKey.delete(key);
            const resultItemId = getProjectProcedureResultItemId(step.id, iterationId);
            const directResult = directResultsByItemId.get(resultItemId);
            if (directResult) {
                group.result = { document: directResult, isCurrent: true, isAcceptance: true };
                directResultsByItemId.delete(resultItemId);
            }
            rows.push({
                type: 'procedure',
                group,
                resultItemId,
                source: group.entries[0]?.source || getProjectResultRowSource(project, step.id, iterationId)
            });
        });
    });
    [...groupsByKey.values()].forEach(group => {
        const resultItemId = getProjectProcedureResultItemId(group.stepId, group.iterationId);
        const directResult = directResultsByItemId.get(resultItemId);
        if (directResult) {
            group.result = { document: directResult, isCurrent: true, isAcceptance: true };
            directResultsByItemId.delete(resultItemId);
        }
        rows.push({
            type: 'procedure',
            group,
            resultItemId,
            source: group.entries[0]?.source || null
        });
    });
    [...directResultsByItemId.entries()]
        .map(([itemId, directResult]) => ({ itemId, directResult, metadata: getProjectProcedureResultMetadata(project, itemId) }))
        .filter(candidate => candidate.metadata)
        .sort((left, right) => (
            left.metadata.stepId - right.metadata.stepId ||
            (getProcedureAmendmentNumber(left.metadata.iterationId) || Number.MAX_SAFE_INTEGER) -
                (getProcedureAmendmentNumber(right.metadata.iterationId) || Number.MAX_SAFE_INTEGER)
        ))
        .forEach(({ itemId, directResult, metadata }) => {
            rows.push({
                type: 'procedure',
                resultItemId: itemId,
                source: null,
                group: {
                    stepId: metadata.stepId,
                    stepTitle: metadata.stepTitle,
                    iterationId: metadata.iterationId,
                    iterationLabel: metadata.iterationLabel,
                    isArchivedIteration: true,
                    entries: [],
                    result: { document: directResult, isCurrent: true, isAcceptance: true }
                }
            });
            directResultsByItemId.delete(itemId);
        });
    PROJECT_ACCEPTANCE_RESULT_ITEMS.forEach(item => {
        const result = directResultsByItemId.get(item.id);
        rows.push({
            type: 'acceptance',
            item,
            resultItemId: item.id,
            group: {
                entries: [],
                result: result ? { document: result, isCurrent: true, isAcceptance: true } : null
            }
        });
    });
    return rows;
}

function renderProjectResultDocumentSummary(entry) {
    const documentItem = entry.document || {};
    const statusLabel = entry.isCurrent
        ? projectWorkflowText('projectWorkflow.result.current', 'Kết quả hiện hành')
        : documentItem.sourceType === 'checkin_revision'
            ? projectWorkflowText('projectWorkflow.result.checkin', 'Kết quả từ Check-in')
            : projectWorkflowText('projectWorkflow.result.history', 'Lịch sử revision');
    return `<div class="project-result-document-summary">
        <strong>${escapeHtml(documentItem.number || projectWorkflowText('projectWorkflow.result.noNumber', 'Không số'))}</strong>
        <span>${escapeHtml(documentItem.subject || projectWorkflowText('projectWorkflow.result.fallbackTitle', 'Kết quả thủ tục'))}</span>
        <em>${escapeHtml(statusLabel)}</em>
    </div>`;
}

function renderProjectResultCell(entry, source) {
    if (!entry) {
        return `<span class="project-result-empty-note"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.result.noResult', 'Chưa có kết quả'))}</strong><small>${escapeHtml(projectWorkflowText('projectWorkflow.result.noResultDescription', 'Chưa có hồ sơ Kết quả được xác nhận cho đầu mục này.'))}</small></span>`;
    }
    const documentItem = entry.document || {};
    const sharePointLinks = Array.isArray(documentItem.sharePointUrls) && documentItem.sharePointUrls.length
        ? documentItem.sharePointUrls
        : (documentItem.sharePointUrl ? [documentItem.sharePointUrl] : []);
    const sharePointMarkup = sharePointLinks.length
        ? `<div class="pwi-sharepoint-link-list">${sharePointLinks.map(renderProjectWorkItemSharePointLink).join('')}</div>`
        : '';
    const recordType = documentItem.sourceRecordType || 'document';
    const recordId = documentItem.sourceRecordId || documentItem.id;
    const resolvedFiles = Array.isArray(documentItem.files) && documentItem.files.length
        ? (entry.isAcceptance
            ? renderProjectAcceptanceResultFiles(documentItem.files, documentItem.projectId, documentItem.itemId)
            : renderProjectWorkItemFiles(documentItem.files, { workItemId: source?.record?.id, recordType, recordId }))
        : (sharePointLinks.length ? '' : `<span class="pwi-no-files">${escapeHtml(projectWorkflowText('projectWorkflow.result.noFiles', 'Không có file hoặc Link SharePoint'))}</span>`);
    return `${renderProjectResultDocumentSummary(entry)}${sharePointMarkup}${resolvedFiles}`;
}

function renderProjectAcceptanceResultFiles(files, projectId, itemId) {
    return `<div class="pwi-file-list">${files.map(file => `<button type="button" class="pwi-file-download" data-project-id="${escapeHtml(projectId)}" data-acceptance-item-id="${escapeHtml(itemId)}" data-file-id="${escapeHtml(file.id)}" onclick="downloadProjectAcceptanceResultFile(this)"><i class="fa-solid fa-paperclip" aria-hidden="true"></i><span>${escapeHtml(file.name || projectWorkflowText('projectWorkflow.result.attachment', 'Tệp đính kèm'))}</span></button>`).join('')}</div>`;
}

function renderTrackerCompletedEmbedLink(doc, itemId, projectId, source = null, iterationId = '', isArchivedIteration = false, iterationLabel = '', resultLabel = '') {
    const label = (() => {
        let baseLabel = '';
        if (iterationId) {
            baseLabel = iterationLabel || getProcedureIterationLabel(iterationId);
        } else {
            const parsed = parseProjectProcedureResultItemId(itemId);
            baseLabel = iterationLabel || (parsed ? getProcedureIterationLabel(parsed.iterationId) : (doc.subject || 'Kết quả'));
        }
        if (isArchivedIteration) {
            baseLabel += ` · ${projectWorkflowText('projectWorkflow.result.archivedIteration', 'Đã xóa khỏi quy trình')}`;
        }
        const fallbackWorkItemLabel = String(resultLabel || doc.workItemTitle || doc.workItemName || '').trim();
        const workItemLabel = window.DLegalProjectResultLinking?.resolveEmbedResultLabel?.(doc, fallbackWorkItemLabel, {
            isFinalResultWorkItem: getProjectWorkItemCompletionRequirement(source?.item, source?.record) === 'final_result',
            stepId: source?.record?.stepId,
            itemKey: source?.record?.itemKey
        })
            || fallbackWorkItemLabel;
        if (workItemLabel) baseLabel += ` · ${workItemLabel}`;
        return baseLabel;
    })();
    const sharePointUrls = Array.isArray(doc.sharePointUrls) && doc.sharePointUrls.length
        ? doc.sharePointUrls
        : (doc.sharePointUrl ? [doc.sharePointUrl] : []);
    const tooltipParts = [
        label,
        doc.number ? `Số: ${doc.number}` : '',
        doc.subject ? doc.subject : ''
    ].filter(Boolean);
    const tooltipText = tooltipParts.join(' · ');

    if (sharePointUrls.length > 0) {
        let normalizedUrl = '';
        try { normalizedUrl = normalizeProjectWorkItemSharePointUrl(sharePointUrls[0]); } catch {}
        if (normalizedUrl) {
            const linkTitle = tooltipText ? `${tooltipText} · Mở trên SharePoint` : `${label} · Mở trên SharePoint`;
            return `<a class="tracker-completed-embed-label is-link" href="${escapeHtml(normalizedUrl)}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(linkTitle)}" aria-label="${escapeHtml(label)}: Mở trên SharePoint"><i class="fa-brands fa-microsoft" aria-hidden="true"></i><span>${escapeHtml(label)}</span></a>`;
        }
    }
    const files = Array.isArray(doc.files) && doc.files.length ? doc.files : [];
    if (files.length > 0) {
        const fileTitle = tooltipText ? `${tooltipText} · ${files[0].name || 'Tải tệp'}` : `${label} · ${files[0].name || 'Tải tệp'}`;
        if (source?.record?.id) {
            const recordType = doc.sourceRecordType || 'document';
            const recordId = doc.sourceRecordId || doc.id;
            return `<button type="button" class="tracker-completed-embed-label is-link" title="${escapeHtml(fileTitle)}" aria-label="${escapeHtml(label)}: ${escapeHtml(files[0].name || 'Tải tệp')}" onclick="downloadProjectWorkItemFile(this)" data-work-item-id="${escapeHtml(source.record.id)}" data-record-type="${escapeHtml(recordType)}" data-record-id="${escapeHtml(recordId)}" data-file-id="${escapeHtml(files[0].id)}"><i class="fa-solid fa-paperclip" aria-hidden="true"></i><span>${escapeHtml(label)}</span></button>`;
        }
        return `<button type="button" class="tracker-completed-embed-label is-link" title="${escapeHtml(fileTitle)}" aria-label="${escapeHtml(label)}: ${escapeHtml(files[0].name || 'Tải tệp')}" onclick="downloadProjectAcceptanceResultFile(this)" data-project-id="${escapeHtml(projectId)}" data-acceptance-item-id="${escapeHtml(itemId)}" data-file-id="${escapeHtml(files[0].id)}"><i class="fa-solid fa-paperclip" aria-hidden="true"></i><span>${escapeHtml(label)}</span></button>`;
    }
    return `<span class="tracker-completed-embed-label" title="${escapeHtml(tooltipText)}"><span>${escapeHtml(label)}</span></span>`;
}

function renderTrackerCompletedEmbedDetail() {
    return '';
}

function renderProjectResultPortfolioRow(row, index) {
    const group = row.group || { entries: [] };
    const entries = getProjectResultGroupEntries(group);
    const entry = entries[0] || null;
    const source = row.source;
    const procedure = row.type === 'acceptance'
        ? `<strong>${escapeHtml(projectWorkflowText(`projectWorkflow.result.${row.item.id}`, row.item.title))}</strong>`
        : `<strong>${escapeHtml(group.stepTitle)}</strong>`;
    const directAction = canManageProjectResults(row.projectId) && (!group.isArchivedIteration || entry?.isAcceptance)
        ? `<button type="button" class="action-btn-custom project-result-source-button" onclick="openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(row.projectId)}, ${getInlineJavaScriptLiteral(row.resultItemId)})"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>${escapeHtml(projectWorkflowText('projectWorkflow.result.updateAcceptance', 'Cập nhật kết quả'))}</button>`
        : '';
    const sourceAction = source?.isAvailable
        ? `<button type="button" class="action-btn-custom project-result-source-button" onclick="openProjectResultSource(${getInlineJavaScriptLiteral(source.record.projectId)}, ${getInlineJavaScriptLiteral(source.record.id)}, ${getInlineJavaScriptLiteral(entry?.document?.id || '')}, ${getInlineJavaScriptLiteral(entry?.document?.sourceRevisionId || '')})"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>${escapeHtml(projectWorkflowText('projectWorkflow.result.openSource', 'Mở đầu việc'))}</button>`
        : '';
    const action = directAction || sourceAction
        ? `<div class="project-result-row-actions">${directAction}${sourceAction}</div>`
        : '—';
    const resultCell = entries.length
        ? entries.map(resultEntry => renderProjectResultCell(resultEntry, resultEntry.source || source)).join('')
        : renderProjectResultCell(null, source);
    return `<tr class="${entry ? '' : 'is-empty'}"><td>${index + 1}</td><th scope="row">${procedure}</th><td>${resultCell}</td><td>${action}</td></tr>`;
}

function renderProjectResultPortfolio(project, state = {}) {
    const status = String(state.status || 'idle');
    const rows = status === 'ready' ? getProjectResultPortfolioRows(project, state.documents, state.acceptanceResults) : [];
    const procedureItems = [
        ...getTrackerSteps(project).map(step => ({ type: 'procedure', stepId: Number(step.id), title: step.title || `Thủ tục ${step.id}` })),
        ...PROJECT_ACCEPTANCE_RESULT_ITEMS.map(item => ({ type: 'acceptance', itemId: item.id, title: projectWorkflowText(`projectWorkflow.result.${item.id}`, item.title) }))
    ];
    let resultCount = 0;
    const tableRows = procedureItems.map((col, index) => {
        let hasResult = false;
        let resultHtml = '';
        let directAction = '';
        let sourceAction = '';
        if (col.type === 'procedure') {
            const stepRows = rows.filter(r => r.type === 'procedure' && Number(r.group?.stepId) === col.stepId);
            const entriesWithResult = stepRows.flatMap(row => getProjectResultGroupEntries(row.group).map(entry => ({
                row,
                entry,
                source: entry?.source || row.source
            })));
            if (entriesWithResult.length > 0) {
                hasResult = true;
                resultCount += entriesWithResult.length;
                const resultLinks = entriesWithResult.map(({ row, entry, source }) => {
                    const doc = entry.document || {};
                    const resultLabel = doc.workItemTitle || doc.workItemName || source?.record?.title || '';
                    const firstLink = renderTrackerCompletedEmbedLink(doc, row.resultItemId, project?.id, source, row.group?.iterationId, Boolean(row.group?.isArchivedIteration), row.group?.iterationLabel, resultLabel);
                    return `<div class="tracker-completed-iteration-entry">${firstLink}</div>`;
                }).join('');
                resultHtml = `<div class="project-result-links-grid">${resultLinks}</div>`;
                const lastItemId = entriesWithResult[entriesWithResult.length - 1].row.resultItemId;
                directAction = canManageProjectResults(project?.id)
                    ? `<button type="button" class="action-btn-custom project-result-source-button" onclick="openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(project?.id)}, ${getInlineJavaScriptLiteral(lastItemId)})"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>${escapeHtml(projectWorkflowText('projectWorkflow.result.updateAcceptance', 'Cập nhật kết quả'))}</button>`
                    : '';
                const availableSourceEntry = entriesWithResult.find(candidate => candidate.source?.isAvailable);
                if (availableSourceEntry) {
                    sourceAction = `<button type="button" class="action-btn-custom project-result-source-button" onclick="openProjectResultSource(${getInlineJavaScriptLiteral(availableSourceEntry.source.record.projectId)}, ${getInlineJavaScriptLiteral(availableSourceEntry.source.record.id)}, ${getInlineJavaScriptLiteral(availableSourceEntry.entry?.document?.id || '')}, ${getInlineJavaScriptLiteral(availableSourceEntry.entry?.document?.sourceRevisionId || '')})"><i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>${escapeHtml(projectWorkflowText('projectWorkflow.result.openSource', 'Mở đầu việc'))}</button>`
                }
            } else {
                const activeIter = getStepActiveIteration(project, col.stepId) || 'initial';
                const fallbackItemId = getProjectProcedureResultItemId(col.stepId, activeIter);
                resultHtml = `<span class="project-result-empty-note"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.result.noResult', 'Chưa có kết quả'))}</strong><small>${escapeHtml(projectWorkflowText('projectWorkflow.result.noResultDescription', 'Chưa có hồ sơ Kết quả được xác nhận cho đầu mục này.'))}</small></span>`;
                directAction = canManageProjectResults(project?.id)
                    ? `<button type="button" class="action-btn-custom project-result-source-button" onclick="openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(project?.id)}, ${getInlineJavaScriptLiteral(fallbackItemId)})"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>${escapeHtml(projectWorkflowText('projectWorkflow.result.updateAcceptance', 'Cập nhật kết quả'))}</button>`
                    : '';
            }
        } else {
            const acceptanceRow = rows.find(r => r.type === 'acceptance' && r.resultItemId === col.itemId);
            const entry = acceptanceRow?.group?.result || null;
            if (entry) {
                hasResult = true;
                resultCount += 1;
                resultHtml = `<div class="tracker-completed-iteration-entry">${renderTrackerCompletedEmbedLink(entry.document, col.itemId, project?.id) || `<span class="tracker-completed-embed-label"><span>${escapeHtml(col.title)}</span></span>`}</div>`;
            } else {
                resultHtml = `<span class="project-result-empty-note"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.result.noResult', 'Chưa có kết quả'))}</strong><small>${escapeHtml(projectWorkflowText('projectWorkflow.result.noResultDescription', 'Chưa có hồ sơ Kết quả được xác nhận cho đầu mục này.'))}</small></span>`;
            }
            directAction = canManageProjectResults(project?.id)
                ? `<button type="button" class="action-btn-custom project-result-source-button" onclick="openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(project?.id)}, ${getInlineJavaScriptLiteral(col.itemId)})"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i>${escapeHtml(projectWorkflowText('projectWorkflow.result.updateAcceptance', 'Cập nhật kết quả'))}</button>`
                : '';
        }
        const action = directAction || sourceAction
            ? `<div class="project-result-row-actions">${directAction}${sourceAction}</div>`
            : '—';
        return `<tr class="${hasResult ? '' : 'is-empty'}"><td>${index + 1}</td><th scope="row"><strong>${escapeHtml(col.title)}</strong></th><td>${resultHtml}</td><td>${action}</td></tr>`;
    });
    const content = status === 'loading' || status === 'idle'
        ? `<div class="project-result-portfolio-state" role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>${escapeHtml(projectWorkflowText('projectWorkflow.result.loading', 'Đang tải kết quả thủ tục...'))}</span></div>`
        : status === 'error'
            ? `<div class="project-result-portfolio-state project-result-portfolio-state--error" role="alert"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>${escapeHtml(state.error || projectWorkflowText('projectWorkflow.result.loadError', 'Không thể tải kết quả thủ tục.'))}</span><button type="button" class="action-btn-custom" onclick="retryProjectResultPortfolio(${getInlineJavaScriptLiteral(project?.id)})">${escapeHtml(projectWorkflowText('projectWorkflow.action.retry', 'Thử lại'))}</button></div>`
            : `<div class="project-result-table-scroll"><table class="project-result-table"><thead><tr><th>${escapeHtml(projectWorkflowText('projectWorkflow.result.tableNo', 'STT'))}</th><th>${escapeHtml(projectWorkflowText('projectWorkflow.result.tableProcedure', 'Thủ tục'))}</th><th>${escapeHtml(projectWorkflowText('projectWorkflow.result.tableDocument', 'Kết quả'))}</th><th>${escapeHtml(projectWorkflowText('projectWorkflow.result.tableActions', 'Thao tác'))}</th></tr></thead><tbody>${tableRows.join('')}</tbody></table></div>`;
    return `<details class="project-result-portfolio" aria-labelledby="projectResultPortfolioTitle"><summary class="project-result-portfolio-summary"><span class="project-result-portfolio-heading"><strong id="projectResultPortfolioTitle">${escapeHtml(projectWorkflowText('projectWorkflow.result.title', 'Kết quả thủ tục'))}</strong><span>${escapeHtml(projectWorkflowText('projectWorkflow.result.description', 'Kết quả chốt của từng thủ tục và đợt điều chỉnh.'))}</span></span>${status === 'ready' ? `<span class="project-result-portfolio-count">${escapeHtml(projectWorkflowText('projectWorkflow.resultCount', `${resultCount} kết quả`, { count: resultCount }))}</span>` : ''}<i class="fa-solid fa-chevron-down project-result-portfolio-toggle" aria-hidden="true"></i></summary><div class="project-result-portfolio-content">${content}</div></details>`;
}

function getProjectActivityLogWorkItemLabel(project, event) {
    const workItemTitle = String(event?.workItemTitle || event?.workItemName || '').trim()
        || projectWorkflowText('projectWorkflow.activity.unknownWorkItem', 'Đầu việc không xác định');
    const step = getTrackerSteps(project).find(candidate => Number(candidate?.id) === Number(event?.stepId));
    const stepTitle = step ? getTrackerStepTitle(step) : '';
    return { workItemTitle, stepTitle };
}

function renderProjectActivityLog(project, state = {}) {
    const status = String(state.status || 'idle');
    const events = Array.isArray(state.events) ? state.events : [];
    const title = projectWorkflowText('projectWorkflow.activity.title', 'Nhật ký hoạt động');
    const content = status === 'loading' || status === 'idle'
        ? `<div class="project-activity-log-state" role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>${escapeHtml(projectWorkflowText('projectWorkflow.activity.loading', 'Đang tải nhật ký hoạt động...'))}</span></div>`
        : status === 'error'
            ? `<div class="project-activity-log-state project-activity-log-state--error" role="alert"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>${escapeHtml(state.error || projectWorkflowText('projectWorkflow.activity.loadError', 'Không thể tải nhật ký hoạt động.'))}</span><button type="button" class="action-btn-custom" onclick="retryProjectActivityLog(${getInlineJavaScriptLiteral(project?.id)})">${escapeHtml(projectWorkflowText('projectWorkflow.action.retry', 'Thử lại'))}</button></div>`
            : !events.length
                ? `<div class="project-activity-log-state"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i><span>${escapeHtml(projectWorkflowText('projectWorkflow.activity.empty', 'Chưa có hoạt động nào được ghi nhận cho dự án này.'))}</span></div>`
                : `<ol class="project-activity-log-list">${events.map(event => {
                    const source = getProjectActivityLogWorkItemLabel(project, event);
                    const note = getProjectWorkItemDisplayNote(event);
                    const actor = getProjectWorkItemActorLabel(event);
                    const entryTimestamp = getProjectWorkItemEntryTime(event);
                    const entryDate = projectWorkflowTimestampToDate(entryTimestamp);
                    const entryTime = formatProjectWorkflowDateTime(
                        entryTimestamp,
                        projectWorkflowText('projectWorkflow.activity.unknownTime', 'Chưa cập nhật')
                    );
                    const dateTimeAttribute = entryDate && !Number.isNaN(entryDate.getTime())
                        ? ` datetime="${escapeHtml(entryDate.toISOString())}"`
                        : '';
                    return `<li class="project-activity-log-entry"><span class="project-activity-log-marker" aria-hidden="true"></span><div class="project-activity-log-entry-body"><div class="project-activity-log-entry-heading"><strong>${escapeHtml(getProjectWorkItemEventLabel(event))}</strong><span>${escapeHtml(source.workItemTitle)}</span></div>${source.stepTitle ? `<small>${escapeHtml(source.stepTitle)}</small>` : ''}${note ? `<p>${escapeHtml(note)}</p>` : ''}<time${dateTimeAttribute}>${escapeHtml(actor)} · ${escapeHtml(entryTime)}</time></div></li>`;
                }).join('')}</ol>`;
    return `<details class="project-activity-log project-result-portfolio" open aria-labelledby="projectActivityLogTitle"${status === 'loading' ? ' aria-busy="true"' : ''}><summary class="project-result-portfolio-summary project-activity-log-summary"><span class="project-result-portfolio-heading project-activity-log-heading"><strong id="projectActivityLogTitle">${escapeHtml(title)}</strong><span>${escapeHtml(projectWorkflowText('projectWorkflow.activity.description', 'Lịch sử thao tác của các đầu việc trong dự án.'))}</span></span>${status === 'ready' ? `<span class="project-result-portfolio-count">${escapeHtml(projectWorkflowText('projectWorkflow.eventCount', `${events.length} sự kiện`, { count: events.length }))}</span>` : ''}<i class="fa-solid fa-chevron-down project-result-portfolio-toggle" aria-hidden="true"></i></summary><div class="project-result-portfolio-content project-activity-log-content">${content}</div></details>`;
}

function setProjectDetailInformationTab(projectId, tabId, host = document.getElementById('projectDetailInformationPanel')) {
    const normalizedTab = ['results', 'plan', 'activity'].includes(tabId) ? tabId : 'results';
    const normalizedProjectId = String(projectId || '');
    if (!normalizedProjectId || !host) return;
    projectWorkflowState.detailTabByProject.set(normalizedProjectId, normalizedTab);
    host.querySelectorAll('[data-project-detail-tab]').forEach(button => {
        const isActive = button.dataset.projectDetailTab === normalizedTab;
        button.classList.toggle('active', isActive);
        button.setAttribute('aria-selected', String(isActive));
        button.tabIndex = isActive ? 0 : -1;
    });
    host.querySelectorAll('[data-project-detail-panel]').forEach(panel => {
        panel.hidden = panel.dataset.projectDetailPanel !== normalizedTab;
    });
}

function mountProjectDetailInformationPanel(project, host) {
    if (!project || !host) return;
    const projectId = String(project.id || '');
    const resultTabId = `projectDetailResultsTab_${projectId}`;
    const planTabId = `projectDetailPlanTab_${projectId}`;
    const activityTabId = `projectDetailActivityTab_${projectId}`;
    host.innerHTML = `<section class="project-detail-information-panel" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.detailInformationTabs', 'Thông tin dự án'))}"><div class="project-detail-information-tabs" role="tablist"><button type="button" class="project-detail-information-tab" id="${escapeHtml(resultTabId)}" role="tab" data-project-detail-tab="results" aria-controls="projectResultPortfolioPanel">${escapeHtml(projectWorkflowText('projectWorkflow.result.title', 'Kết quả thủ tục'))}</button><button type="button" class="project-detail-information-tab" id="${escapeHtml(planTabId)}" role="tab" data-project-detail-tab="plan" aria-controls="projectSchedulePanel">${escapeHtml(projectWorkflowText('projectWorkflow.plan.title', 'So sánh kế hoạch gốc và điều chỉnh'))}</button><button type="button" class="project-detail-information-tab" id="${escapeHtml(activityTabId)}" role="tab" data-project-detail-tab="activity" aria-controls="projectActivityPanel">${escapeHtml(projectWorkflowText('projectWorkflow.activity.title', 'Nhật ký hoạt động'))}</button></div><div id="projectResultPortfolioPanel" data-project-detail-panel="results" role="tabpanel" aria-labelledby="${escapeHtml(resultTabId)}"></div><div id="projectSchedulePanel" data-project-detail-panel="plan" role="tabpanel" aria-labelledby="${escapeHtml(planTabId)}"></div><div id="projectActivityPanel" data-project-detail-panel="activity" role="tabpanel" aria-labelledby="${escapeHtml(activityTabId)}"></div></section>`;
    host.querySelectorAll('[data-project-detail-tab]').forEach(button => button.addEventListener('click', () => {
        setProjectDetailInformationTab(projectId, button.dataset.projectDetailTab, host);
        if (button.dataset.projectDetailTab === 'activity') {
            loadProjectActivityLog(project, host.querySelector('#projectActivityPanel'));
        }
    }));
    window.ProjectScheduleManager?.mount(project, host.querySelector('#projectSchedulePanel'));
    mountProjectResultPortfolio(project, host.querySelector('#projectResultPortfolioPanel'));
    const activeTab = projectWorkflowState.detailTabByProject.get(projectId) || 'results';
    mountProjectActivityLog(project, host.querySelector('#projectActivityPanel'));
    setProjectDetailInformationTab(projectId, activeTab, host);
    if (activeTab === 'activity') loadProjectActivityLog(project, host.querySelector('#projectActivityPanel'));
}

function renderProjectResultPortfolioInto(project, host) {
    if (!project || !host) return;
    host.innerHTML = renderProjectResultPortfolio(project, getProjectResultPortfolioState(project.id));
}

function mountProjectResultPortfolio(project, host) {
    if (!project || !host) return;
    const projectId = String(project.id);
    const state = getProjectResultPortfolioState(projectId);
    const projectStatus = projectWorkflowState.projectStatus.get(projectId)?.status;
    if (!projectStatus || projectStatus === 'loading' || projectWorkflowState.subscriptionPending) {
        if (state.status !== 'ready') state.status = 'loading';
        renderProjectResultPortfolioInto(project, host);
        return;
    }
    if (projectStatus === 'error') {
        state.status = 'error';
        state.error = 'Không thể đồng bộ đầu việc để tổng hợp kết quả.';
        renderProjectResultPortfolioInto(project, host);
        return;
    }

    const sourceSignature = getProjectResultPortfolioSourceSignature(project);
    const needsLoad = state.status === 'idle' || state.sourceSignature !== sourceSignature;
    if (!needsLoad) {
        renderProjectResultPortfolioInto(project, host);
        refreshProjectAcceptanceResults(projectId).catch(() => {});
        return;
    }

    state.sourceSignature = sourceSignature;
    state.status = 'loading';
    state.error = '';
    const requestToken = state.requestToken + 1;
    state.requestToken = requestToken;
    renderProjectResultPortfolioInto(project, host);
    const loadResults = window.dLegalCloudStore?.loadProjectResultDocuments;
    if (typeof loadResults !== 'function') {
        state.status = 'error';
        state.error = 'Chức năng tổng hợp kết quả chưa sẵn sàng.';
        renderProjectResultPortfolioInto(project, host);
        return;
    }

    refreshProjectAcceptanceResults(projectId).catch(() => {});
    Promise.resolve().then(() => loadResults(projectId)).then(documents => {
        const current = getProjectResultPortfolioState(projectId);
        if (current.requestToken !== requestToken || current.sourceSignature !== sourceSignature) return;
        current.status = 'ready';
        current.documents = Array.isArray(documents) ? documents : [];
        current.error = '';
        const renderHost = window.DLegalProjectResultLinking?.resolvePortfolioHost?.(host)
            || (host?.isConnected ? host : null);
        if (String(currentActiveProjectId || '') === projectId && renderHost) {
            renderProjectResultPortfolioInto(project, renderHost);
        }
    }).catch(error => {
        const current = getProjectResultPortfolioState(projectId);
        if (current.requestToken !== requestToken || current.sourceSignature !== sourceSignature) return;
        current.status = 'error';
        current.error = error?.message || 'Không thể tải kết quả thủ tục.';
        const renderHost = window.DLegalProjectResultLinking?.resolvePortfolioHost?.(host)
            || (host?.isConnected ? host : null);
        if (String(currentActiveProjectId || '') === projectId && renderHost) {
            renderProjectResultPortfolioInto(project, renderHost);
        }
    });
}

function renderProjectActivityLogInto(project, host) {
    if (!project || !host) return;
    host.innerHTML = renderProjectActivityLog(project, getProjectActivityLogState(project.id));
}

function mountProjectActivityLog(project, host) {
    if (!project || !host) return;
    renderProjectActivityLogInto(project, host);
}

function loadProjectActivityLog(project, host) {
    if (!project || !host) return;
    const projectId = String(project.id || '');
    if (!projectId) return;
    const state = getProjectActivityLogState(projectId);
    const projectStatus = projectWorkflowState.projectStatus.get(projectId)?.status;
    if (!projectStatus || projectStatus === 'loading' || projectWorkflowState.subscriptionPending) {
        if (state.status !== 'ready') state.status = 'loading';
        renderProjectActivityLogInto(project, host);
        return;
    }
    if (projectStatus === 'error') {
        state.status = 'error';
        state.error = projectWorkflowText('projectWorkflow.activity.workItemLoadError', 'Không thể đồng bộ đầu việc để tải nhật ký hoạt động.');
        renderProjectActivityLogInto(project, host);
        return;
    }

    const sourceSignature = getProjectActivityLogSourceSignature(project);
    const needsLoad = state.status === 'idle' || state.sourceSignature !== sourceSignature;
    if (!needsLoad) {
        renderProjectActivityLogInto(project, host);
        return;
    }

    state.sourceSignature = sourceSignature;
    state.status = 'loading';
    state.error = '';
    const requestToken = state.requestToken + 1;
    state.requestToken = requestToken;
    renderProjectActivityLogInto(project, host);
    const loadEvents = window.dLegalCloudStore?.loadProjectWorkItemActivityEvents;
    if (typeof loadEvents !== 'function') {
        state.status = 'error';
        state.error = projectWorkflowText('projectWorkflow.activity.unavailable', 'Chức năng tải nhật ký hoạt động chưa sẵn sàng.');
        renderProjectActivityLogInto(project, host);
        return;
    }

    Promise.resolve().then(() => loadEvents(projectId)).then(events => {
        const current = getProjectActivityLogState(projectId);
        if (current.requestToken !== requestToken || current.sourceSignature !== sourceSignature) return;
        current.status = 'ready';
        current.events = Array.isArray(events) ? events : [];
        current.error = '';
        if (String(currentActiveProjectId || '') === projectId && host.isConnected !== false) {
            renderProjectActivityLogInto(project, host);
        }
    }).catch(error => {
        const current = getProjectActivityLogState(projectId);
        if (current.requestToken !== requestToken || current.sourceSignature !== sourceSignature) return;
        current.status = 'error';
        current.error = error?.message || projectWorkflowText('projectWorkflow.activity.loadError', 'Không thể tải nhật ký hoạt động.');
        if (String(currentActiveProjectId || '') === projectId && host.isConnected !== false) {
            renderProjectActivityLogInto(project, host);
        }
    });
}

function retryProjectActivityLog(projectId) {
    const project = getProjectById(projectId);
    if (!project) return;
    const state = getProjectActivityLogState(project.id);
    state.status = 'idle';
    state.error = '';
    state.sourceSignature = '';
    state.requestToken += 1;
    if (String(currentActiveProjectId || '') !== String(project.id)) return;
    loadProjectActivityLog(project, document.getElementById('projectActivityPanel'));
}

function retryProjectResultPortfolio(projectId) {
    const project = getProjectById(projectId);
    if (!project) return;
    const state = getProjectResultPortfolioState(project.id);
    state.status = 'idle';
    state.error = '';
    state.sourceSignature = '';
    state.requestToken += 1;
    state.acceptanceLoaded = false;
    if (String(currentActiveProjectId || '') !== String(project.id)) return;
    mountProjectResultPortfolio(project, document.getElementById('projectResultPortfolioPanel'));
}

function openProjectResultSource(projectId, workItemId, documentId, revisionId = '') {
    const project = getProjectById(projectId);
    const source = project ? getProjectResultSource(project, workItemId) : null;
    if (!source?.isAvailable) {
        showProjectWorkflowToast('Đầu việc nguồn không còn trong quy trình hiện tại. Bạn vẫn có thể tải file Kết quả tại đây.', 'warning');
        return false;
    }
    const activeIteration = getStepActiveIteration(project, source.stepId);
    if (activeIteration !== source.iterationId) {
        project[`step_${source.stepId}_active_iteration`] = source.iterationId;
        if (typeof saveProjectsState === 'function') saveProjectsState();
    }
    selectProject(project.id, { stepId: source.stepId });
    requestAnimationFrame(() => {
        if (revisionId) {
            openProjectWorkItemDrawer(project.id, source.stepId, source.itemIndex, {
                tab: 'revisions',
                focusRevisionId: String(revisionId)
            });
            return;
        }
        openProjectWorkItemResult(project.id, source.stepId, source.itemIndex, String(documentId || ''));
    });
    return true;
}

function getProjectAcceptanceResult(projectId, itemId) {
    const logicalItemId = getProjectResultLogicalItemId(itemId);
    return (getProjectResultPortfolioState(projectId).acceptanceResults || [])
        .find(result => getProjectResultLogicalItemId(result?.itemId) === logicalItemId) || null;
}

async function loadProjectAcceptanceResultSnapshot(projectId, itemId) {
    const load = window.dLegalCloudStore?.loadProjectAcceptanceResults;
    if (typeof load !== 'function') return getProjectAcceptanceResult(projectId, itemId);
    const logicalItemId = getProjectResultLogicalItemId(itemId);
    const results = await load(String(projectId || ''));
    return (Array.isArray(results) ? results : [])
        .find(result => getProjectResultLogicalItemId(result?.itemId) === logicalItemId) || null;
}

function applyProjectAcceptanceResultLocally(projectId, itemId, savedResult) {
    const state = getProjectResultPortfolioState(projectId);
    state.acceptanceRequestToken = Number(state.acceptanceRequestToken || 0) + 1;
    state.acceptanceLoaded = true;
    const logicalItemId = getProjectResultLogicalItemId(itemId);
    state.acceptanceResults = [
        ...(state.acceptanceResults || []).filter(item => getProjectResultLogicalItemId(item?.itemId) !== logicalItemId),
        savedResult
    ].filter(Boolean);
    return savedResult;
}

function getProjectAcceptanceResultDraftFiles(files, removedFileIds = []) {
    const removed = new Set((Array.isArray(removedFileIds) ? removedFileIds : []).map(id => String(id || '')));
    return (Array.isArray(files) ? files : []).filter(file => !removed.has(String(file?.id || '')));
}

function getProjectAcceptanceResultRemovedFileIds(modal) {
    try {
        const value = JSON.parse(String(modal?.dataset?.removedFileIds || '[]'));
        return Array.isArray(value) ? value.map(id => String(id || '')).filter(Boolean) : [];
    } catch {
        return [];
    }
}

function renderProjectAcceptanceResultExistingFiles(modal, existing) {
    const host = modal?.querySelector('#projectAcceptanceResultExistingFiles');
    if (!host) return;
    const projectId = String(modal.querySelector('#projectAcceptanceResultProjectId')?.value || '');
    const itemId = String(modal.querySelector('#projectAcceptanceResultItemId')?.value || '');
    const files = getProjectAcceptanceResultDraftFiles(existing?.files, getProjectAcceptanceResultRemovedFileIds(modal));
    if (!files.length) {
        host.innerHTML = `<span class="form-optional-note">${escapeHtml(projectWorkflowText('projectWorkflow.result.noAttachedFiles', 'Chưa có tệp đính kèm.'))}</span>`;
        return;
    }
    host.innerHTML = files.map(file => `<div class="project-acceptance-result-existing-file"><button type="button" class="pwi-file-download" data-project-id="${escapeHtml(projectId)}" data-acceptance-item-id="${escapeHtml(itemId)}" data-file-id="${escapeHtml(file.id)}" onclick="downloadProjectAcceptanceResultFile(this)"><i class="fa-solid fa-paperclip" aria-hidden="true"></i><span>${escapeHtml(file.name || projectWorkflowText('projectWorkflow.result.attachment', 'Tệp đính kèm'))}</span></button><button type="button" class="btn-icon project-acceptance-result-remove-file" data-file-id="${escapeHtml(file.id)}" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.result.removeFile', 'Xóa tệp'))}: ${escapeHtml(file.name || '')}" title="${escapeHtml(projectWorkflowText('projectWorkflow.result.removeFile', 'Xóa tệp'))}" onclick="removeProjectAcceptanceResultDraftFile(this)"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button></div>`).join('');
}

function removeProjectAcceptanceResultDraftFile(button) {
    const modal = button?.closest?.('#projectAcceptanceResultModal') || document.getElementById('projectAcceptanceResultModal');
    if (!modal) return false;
    const fileId = String(button?.dataset?.fileId || '');
    if (!fileId) return false;
    const removed = new Set(getProjectAcceptanceResultRemovedFileIds(modal));
    removed.add(fileId);
    modal.dataset.removedFileIds = JSON.stringify([...removed]);
    const projectId = String(modal.querySelector('#projectAcceptanceResultProjectId')?.value || '');
    const itemId = String(modal.querySelector('#projectAcceptanceResultItemId')?.value || '');
    renderProjectAcceptanceResultExistingFiles(modal, getProjectAcceptanceResult(projectId, itemId));
    return true;
}

async function refreshProjectAcceptanceResults(projectId, { force = false } = {}) {
    const load = window.dLegalCloudStore?.loadProjectAcceptanceResults;
    const state = getProjectResultPortfolioState(projectId);
    if (typeof load !== 'function') return state.acceptanceResults || [];
    const sourceSignature = getProjectAcceptanceSourceSignature(projectId);
    if (!force && state.acceptanceLoadPromise && state.acceptanceSourceSignature === sourceSignature) {
        return state.acceptanceLoadPromise;
    }
    if (!force && state.acceptanceSourceSignature === sourceSignature && state.acceptanceLoaded) {
        return state.acceptanceResults;
    }
    const acceptanceRequestToken = Number(state.acceptanceRequestToken || 0) + 1;
    state.acceptanceRequestToken = acceptanceRequestToken;
    state.acceptanceSourceSignature = sourceSignature;
    state.acceptanceLoadPromise = Promise.resolve().then(() => load(String(projectId || ''))).then(results => {
        const current = getProjectResultPortfolioState(projectId);
        if (current.acceptanceRequestToken !== acceptanceRequestToken) return current.acceptanceResults || [];
        current.acceptanceResults = Array.isArray(results) ? results : [];
        current.acceptanceLoaded = true;
        const project = getProjectById(projectId);
        const host = document.getElementById('projectResultPortfolioPanel');
        if (project && String(currentActiveProjectId || '') === String(projectId || '') && host) {
            renderProjectResultPortfolioInto(project, host);
        }
        return current.acceptanceResults;
    }).finally(() => {
        if (state.acceptanceRequestToken === acceptanceRequestToken) state.acceptanceLoadPromise = null;
    });
    return state.acceptanceLoadPromise;
}

function getProjectAcceptanceSharePointDisplayLabel(url, index = 0) {
    if (!url) return `Liên kết SharePoint ${index + 1}`;
    try {
        const parsed = new URL(url);
        const pathname = decodeURIComponent(parsed.pathname || '');
        const queryParams = new URLSearchParams(parsed.search);
        const idParam = queryParams.get('id') || queryParams.get('RootFolder') || '';
        const target = decodeURIComponent(idParam || pathname);
        const segments = target.split('/').filter(Boolean);
        const lastSegment = segments[segments.length - 1] || '';
        if (lastSegment && lastSegment !== 'Shared Documents' && lastSegment !== 'Forms' && lastSegment !== 'sites' && !lastSegment.startsWith(':')) {
            return lastSegment;
        }
    } catch {}
    return `Mở trên SharePoint (${index + 1})`;
}

function renderProjectAcceptanceResultSharePointRow(value = '', isEditing = false, index = 0) {
    const trimmed = String(value || '').trim();
    if (trimmed && !isEditing) {
        let normalized = '';
        try { normalized = normalizeProjectWorkItemSharePointUrl(trimmed); } catch {}
        if (normalized) {
            const displayLabel = getProjectAcceptanceSharePointDisplayLabel(trimmed, index);
            return `<div class="project-acceptance-sharepoint-row is-chip-mode" data-url="${escapeHtml(trimmed)}">
                <a href="${escapeHtml(normalized)}" target="_blank" rel="noopener noreferrer" class="project-acceptance-sharepoint-chip" title="${escapeHtml(trimmed)} · Mở trên SharePoint" aria-label="${escapeHtml(displayLabel)}: Mở trên SharePoint">
                    <i class="fa-brands fa-microsoft" aria-hidden="true"></i>
                    <span class="project-acceptance-sharepoint-chip-label">${escapeHtml(displayLabel)}</span>
                    <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                </a>
                <button type="button" class="pwi-icon-button project-acceptance-edit-link" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.result.editLink', 'Sửa liên kết'))}" title="${escapeHtml(projectWorkflowText('projectWorkflow.result.editLink', 'Sửa liên kết'))}" onclick="editProjectAcceptanceResultSharePointLink(this)">
                    <i class="fa-solid fa-pen" aria-hidden="true"></i>
                </button>
                <button type="button" class="pwi-icon-button project-acceptance-remove-link" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.removeSharePointLink', 'Xóa liên kết'))}" title="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.removeSharePointLink', 'Xóa liên kết'))}" onclick="removeProjectAcceptanceResultSharePointLink(this)">
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
                </button>
                <input type="hidden" name="acceptanceSharePointUrls" value="${escapeHtml(trimmed)}">
            </div>`;
        }
    }
    return `<div class="project-acceptance-sharepoint-row is-input-mode">
        <input name="acceptanceSharePointUrls" type="url" inputmode="url" maxlength="2048" autocomplete="url" class="comment-modal-input" placeholder="https://ten-cong-ty.sharepoint.com/…" value="${escapeHtml(trimmed)}" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.sharePointLinks', 'Liên kết SharePoint'))}" onkeydown="if(event.key==='Enter'){event.preventDefault();confirmProjectAcceptanceResultSharePointLink(this);}">
        <button type="button" class="pwi-icon-button project-acceptance-confirm-link" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.result.confirmLink', 'Xác nhận liên kết'))}" title="${escapeHtml(projectWorkflowText('projectWorkflow.result.confirmLink', 'Xác nhận liên kết'))}" onclick="confirmProjectAcceptanceResultSharePointLink(this)"><i class="fa-solid fa-check" aria-hidden="true"></i></button>
        <button type="button" class="pwi-icon-button project-acceptance-remove-link" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.removeSharePointLink', 'Xóa liên kết'))}" title="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.removeSharePointLink', 'Xóa liên kết'))}" onclick="removeProjectAcceptanceResultSharePointLink(this)">
            <i class="fa-solid fa-trash-can" aria-hidden="true"></i>
        </button>
    </div>`;
}

function renderProjectAcceptanceResultSharePointList(modal, urls = []) {
    const list = modal?.querySelector?.('#projectAcceptanceResultSharePointList');
    if (!list) return;
    const cleanUrls = Array.isArray(urls) && urls.length ? urls.filter(Boolean) : [];
    list.innerHTML = (cleanUrls.length ? cleanUrls : ['']).map((u, idx) => renderProjectAcceptanceResultSharePointRow(u, false, idx)).join('');
}

function addProjectAcceptanceResultSharePointLink(button) {
    const group = button?.closest?.('.project-acceptance-sharepoint-group') || document.querySelector('#projectAcceptanceResultModal .project-acceptance-sharepoint-group');
    const list = group?.querySelector?.('#projectAcceptanceResultSharePointList');
    if (!list) return;
    const count = list.querySelectorAll('.project-acceptance-sharepoint-row').length;
    if (count >= 10) {
        showProjectWorkflowToast('Mỗi kết quả chỉ được thêm tối đa 10 Link SharePoint.', 'warning');
        return;
    }
    const newIndex = count;
    list.insertAdjacentHTML('beforeend', renderProjectAcceptanceResultSharePointRow('', true, newIndex));
    list.querySelector('.project-acceptance-sharepoint-row:last-child input')?.focus();
}

function removeProjectAcceptanceResultSharePointLink(button) {
    const row = button?.closest?.('.project-acceptance-sharepoint-row');
    const list = row?.parentElement;
    if (!row || !list) return;
    if (list.querySelectorAll('.project-acceptance-sharepoint-row').length === 1) {
        row.replaceWith(document.createRange().createContextualFragment(renderProjectAcceptanceResultSharePointRow('', true, 0)));
        list.querySelector('input')?.focus();
        return;
    }
    row.remove();
    list.querySelector('input')?.focus();
}

function editProjectAcceptanceResultSharePointLink(button) {
    const row = button?.closest?.('.project-acceptance-sharepoint-row');
    const list = row?.parentElement;
    if (!row || !list) return;
    const url = row.dataset.url || row.querySelector('input')?.value || '';
    const allRows = Array.from(list.querySelectorAll('.project-acceptance-sharepoint-row'));
    const index = allRows.indexOf(row);
    const fragment = document.createRange().createContextualFragment(renderProjectAcceptanceResultSharePointRow(url, true, index >= 0 ? index : 0));
    const newRow = fragment.firstElementChild;
    row.replaceWith(newRow);
    const input = newRow.querySelector('input');
    if (input) {
        input.focus();
        input.select();
    }
}

function confirmProjectAcceptanceResultSharePointLink(element) {
    const row = element?.closest?.('.project-acceptance-sharepoint-row');
    const list = row?.parentElement;
    if (!row || !list) return;
    const input = row.querySelector('input');
    const value = String(input?.value || '').trim();
    if (!value) {
        showProjectWorkflowToast('Vui lòng nhập đường dẫn liên kết SharePoint.', 'warning');
        input?.focus();
        return;
    }
    let normalized = '';
    try { normalized = normalizeProjectWorkItemSharePointUrl(value); } catch {}
    if (!normalized) {
        showProjectWorkflowToast('Đường dẫn không hợp lệ. Vui lòng nhập đúng định dạng URL SharePoint.', 'warning');
        input?.focus();
        return;
    }
    const allRows = Array.from(list.querySelectorAll('.project-acceptance-sharepoint-row'));
    const index = allRows.indexOf(row);
    const fragment = document.createRange().createContextualFragment(renderProjectAcceptanceResultSharePointRow(value, false, index >= 0 ? index : 0));
    row.replaceWith(fragment.firstElementChild);
}

function getProjectAcceptanceResultSharePointUrls(modal) {
    const inputs = Array.from(modal?.querySelectorAll?.('[name="acceptanceSharePointUrls"]') || []);
    const urls = inputs.map(input => String(input.value || '').trim()).filter(Boolean);
    return [...new Set(urls.map(normalizeProjectWorkItemSharePointUrl))];
}

window.addProjectAcceptanceResultSharePointLink = addProjectAcceptanceResultSharePointLink;
window.removeProjectAcceptanceResultSharePointLink = removeProjectAcceptanceResultSharePointLink;
window.editProjectAcceptanceResultSharePointLink = editProjectAcceptanceResultSharePointLink;
window.confirmProjectAcceptanceResultSharePointLink = confirmProjectAcceptanceResultSharePointLink;

function ensureProjectAcceptanceResultDialog() {
    let modal = document.getElementById('projectAcceptanceResultModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'projectAcceptanceResultModal';
    modal.className = 'comment-modal-overlay hidden project-acceptance-result-modal';
    const label = (key, fallback, values) => escapeHtml(projectWorkflowText(key, fallback, values));
    const optional = label('projectWorkflow.result.optional', 'tùy chọn');
    modal.innerHTML = `<div class="comment-modal-box project-acceptance-result-dialog" role="dialog" aria-modal="true" aria-labelledby="projectAcceptanceResultTitle"><div class="comment-modal-head"><div><strong id="projectAcceptanceResultTitle">${label('projectWorkflow.result.directDialogTitle', 'Cập nhật kết quả thủ tục')}</strong><span id="projectAcceptanceResultSubtitle"></span></div><button type="button" class="comment-modal-close" aria-label="${label('projectWorkflow.result.closeDialog', 'Đóng hộp thoại')}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div><div class="project-acceptance-iteration-tabs-wrap" id="projectAcceptanceResultIterationTabsWrap" hidden><div class="project-acceptance-iteration-tabs" id="projectAcceptanceResultIterationTabs" role="tablist"></div><button type="button" class="project-acceptance-add-iteration-btn" id="projectAcceptanceResultAddIterationBtn" onclick="handleAddProjectAcceptanceResultAmendment()"><i class="fa-solid fa-plus" aria-hidden="true"></i> ${label('projectWorkflow.result.addAmendment', 'Thêm đợt điều chỉnh')}</button></div><form id="projectAcceptanceResultForm" onsubmit="event.preventDefault(); submitProjectAcceptanceResultForm();"><input type="hidden" id="projectAcceptanceResultProjectId"><input type="hidden" id="projectAcceptanceResultItemId"><input type="hidden" id="projectAcceptanceResultRevision"><div class="comment-modal-body"><div class="comment-field-row comment-field-row--subject-number"><div class="comment-field-group"><label for="projectAcceptanceResultSubject">${label('projectWorkflow.result.subjectLabel', 'Tên kết quả')} <span class="form-required-marker">*</span></label><input id="projectAcceptanceResultSubject" class="comment-modal-input" maxlength="240" required autocomplete="off"></div><div class="comment-field-group"><label for="projectAcceptanceResultNumber">${label('projectWorkflow.result.numberLabel', 'Số hiệu')} <small class="form-optional-note">(${optional})</small></label><input id="projectAcceptanceResultNumber" class="comment-modal-input" maxlength="120" autocomplete="off"></div></div><div class="comment-field-group project-acceptance-sharepoint-group" role="group" aria-label="${label('projectWorkflow.checkin.sharePointLinks', 'Liên kết SharePoint')}"><label class="project-acceptance-sharepoint-title">${label('projectWorkflow.checkin.sharePointLinks', 'LIÊN KẾT SHAREPOINT').toUpperCase()} <small class="form-optional-note">(${optional})</small></label><div class="project-acceptance-sharepoint-list" id="projectAcceptanceResultSharePointList"></div><button type="button" class="btn btn-outline project-acceptance-add-link-btn" id="projectAcceptanceResultAddLinkBtn" onclick="addProjectAcceptanceResultSharePointLink(this)"><i class="fa-solid fa-plus" aria-hidden="true"></i> ${label('projectWorkflow.checkin.addSharePointLink', 'Thêm liên kết SharePoint')}</button><p class="project-acceptance-sharepoint-hint"><small class="form-optional-note">${label('projectWorkflow.checkin.sharePointRecommendation', 'Khuyến cáo: Ưu tiên dùng Link SharePoint, đặc biệt với hồ sơ lớn hoặc nhiều tài liệu. Tối đa 10 liên kết.')}</small></p></div><div class="comment-field-group"><label for="projectAcceptanceResultFiles">${label('projectWorkflow.result.filesLabel', 'Tệp kết quả')} <small class="form-optional-note">(${label('projectWorkflow.result.filesHint', 'PDF, Word, Excel, ảnh hoặc TXT; tối đa 50 MB/tệp')})</small></label><div id="projectAcceptanceResultExistingFiles" class="project-acceptance-result-existing-files"></div><span class="tracker-file-input-control project-acceptance-result-file-control"><input id="projectAcceptanceResultFiles" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt" aria-label="${label('file.chooseMultiple', 'Chọn các tệp')}" onchange="syncProjectImageFileInputLabel(this)"><span class="tracker-file-input-surface" aria-hidden="true"><span class="tracker-file-input-button">${label('file.chooseMultiple', 'Chọn các tệp')}</span><span class="tracker-file-input-name">${label('file.noneChosen', 'Chưa chọn tệp')}</span></span></span><small id="projectAcceptanceResultCurrentFiles" class="form-optional-note"></small></div></div><div class="comment-modal-actions"><button type="button" class="comment-cancel-btn comment-secondary-btn">${label('projectWorkflow.result.cancel', 'Hủy')}</button><button type="submit" class="comment-primary-btn" id="projectAcceptanceResultSubmit"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> ${label('projectWorkflow.result.saveAcceptance', 'Lưu kết quả')}</button></div></form></div>`;
    const close = () => modal.classList.add('hidden');
    modal.querySelector('.comment-modal-close')?.addEventListener('click', close);
    modal.querySelector('.comment-cancel-btn')?.addEventListener('click', close);
    modal.addEventListener('click', event => { if (event.target === modal) close(); });
    document.body.appendChild(modal);
    return modal;
}

function renderProjectAcceptanceResultIterationTabs(modal, project, stepId, currentIterationId) {
    const wrap = modal.querySelector('#projectAcceptanceResultIterationTabsWrap');
    const container = modal.querySelector('#projectAcceptanceResultIterationTabs');
    const addBtn = modal.querySelector('#projectAcceptanceResultAddIterationBtn');
    if (!wrap || !container) return;
    if (!stepId) {
        wrap.hidden = true;
        return;
    }
    wrap.hidden = false;
    if (addBtn) addBtn.hidden = !canManageProjectResults(project.id);
    const iterations = getStepIterations(project, stepId);
    container.innerHTML = iterations.map(iterId => {
        const isActive = iterId === currentIterationId;
        const candidateItemId = getProjectProcedureResultItemId(stepId, iterId);
        const result = getProjectAcceptanceResult(project.id, candidateItemId);
        const hasResult = Boolean(result && (result.number || result.subject || (Array.isArray(result.files) && result.files.length) || (Array.isArray(result.sharePointUrls) && result.sharePointUrls.length) || result.sharePointUrl));
        const canDelete = !isBaseProcedureIteration(iterId) && canManageProjectResults(project.id);
        const label = getProjectProcedureIterationLabel(project, stepId, iterId);
        return `<button type="button" class="project-acceptance-iteration-tab ${isActive ? 'active' : ''} ${hasResult ? 'has-result' : ''}" role="tab" aria-selected="${isActive}" title="${escapeHtml(label)}" onclick="switchProjectAcceptanceResultIteration(${getInlineJavaScriptLiteral(project.id)}, ${stepId}, ${getInlineJavaScriptLiteral(iterId)})"><span>${escapeHtml(label)}</span>${hasResult ? '<i class="fa-solid fa-circle-check" aria-hidden="true" title="Đã có kết quả"></i>' : ''}${canDelete ? `<span class="project-acceptance-delete-tab-btn" role="button" tabindex="0" title="Xóa đợt điều chỉnh này" onclick="event.stopPropagation(); handleDeleteProjectAcceptanceResultAmendment(${getInlineJavaScriptLiteral(project.id)}, ${stepId}, ${getInlineJavaScriptLiteral(iterId)})"><i class="fa-solid fa-xmark" aria-hidden="true"></i></span>` : ''}</button>`;
    }).join('');

}

function getProjectAcceptanceSourceSignature(projectId) {
    const project = getProjectById(projectId);
    const signatureTimestamp = value => {
        if (!value) return '';
        if (typeof value?.toMillis === 'function') return String(value.toMillis());
        if (typeof value === 'object' && Number.isFinite(value.seconds)) {
            return `${value.seconds}:${Number(value.nanoseconds) || 0}`;
        }
        return String(value);
    };
    const records = [...getProjectWorkItemMap(projectId).values()]
        .filter(record => String(record?.projectId || '') === String(projectId || ''))
        .map(record => `${record.id}:${record.stateRevision || 0}:${signatureTimestamp(record.updatedAt)}`)
        .sort();
    return `${signatureTimestamp(project?.updatedAt)}|${records.join('|')}`;
}

function switchProjectAcceptanceResultIteration(projectId, stepId, iterationId) {
    const itemId = getProjectProcedureResultItemId(stepId, iterationId);
    openProjectAcceptanceResultDialog(projectId, itemId);
}

async function handleAddProjectAcceptanceResultAmendment() {
    const modal = document.getElementById('projectAcceptanceResultModal');
    if (!modal) return;
    const projectId = String(modal.querySelector('#projectAcceptanceResultProjectId')?.value || '');
    const currentItemId = String(modal.querySelector('#projectAcceptanceResultItemId')?.value || '');
    const parsed = parseProcedureResultItemId(currentItemId);
    if (!projectId || !parsed) return;
    const project = getProjectById(projectId);
    if (!project) return;
    if (!canManageProjectResults(project.id)) {
        showProjectWorkflowToast('Bạn không có quyền thêm đợt điều chỉnh.', 'error');
        return;
    }
    const addIteration = window.dLegalCloudStore?.addProjectAcceptanceResultIteration;
    if (typeof addIteration !== 'function') {
        showProjectWorkflowToast('Chức năng thêm đợt điều chỉnh chưa sẵn sàng.', 'error');
        return;
    }
    const addButton = modal.querySelector('#projectAcceptanceResultAddIterationBtn');
    if (addButton) addButton.disabled = true;
    try {
        if (!isProjectArchived(project)) {
            const flushPendingChanges = window.flushDLegalProjectChanges;
            if (typeof flushPendingChanges !== 'function') {
                throw new Error('Dịch vụ đồng bộ dự án chưa sẵn sàng. Vui lòng thử lại.');
            }
            const syncResult = await flushPendingChanges();
            if (!syncResult?.ok) {
                throw syncResult?.error || new Error('Không thể đồng bộ thay đổi dự án trước khi thêm đợt điều chỉnh. Vui lòng thử lại.');
            }
        }
        const mutation = await addIteration({ projectId: project.id, stepId: parsed.stepId });
        if (mutation?.ok !== true) {
            throw new Error('Máy chủ chưa xác nhận đợt điều chỉnh mới. Vui lòng thử lại.');
        }
        const accepted = typeof window.applyDLegalProjectAggregateMutation === 'function'
            ? window.applyDLegalProjectAggregateMutation(mutation)
            : false;
        if (!accepted) {
            const projectIndex = projects.findIndex(candidate => String(candidate?.id) === String(project.id));
            if (projectIndex < 0 || !mutation?.project || !Number.isInteger(mutation?.revision)) {
                throw new Error('Không thể đồng bộ đợt điều chỉnh mới. Vui lòng tải lại trang và thử lại.');
            }
            projects[projectIndex] = mutation.project;
        }
        const persistedProject = getProjectById(project.id);
        const newIterId = String(mutation?.iterationId || '');
        if (!persistedProject || !isValidProcedureIterationId(newIterId) || !getStepIterations(persistedProject, parsed.stepId).includes(newIterId)) {
            throw new Error('Không thể xác nhận đợt điều chỉnh mới đã được lưu. Vui lòng thử lại.');
        }
        const newItemId = getProjectProcedureResultItemId(parsed.stepId, newIterId);
        openProjectAcceptanceResultDialog(persistedProject.id, newItemId);
        showProjectWorkflowToast(`Đã thêm đợt ${getProjectProcedureIterationLabel(persistedProject, parsed.stepId, newIterId)}. Vui lòng nhập thông tin kết quả.`, 'success');
    } catch (error) {
        showProjectWorkflowToast(error?.message || 'Không thể thêm đợt điều chỉnh. Vui lòng thử lại.', 'error');
    } finally {
        if (addButton) addButton.disabled = false;
    }
}

async function handleDeleteProjectAcceptanceResultAmendment(projectId, stepId, iterationId) {
    const project = getProjectById(projectId);
    if (!project) return;
    if (isBaseProcedureIteration(iterationId)) {
        showProjectWorkflowToast('Không thể xóa đợt cấp phép ban đầu.', 'warning');
        return;
    }
    if (!canManageProjectResults(project.id)) {
        showProjectWorkflowToast('Bạn không có quyền xóa đợt điều chỉnh.', 'error');
        return;
    }
    const label = getProjectProcedureIterationLabel(project, stepId, iterationId);
    if (!window.confirm(`Bạn có chắc chắn muốn xóa "${label}" của thủ tục này?`)) return;
    const removeIteration = window.dLegalCloudStore?.removeProjectAcceptanceResultIteration;
    if (typeof removeIteration !== 'function') {
        showProjectWorkflowToast('Chức năng xóa đợt điều chỉnh chưa sẵn sàng.', 'error');
        return;
    }
    try {
        if (!isProjectArchived(project)) {
            const flushPendingChanges = window.flushDLegalProjectChanges;
            if (typeof flushPendingChanges !== 'function') {
                throw new Error('Dịch vụ đồng bộ dự án chưa sẵn sàng. Vui lòng thử lại.');
            }
            const syncResult = await flushPendingChanges();
            if (!syncResult?.ok) {
                throw syncResult?.error || new Error('Không thể đồng bộ thay đổi dự án trước khi xóa đợt điều chỉnh. Vui lòng thử lại.');
            }
        }
        const mutation = await removeIteration({ projectId: project.id, stepId, iterationId });
        if (mutation?.ok !== true) {
            throw new Error('Máy chủ chưa xác nhận việc xóa đợt điều chỉnh. Vui lòng thử lại.');
        }
        const accepted = typeof window.applyDLegalProjectAggregateMutation === 'function'
            ? window.applyDLegalProjectAggregateMutation(mutation)
            : false;
        if (!accepted) {
            const projectIndex = projects.findIndex(candidate => String(candidate?.id) === String(project.id));
            if (projectIndex < 0 || !mutation?.project || !Number.isInteger(mutation?.revision)) {
                throw new Error('Không thể đồng bộ việc xóa đợt điều chỉnh. Vui lòng tải lại trang và thử lại.');
            }
            projects[projectIndex] = mutation.project;
        }
        const persistedProject = getProjectById(project.id);
        const remaining = persistedProject ? getStepIterations(persistedProject, stepId) : [];
        if (!persistedProject || remaining.includes(iterationId)) {
            throw new Error('Không thể xác nhận đợt điều chỉnh đã được xóa. Vui lòng thử lại.');
        }
        const targetIterId = getStepActiveIteration(persistedProject, stepId);
        openProjectAcceptanceResultDialog(persistedProject.id, getProjectProcedureResultItemId(stepId, targetIterId));
        if (typeof trackerDashboardScope !== 'undefined' && trackerDashboardScope === 'completed') {
            renderTrackerCompletedWorkspace(getTrackerLifecycleProjects(projects));
        }
        const cleanupPendingCount = Number(mutation.cleanupPendingCount || 0);
        if (cleanupPendingCount > 0) {
            showProjectWorkflowToast(
                `Đã xóa ${label}; ${cleanupPendingCount} tệp kết quả chưa thể dọn khỏi Storage. Đã ghi nhận để theo dõi.`,
                'warning',
            );
        } else {
            showProjectWorkflowToast(`Đã xóa ${label}.`, 'info');
        }
    } catch (error) {
        showProjectWorkflowToast(error?.message || 'Không thể xóa đợt điều chỉnh. Vui lòng thử lại.', 'error');
    }
}

window.switchProjectAcceptanceResultIteration = switchProjectAcceptanceResultIteration;
window.handleAddProjectAcceptanceResultAmendment = handleAddProjectAcceptanceResultAmendment;
window.handleDeleteProjectAcceptanceResultAmendment = handleDeleteProjectAcceptanceResultAmendment;

function openProjectAcceptanceResultDialog(projectId, itemId) {
    const project = getProjectById(projectId);
    if (!project) return false;
    const existing = getProjectAcceptanceResult(project.id, itemId);
    const item = getProjectResultItemDefinition(project, itemId, existing);
    if (!item) return false;
    const modal = ensureProjectAcceptanceResultDialog();
    const parsed = parseProcedureResultItemId(itemId);
    renderProjectAcceptanceResultIterationTabs(modal, project, parsed?.stepId || null, parsed?.iterationId || null);
    modal.querySelector('#projectAcceptanceResultSubtitle').textContent = projectWorkflowText(`projectWorkflow.result.${item.id}`, item.title);
    modal.querySelector('#projectAcceptanceResultProjectId').value = project.id;
    modal.querySelector('#projectAcceptanceResultItemId').value = item.id;
    modal.querySelector('#projectAcceptanceResultRevision').value = String(existing?.stateRevision || 0);
    modal.querySelector('#projectAcceptanceResultSubject').value = existing?.subject || item.title;
    modal.querySelector('#projectAcceptanceResultNumber').value = existing?.number || '';
    const initialUrls = Array.isArray(existing?.sharePointUrls) && existing.sharePointUrls.length
        ? existing.sharePointUrls
        : (existing?.sharePointUrl ? [existing.sharePointUrl] : ['']);
    renderProjectAcceptanceResultSharePointList(modal, initialUrls);
    modal.dataset.removedFileIds = '[]';
    renderProjectAcceptanceResultExistingFiles(modal, existing);
    const filesInput = modal.querySelector('#projectAcceptanceResultFiles');
    filesInput.value = '';
    syncProjectImageFileInputLabel(filesInput);
    modal.querySelector('#projectAcceptanceResultCurrentFiles').textContent = Array.isArray(existing?.files) && existing.files.length
        ? projectWorkflowText('projectWorkflow.result.replaceAttachedFiles', `Đang có ${existing.files.length} tệp. Chọn tệp mới để thay thế danh sách đính kèm.`, { count: existing.files.length })
        : projectWorkflowText('projectWorkflow.result.noAttachedFiles', 'Chưa có tệp đính kèm.');
    modal.classList.remove('hidden');
    requestAnimationFrame(() => modal.querySelector('#projectAcceptanceResultSubject')?.focus());
    void refreshProjectAcceptanceResults(project.id, { force: true }).then(() => {
        const latest = getProjectAcceptanceResult(project.id, itemId);
        if (!latest || modal.classList.contains('hidden')) return;
        if (modal.querySelector('#projectAcceptanceResultProjectId')?.value !== String(project.id) ||
            modal.querySelector('#projectAcceptanceResultItemId')?.value !== String(item.id)) return;
        modal.querySelector('#projectAcceptanceResultRevision').value = String(latest.stateRevision || 0);
        renderProjectAcceptanceResultIterationTabs(modal, project, parsed?.stepId || null, parsed?.iterationId || null);
        if (!existing) {
            if (!modal.querySelector('#projectAcceptanceResultNumber').value) {
                modal.querySelector('#projectAcceptanceResultNumber').value = latest.number || '';
            }
            const latestUrls = Array.isArray(latest.sharePointUrls) && latest.sharePointUrls.length
                ? latest.sharePointUrls
                : (latest.sharePointUrl ? [latest.sharePointUrl] : ['']);
            const currentInputs = getProjectAcceptanceResultSharePointUrls(modal);
            if (!currentInputs.length) {
                renderProjectAcceptanceResultSharePointList(modal, latestUrls);
            }
            if (modal.querySelector('#projectAcceptanceResultSubject').value === item.title) {
                modal.querySelector('#projectAcceptanceResultSubject').value = latest.subject || item.title;
            }
            renderProjectAcceptanceResultExistingFiles(modal, latest);
            modal.querySelector('#projectAcceptanceResultCurrentFiles').textContent = Array.isArray(latest.files) && latest.files.length
                ? projectWorkflowText('projectWorkflow.result.replaceAttachedFiles', `Đang có ${latest.files.length} tệp. Chọn tệp mới để thay thế danh sách đính kèm.`, { count: latest.files.length })
                : projectWorkflowText('projectWorkflow.result.noAttachedFiles', 'Chưa có tệp đính kèm.');
        }
    }).catch(error => {
        console.warn('Không thể đồng bộ phiên bản kết quả mới nhất trong nền.', error);
    });
    return true;
}

async function submitProjectAcceptanceResultForm() {
    const modal = document.getElementById('projectAcceptanceResultModal');
    if (!modal) return false;
    const projectId = String(modal.querySelector('#projectAcceptanceResultProjectId')?.value || '');
    const itemId = String(modal.querySelector('#projectAcceptanceResultItemId')?.value || '');
    const filesInput = modal.querySelector('#projectAcceptanceResultFiles');
    const selectedFiles = [...(filesInput?.files || [])];
    const submit = modal.querySelector('#projectAcceptanceResultSubmit');
    const save = window.dLegalCloudStore?.saveProjectAcceptanceResult;
    const upload = window.dLegalCloudStore?.uploadProjectAcceptanceResultFile;
    if (typeof save !== 'function' || typeof upload !== 'function') {
        showProjectWorkflowToast('Chức năng lưu kết quả thủ tục chưa sẵn sàng.', 'error');
        return false;
    }
    let existing = getProjectAcceptanceResult(projectId, itemId);
    try {
        existing = await loadProjectAcceptanceResultSnapshot(projectId, itemId);
        modal.querySelector('#projectAcceptanceResultRevision').value = String(existing?.stateRevision || 0);
    } catch (error) {
        console.warn('Không thể tải Revision kết quả mới nhất trước khi lưu.', error);
    }
    if (selectedFiles.length > 10) {
        showProjectWorkflowToast('Mỗi kết quả chỉ được tải lên tối đa 10 tệp.', 'error');
        filesInput?.focus();
        return false;
    }
    let sharePointUrls = [];
    try {
        sharePointUrls = getProjectAcceptanceResultSharePointUrls(modal);
    } catch (error) {
        showProjectWorkflowToast(error?.message || 'Link SharePoint không hợp lệ.', 'error');
        return false;
    }
    const uploadedDraftFiles = getProjectAcceptanceResultDraftFiles(existing?.files, getProjectAcceptanceResultRemovedFileIds(modal));
    if (!selectedFiles.length && !uploadedDraftFiles.length && !sharePointUrls.length) {
        showProjectWorkflowToast('Cần đính kèm ít nhất một tệp hoặc liên kết SharePoint.', 'error');
        modal.querySelector('.project-acceptance-sharepoint-row input')?.focus();
        return false;
    }
    submit.disabled = true;
    try {
        if (typeof window.flushDLegalProjectChanges === 'function') {
            try {
                await window.flushDLegalProjectChanges();
            } catch (err) {
                console.warn('Flush project changes trước khi lưu kết quả:', err);
            }
        }
        const uploadedFiles = selectedFiles.length
            ? await Promise.all(selectedFiles.map(file => upload({ projectId, itemId, file })))
            : uploadedDraftFiles;
        const result = await save({
            projectId,
            itemId,
            expectedStateRevision: Number(modal.querySelector('#projectAcceptanceResultRevision')?.value || 0),
            subject: String(modal.querySelector('#projectAcceptanceResultSubject')?.value || '').trim(),
            number: String(modal.querySelector('#projectAcceptanceResultNumber')?.value || '').trim(),
            sharePointUrl: sharePointUrls[0] || '',
            sharePointUrls,
            files: uploadedFiles
        });
        const saved = result?.result;
        applyProjectAcceptanceResultLocally(projectId, itemId, saved);
        modal.classList.add('hidden');
        const project = getProjectById(projectId);
        const host = document.getElementById('projectResultPortfolioPanel');
        if (project && String(currentActiveProjectId || '') === projectId && host) renderProjectResultPortfolioInto(project, host);
        if (project && typeof trackerDashboardScope !== 'undefined' && trackerDashboardScope === 'completed') {
            renderTrackerCompletedWorkspace(getTrackerLifecycleProjects(projects));
        }
        showProjectWorkflowToast('Đã lưu kết quả thủ tục.', 'success');
        return true;
    } catch (error) {
        const conflictCodes = new Set(['failed-precondition', 'api/failed-precondition', 'conflict']);
        if (conflictCodes.has(String(error?.code || '').toLowerCase())) {
            try {
                await refreshProjectAcceptanceResults(projectId, { force: true });
                const latest = getProjectAcceptanceResult(projectId, itemId);
                modal.querySelector('#projectAcceptanceResultRevision').value = String(latest?.stateRevision || 0);
                modal.dataset.removedFileIds = '[]';
                renderProjectAcceptanceResultExistingFiles(modal, latest);
                const latestUrls = Array.isArray(latest?.sharePointUrls) && latest.sharePointUrls.length
                    ? latest.sharePointUrls
                    : (latest?.sharePointUrl ? [latest.sharePointUrl] : ['']);
                renderProjectAcceptanceResultSharePointList(modal, latestUrls);
                modal.querySelector('#projectAcceptanceResultCurrentFiles').textContent = Array.isArray(latest?.files) && latest.files.length
                    ? projectWorkflowText('projectWorkflow.result.replaceAttachedFiles', `Đang có ${latest.files.length} tệp. Chọn tệp mới để thay thế danh sách đính kèm.`, { count: latest.files.length })
                    : projectWorkflowText('projectWorkflow.result.noAttachedFiles', 'Chưa có tệp đính kèm.');
                showProjectWorkflowToast('Kết quả đã được người khác cập nhật. Hệ thống đã tải Revision mới nhất; vui lòng kiểm tra và lưu lại.', 'warning');
                return false;
            } catch { /* giữ thông báo lỗi gốc nếu không thể tải lại */ }
        }
        showProjectWorkflowToast(error?.message || 'Không thể lưu kết quả thủ tục.', 'error');
        return false;
    } finally {
        submit.disabled = false;
    }
}

async function downloadProjectAcceptanceResultFile(button) {
    const getUrl = window.dLegalCloudStore?.getProjectAcceptanceResultFileUrl;
    if (!button || typeof getUrl !== 'function') return false;
    const original = button.innerHTML;
    button.disabled = true;
    try {
        const url = await getUrl({ projectId: button.dataset.projectId, itemId: button.dataset.acceptanceItemId, fileId: button.dataset.fileId });
        if (!url) throw new Error('Không thể tạo liên kết tải tệp.');
        window.open(url, '_blank', 'noopener,noreferrer');
        return true;
    } catch (error) {
        showProjectWorkflowToast(error?.message || 'Không thể tải tệp kết quả.', 'error');
        return false;
    } finally {
        button.disabled = false;
        button.innerHTML = original;
    }
}

window.openProjectAcceptanceResultDialog = openProjectAcceptanceResultDialog;
window.submitProjectAcceptanceResultForm = submitProjectAcceptanceResultForm;
window.downloadProjectAcceptanceResultFile = downloadProjectAcceptanceResultFile;
window.removeProjectAcceptanceResultDraftFile = removeProjectAcceptanceResultDraftFile;

function getTrackerMyWorkRows() {
    const currentUid = getProjectWorkflowCurrentUserId();
    if (!currentUid) return [];

    const rows = [];
    projects.filter(project => !isProjectArchived(project)).forEach(project => {
        getTrackerSteps(project).forEach(step => {
            getStepDocuments(project, step.id).forEach((item, itemIndex) => {
                const record = getProjectWorkItemRecord(project, step.id, itemIndex, item);
                if (!isProjectWorkItemAssignedTo(record, currentUid)) return;
                const deadlineMeta = getProjectWorkItemDeadlineMeta(project, step.id, item, record, false);
                const statusMeta = getProjectWorkItemDisplayStatus(record, item);
                const completed = isProjectWorkItemCompletionConfirmed(record, item);
                const overdue = Boolean(!completed && deadlineMeta.deadline && deadlineMeta.deadline < getLocalToday());
                rows.push({
                    project,
                    step,
                    item,
                    itemIndex,
                    record,
                    deadlineMeta,
                    statusMeta,
                    completed,
                    overdue
                });
            });
        });
    });

    const statusPriority = {
        [PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED]: 0,
        [PROJECT_WORK_ITEM_STATUS.IN_PROGRESS]: 1,
        [PROJECT_WORK_ITEM_STATUS.NOT_STARTED]: 2,
        [PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT]: 3,
        [PROJECT_WORK_ITEM_STATUS.COMPLETED]: 4,
        [PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE]: 5
    };
    return rows.sort((left, right) => {
        if (left.overdue !== right.overdue) return left.overdue ? -1 : 1;
        const statusDelta = (statusPriority[left.record.status] ?? 9) - (statusPriority[right.record.status] ?? 9);
        if (statusDelta) return statusDelta;
        const leftDeadline = left.deadlineMeta.deadline?.getTime?.() ?? Number.POSITIVE_INFINITY;
        const rightDeadline = right.deadlineMeta.deadline?.getTime?.() ?? Number.POSITIVE_INFINITY;
        if (leftDeadline !== rightDeadline) return leftDeadline - rightDeadline;
        return String(left.project.code || left.project.name || '').localeCompare(
            String(right.project.code || right.project.name || ''),
            'vi'
        ) || left.step.id - right.step.id || left.itemIndex - right.itemIndex;
    });
}

function matchesTrackerMyWorkStatus(row, statusFilter) {
    if (statusFilter === 'all') return true;
    if (statusFilter === 'open') {
        return !row.completed && row.record.status !== PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE;
    }
    if (statusFilter === 'overdue') return row.overdue;
    return row.record.status === statusFilter;
}

function getFilteredTrackerMyWorkRows(rows = getTrackerMyWorkRows()) {
    const normalizedQuery = String(trackerMyWorkState.query || '').normalize('NFC').trim().toLocaleLowerCase('vi');
    return rows.filter(row => {
        if (trackerMyWorkState.projectId !== 'all' && String(row.project.id) !== trackerMyWorkState.projectId) {
            return false;
        }
        if (!matchesTrackerMyWorkStatus(row, trackerMyWorkState.status)) return false;
        if (!normalizedQuery) return true;
        return [
            row.project.code,
            row.project.name,
            getTrackerStepTitle(row.step),
            row.item.text,
            getProjectWorkItemAssigneeLabel(row.record)
        ].some(value => String(value || '').normalize('NFC').toLocaleLowerCase('vi').includes(normalizedQuery));
    });
}

function groupTrackerMyWorkRowsByProject(rows = []) {
    const groups = new Map();
    rows.forEach(row => {
        const projectId = String(row.project?.id || row.project?.code || row.project?.name || '');
        if (!groups.has(projectId)) {
            groups.set(projectId, {
                projectId,
                project: row.project,
                rows: []
            });
        }
        groups.get(projectId).rows.push(row);
    });
    return [...groups.values()].sort((left, right) => {
        const leftLabel = String(left.project?.code || left.project?.name || left.projectId);
        const rightLabel = String(right.project?.code || right.project?.name || right.projectId);
        return leftLabel.localeCompare(rightLabel, 'vi');
    });
}

function renderTrackerMyWorkRows(rows = getTrackerMyWorkRows()) {
    const tableBody = document.getElementById('trackerMyWorkTableBody');
    const visibleCount = document.getElementById('trackerMyWorkVisibleCount');
    if (!tableBody) return;
    const filteredRows = getFilteredTrackerMyWorkRows(rows);
    const translate = (key, fallback, params = {}) => window.DLegalI18n?.t?.(key, params, fallback) || fallback;
    if (visibleCount) {
        visibleCount.textContent = translate(
            'myWork.itemCount',
            `${filteredRows.length}/${rows.length} đầu việc`,
            { visible: filteredRows.length, total: rows.length }
        );
    }

    if (!filteredRows.length) {
        const isStillLoading = projectWorkflowState.subscriptionPending;
        const message = isStillLoading
            ? 'Đang đồng bộ danh sách đầu việc của bạn...'
            : rows.length
                ? 'Không có đầu việc phù hợp với bộ lọc hiện tại.'
                : 'Chưa có đầu việc nào được giao cho tài khoản này.';
        tableBody.innerHTML = `
            <tr class="tracker-my-work-empty-row">
                <td colspan="8">
                    <i class="fa-solid ${isStillLoading ? 'fa-spinner fa-spin' : 'fa-inbox'}" aria-hidden="true"></i>
                    <span>${escapeHtml(message)}</span>
                </td>
            </tr>
        `;
        return;
    }

    const groupedRows = groupTrackerMyWorkRowsByProject(filteredRows);
    tableBody.innerHTML = groupedRows.map((group, groupIndex) => group.rows.map((row, rowIndex) => {
        const projectCode = row.project.code || `DA-${String(row.project.id).padStart(4, '0')}`;
        const revision = getProjectWorkItemRevisionCycle(row.record);
        const statusLabel = row.statusMeta.result ? 'Có kết quả' : row.statusMeta.label;
        const projectCells = rowIndex === 0 ? `
            <td class="tracker-my-work-index-cell" data-label="STT" rowspan="${group.rows.length}">
                ${groupIndex + 1}
            </td>
            <td class="tracker-my-work-project-cell" data-label="Mã dự án" rowspan="${group.rows.length}">
                <button type="button" class="tracker-my-work-project tracker-my-work-project--code"
                        onclick="openTrackerMyWorkItem(${getInlineJavaScriptLiteral(row.project.id)}, ${row.step.id}, ${row.itemIndex})">
                    <strong>${escapeHtml(projectCode)}</strong>
                </button>
            </td>
            <td class="tracker-my-work-project-cell tracker-my-work-project-name-cell"
                data-label="Tên dự án" rowspan="${group.rows.length}">
                <button type="button" class="tracker-my-work-project tracker-my-work-project--name"
                        onclick="openTrackerMyWorkItem(${getInlineJavaScriptLiteral(row.project.id)}, ${row.step.id}, ${row.itemIndex})">
                    <strong>${escapeHtml(row.project.name)}</strong>
                </button>
            </td>
        ` : '';
        return `
            <tr class="${[row.overdue ? 'is-overdue' : '', rowIndex === 0 ? 'tracker-my-work-group-start' : ''].filter(Boolean).join(' ')}">
                ${projectCells}
                <td class="tracker-my-work-step-cell" data-label="Bước thủ tục">
                    <span class="tracker-my-work-step-number">${escapeHtml(translate('myWork.step', `Bước ${row.step.id}`, { step: row.step.id }))}</span>
                    <strong class="tracker-my-work-step-title">${escapeHtml(getTrackerStepTitle(row.step))}</strong>
                </td>
                <th class="tracker-my-work-item-cell" scope="row" data-label="Đầu việc">
                    <span class="tracker-my-work-mobile-project">
                        <strong>${escapeHtml(projectCode)}</strong>
                        <span>${escapeHtml(row.project.name)}</span>
                    </span>
                    <button type="button" class="tracker-my-work-title"
                            onclick="openTrackerMyWorkItem(${getInlineJavaScriptLiteral(row.project.id)}, ${row.step.id}, ${row.itemIndex})">
                        <strong>${escapeHtml(row.item.text)}</strong>
                        <small>${escapeHtml(revision.label)}</small>
                    </button>
                </th>
                <td class="tracker-my-work-status-cell" data-label="Trạng thái">
                    <span class="pwi-status-badge pwi-status-badge--${escapeHtml(row.statusMeta.tone)}">${escapeHtml(statusLabel)}</span>
                </td>
                <td class="tracker-my-work-deadline-cell" data-label="Deadline">
                    ${renderProjectWorkItemDeadlineDisplay(row.project, row.step, row.item, row.record)}
                </td>
                <td class="tracker-my-work-action-cell" data-label="Thao tác">
                    <button type="button" class="tracker-my-work-open"
                            onclick="openTrackerMyWorkItem(${getInlineJavaScriptLiteral(row.project.id)}, ${row.step.id}, ${row.itemIndex})">
                        <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
                        <span>Mở đầu việc</span>
                    </button>
                </td>
            </tr>
        `;
    }).join('')).join('');
}

function renderTrackerPersonalDashboard() {
    const holder = document.getElementById('trackerPersonalDashboard');
    if (!holder) return;
    const currentUid = getProjectWorkflowCurrentUserId();
    const rows = getTrackerMyWorkRows();
    const openRows = rows.filter(row => !row.completed && row.record.status !== PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE);
    const projectCount = new Set(rows.map(row => String(row.project.id))).size;
    const stepCount = new Set(rows.map(row => `${row.project.id}:${row.step.id}`)).size;
    const awaitingCount = rows.filter(row => row.record.status === PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT).length;
    const overdueCount = rows.filter(row => row.overdue).length;
    const access = getProjectWorkflowAccessState();
    const userName = String(access.user?.displayName || 'Bạn');
    const translate = (key, fallback, params = {}) => window.DLegalI18n?.t?.(key, params, fallback) || fallback;
    const countBadge = document.getElementById('trackerMyWorkTabCount');
    if (countBadge) countBadge.textContent = String(openRows.length);
    if (
        trackerMyWorkState.projectId !== 'all'
        && !rows.some(row => String(row.project.id) === trackerMyWorkState.projectId)
    ) {
        trackerMyWorkState.projectId = 'all';
    }

    if (!currentUid) {
        holder.innerHTML = `
            <div class="tracker-personal-empty" role="status">
                <i class="fa-regular fa-user" aria-hidden="true"></i>
                <div><strong>Đang xác định tài khoản</strong><span>Vui lòng chờ trong khi hệ thống đồng bộ phiên đăng nhập.</span></div>
            </div>
        `;
        return;
    }

    const projectOptions = [...new Map(rows.map(row => [String(row.project.id), row.project])).values()]
        .sort((left, right) => String(left.code || left.name || '').localeCompare(String(right.code || right.name || ''), 'vi'))
        .map(project => {
            const projectId = String(project.id);
            const label = `${project.code || projectId} · ${project.name}`;
            return `<option value="${escapeHtml(projectId)}" ${trackerMyWorkState.projectId === projectId ? 'selected' : ''}>${escapeHtml(label)}</option>`;
        }).join('');

    holder.innerHTML = `
        <div class="tracker-personal-summary">
            <div class="tracker-personal-heading">
                <div>
                    <span class="module-kicker">Dashboard cá nhân</span>
                    <h2>${escapeHtml(translate('myWork.title', `Công việc của ${userName}`, { name: userName }))}</h2>
                    <p>${escapeHtml(translate('myWork.participation', `Tham gia ${projectCount} dự án · ${stepCount} bước thủ tục`, { projects: projectCount, procedures: stepCount }))}</p>
                </div>
                <span class="tracker-personal-sync">
                    <i class="fa-solid ${projectWorkflowState.subscriptionPending ? 'fa-spinner fa-spin' : 'fa-circle-check'}" aria-hidden="true"></i>
                    ${projectWorkflowState.subscriptionPending ? 'Đang đồng bộ' : 'Đã đồng bộ'}
                </span>
            </div>

            <div class="tracker-personal-kpi-grid" aria-label="Tóm tắt công việc cá nhân">
                <article>
                    <span>Đầu việc được giao</span>
                    <strong>${rows.length}</strong>
                    <small>${escapeHtml(translate('myWork.projectCount', `${projectCount} dự án`, { count: projectCount }))}</small>
                </article>
                <article class="is-active">
                    <span>Đang mở</span>
                    <strong>${openRows.length}</strong>
                    <small>Cần tiếp tục theo dõi</small>
                </article>
                <article class="is-waiting">
                    <span>Đã check-in</span>
                    <strong>${awaitingCount}</strong>
                    <small>Đang chờ kết quả</small>
                </article>
                <article class="is-overdue">
                    <span>Quá hạn</span>
                    <strong>${overdueCount}</strong>
                    <small>Cần ưu tiên xử lý</small>
                </article>
            </div>
        </div>

        <section class="tracker-personal-worklist" aria-labelledby="trackerMyWorkTitle">
            <div class="tracker-personal-worklist-head">
                <div>
                    <span class="module-kicker">Nhiệm vụ cá nhân</span>
                    <h3 id="trackerMyWorkTitle">Dự án · Bước thủ tục · Đầu việc</h3>
                </div>
                <div class="tracker-personal-filters">
                    <label>
                        <span class="pwi-visually-hidden">Tìm đầu việc của tôi</span>
                        <i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i>
                        <input id="trackerMyWorkSearchInput" type="search"
                               value="${escapeHtml(trackerMyWorkState.query)}"
                               placeholder="Tìm dự án, thủ tục, đầu việc…"
                               oninput="updateTrackerMyWorkFilter('query', this.value)">
                    </label>
                    <select aria-label="Lọc dự án của tôi" onchange="updateTrackerMyWorkFilter('projectId', this.value)">
                        <option value="all">Tất cả dự án</option>
                        ${projectOptions}
                    </select>
                    <select aria-label="Lọc trạng thái đầu việc của tôi" onchange="updateTrackerMyWorkFilter('status', this.value)">
                        <option value="open" ${trackerMyWorkState.status === 'open' ? 'selected' : ''}>Đang mở</option>
                        <option value="all" ${trackerMyWorkState.status === 'all' ? 'selected' : ''}>Tất cả trạng thái</option>
                        <option value="not_started" ${trackerMyWorkState.status === 'not_started' ? 'selected' : ''}>Chưa bắt đầu</option>
                        <option value="in_progress" ${trackerMyWorkState.status === 'in_progress' ? 'selected' : ''}>Đang thực hiện</option>
                        <option value="revision_required" ${trackerMyWorkState.status === 'revision_required' ? 'selected' : ''}>Cần chỉnh sửa</option>
                        <option value="awaiting_result" ${trackerMyWorkState.status === 'awaiting_result' ? 'selected' : ''}>Đã check-in</option>
                        <option value="completed" ${trackerMyWorkState.status === 'completed' ? 'selected' : ''}>Hoàn thành</option>
                        <option value="overdue" ${trackerMyWorkState.status === 'overdue' ? 'selected' : ''}>Quá hạn</option>
                    </select>
                </div>
                <span id="trackerMyWorkVisibleCount">${rows.length}/${rows.length} đầu việc</span>
            </div>
            <div class="tracker-personal-table-wrap" role="region" tabindex="0" aria-label="Danh sách đầu việc của tôi">
                <table class="tracker-personal-table">
                    <thead>
                        <tr>
                            <th scope="col">STT</th>
                            <th scope="col">Mã dự án</th>
                            <th scope="col">Tên dự án</th>
                            <th scope="col">Bước thủ tục</th>
                            <th scope="col">Đầu việc</th>
                            <th scope="col">Trạng thái</th>
                            <th scope="col">Deadline</th>
                            <th scope="col">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody id="trackerMyWorkTableBody"></tbody>
                </table>
            </div>
        </section>
    `;
    renderTrackerMyWorkRows(rows);
}

let trackerMyWorkDebounceTimer = null;
function updateTrackerMyWorkFilter(field, value, event = null) {
    if (event && event.isComposing) return;
    if (!Object.prototype.hasOwnProperty.call(trackerMyWorkState, field)) return;
    trackerMyWorkState[field] = String(value || '');
    window.DLegalUiState?.replaceUiState?.({
        myWorkStatus: trackerMyWorkState.status,
        myWorkProject: trackerMyWorkState.projectId,
        myWorkQuery: trackerMyWorkState.query
    });
    if (field === 'query') {
        clearTimeout(trackerMyWorkDebounceTimer);
        trackerMyWorkDebounceTimer = setTimeout(() => {
            renderTrackerMyWorkRows();
        }, 150);
    } else {
        renderTrackerMyWorkRows();
    }
}

function openTrackerMyWorkItem(projectId, stepId, itemIndex) {
    const project = projects.find(candidate => String(candidate.id) === String(projectId));
    if (!project) return;
    const selected = selectProject(project.id, {
        stepId: Number(stepId),
        preserveScope: true
    });
    if (selected === false) return;
    requestAnimationFrame(() => {
        openProjectWorkItemDrawer(project.id, Number(stepId), Number(itemIndex));
    });
}

function getProjectWorkItemScopedKey(itemKey, iterationId = null) {
    const iterSuffix = iterationId && !isBaseProcedureIteration(iterationId)
        ? `__${iterationId}`
        : '';
    const safeKey = String(itemKey || 'item').replace(/[^a-zA-Z0-9_-]/g, '_');
    return `${safeKey}${iterSuffix}`;
}

function getProjectWorkItemId(projectId, stepId, itemKey, iterationId = null) {
    let activeIter = iterationId;
    if (!activeIter && typeof projects !== 'undefined' && Array.isArray(projects)) {
        const project = projects.find(p => String(p.id) === String(projectId));
        if (project) activeIter = getStepActiveIteration(project, stepId);
    }
    const customKey = getProjectWorkItemScopedKey(itemKey, activeIter);
    try {
        const cloudId = window.dLegalCloudStore?.makeWorkItemId?.(String(projectId), Number(stepId), customKey);
        if (cloudId) return String(cloudId);
    } catch (error) {
        console.warn('Không thể tạo mã đầu việc bằng Cloud Store, sử dụng mã dự phòng.', error);
    }
    return `${String(projectId)}__s${Number(stepId)}__${customKey}`;
}

// Some workflow items inherit their completion/assignment state from an
// earlier procedure.  Keep the source step in one helper so the legacy
// fallback and the v2 catalog follow the same rules.
function getProjectWorkItemInheritedStepId(item) {
    const linkedSourceStepId = Number(item?.linkedSourceStepId || 0);
    if (linkedSourceStepId === 1 || linkedSourceStepId === 6) return linkedSourceStepId;
    if (item?.isAutoFromStep1) return 1;
    if (item?.isAutoFromStep6) return 6;
    return 0;
}

function isProjectWorkItemInherited(item) {
    return getProjectWorkItemInheritedStepId(item) > 0;
}

function getProjectWorkItemLinkedProjection(project, inheritedStepId) {
    const normalizedStepId = Number(inheritedStepId);
    if (!project || !Number.isInteger(normalizedStepId) || normalizedStepId < 1) return null;
    const sourceItems = getStepDocuments(project, normalizedStepId);
    if (!sourceItems.length) return null;
    const sourceRecords = sourceItems.map((sourceItem, sourceIndex) => (
        getProjectWorkItemRecord(project, normalizedStepId, sourceIndex, sourceItem)
    ));
    const sourceStatuses = sourceRecords.map(record => String(record?.status || PROJECT_WORK_ITEM_STATUS.NOT_STARTED));
    let status = PROJECT_WORK_ITEM_STATUS.NOT_STARTED;
    if (sourceRecords.every((record, index) => isProjectWorkItemCompletionConfirmed(record, sourceItems[index]))) {
        status = PROJECT_WORK_ITEM_STATUS.COMPLETED;
    } else if (sourceStatuses.includes(PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED)) {
        status = PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED;
    } else if (sourceStatuses.includes(PROJECT_WORK_ITEM_STATUS.IN_PROGRESS)) {
        status = PROJECT_WORK_ITEM_STATUS.IN_PROGRESS;
    } else if (sourceStatuses.includes(PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT)) {
        status = PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT;
    }
    const assigneeUids = [];
    const assigneeNames = [];
    const assignees = {};
    sourceRecords.forEach(record => {
        const recordUids = getProjectWorkItemAssigneeUids(record);
        const recordNames = getProjectWorkItemAssigneeNames(record);
        recordUids.forEach((uid, index) => {
            if (assigneeUids.includes(uid)) return;
            const name = recordNames[index] || record.assignees?.[uid] || 'Người phụ trách';
            assigneeUids.push(uid);
            assigneeNames.push(name);
            assignees[uid] = name;
        });
    });
    const sourceActualCompletionDates = sourceRecords
        .map((record, index) => getProjectWorkItemActualFinish(record, sourceItems[index]))
        .map(value => parseDateInput(value))
        .filter(Boolean);
    const actualCompletionDate = sourceActualCompletionDates.length
        ? formatDateInputValue(new Date(Math.max(...sourceActualCompletionDates.map(date => date.getTime()))))
        : '';
    return {
        status,
        isAutoLinked: true,
        linkedSourceStepId: normalizedStepId,
        sourceWorkItemIds: sourceRecords.map(record => String(record?.id || '')).filter(Boolean),
        assigneeUid: assigneeUids[0] || '',
        assigneeName: assigneeNames[0] || '',
        assignees,
        assigneeUids,
        assigneeNames,
        actualCompletionDate,
        legacyAssigneeLabel: ''
    };
}

function getProjectWorkItemStableIndex(project, stepId, itemIndex, iterationId = null) {
    const numericIndex = Number(itemIndex);
    if (!Number.isInteger(numericIndex)) return itemIndex;
    const item = getStepDocuments(project, stepId, iterationId)[numericIndex];
    return Number.isInteger(item?.sourceIndex) ? item.sourceIndex : numericIndex;
}

function getLegacyItemCompleted(project, stepId, itemIndex, item) {
    const stableIndex = getProjectWorkItemStableIndex(project, stepId, itemIndex);
    if (item?.isCustom) return Boolean(project.checkedItems?.[stepId]?.includes(stableIndex));
    if (project.completedSteps?.includes(stepId)) return true;
    const inheritedStepId = getProjectWorkItemInheritedStepId(item);
    if (inheritedStepId && project.completedSteps?.includes(inheritedStepId)) return true;
    if (stepId === 8 && item?.isConditionalPermit && project.appraisalType === 'cqcm') return true;
    return Boolean(project.checkedItems?.[stepId]?.includes(stableIndex));
}

function getProjectWorkItemRecord(project, stepId, itemIndex, item) {
    const activeIter = getStepActiveIteration(project, stepId);
    const isAmendment = activeIter !== 'initial' && activeIter !== 'original';
    const id = getProjectWorkItemId(project.id, stepId, item.key, activeIter);
    const cloudItem = getProjectWorkItemMap(project.id).get(id);
    const isExempt = stepId === 8 && item.isConditionalPermit && project.appraisalType === 'cqcm';
    if (cloudItem) {
        const normalizedCloudItem = normalizeProjectWorkItemAssignees(cloudItem);
        if (isExempt) return { ...normalizedCloudItem, status: PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE };
        const inheritedStepId = getProjectWorkItemInheritedStepId(item);
        if (inheritedStepId) {
            return {
                ...normalizedCloudItem,
                ...(getProjectWorkItemLinkedProjection(project, inheritedStepId) || {}),
                isAutoLinked: true
            };
        }
        return normalizedCloudItem;
    }

    const legacyAssigneeLabel = isAmendment
        ? ''
        : String(project.stepAssignees?.[stepId] || '').trim();
    const inheritedStepId = getProjectWorkItemInheritedStepId(item);
    const linkedProjection = !isAmendment && inheritedStepId
        ? getProjectWorkItemLinkedProjection(project, inheritedStepId)
        : null;
    return {
        id,
        schemaVersion: 0,
        projectId: String(project.id),
        stepId,
        itemKey: item.key,
        title: item.text,
        assigneeUid: linkedProjection?.assigneeUid || '',
        assigneeName: linkedProjection?.assigneeName || '',
        assignees: linkedProjection?.assignees || {},
        assigneeUids: linkedProjection?.assigneeUids || [],
        assigneeNames: linkedProjection?.assigneeNames || [],
        actualCompletionDate: linkedProjection?.actualCompletionDate || '',
        legacyAssigneeLabel: linkedProjection ? '' : (legacyAssigneeLabel && legacyAssigneeLabel !== 'Chưa phân công' ? legacyAssigneeLabel : ''),
        legacyComment: String(getChecklistComment(project, stepId, itemIndex)?.text || ''),
        status: isExempt
            ? PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE
            : linkedProjection?.status || ((!isAmendment && getLegacyItemCompleted(project, stepId, itemIndex, item))
                ? PROJECT_WORK_ITEM_STATUS.COMPLETED
                : PROJECT_WORK_ITEM_STATUS.NOT_STARTED),
        latestRevision: 0,
        latestRevisionId: '',
        latestResultDocumentId: '',
        latestResultRevisionId: '',
        latestResultSubject: '',
        stateRevision: 0,
        isLegacyFallback: true,
        isAutoLinked: Boolean(linkedProjection || inheritedStepId)
    };
}

function getProjectWorkItemStatusMeta(status) {
    const meta = {
        [PROJECT_WORK_ITEM_STATUS.NOT_STARTED]: { label: 'Chưa bắt đầu', tone: 'neutral', icon: 'fa-circle' },
        [PROJECT_WORK_ITEM_STATUS.IN_PROGRESS]: { label: 'Đang thực hiện', tone: 'info', icon: 'fa-spinner' },
        [PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT]: { label: 'Đã check-in', tone: 'info', icon: 'fa-cloud-arrow-up' },
        [PROJECT_WORK_ITEM_STATUS.COMPLETED]: { label: 'Hoàn thành', tone: 'success', icon: 'fa-circle-check' },
        [PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED]: { label: 'Cần chỉnh sửa', tone: 'warning', icon: 'fa-rotate' },
        [PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE]: { label: 'Không áp dụng', tone: 'muted', icon: 'fa-minus-circle' }
    };
    return meta[status] || meta[PROJECT_WORK_ITEM_STATUS.NOT_STARTED];
}

function getProjectWorkItemCompletionRequirement(item, record = null) {
    if (isProjectWorkItemInherited(item)) return 'linked_source';
    const policyKey = `${Number(record?.stepId || 0)}:${String(record?.itemKey || '')}`;
    return item?.completionRequirement === 'final_result' || PROJECT_WORK_ITEMS_REQUIRING_FINAL_RESULT.has(policyKey)
        ? 'final_result'
        : 'checkin';
}

function isProjectWorkItemLegacyCompletion(record) {
    return record?.status === PROJECT_WORK_ITEM_STATUS.COMPLETED && (
        record?.isLegacyFallback === true ||
        (!getProjectWorkItemLatestRevisionNo(record) && !String(record?.latestRevisionId || ''))
    );
}

function getProjectWorkItemCurrentResult(record) {
    const documentId = String(record?.latestResultDocumentId || '').trim();
    const resultRevisionId = String(record?.latestResultRevisionId || '').trim();
    const latestRevisionId = String(record?.latestRevisionId || '').trim();
    if (
        record?.status !== PROJECT_WORK_ITEM_STATUS.COMPLETED ||
        !documentId || !resultRevisionId || !latestRevisionId ||
        resultRevisionId !== latestRevisionId
    ) return null;
    return {
        documentId,
        revisionId: resultRevisionId,
        subject: String(record?.latestResultSubject || 'Kết quả cuối cùng').trim() || 'Kết quả cuối cùng'
    };
}

function isProjectWorkItemCompletionConfirmed(record, item) {
    if (record?.status !== PROJECT_WORK_ITEM_STATUS.COMPLETED) return false;
    if (isProjectWorkItemLegacyCompletion(record) || isProjectWorkItemInherited(item)) return true;
    return getProjectWorkItemCompletionRequirement(item, record) !== 'final_result' || Boolean(getProjectWorkItemCurrentResult(record));
}

function getProjectWorkItemDisplayStatus(record, item) {
    const currentResult = getProjectWorkItemCurrentResult(record);
    if (currentResult) {
        return { label: 'Xem kết quả', tone: 'success', icon: 'fa-link', result: currentResult };
    }
    if (record?.status === PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT || (
        record?.status === PROJECT_WORK_ITEM_STATUS.COMPLETED &&
        getProjectWorkItemCompletionRequirement(item, record) === 'final_result' &&
        !isProjectWorkItemLegacyCompletion(record) &&
        !currentResult
    )) {
        return { label: 'Đã check-in', tone: 'info', icon: 'fa-cloud-arrow-up', result: null };
    }
    return { ...getProjectWorkItemStatusMeta(record?.status), result: null };
}

function isItemCompleted(project, stepId, itemIndex, item) {
    return isProjectWorkItemCompletionConfirmed(
        getProjectWorkItemRecord(project, stepId, itemIndex, item),
        item
    );
}

function isItemNotApplicable(project, stepId, itemIndex, item) {
    return getProjectWorkItemRecord(project, stepId, itemIndex, item).status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE;
}

function getDerivedProjectWorkflowProjection(projectOrId) {
    const project = typeof projectOrId === 'object' && projectOrId
        ? projectOrId
        : projects.find(candidate => String(candidate.id) === String(projectOrId));
    if (!project) return { projectId: '', completedSteps: [], activeStep: TRACKER_STEP_IDS[0], progress: 0, totalItems: 0, completedItems: 0 };

    let totalItems = 0;
    let completedItems = 0;
    const completedSteps = [];
    const projectStepIds = getProjectWorkflowStepIds(project);
    projectStepIds.forEach(stepId => {
        const items = getStepDocuments(project, stepId);
        const applicable = items
            .map((item, itemIndex) => ({ item, itemIndex }))
            .filter(({ item, itemIndex }) => !isItemNotApplicable(project, stepId, itemIndex, item));
        const completed = applicable.filter(({ item, itemIndex }) => isItemCompleted(project, stepId, itemIndex, item));
        if (applicable.length === 0 && isProjectCustomWorkflowStep(project, stepId)) {
            // Thủ tục bổ sung không có checklist mặc định. Cho đến khi người dùng
            // thêm và hoàn thành ít nhất một đầu việc, nó vẫn nằm trong tiến độ.
            totalItems += 1;
            return;
        }
        totalItems += applicable.length;
        completedItems += completed.length;
        if (applicable.length === 0 || completed.length === applicable.length) completedSteps.push(stepId);
    });
    const activeStep = projectStepIds.find(stepId => !completedSteps.includes(stepId))
        || projectStepIds[projectStepIds.length - 1]
        || TRACKER_STEP_IDS[0];
    return {
        projectId: String(project.id),
        completedSteps,
        activeStep,
        progress: totalItems ? Math.round((completedItems / totalItems) * 100) : 100,
        totalItems,
        completedItems
    };
}

function getDerivedProjectActiveStepId(project) {
    return getDerivedProjectWorkflowProjection(project).activeStep;
}

function getDerivedProjectCompletedStepIds(project) {
    return getDerivedProjectWorkflowProjection(project).completedSteps;
}

function normalizeProjectWorkflowTimestamp(value) {
    if (!value) return null;
    try {
        const date = typeof value?.toDate === 'function'
            ? value.toDate()
            : Number.isFinite(Number(value?.seconds))
                ? new Date(Number(value.seconds) * 1000)
                : new Date(value);
        return Number.isNaN(date.getTime()) ? null : date;
    } catch (error) {
        return null;
    }
}

function formatProjectWorkflowDateKey(value) {
    const date = normalizeProjectWorkflowTimestamp(value);
    if (!date) return '';
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Ho_Chi_Minh',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).formatToParts(date);
    const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
    return `${values.year}-${values.month}-${values.day}`;
}

function getDerivedProjectStepActual(projectOrId, stepId) {
    const project = typeof projectOrId === 'object' && projectOrId
        ? projectOrId
        : projects.find(candidate => String(candidate.id) === String(projectOrId));
    const normalizedStepId = Number(stepId);
    const items = getStepDocuments(project, normalizedStepId);
    if (!project || !items.length) {
        return { stepId: normalizedStepId, isComplete: false, actualFinish: '', completedAt: '', source: 'legacy' };
    }

    const records = items
        .map((item, itemIndex) => ({ item, record: getProjectWorkItemRecord(project, normalizedStepId, itemIndex, item) }))
        .filter(({ record }) => record.status !== PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE);
    const isComplete = records.every(({ item, record }) => isProjectWorkItemCompletionConfirmed(record, item));
    const hasCloudRecord = records.some(({ record }) => !record.isLegacyFallback);
    const completionDates = [];

    records.forEach(({ item, record }) => {
        const revisionNo = Number(record.latestRevision?.revisionNo ?? record.latestRevision ?? 0);
        const recordDate = !isProjectWorkItemInherited(item) && revisionNo > 0
            ? normalizeProjectWorkflowTimestamp(
                getProjectWorkItemCompletionRequirement(item, record) === 'final_result'
                    ? record.latestResultAt
                    : record.actualCompletionDate || record.completedAt || record.updatedAt
            )
            : null;
        if (recordDate) completionDates.push(recordDate);
        const inheritedStepId = getProjectWorkItemInheritedStepId(item);
        if (inheritedStepId) {
            getStepDocuments(project, inheritedStepId).forEach((sourceItem, sourceIndex) => {
                const sourceRecord = getProjectWorkItemRecord(project, inheritedStepId, sourceIndex, sourceItem);
                const sourceRevisionNo = Number(sourceRecord.latestRevision?.revisionNo ?? sourceRecord.latestRevision ?? 0);
                const sourceDate = sourceRevisionNo > 0
                    ? normalizeProjectWorkflowTimestamp(sourceRecord.actualCompletionDate || sourceRecord.completedAt || sourceRecord.updatedAt)
                    : null;
                if (sourceDate) completionDates.push(sourceDate);
            });
        }
    });

    const completedAt = isComplete && completionDates.length
        ? new Date(Math.max(...completionDates.map(date => date.getTime()))).toISOString()
        : '';
    return {
        stepId: normalizedStepId,
        isComplete,
        actualFinish: formatProjectWorkflowDateKey(completedAt),
        completedAt,
        source: hasCloudRecord ? 'work-items' : 'legacy'
    };
}

function getTrackerProjectStatus(project) {
    const projection = getDerivedProjectWorkflowProjection(project);
    if (projection.progress >= 100) return 'on-track';
    const deadline = parseDateInput(project.deadlines?.[projection.activeStep]);
    if (!deadline) return 'on-track';
    const days = Math.ceil((deadline.getTime() - getLocalToday().getTime()) / (1000 * 3600 * 24));
    if (days < 0) return 'overdue';
    if (days <= 7) return 'warning';
    return 'on-track';
}

window.dLegalProjectWorkflowProjection = Object.freeze({
    getProjectProjection: getDerivedProjectWorkflowProjection,
    getCompletedStepIds: getDerivedProjectCompletedStepIds,
    getActiveStepId: getDerivedProjectActiveStepId,
    getStepActual: getDerivedProjectStepActual,
    getStatus: getTrackerProjectStatus
});

function getProjectProcedureSummary(project) {
    let total = 0;
    let done = 0;

    getProjectWorkflowStepIds(project).forEach(stepId => {
        const items = getStepDocuments(project, stepId);
        items.forEach((item, idx) => {
            if (isItemNotApplicable(project, stepId, idx, item)) return;
            total += 1;
            if (isItemCompleted(project, stepId, idx, item)) done += 1;
        });
    });

    const activeStepId = getDerivedProjectActiveStepId(project);
    const activeItems = getStepDocuments(project, activeStepId);
    const remainingActive = activeItems.reduce((count, item, index) => {
        if (isItemNotApplicable(project, activeStepId, index, item)) return count;
        return count + (isItemCompleted(project, activeStepId, index, item) ? 0 : 1);
    }, 0);
    const status = getTrackerProjectStatus(project);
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

function getStepAssignmentSummary(project, stepId) {
    const items = getStepDocuments(project, stepId);
    const assignableItems = items
        .map((item, itemIndex) => ({ item, itemIndex }))
        .filter(({ item, itemIndex }) => !isProjectWorkItemInherited(item) && !isItemNotApplicable(project, stepId, itemIndex, item));
    const assigned = assignableItems.reduce((count, { item, itemIndex }) => {
        const record = getProjectWorkItemRecord(project, stepId, itemIndex, item);
        return count + (hasProjectWorkItemAssignees(record) ? 1 : 0);
    }, 0);
    return { assigned, total: assignableItems.length };
}

function getProjectStepItemIdentity(item, itemIndex) {
    return String(item?.key || item?.text || `index_${itemIndex}`);
}

function remapProjectStepComments(project, stepId, previousItems, iterationId = null) {
    const stateKey = getStepIterationStateKey(project, stepId, iterationId);
    const inheritedComments = getIterationScopedProjectValue(project, 'itemComments', stepId, iterationId);
    if (!inheritedComments || typeof inheritedComments !== 'object') return;
    const currentComments = ensureIterationScopedProjectValue(
        project,
        'itemComments',
        stepId,
        iterationId,
        {}
    );
    if (!currentComments || typeof currentComments !== 'object') return;

    const commentsByItem = new Map();
    previousItems.forEach((item, itemIndex) => {
        const stableIndex = Number.isInteger(item?.sourceIndex) ? item.sourceIndex : itemIndex;
        const comment = currentComments[stableIndex] ?? currentComments[itemIndex];
        if (comment !== undefined) commentsByItem.set(getProjectStepItemIdentity(item, itemIndex), comment);
    });

    const nextComments = {};
    getStepDocuments(project, stepId, iterationId).forEach((item, itemIndex) => {
        const comment = commentsByItem.get(getProjectStepItemIdentity(item, itemIndex));
        if (comment !== undefined) {
            const stableIndex = Number.isInteger(item?.sourceIndex) ? item.sourceIndex : itemIndex;
            nextComments[stableIndex] = comment;
        }
    });

    if (!project.itemComments) project.itemComments = {};
    if (Object.keys(nextComments).length) project.itemComments[stateKey] = nextComments;
    else delete project.itemComments[stateKey];
}

function remapProjectStepLegacyCompletedItems(project, stepId, previousItems, iterationId = null) {
    const activeIteration = iterationId || getStepActiveIteration(project, stepId);
    if (!isBaseProcedureIteration(activeIteration)) return;
    const checkedIndices = Array.isArray(project?.checkedItems?.[stepId])
        ? project.checkedItems[stepId]
        : [];
    if (!checkedIndices.length) return;
    const completedIdentities = new Set(checkedIndices
        .map(index => {
            const numericIndex = Number(index);
            return previousItems.find((item, visibleIndex) => (
                (Number.isInteger(item?.sourceIndex) ? item.sourceIndex : visibleIndex) === numericIndex
            )) || previousItems[numericIndex];
        })
        .filter(Boolean)
        .map((item, index) => getProjectStepItemIdentity(item, index))
    );
    const nextCheckedIndices = [];
    getStepDocuments(project, stepId, activeIteration).forEach((item, itemIndex) => {
        if (completedIdentities.has(getProjectStepItemIdentity(item, itemIndex))) {
            nextCheckedIndices.push(Number.isInteger(item?.sourceIndex) ? item.sourceIndex : itemIndex);
        }
    });
    if (!project.checkedItems || typeof project.checkedItems !== 'object') project.checkedItems = {};
    if (nextCheckedIndices.length) project.checkedItems[stepId] = nextCheckedIndices;
    else delete project.checkedItems[stepId];
}

function getChecklistComment(project, stepId, itemIndex, iterationId = null) {
    const comments = getIterationScopedProjectValue(project, 'itemComments', stepId, iterationId);
    const stableIndex = getProjectWorkItemStableIndex(project, stepId, itemIndex, iterationId);
    const value = comments?.[stableIndex] ?? comments?.[itemIndex];
    if (!value) return null;
    if (typeof value === 'string') {
        return { text: value, done: false };
    }
    return {
        text: value.text || '',
        done: Boolean(value.done)
    };
}

function renderProjectWorkItemAssigneeOptions(record) {
    const selectedUidList = getProjectWorkItemAssigneeUids(record);
    const selectedUids = new Set(selectedUidList);
    const knownUids = new Set(projectWorkflowState.members.map(member => String(member.uid)));
    const selectedNames = getProjectWorkItemAssigneeNames(record);
    const selectedNamesByUid = new Map(
        selectedUidList.map((uid, index) => [uid, selectedNames[index] || 'Người phụ trách hiện tại'])
    );
    const fallbackOptions = [...selectedUids]
        .filter(uid => !knownUids.has(uid))
        .map(uid => {
            const displayName = selectedNamesByUid.get(uid);
            return `
            <label class="pwi-assignee-option pwi-assignee-option--legacy" data-search="${escapeHtml(normalizeProjectAssigneeSearchText(displayName))}">
                <input type="checkbox" name="assigneeUid" value="${escapeHtml(uid)}"
                       data-name="${escapeHtml(displayName)}" checked>
                ${renderProjectAssigneeAvatar({ displayName })}
                <span><strong>${escapeHtml(displayName)}</strong><small>Tài khoản hiện tại</small></span>
            </label>
        `;
        }).join('');
    const options = projectWorkflowState.members.map(member => `
        <label class="pwi-assignee-option" data-search="${escapeHtml(normalizeProjectAssigneeSearchText(member.displayName))}">
            <input type="checkbox" name="assigneeUid" value="${escapeHtml(member.uid)}"
                   data-name="${escapeHtml(member.displayName || 'Người dùng')}"
                   ${selectedUids.has(String(member.uid)) ? 'checked' : ''}>
            ${renderProjectAssigneeAvatar(member)}
            <span>
                <strong>${escapeHtml(member.displayName || 'Người dùng')}</strong>
                <small>${escapeHtml(getProjectMemberRoleLabel(member.role))}${member.activationPending ? ' · Chờ kích hoạt' : ''}</small>
            </span>
        </label>
    `).join('');
    return fallbackOptions + options;
}

function normalizeProjectAssigneeSearchText(value) {
    return String(value || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLocaleLowerCase('vi');
}

function getProjectAssigneeInitials(value) {
    const words = String(value || 'Người dùng').trim().split(/\s+/).filter(Boolean);
    return words.slice(-2).map(word => word.slice(0, 1)).join('').toLocaleUpperCase('vi') || 'ND';
}

function isProjectAssigneeAvatar(value) {
    const imageData = String(value || '').trim();
    return imageData.length <= 24000
        && /^data:image\/webp;base64,[A-Za-z0-9+/]+={0,2}$/.test(imageData);
}

function renderProjectAssigneeAvatar(member) {
    const safeMember = member && typeof member === 'object' ? member : {};
    const displayName = String(safeMember.displayName || 'Người dùng');
    if (isProjectAssigneeAvatar(safeMember.avatarImageData)) {
        return `<span class="pwi-assignee-avatar" aria-hidden="true"><img src="${escapeHtml(safeMember.avatarImageData)}" alt=""></span>`;
    }
    return `<span class="pwi-assignee-avatar" aria-hidden="true">${escapeHtml(getProjectAssigneeInitials(displayName))}</span>`;
}

function filterProjectWorkItemAssigneeOptions(input) {
    const picker = input?.closest?.('.pwi-assignee-dialog');
    if (!picker) return;
    const query = normalizeProjectAssigneeSearchText(input.value);
    let visible = 0;
    picker.querySelectorAll('.pwi-assignee-option').forEach(option => {
        const matches = !query || String(option.dataset.search || '').includes(query);
        option.hidden = !matches;
        if (matches) visible += 1;
    });
    const empty = picker.querySelector('.pwi-assignee-empty');
    if (empty) empty.hidden = visible > 0;
}

function getProjectMemberRoleLabel(role) {
    const labels = { owner: 'Chủ sở hữu', admin: 'Quản trị viên', moderator: 'Kiểm duyệt viên', editor: 'Biên tập viên', viewer: 'Chỉ xem' };
    return labels[role] || role || 'Thành viên';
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
        const status = getTrackerProjectStatus(project);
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

function resolveProjectMediaUrl(candidate) {
    if (!candidate) return '';
    if (typeof candidate === 'string') {
        const value = candidate.trim();
        return /^(https?:|data:|blob:)/i.test(value) ? value : '';
    }
    if (typeof candidate !== 'object' || Array.isArray(candidate)) return '';
    for (const key of ['url', 'downloadUrl', 'src', 'dataUrl']) {
        const value = resolveProjectMediaUrl(candidate[key]);
        if (value) return value;
    }
    return '';
}

function getProjectMediaStoragePath(candidate) {
    if (!candidate) return '';
    if (typeof candidate === 'string') {
        const value = candidate.trim();
        return /^(private\/|projects\/)/i.test(value) ? value : '';
    }
    if (typeof candidate !== 'object' || Array.isArray(candidate)) return '';
    for (const key of ['storagePath', 'path']) {
        const value = getProjectMediaStoragePath(candidate[key]);
        if (value) return value;
    }
    return '';
}

async function hydrateProjectLogoImages(container) {
    const nodes = Array.from(container?.querySelectorAll?.('[data-logo-storage-path]') || []);
    await Promise.all(nodes.map(async node => {
        const path = node.dataset.logoStoragePath;
        let url = '';
        try {
            url = await window.dLegalCloudStore?.getProjectRenderingUrl?.(path);
        } catch (error) {
            console.warn('Không thể tải logo dự án.', {
                storagePath: path,
                errorKind: error?.errorKind || 'network',
                error
            });
        }
        if (!url) {
            const mediaError = window.dLegalCloudStore?.getProjectMediaError?.(path);
            if (mediaError) console.warn('Không thể tải logo dự án.', { storagePath: path, ...mediaError });
        }
        if (!url || !node.isConnected) return;
        const image = document.createElement('img');
        image.src = url;
        image.alt = 'Logo';
        image.loading = 'lazy';
        image.addEventListener('error', () => {
            if (!image.isConnected) return;
            const fallback = document.createElement('span');
            fallback.textContent = node.textContent || '';
            image.replaceWith(fallback);
        }, { once: true });
        node.replaceWith(image);
    }));
}

function hasProjectLogo(project) {
    return Boolean(
        getProjectLogoUrl(project)
        || getProjectMediaStoragePath(project?.logo)
        || getProjectMediaStoragePath(project?.logoUrl)
        || getProjectMediaStoragePath(project?.logo_url)
    );
}

function renderProjectRenderings(project) {
    const renderings = Array.isArray(project?.renderings)
        ? project.renderings.filter(item => resolveProjectMediaUrl(item) || getProjectMediaStoragePath(item))
        : [];
    if (!renderings.length) return '';
    return `
        <section class="project-rendering-section" aria-labelledby="projectRenderingTitle">
            <div class="project-detail-section-title" id="projectRenderingTitle">Phối cảnh dự án</div>
            <div class="project-rendering-grid">
                ${renderings.map((item, index) => `
                    <figure class="project-rendering-card">
                        <div class="project-rendering-placeholder" ${resolveProjectMediaUrl(item) ? `data-rendering-url="${escapeHtml(resolveProjectMediaUrl(item))}"` : `data-rendering-path="${escapeHtml(getProjectMediaStoragePath(item))}"`}>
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
    const placeholders = Array.from(container?.querySelectorAll?.('[data-rendering-path], [data-rendering-url]') || []);
    await Promise.all(placeholders.map(async placeholder => {
        const storagePath = placeholder.dataset.renderingPath || '';
        const url = placeholder.dataset.renderingUrl
            || await window.dLegalCloudStore?.getProjectRenderingUrl?.(storagePath);
        if (!url || !placeholder.isConnected) {
            if (placeholder.isConnected) {
                const mediaError = window.dLegalCloudStore?.getProjectMediaError?.(storagePath);
                const message = mediaError?.errorKind === 'permission'
                    ? 'Không có quyền xem ảnh'
                    : mediaError?.errorKind === 'not-found'
                        ? 'Ảnh không còn tồn tại'
                        : 'Không tải được ảnh — thử lại';
                placeholder.innerHTML = `<i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>${message}</span>`;
            }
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
    if (status === 'overdue') return trackerLifecycleText('tracker.table.overdue', 'Quá hạn');
    if (status === 'warning') return trackerLifecycleText('tracker.table.dueSoon', 'Sắp đến hạn');
    return trackerLifecycleText('tracker.table.inProgress', 'Đang thực hiện');
}

function getTrackerSearchTerm() {
    const topSearch = document.getElementById('trackerSearchInput')?.value || '';
    const tableSearch = document.getElementById('trackerTableSearchInput')?.value || '';
    return `${topSearch} ${tableSearch}`.trim().toLowerCase();
}

function hasProjectAssignmentGap(project) {
    return getProjectWorkflowStepIds(project).some(stepId => {
        const items = getStepDocuments(project, stepId);
        return items.some((item, index) => {
            if (isProjectWorkItemInherited(item) || isItemNotApplicable(project, stepId, index, item)) return false;
            return !hasProjectWorkItemAssignees(getProjectWorkItemRecord(project, stepId, index, item));
        });
    });
}

function hasLowProjectProgress(project) {
    return getProjectProcedureSummary(project).progress < 25;
}

function hasUnstartedProject(project) {
    return getProjectProcedureSummary(project).done === 0;
}

function hasProjectIssue(project) {
    return getTrackerProjectStatus(project) === 'overdue'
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

    return getTrackerLifecycleProjects(projects).filter(project => {
        const status = getTrackerProjectStatus(project);
        const activeStepId = getDerivedProjectActiveStepId(project);
        const activeStep = getTrackerSteps(project).find(s => s.id === activeStepId);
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

let trackerFiltersDebounceTimer = null;
function handleTrackerFilters(event = null) {
    if (event && event.isComposing) return;
    const isSearchInput = event && (event.type === 'input' || event.type === 'keyup');
    const executeFilters = () => {
        const statusFilter = document.getElementById('trackerStatusFilter')?.value;
        if (statusFilter) currentProjFilter = statusFilter;
        currentBottleneckFilter = 'all';
        resetTrackerChartPaging();
        renderTracker();
        renderGlobalSearchResults();
    };
    if (isSearchInput) {
        clearTimeout(trackerFiltersDebounceTimer);
        trackerFiltersDebounceTimer = setTimeout(executeFilters, 150);
    } else {
        clearTimeout(trackerFiltersDebounceTimer);
        executeFilters();
    }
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

function ensureWorkspaceDeadlineNotificationsSubscription() {
    if (stopWorkspaceDeadlineNotifications || workspaceDeadlineNotificationsSubscription) return;
    const subscribe = window.DLegalCloudStore?.subscribeWorkspaceNotifications;
    if (typeof subscribe !== 'function') return;
    const request = Promise.resolve(subscribe(notifications => {
        const nextNotifications = filterTrackerNotificationsForActiveProjects(notifications);
        if (workspaceDeadlineNotificationsInitialized) {
            window.DLegalDesktopNotifications?.notifyMany(nextNotifications
                .filter(notification => !workspaceDeadlineNotificationIds.has(String(notification?.id || '')))
                .map(notification => ({
                    ...notification,
                    projectId: notification.projectId,
                    systemTitle: `${window.DLegalI18n?.t?.('notifications.desktop.title', {}, 'DLegal') || 'DLegal'} · ${notification.title || getDesktopNotificationText('notifications.desktop.deadline', 'Cảnh báo deadline')}`
                })));
        }
        workspaceDeadlineNotifications = nextNotifications;
        workspaceDeadlineNotificationIds = new Set(nextNotifications.map(notification => String(notification?.id || '')).filter(Boolean));
        workspaceDeadlineNotificationsInitialized = true;
        updateNotificationBadge();
        if (!document.getElementById('notificationPanel')?.hidden) renderNotificationPanel();
    })).then(unsubscribe => {
        if (workspaceDeadlineNotificationsSubscription !== request) {
            if (typeof unsubscribe === 'function') unsubscribe();
            return;
        }
        stopWorkspaceDeadlineNotifications = typeof unsubscribe === 'function' ? unsubscribe : null;
    }).catch(() => {}).finally(() => {
        if (workspaceDeadlineNotificationsSubscription === request) {
            workspaceDeadlineNotificationsSubscription = null;
        }
    });
    workspaceDeadlineNotificationsSubscription = request;
}

function filterTrackerNotificationsForActiveProjects(notifications) {
    const filter = window.DLegalProjectNotificationScope?.filterActiveProjectNotifications;
    if (typeof filter === 'function') return filter(notifications, projects, isProjectArchived);
    return (Array.isArray(notifications) ? notifications : []).filter(notification => {
        const project = projects.find(item => String(item?.id || '') === String(notification?.projectId || ''));
        return !project || !isProjectArchived(project);
    });
}

function getDesktopNotificationText(key, fallback, params = {}) {
    return window.DLegalI18n?.t?.(key, params, fallback) || fallback;
}

function renderDesktopNotificationControl() {
    const desktopNotifications = window.DLegalDesktopNotifications;
    if (!desktopNotifications?.isSupported?.()) {
        return `<div class="desktop-notification-control" role="status"><span class="desktop-notification-status"><i class="fa-solid fa-circle-info" aria-hidden="true"></i>${escapeHtml(getDesktopNotificationText('notifications.desktop.unsupported', 'Trình duyệt này không hỗ trợ thông báo hệ thống.'))}</span></div>`;
    }

    const permission = desktopNotifications.getPermission?.() || 'default';
    if (permission === 'granted') {
        return `<div class="desktop-notification-control" role="status"><span class="desktop-notification-status is-enabled"><i class="fa-solid fa-desktop" aria-hidden="true"></i>${escapeHtml(getDesktopNotificationText('notifications.desktop.enabled', 'Thông báo trên máy tính đang bật.'))}</span></div>`;
    }
    if (permission === 'denied') {
        return `<div class="desktop-notification-control" role="status"><span class="desktop-notification-status is-blocked"><i class="fa-solid fa-ban" aria-hidden="true"></i>${escapeHtml(getDesktopNotificationText('notifications.desktop.blocked', 'Thông báo trên máy tính đang bị chặn trong trình duyệt.'))}</span></div>`;
    }
    return `<div class="desktop-notification-control"><span class="desktop-notification-status"><i class="fa-solid fa-desktop" aria-hidden="true"></i>${escapeHtml(getDesktopNotificationText('notifications.desktop.hint', 'Cho phép để nhận cảnh báo deadline trên cửa sổ Windows.'))}</span><button type="button" class="desktop-notification-enable" onclick="requestDesktopNotifications()"><i class="fa-solid fa-bell" aria-hidden="true"></i>${escapeHtml(getDesktopNotificationText('notifications.desktop.enable', 'Bật thông báo trên máy tính'))}</button></div>`;
}

async function requestDesktopNotifications() {
    const request = window.DLegalDesktopNotifications?.requestPermission;
    if (typeof request !== 'function') return;
    await request();
    if (!document.getElementById('notificationPanel')?.hidden) renderNotificationPanel();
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
    const projectNotifications = projects
        .filter(project => !isProjectArchived(project))
        .map(project => {
            const status = getTrackerProjectStatus(project);
            if (status !== 'overdue' && status !== 'warning') return null;

            const days = getDaysToDeadline(project);
            const activeStepId = getDerivedProjectActiveStepId(project);
            const step = STEPS_DATA.find(item => item.id === activeStepId);
            const deadline = project.deadlines?.[activeStepId] || '';
            return {
                id: `${project.id}-${activeStepId}-${deadline}-${status}`,
                project,
                status,
                days,
                step,
                title: status === 'overdue' ? 'Dự án quá hạn xử lý' : 'Dự án sắp đến hạn',
                message: `${step?.title || 'Thủ tục pháp lý'} - ${project.name}`,
                badge: days < 0
                    ? projectWorkflowText('schedule.late', `Trễ ${Math.abs(days)} ngày`, { days: Math.abs(days) })
                    : days === 0
                        ? projectWorkflowText('schedule.dueToday', 'Đến hạn hôm nay')
                        : projectWorkflowText('schedule.daysRemaining', `Còn ${days} ngày`, { days })
            };
        })
        .filter(Boolean)
        .sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
    const serverNotifications = filterTrackerNotificationsForActiveProjects(workspaceDeadlineNotifications)
        .map(notification => {
            const project = projects.find(item => String(item.id) === String(notification.projectId));
            if (!project) return null;
            return {
                id: notification.id,
                project,
                status: notification.status === 'overdue' ? 'overdue' : 'warning',
                days: Number(notification.daysRemaining || 0),
                step: null,
                title: notification.title || 'Thông báo deadline',
                message: notification.message || project.name,
                badge: notification.deadline || ''
            };
        })
        .filter(Boolean);
    const byId = new Map(projectNotifications.map(notification => [notification.id, notification]));
    serverNotifications.forEach(notification => byId.set(notification.id, notification));
    return [...byId.values()].sort((a, b) => (a.days ?? 999) - (b.days ?? 999));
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
        ${renderDesktopNotificationControl()}
        <div class="popover-list">
            ${notifications.length ? notifications.map(item => {
        const isRead = readIds.has(item.id);
        return `
                <button type="button" class="popover-item ${isRead ? 'read' : 'unread'}" onclick="openNotificationProject(${item.project.id}, '${item.id}')">
                    <span class="popover-item-icon"><i class="fa-solid ${item.status === 'overdue' ? 'fa-triangle-exclamation' : 'fa-clock'}" aria-hidden="true"></i></span>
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
            const step = STEPS_DATA.find(item => item.id === getDerivedProjectActiveStepId(project));
            const projectCode = project.code || `DA-${String(project.id).padStart(4, '0')}`;
            const text = `${projectCode} ${project.name} ${getProjectOwner(project)} ${getProjectProvince(project)} ${step?.title || ''}`.toLowerCase();
            if (!text.includes(term)) return null;
            return {
                type: 'Dự án',
                icon: 'fa-folder-open',
                title: project.name,
                meta: `${projectCode} · ${getProjectProvince(project)} · ${step?.title || 'Chưa có bước hiện tại'}`,
                action: `openSearchProject(${getInlineJavaScriptLiteral(project.id)})`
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
                    <span class="popover-item-icon"><i class="fa-solid ${item.icon}" aria-hidden="true"></i></span>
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

function formatDeletedProjectTimestamp(value) {
    const date = value ? new Date(value) : null;
    if (!date || Number.isNaN(date.getTime())) return 'Không rõ thời điểm';
    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit'
    }).format(date);
}

function renderDeletedProjectsModal() {
    const stateElement = document.getElementById('deletedProjectsState');
    const listElement = document.getElementById('deletedProjectsList');
    const countElement = document.getElementById('deletedProjectsCount');
    const loadMoreButton = document.getElementById('deletedProjectsLoadMore');
    const selectAllInput = document.getElementById('deletedProjectsSelectAll');
    const permanentDeleteButton = document.getElementById('deletedProjectsPermanentDelete');
    if (
        !stateElement || !listElement || !countElement || !loadMoreButton ||
        !selectAllInput || !permanentDeleteButton
    ) return;

    stateElement.classList.toggle('is-error', Boolean(deletedProjectsViewState.error));
    stateElement.textContent = deletedProjectsViewState.error || (
        deletedProjectsViewState.loading && !deletedProjectsViewState.projects.length
            ? 'Đang tải lịch sử dự án đã xóa...'
            : ''
    );
    if (deletedProjectsViewState.projects.length) {
        listElement.innerHTML = deletedProjectsViewState.projects.map(project => {
            const projectId = String(project.projectId || '');
            const projectCode = project.code || `DA-${project.projectId || '?'}`;
            const projectLocation = [project.province, project.industrialPark].filter(Boolean).join(' · ');
            const checked = deletedProjectsViewState.selectedIds.has(projectId);
            return `
                <article class="deleted-project-card">
                    <label class="deleted-project-selector" title="Chọn ${escapeHtml(project.name || projectCode)}">
                        <input type="checkbox" ${checked ? 'checked' : ''}
                            aria-label="Chọn dự án ${escapeHtml(project.name || projectCode)}"
                            onchange="toggleDeletedProjectSelection(${getInlineJavaScriptLiteral(projectId)}, this.checked)">
                    </label>
                    <div>
                        <span>${escapeHtml(projectCode)}</span>
                        <strong title="${escapeHtml(project.name || '')}">${escapeHtml(project.name || 'Dự án không có tên')}</strong>
                        <small>${escapeHtml(projectLocation || 'Chưa có thông tin vị trí')}</small>
                    </div>
                    <div>
                        <span>Chủ đầu tư</span>
                        <strong title="${escapeHtml(project.investor || '')}">${escapeHtml(project.investor || 'Chưa cập nhật')}</strong>
                        <small>${escapeHtml(project.scaleDescription || getConstructionLevelLabel(project.constructionLevel) || 'Chưa cập nhật quy mô')}</small>
                    </div>
                    <div>
                        <span>Đã xóa</span>
                        <strong>${escapeHtml(formatDeletedProjectTimestamp(project.deletedAt))}</strong>
                        <small>Bởi ${escapeHtml(project.deletedByName || 'Người dùng nội bộ')}</small>
                    </div>
                </article>
            `;
        }).join('');
    } else if (!deletedProjectsViewState.loading && !deletedProjectsViewState.error) {
        listElement.innerHTML = `
            <div class="deleted-projects-empty">
                <i class="fa-solid fa-box-open" aria-hidden="true"></i>
                <p>Chưa có dự án nào trong lịch sử đã xóa.</p>
            </div>
        `;
    } else {
        listElement.innerHTML = '';
    }

    const loadedIds = deletedProjectsViewState.projects.map(project => String(project.projectId || ''));
    const selectedCount = loadedIds.filter(projectId => deletedProjectsViewState.selectedIds.has(projectId)).length;
    countElement.textContent = selectedCount
        ? `${deletedProjectsViewState.projects.length} dự án đã tải · ${selectedCount} đã chọn · tối đa 25/lần`
        : `${deletedProjectsViewState.projects.length} dự án đã tải · tối đa 25/lần`;
    selectAllInput.disabled = !loadedIds.length || deletedProjectsViewState.deleting;
    selectAllInput.checked = Boolean(loadedIds.length) && selectedCount === loadedIds.length;
    selectAllInput.indeterminate = selectedCount > 0 && selectedCount < loadedIds.length;
    loadMoreButton.hidden = !deletedProjectsViewState.nextCursor;
    loadMoreButton.disabled = deletedProjectsViewState.loading || deletedProjectsViewState.deleting;
    loadMoreButton.innerHTML = deletedProjectsViewState.loading
        ? '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang tải'
        : '<i class="fa-solid fa-chevron-down" aria-hidden="true"></i> Tải thêm';
    permanentDeleteButton.hidden = !canPermanentlyDeleteProjects();
    permanentDeleteButton.disabled = selectedCount < 1 || deletedProjectsViewState.deleting;
    permanentDeleteButton.innerHTML = deletedProjectsViewState.deleting
        ? '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang xóa'
        : `<i class="fa-solid fa-trash-can" aria-hidden="true"></i> Xóa vĩnh viễn${selectedCount ? ` (${selectedCount})` : ''}`;
}

function toggleDeletedProjectSelection(projectId, checked) {
    const normalizedProjectId = String(projectId || '');
    if (!normalizedProjectId || deletedProjectsViewState.deleting) return;
    if (checked) {
        if (
            !deletedProjectsViewState.selectedIds.has(normalizedProjectId)
            && deletedProjectsViewState.selectedIds.size >= MAX_PERMANENT_DELETE_SELECTION
        ) {
            showProjectWorkflowToast(
                `Mỗi lần chỉ được chọn tối đa ${MAX_PERMANENT_DELETE_SELECTION} dự án.`,
                'warning'
            );
        } else {
            deletedProjectsViewState.selectedIds.add(normalizedProjectId);
        }
    } else {
        deletedProjectsViewState.selectedIds.delete(normalizedProjectId);
    }
    renderDeletedProjectsModal();
}

function toggleAllDeletedProjects(checked) {
    if (deletedProjectsViewState.deleting) return;
    let reachedLimit = false;
    deletedProjectsViewState.projects.forEach(project => {
        const projectId = String(project?.projectId || '');
        if (!projectId) return;
        if (!checked) {
            deletedProjectsViewState.selectedIds.delete(projectId);
            return;
        }
        if (deletedProjectsViewState.selectedIds.size >= MAX_PERMANENT_DELETE_SELECTION) {
            reachedLimit = !deletedProjectsViewState.selectedIds.has(projectId) || reachedLimit;
            return;
        }
        deletedProjectsViewState.selectedIds.add(projectId);
    });
    if (reachedLimit) {
        showProjectWorkflowToast(
            `Mỗi lần chỉ được chọn tối đa ${MAX_PERMANENT_DELETE_SELECTION} dự án.`,
            'warning'
        );
    }
    renderDeletedProjectsModal();
}

async function loadDeletedProjectsPage({ append = false } = {}) {
    if (deletedProjectsViewState.loading) return;
    const listDeletedProjects = window.dLegalCloudStore?.listDeletedProjects;
    if (typeof listDeletedProjects !== 'function') {
        deletedProjectsViewState.error = 'Chức năng tra cứu dự án đã xóa chưa sẵn sàng.';
        renderDeletedProjectsModal();
        return;
    }
    const cursor = append ? deletedProjectsViewState.nextCursor : null;
    const requestToken = ++deletedProjectsViewState.requestToken;
    deletedProjectsViewState.loading = true;
    deletedProjectsViewState.error = '';
    if (!append) {
        deletedProjectsViewState.projects = [];
        deletedProjectsViewState.selectedIds.clear();
        deletedProjectsViewState.nextCursor = null;
    }
    renderDeletedProjectsModal();
    try {
        const result = await listDeletedProjects({
            pageSize: 25,
            ...(cursor ? { cursor } : {})
        });
        if (requestToken !== deletedProjectsViewState.requestToken) return;
        const received = Array.isArray(result?.projects) ? result.projects : [];
        const combined = append ? [...deletedProjectsViewState.projects, ...received] : received;
        const unique = new Map(combined
            .filter(project => project && (project.id || project.projectId))
            .map(project => [String(project.id || project.projectId), project]));
        deletedProjectsViewState.projects = [...unique.values()];
        deletedProjectsViewState.nextCursor = result?.nextCursor ? String(result.nextCursor) : null;
    } catch (error) {
        if (requestToken !== deletedProjectsViewState.requestToken) return;
        deletedProjectsViewState.error = error?.message || 'Không thể tải lịch sử dự án đã xóa.';
    } finally {
        if (requestToken === deletedProjectsViewState.requestToken) {
            deletedProjectsViewState.loading = false;
            renderDeletedProjectsModal();
        }
    }
}

function openDeletedProjectsModal() {
    if (!canPermanentlyDeleteProjects()) return;
    const modal = document.getElementById('deletedProjectsModal');
    if (!modal) return;
    deletedProjectsViewState.returnFocus = document.activeElement;
    deletedProjectsViewState.requestToken += 1;
    deletedProjectsViewState.projects = [];
    deletedProjectsViewState.selectedIds.clear();
    deletedProjectsViewState.nextCursor = null;
    deletedProjectsViewState.loading = false;
    deletedProjectsViewState.deleting = false;
    deletedProjectsViewState.error = '';
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('deleted-projects-modal-open');
    if (!modal.dataset.keyboardBound) {
        modal.addEventListener('keydown', event => {
            if (event.key === 'Escape') closeDeletedProjectsModal();
        });
        modal.dataset.keyboardBound = 'true';
    }
    renderDeletedProjectsModal();
    modal.querySelector('.deleted-projects-dialog')?.focus({ preventScroll: true });
    loadDeletedProjectsPage();
}

function closeDeletedProjectsModal() {
    const modal = document.getElementById('deletedProjectsModal');
    if (!modal || modal.hidden || deletedProjectsViewState.deleting) return;
    closePermanentDeleteProjectsConfirm({ restoreFocus: false });
    deletedProjectsViewState.requestToken += 1;
    deletedProjectsViewState.loading = false;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('deleted-projects-modal-open');
    if (deletedProjectsViewState.returnFocus?.isConnected) {
        deletedProjectsViewState.returnFocus.focus({ preventScroll: true });
    }
    deletedProjectsViewState.returnFocus = null;
}

function getSelectedDeletedProjects() {
    return deletedProjectsViewState.projects.filter(project => (
        deletedProjectsViewState.selectedIds.has(String(project?.projectId || ''))
    ));
}

function isPermanentDeleteRecentAuthError(error) {
    const code = String(error?.code || '').toLowerCase();
    const message = String(error?.details?.message || error?.message || '').toLocaleLowerCase('vi');
    return (code === 'api/failed-precondition' || code === 'failed-precondition')
        && (message.includes('xác thực lại') || message.includes('recent'));
}

async function reauthenticateAndRetryPermanentDelete() {
    const passwordInput = document.getElementById('permanentDeletePasswordInput');
    const reauthButton = document.getElementById('permanentDeleteReauthButton');
    const errorElement = document.getElementById('permanentDeleteProjectsError');
    const reauthPanel = document.getElementById('permanentDeleteReauthPanel');
    const password = String(passwordInput?.value || '');
    if (!password) {
        if (errorElement) errorElement.textContent = 'Vui lòng nhập mật khẩu để xác thực lại.';
        passwordInput?.focus();
        return;
    }
    const client = window.DLegalAuthClient;
    if (typeof client?.reauthenticateWithPassword !== 'function') {
        if (errorElement) errorElement.textContent = 'Dịch vụ xác thực chưa sẵn sàng.';
        return;
    }
    if (reauthButton) {
        reauthButton.disabled = true;
        reauthButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang xác thực…';
    }
    if (errorElement) errorElement.textContent = '';
    try {
        await client.reauthenticateWithPassword(password);
        if (reauthPanel) reauthPanel.hidden = true;
        if (passwordInput) passwordInput.value = '';
        if (reauthButton) {
            reauthButton.disabled = false;
            reauthButton.innerHTML = 'Xác thực';
        }
        await confirmPermanentDeleteProjects();
    } catch (error) {
        if (reauthButton) {
            reauthButton.disabled = false;
            reauthButton.innerHTML = 'Xác thực';
        }
        if (errorElement) {
            errorElement.textContent = error?.message || 'Mật khẩu không chính xác. Vui lòng thử lại.';
        }
        passwordInput?.focus();
    }
}

function openPermanentDeleteProjectsConfirm() {
    if (!canPermanentlyDeleteProjects() || deletedProjectsViewState.deleting) return;
    const selectedProjects = getSelectedDeletedProjects();
    if (!selectedProjects.length) return;
    const modal = document.getElementById('permanentDeleteProjectsModal');
    const summary = document.getElementById('permanentDeleteProjectsSummary');
    const input = document.getElementById('permanentDeleteProjectsInput');
    const errorElement = document.getElementById('permanentDeleteProjectsError');
    const confirmButton = document.getElementById('permanentDeleteProjectsConfirmButton');
    const reauthPanel = document.getElementById('permanentDeleteReauthPanel');
    const passwordInput = document.getElementById('permanentDeletePasswordInput');
    if (!modal || !summary || !input || !errorElement || !confirmButton) return;
    deletedProjectsViewState.confirmReturnFocus = document.activeElement;
    summary.innerHTML = `
        <strong>${selectedProjects.length} dự án sẽ bị xóa vĩnh viễn</strong>
        <span>${selectedProjects.map(project => escapeHtml(project.code || project.name || project.projectId)).join(' · ')}</span>
    `;
    input.value = '';
    input.disabled = false;
    errorElement.textContent = '';
    confirmButton.disabled = true;
    confirmButton.innerHTML = '<i class="fa-solid fa-trash-can" aria-hidden="true"></i> Xóa vĩnh viễn';
    if (reauthPanel) reauthPanel.hidden = true;
    if (passwordInput) passwordInput.value = '';
    modal.hidden = false;
    modal.setAttribute('aria-hidden', 'false');
    if (!modal.dataset.keyboardBound) {
        modal.addEventListener('keydown', event => {
            if (event.key === 'Escape') closePermanentDeleteProjectsConfirm();
        });
        modal.dataset.keyboardBound = 'true';
    }
    modal.querySelector('.permanent-delete-projects-dialog')?.focus({ preventScroll: true });
    window.setTimeout(() => input.focus({ preventScroll: true }), 0);
}

function closePermanentDeleteProjectsConfirm({ restoreFocus = true } = {}) {
    if (deletedProjectsViewState.deleting) return;
    const modal = document.getElementById('permanentDeleteProjectsModal');
    if (!modal || modal.hidden) return;
    modal.hidden = true;
    modal.setAttribute('aria-hidden', 'true');
    const reauthPanel = document.getElementById('permanentDeleteReauthPanel');
    const passwordInput = document.getElementById('permanentDeletePasswordInput');
    if (reauthPanel) reauthPanel.hidden = true;
    if (passwordInput) passwordInput.value = '';
    if (restoreFocus && deletedProjectsViewState.confirmReturnFocus?.isConnected) {
        deletedProjectsViewState.confirmReturnFocus.focus({ preventScroll: true });
    }
    deletedProjectsViewState.confirmReturnFocus = null;
}

function handlePermanentDeleteConfirmationInput(value) {
    const confirmButton = document.getElementById('permanentDeleteProjectsConfirmButton');
    if (!confirmButton) return;
    confirmButton.disabled = deletedProjectsViewState.deleting
        || String(value || '').trim().normalize('NFC') !== 'XÓA VĨNH VIỄN';
}

async function confirmPermanentDeleteProjects() {
    if (!canPermanentlyDeleteProjects() || deletedProjectsViewState.deleting) return;
    const selectedProjects = getSelectedDeletedProjects();
    const input = document.getElementById('permanentDeleteProjectsInput');
    const errorElement = document.getElementById('permanentDeleteProjectsError');
    const confirmButton = document.getElementById('permanentDeleteProjectsConfirmButton');
    const permanentlyDelete = window.dLegalCloudStore?.permanentlyDeleteProjects;
    if (!selectedProjects.length || !input || !errorElement || !confirmButton) return;
    if (String(input.value || '').trim().normalize('NFC') !== 'XÓA VĨNH VIỄN') return;
    if (typeof permanentlyDelete !== 'function') {
        errorElement.textContent = 'Chức năng xóa vĩnh viễn chưa sẵn sàng.';
        return;
    }
    const projectIds = selectedProjects.map(project => String(project.projectId));
    deletedProjectsViewState.deleting = true;
    errorElement.textContent = '';
    input.disabled = true;
    confirmButton.disabled = true;
    confirmButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang xóa';
    renderDeletedProjectsModal();
    try {
        const result = await permanentlyDelete({
            projectIds,
            confirmation: 'XÓA VĨNH VIỄN'
        });
        const deletedIds = new Set(Array.isArray(result?.projectIds) ? result.projectIds.map(String) : projectIds);
        deletedProjectsViewState.projects = deletedProjectsViewState.projects.filter(project => (
            !deletedIds.has(String(project?.projectId || ''))
        ));
        deletedIds.forEach(projectId => deletedProjectsViewState.selectedIds.delete(projectId));
        deletedProjectsViewState.deleting = false;
        closePermanentDeleteProjectsConfirm({ restoreFocus: false });
        renderDeletedProjectsModal();
        showProjectWorkflowToast(`Đã xóa vĩnh viễn ${deletedIds.size} dự án và dữ liệu liên quan.`, 'success');
    } catch (error) {
        deletedProjectsViewState.deleting = false;
        input.disabled = false;
        confirmButton.innerHTML = '<i class="fa-solid fa-trash-can" aria-hidden="true"></i> Xóa vĩnh viễn';
        if (isPermanentDeleteRecentAuthError(error)) {
            const reauthPanel = document.getElementById('permanentDeleteReauthPanel');
            if (reauthPanel) {
                reauthPanel.hidden = false;
                const passwordInput = document.getElementById('permanentDeletePasswordInput');
                if (passwordInput) {
                    passwordInput.value = '';
                    window.setTimeout(() => passwordInput.focus({ preventScroll: true }), 50);
                }
            }
            errorElement.textContent = 'Phiên xác thực cho thao tác quản trị đã hết hạn (trên 10 phút). Vui lòng nhập mật khẩu tài khoản để tiếp tục.';
        } else {
            errorElement.textContent = error?.message || 'Không thể xóa vĩnh viễn dự án.';
        }
        handlePermanentDeleteConfirmationInput(input.value);
        renderDeletedProjectsModal();
        if (!isPermanentDeleteRecentAuthError(error)) {
            input.focus({ preventScroll: true });
        }
    }
}

function purgeDeletedProjectsViewState() {
    deletedProjectsViewState.requestToken += 1;
    deletedProjectsViewState.projects = [];
    deletedProjectsViewState.selectedIds.clear();
    deletedProjectsViewState.nextCursor = null;
    deletedProjectsViewState.loading = false;
    deletedProjectsViewState.deleting = false;
    deletedProjectsViewState.error = '';
    deletedProjectsViewState.returnFocus = null;
    deletedProjectsViewState.confirmReturnFocus = null;
    document.getElementById('deletedProjectsList')?.replaceChildren();
    const stateElement = document.getElementById('deletedProjectsState');
    if (stateElement) {
        stateElement.textContent = '';
        stateElement.classList.remove('is-error');
    }
    const countElement = document.getElementById('deletedProjectsCount');
    if (countElement) countElement.textContent = '0 dự án đã tải';
    const loadMoreButton = document.getElementById('deletedProjectsLoadMore');
    if (loadMoreButton) {
        loadMoreButton.hidden = true;
        loadMoreButton.disabled = true;
    }
    const selectAllInput = document.getElementById('deletedProjectsSelectAll');
    if (selectAllInput) {
        selectAllInput.checked = false;
        selectAllInput.indeterminate = false;
        selectAllInput.disabled = true;
    }
    const permanentDeleteButton = document.getElementById('deletedProjectsPermanentDelete');
    if (permanentDeleteButton) {
        permanentDeleteButton.hidden = true;
        permanentDeleteButton.disabled = true;
    }
    const confirmModal = document.getElementById('permanentDeleteProjectsModal');
    if (confirmModal) {
        confirmModal.hidden = true;
        confirmModal.setAttribute('aria-hidden', 'true');
    }
}

function loadMoreDeletedProjects() {
    if (!deletedProjectsViewState.nextCursor || deletedProjectsViewState.loading) return;
    loadDeletedProjectsPage({ append: true });
}

function openProjectActions(projId) {
    if (!canDeleteTrackedProject(projId)) {
        showProjectWorkflowToast('Bạn không có quyền xóa dự án.', 'error');
        return;
    }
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
                <i class="fa-solid fa-xmark" aria-hidden="true"></i>
            </button>
            <div class="project-delete-icon"><i class="fa-solid fa-shield-halved" aria-hidden="true"></i></div>
            <h3 id="projectDeleteTitle">Xác nhận xóa khỏi danh sách</h3>
            <p>Bạn có chắc muốn xóa dự án <strong>${escapeHtml(project.name)}</strong> khỏi danh sách đang theo dõi? Hồ sơ đầu việc và file đã chốt vẫn được lưu để bảo toàn lịch sử.</p>
            <div class="project-delete-error" role="alert" hidden></div>
            <div class="project-delete-actions">
                <button type="button" class="project-delete-cancel" onclick="closeProjectDeleteConfirm()">Hủy</button>
                <button type="button" class="project-delete-submit" onclick="confirmProjectDelete(${getInlineJavaScriptLiteral(project.id)})">
                    <i class="fa-regular fa-trash-can" aria-hidden="true"></i> Xóa khỏi danh sách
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
        if (event.key === 'Escape' && modal.querySelector('.project-delete-dialog')?.getAttribute('aria-busy') !== 'true') {
            closeProjectDeleteConfirm();
        }
    });
}

async function confirmProjectDelete(projId) {
    const project = projects.find(item => item.id === projId);
    if (!project) return;
    const modal = document.getElementById('projectDeleteConfirmModal');
    const dialog = modal?.querySelector('.project-delete-dialog');
    const submitButton = modal?.querySelector('.project-delete-submit');
    const errorElement = modal?.querySelector('.project-delete-error');
    const controls = modal?.querySelectorAll('button') || [];
    if (!modal || !dialog || !submitButton || dialog.getAttribute('aria-busy') === 'true') return;
    dialog.setAttribute('aria-busy', 'true');
    controls.forEach(button => { button.disabled = true; });
    if (errorElement) {
        errorElement.hidden = true;
        errorElement.textContent = '';
    }
    const originalHtml = submitButton.innerHTML;
    submitButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang xóa...';
    try {
        const deleted = await deleteProject(projId);
        if (!deleted) throw new Error('Không thể xóa dự án lúc này.');
        dialog.setAttribute('aria-busy', 'false');
        closeProjectDeleteConfirm();
    } catch (error) {
        dialog.setAttribute('aria-busy', 'false');
        controls.forEach(button => { button.disabled = false; });
        submitButton.innerHTML = originalHtml;
        if (errorElement) {
            errorElement.textContent = error?.message || 'Không thể xóa dự án.';
            errorElement.hidden = false;
        }
        showProjectWorkflowToast(error?.message || 'Không thể xóa dự án.', 'error');
        submitButton.focus();
    }
}

async function updateProjectArchive(projId, archived, options = {}) {
    if (!canDeleteTrackedProject(projId)) {
        showProjectWorkflowToast('Bạn không có quyền lưu trữ hoặc khôi phục dự án.', 'error');
        return false;
    }
    const project = projects.find(item => String(item.id) === String(projId));
    if (!project) return false;
    const isArchiving = archived === true;
    const actionLabel = isArchiving ? 'lưu trữ' : 'khôi phục';
    const successToastMessage = String(options?.successToastMessage || '').trim();
    const suppliedReason = String(options?.reason || '').trim();
    const reason = suppliedReason || window.prompt(
        trackerLifecycleText(
            isArchiving ? 'project.lifecycle.archivePrompt' : 'project.lifecycle.restorePrompt',
            isArchiving ? 'Nhập lý do lưu trữ dự án "{project}":' : 'Nhập lý do khôi phục dự án "{project}":',
            { project: project.name },
        ),
        isArchiving
            ? trackerLifecycleText('project.lifecycle.archiveDefaultReason', 'Dự án đã hoàn thành và chuyển sang kho lưu trữ.')
            : trackerLifecycleText('project.lifecycle.restoreDefaultReason', 'Đưa dự án trở lại danh sách đang theo dõi.'),
    );
    if (reason === null) return false;
    if (!String(reason).trim()) {
        showProjectWorkflowToast('Vui lòng nhập lý do cập nhật trạng thái dự án.', 'warning');
        return false;
    }
    const flushPendingChanges = window.flushDLegalProjectChanges;
    if (typeof flushPendingChanges === 'function') {
        const syncResult = await flushPendingChanges();
        if (!syncResult?.ok) {
            showProjectWorkflowToast(syncResult?.error?.message || 'Không thể đồng bộ dữ liệu trước khi cập nhật kho lưu trữ.', 'error');
            return false;
        }
    } else if (isCloudSaveInFlight || getProjectsFingerprint() !== lastProjectsCloudFingerprint) {
        showProjectWorkflowToast('Không thể hoàn tất đồng bộ dữ liệu trước khi cập nhật kho lưu trữ.', 'error');
        return false;
    }
    const archiveProject = window.dLegalCloudStore?.archiveProject;
    if (typeof archiveProject !== 'function') {
        showProjectWorkflowToast('Dịch vụ kho lưu trữ dự án chưa sẵn sàng.', 'error');
        return false;
    }
    try {
        const result = await archiveProject({
            projectId: String(project.id),
            archived: isArchiving,
            expectedRevision: projectsCloudRevision,
            reason: String(reason).trim(),
        });
        if (!result?.ok) throw new Error(result?.error?.message || result?.message || `Backend chưa xác nhận ${actionLabel} dự án.`);
        const updated = result.project && typeof result.project === 'object'
            ? result.project
            : { ...project, lifecycleStatus: isArchiving ? 'archived' : 'active', archived: isArchiving };
        projects = projects.map(item => String(item.id) === String(project.id) ? updated : item);
        if (Number.isInteger(result.revision)) projectsCloudRevision = result.revision;
        lastProjectsCloudFingerprint = getProjectsFingerprint();
        if (projectWorkflowState.drawer.projectId === String(project.id)) {
            projectWorkflowState.drawer.draftDirty = false;
            closeProjectWorkItemDrawer({ force: true, restoreFocus: false });
        }
        currentActiveProjectId = null;
        currentActiveStepId = null;
        trackerDashboardScope = isArchiving ? 'completed' : 'portfolio';
        localStorage.setItem('tracker_dashboard_scope', trackerDashboardScope);
        window.DLegalUiState?.replaceUiState?.({ scope: trackerDashboardScope, tab: 'tracker' });
        showProjectDashboard({ skipDraftGuard: true });
        showProjectWorkflowToast(successToastMessage || `Đã ${actionLabel} dự án ${project.name}.`, 'success');
        return true;
    } catch (error) {
        showProjectWorkflowToast(error?.message || `Không thể ${actionLabel} dự án.`, 'error');
        return false;
    }
}

function toggleTrackerDashboardSubNav(event) {
    if (event) event.stopPropagation();
    const group = document.getElementById('trackerDashboardGroup');
    if (!group) return;
    group.classList.toggle('expanded');
}

function onTrackerDashboardClick(event) {
    showProjectDashboard();
}

function getProjectIconBgClass(project) {
    const level = String(project?.constructionLevel || project?.scale || '').toLowerCase();
    if (level.includes('i') || level.includes('a')) return 'icon-purple';
    if (level.includes('iii')) return 'icon-orange';
    if (level.includes('iv')) return 'icon-gold';
    if (level.includes('v')) return 'icon-green';
    return 'icon-blue';
}

function getProjectLogoUrl(proj) {
    if (!proj) return '';
    const resolveCandidate = candidate => {
        if (!candidate) return '';
        if (typeof candidate === 'string') {
            const cleanPath = candidate.trim();
            if (!cleanPath) return '';
            return resolveProjectMediaUrl(cleanPath);
        }
        if (typeof candidate !== 'object') return '';
        for (const key of ['url', 'downloadUrl', 'src', 'dataUrl']) {
            const resolved = resolveCandidate(candidate[key]);
            if (resolved) return resolved;
        }
        return '';
    };
    for (const candidate of [proj.logo, proj.logoUrl, proj.logo_url]) {
        const resolved = resolveCandidate(candidate);
        if (resolved) return resolved;
    }
    return '';
}

function normalizeUploadedProjectImage(image) {
    if (!image || typeof image !== 'object' || Array.isArray(image)) return image;
    const descriptor = { ...image };
    const downloadUrl = typeof image.downloadUrl === 'string' ? image.downloadUrl.trim() : '';
    if (downloadUrl) {
        descriptor.url = downloadUrl;
        descriptor.src = downloadUrl;
        descriptor.downloadUrl = downloadUrl;
        delete descriptor.dataUrl;
    }
    return descriptor;
}

function applyUploadedProjectImages(projectId, { logo = null, renderings = [] } = {}) {
    const currentProject = projects.find(item => String(item.id) === String(projectId));
    if (!currentProject) return null;
    if (logo) {
        const persistentLogo = normalizeUploadedProjectImage(logo);
        currentProject.logo = persistentLogo;
        currentProject.logoUrl = resolveProjectMediaUrl(persistentLogo) || currentProject.logoUrl || '';
    }
    if (Array.isArray(renderings) && renderings.length) {
        const persistentRenderings = renderings.map(normalizeUploadedProjectImage);
        currentProject.renderings = [
            ...(Array.isArray(currentProject.renderings) ? currentProject.renderings : []),
            ...persistentRenderings
        ];
    }
    return currentProject;
}

function renderTrackerProjectsSubNav() {
    const container = document.getElementById('trackerProjectsSubNav');
    if (!container) return;

    const visibleProjects = getTrackerLifecycleProjects(projects);
    if (!Array.isArray(visibleProjects) || visibleProjects.length === 0) {
        container.innerHTML = '<div class="tracker-side-proj-empty">Chưa có dự án nào</div>';
        return;
    }

    const detailView = document.getElementById('trackerProjectDetailView');
    const isDetailActive = Boolean(detailView && detailView.classList.contains('active'));
    const activeId = String(currentActiveProjectId || '');

    container.innerHTML = visibleProjects.map(proj => {
        const isSelected = isDetailActive && String(proj.id) === activeId;
        const codeText = proj.code || `DA-${String(proj.id).padStart(4, '0')}`;
        const shortNameText = proj.shortName || '';
        const codeLabel = escapeHtml(shortNameText ? `${codeText}_${shortNameText}` : (codeText || proj.name || 'Dự án'));
        const fullName = escapeHtml(proj.name || proj.code || 'Dự án');
        const procSummary = getProjectProcedureSummary(proj);
        const totalItems = procSummary.total || 0;
        const initials = getProjectAssigneeInitials(proj.shortName || proj.name || proj.code || 'DA');
        const iconBgClass = getProjectIconBgClass(proj);
        const logoUrl = getProjectLogoUrl(proj);
        const logoStoragePath = getProjectMediaStoragePath(proj.logo) || getProjectMediaStoragePath(proj.logoUrl) || getProjectMediaStoragePath(proj.logo_url);

        return `
            <div class="tracker-side-proj-item ${isSelected ? 'is-active' : ''}"
                 onclick="selectProject(${getInlineJavaScriptLiteral(proj.id)})"
                 title="${fullName} (${codeLabel})" role="button" tabindex="0">
                <div class="tracker-side-proj-icon ${iconBgClass}">
                    ${logoUrl ? `<img src="${escapeHtml(logoUrl)}" alt="Logo" onerror="this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='inline-flex';"><span style="display:none;">${escapeHtml(initials)}</span>` : logoStoragePath ? `<span data-logo-storage-path="${escapeHtml(logoStoragePath)}">${escapeHtml(initials)}</span>` : `<span>${escapeHtml(initials)}</span>`}
                </div>
                <div class="tracker-side-proj-info">
                    <span class="tracker-side-proj-title">${codeLabel}</span>
                    ${totalItems ? `<span class="tracker-side-proj-count">(${totalItems})</span>` : ''}
                </div>
            </div>
        `;
    }).join('');
    hydrateProjectLogoImages(container);
}

const TRACKER_COMPLETED_RESULT_COLUMNS = Object.freeze([
    { type: 'procedure', stepId: 1, title: 'Giấy tờ pháp lý của Chủ đầu tư' },
    { type: 'procedure', stepId: 2, title: 'Quy hoạch dự án 1/500' },
    { type: 'procedure', stepId: 3, title: 'Đấu nối hạ tầng kỹ thuật' },
    { type: 'procedure', stepId: 4, title: 'Môi trường' },
    { type: 'procedure', stepId: 5, title: 'Thẩm định BCNCKT và phê duyệt dự án' },
    { type: 'procedure', stepId: 6, title: 'Thẩm định thiết kế sau phê duyệt dự án' },
    { type: 'procedure', stepId: 7, title: 'Thẩm định thiết kế hệ thống PCCC' },
    { type: 'procedure', stepId: 8, title: 'Giấy phép xây dựng / Thông báo khởi công' },
    ...PROJECT_ACCEPTANCE_RESULT_ITEMS.map(item => ({ type: 'acceptance', itemId: item.id, title: item.title }))
]);

function getTrackerCompletedResultColumns() {
    return [
        { type: 'procedure', stepId: 1, title: projectWorkflowStaticText('Giấy tờ pháp lý của Chủ đầu tư') },
        { type: 'procedure', stepId: 2, title: projectWorkflowStaticText('Quy hoạch dự án 1/500') },
        { type: 'procedure', stepId: 3, title: projectWorkflowStaticText('Đấu nối hạ tầng kỹ thuật') },
        { type: 'procedure', stepId: 4, title: projectWorkflowStaticText('Môi trường') },
        { type: 'procedure', stepId: 5, title: projectWorkflowStaticText('Thẩm định BCNCKT và phê duyệt dự án') },
        { type: 'procedure', stepId: 6, title: projectWorkflowStaticText('Thẩm định thiết kế sau phê duyệt dự án') },
        { type: 'procedure', stepId: 7, title: projectWorkflowStaticText('Thẩm định thiết kế hệ thống PCCC') },
        { type: 'procedure', stepId: 8, title: projectWorkflowStaticText('Giấy phép xây dựng / Thông báo khởi công') },
        ...PROJECT_ACCEPTANCE_RESULT_ITEMS.map(item => ({
            type: 'acceptance',
            itemId: item.id,
            title: projectWorkflowText(`projectWorkflow.result.${item.id}`, projectWorkflowStaticText(item.title))
        }))
    ];
}

let trackerCompletedProjectFilter = '';

function getTrackerCompletedProjectFilterText(project) {
    return normalizeIndustrialZoneSearch([
        project?.code,
        project?.shortName,
        project?.name,
        project?.investor,
        project?.address,
        getProjectProvince(project),
        project?.industrialPark,
        project?.scaleDescription
    ].filter(Boolean).join(' '));
}

let trackerCompletedFilterTimer = null;
function handleTrackerCompletedProjectFilter(value, event = null) {
    if (event && event.isComposing) return;
    const applyFilter = () => {
        trackerCompletedProjectFilter = normalizeIndustrialZoneSearch(value);
        renderTrackerCompletedWorkspace(getTrackerLifecycleProjects(projects));
    };
    if (event && (event.type === 'input' || event.type === 'keyup')) {
        clearTimeout(trackerCompletedFilterTimer);
        trackerCompletedFilterTimer = setTimeout(applyFilter, 150);
    } else {
        clearTimeout(trackerCompletedFilterTimer);
        applyFilter();
    }
}

function getTrackerCompletedResultRow(project, column) {
    const state = getProjectResultPortfolioState(project.id);
    if (state.status !== 'ready') return { state, row: null, itemId: '' };
    const rows = getProjectResultPortfolioRows(project, state.documents, state.acceptanceResults);
    if (column.type === 'acceptance') {
        return {
            state,
            itemId: column.itemId,
            row: rows.find(row => row.type === 'acceptance' && row.resultItemId === column.itemId) || null
        };
    }
    const iterationId = getStepActiveIteration(project, column.stepId);
    const itemId = getProjectProcedureResultItemId(column.stepId, iterationId);
    return {
        state,
        itemId,
        row: rows.find(row => row.type === 'procedure'
            && Number(row.group?.stepId) === column.stepId
            && String(row.group?.iterationId) === String(iterationId)) || null
    };
}

function renderTrackerCompletedResultCell(project, column) {
    const state = getProjectResultPortfolioState(project.id);
    if (state.status === 'loading' || state.status === 'idle') {
        return `<span class="tracker-completed-cell-state" role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> ${escapeHtml(projectWorkflowStaticText('Đang tải'))}</span>`;
    }
    if (state.status === 'error') {
        return `<button type="button" class="tracker-completed-cell-state is-error" onclick="retryTrackerCompletedProjectResults(${getInlineJavaScriptLiteral(project.id)})"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.action.retry', projectWorkflowStaticText('Thử lại')))}</button>`;
    }
    const emptyNoteHtml = `<span class="project-result-empty-note"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.result.noResult', projectWorkflowStaticText('Chưa có kết quả')))}</strong><small>${escapeHtml(projectWorkflowText('projectWorkflow.result.addSharePointOrUpload', projectWorkflowStaticText('Thêm Link SharePoint hoặc tải tệp.')))}</small></span>`;
    const rows = getProjectResultPortfolioRows(project, state.documents, state.acceptanceResults);
    if (column.type === 'acceptance') {
        const row = rows.find(r => r.type === 'acceptance' && r.resultItemId === column.itemId) || null;
        const entry = row?.group?.result || null;
        const resultContent = entry
            ? `<div class="tracker-completed-iteration-entry">${renderTrackerCompletedEmbedLink(entry.document, column.itemId, project.id) || `<span class="tracker-completed-embed-label"><span>${escapeHtml(column.title)}</span></span>`}</div>`
            : emptyNoteHtml;
        return `<div class="tracker-completed-result-cell">${resultContent}${canManageProjectResults(project.id) ? `<button type="button" class="btn-icon tracker-completed-result-action" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateResult', `Cập nhật ${column.title}`))} - ${escapeHtml(project.name || project.code || projectWorkflowStaticText('dự án'))}" title="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateResult', projectWorkflowStaticText('Cập nhật kết quả')))}" onclick="openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(project.id)}, ${getInlineJavaScriptLiteral(column.itemId)})"><i class="fa-solid ${entry ? 'fa-pen' : 'fa-plus'}" aria-hidden="true"></i></button>` : ''}</div>`;
    }

    const procedureRows = rows.filter(r => r.type === 'procedure' && Number(r.group?.stepId) === column.stepId && !r.group?.isArchivedIteration);
    const entriesWithResult = procedureRows.flatMap(row => getProjectResultGroupEntries(row.group).map(entry => ({
        row,
        entry,
        source: entry?.source || row.source
    })));

    if (entriesWithResult.length > 0) {
        const resultLinks = entriesWithResult.map(({ row, entry, source }) => {
            const doc = entry.document || {};
            const resultLabel = doc.workItemTitle || doc.workItemName || source?.record?.title || '';
            const firstLink = renderTrackerCompletedEmbedLink(doc, row.resultItemId, project.id, source, row.group?.iterationId, Boolean(row.group?.isArchivedIteration), row.group?.iterationLabel, resultLabel);
            return `<div class="tracker-completed-iteration-entry">${firstLink}</div>`;
        }).join('');
        const resultContent = `<div class="project-result-links-grid">${resultLinks}</div>`;
        const activeItemId = getProjectProcedureResultItemId(
            column.stepId,
            getStepActiveIteration(project, column.stepId) || 'initial'
        );
        return `<div class="tracker-completed-result-cell">${resultContent}${canManageProjectResults(project.id) ? `<button type="button" class="btn-icon tracker-completed-result-action" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateResult', `Cập nhật ${column.title}`))} - ${escapeHtml(project.name || project.code || projectWorkflowStaticText('dự án'))}" title="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateResult', projectWorkflowStaticText('Cập nhật kết quả')))}" onclick="openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(project.id)}, ${getInlineJavaScriptLiteral(activeItemId)})"><i class="fa-solid fa-pen" aria-hidden="true"></i></button>` : ''}</div>`;
    }

    const activeIter = getStepActiveIteration(project, column.stepId) || 'initial';
    const fallbackItemId = getProjectProcedureResultItemId(column.stepId, activeIter);
    return `<div class="tracker-completed-result-cell">${emptyNoteHtml}${canManageProjectResults(project.id) ? `<button type="button" class="btn-icon tracker-completed-result-action" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateResult', `Cập nhật ${column.title}`))} - ${escapeHtml(project.name || project.code || projectWorkflowStaticText('dự án'))}" title="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateResult', projectWorkflowStaticText('Cập nhật kết quả')))}" onclick="openProjectAcceptanceResultDialog(${getInlineJavaScriptLiteral(project.id)}, ${getInlineJavaScriptLiteral(fallbackItemId)})"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>` : ''}</div>`;
}


function ensureTrackerCompletedProjectResults(project) {
    const state = getProjectResultPortfolioState(project.id);
    const sourceSignature = getProjectResultPortfolioSourceSignature(project);
    if (
        state.status === 'loading' ||
        ((state.status === 'ready' || state.status === 'error') && state.sourceSignature === sourceSignature)
    ) {
        return;
    }
    const loadDocuments = window.dLegalCloudStore?.loadProjectResultDocuments;
    if (typeof loadDocuments !== 'function') {
        state.status = 'error';
        state.error = 'Chức năng tải kết quả chưa sẵn sàng.';
        return;
    }
    state.status = 'loading';
    state.error = '';
    state.sourceSignature = sourceSignature;
    const requestToken = Number(state.requestToken || 0) + 1;
    state.requestToken = requestToken;
    Promise.all([
        isProjectArchived(project)
            ? Promise.resolve([])
            : Promise.resolve().then(() => loadDocuments(String(project.id))),
        refreshProjectAcceptanceResults(project.id)
    ]).then(([documents, acceptanceResults]) => {
        const current = getProjectResultPortfolioState(project.id);
        if (current.requestToken !== requestToken || current.sourceSignature !== sourceSignature) return;
        current.status = 'ready';
        current.documents = Array.isArray(documents) ? documents : [];
        current.acceptanceResults = Array.isArray(acceptanceResults) ? acceptanceResults : (current.acceptanceResults || []);
        current.error = '';
        if (typeof trackerDashboardScope !== 'undefined' && trackerDashboardScope === 'completed') {
            renderTrackerCompletedWorkspace(getTrackerLifecycleProjects(projects));
        }
    }).catch(error => {
        const current = getProjectResultPortfolioState(project.id);
        if (current.requestToken !== requestToken) return;
        current.status = 'error';
        current.error = error?.message || 'Không thể tải kết quả thủ tục.';
        if (typeof trackerDashboardScope !== 'undefined' && trackerDashboardScope === 'completed') {
            renderTrackerCompletedWorkspace(getTrackerLifecycleProjects(projects));
        }
    });
}

function retryTrackerCompletedProjectResults(projectId) {
    const project = getProjectById(projectId);
    if (!project || !isProjectArchived(project)) return;
    const state = getProjectResultPortfolioState(project.id);
    state.status = 'idle';
    state.error = '';
    state.sourceSignature = '';
    ensureTrackerCompletedProjectResults(project);
    renderTrackerCompletedWorkspace(getTrackerLifecycleProjects(projects));
}

function renderTrackerCompletedWorkspace(scopedProjects = getTrackerLifecycleProjects(projects)) {
    const host = document.getElementById('trackerCompletedProjectMatrix');
    if (!host) return;
    const addButton = document.getElementById('trackerCompletedAddProjectButton');
    if (addButton) {
        addButton.hidden = !(
            typeof canCreateProjectWorkspace === 'function'
            && canCreateProjectWorkspace()
            && canDeleteTrackedProject()
        );
    }
    const archivedProjects = (Array.isArray(scopedProjects) ? scopedProjects : []).filter(isProjectArchived);
    archivedProjects.forEach(ensureTrackerCompletedProjectResults);
    const visibleProjects = trackerCompletedProjectFilter
        ? archivedProjects.filter(project => getTrackerCompletedProjectFilterText(project).includes(trackerCompletedProjectFilter))
        : archivedProjects;
    const completedColumns = getTrackerCompletedResultColumns();
    const emptyTitle = archivedProjects.length
        ? trackerLifecycleText('tracker.completed.emptyFilterTitle', 'Không tìm thấy dự án phù hợp.')
        : trackerLifecycleText('project.lifecycle.empty', 'Chưa có dự án nào trong kho lưu trữ.');
    const emptyHint = archivedProjects.length
        ? trackerLifecycleText('tracker.completed.emptyFilterHint', 'Thử từ khóa khác theo mã, tên, chủ đầu tư hoặc địa điểm.')
        : trackerLifecycleText('tracker.completed.emptyInitialHint', 'Nhấn “Thêm dự án” để tạo hàng đầu tiên.');
    const codeHeader = trackerLifecycleText('tracker.completed.codeHeader', 'Mã<br>dự án');
    const projectHeader = trackerLifecycleText('tracker.completed.projectHeader', 'Dự án');
    const unnamedProject = trackerLifecycleText('tracker.completed.unnamedProject', 'Dự án chưa đặt tên');
    const noOwner = trackerLifecycleText('tracker.completed.noOwner', 'Chưa cập nhật Chủ đầu tư');
    const viewDetailTitle = trackerLifecycleText('tracker.completed.viewDetailTitle', 'Xem đầy đủ thông tin dự án');
    const toggleAria = trackerLifecycleText('tracker.completed.toggleAria', 'Mở rộng hoặc thu gọn chi tiết dự án');
    const expandDetail = trackerLifecycleText('tracker.completed.expandDetail', 'Mở rộng chi tiết');

    host.innerHTML = `<table class="tracker-chart-progress-table tracker-completed-result-matrix"><colgroup class="tracker-completed-column-layout"><col class="tracker-completed-code-track"><col class="tracker-completed-project-track">${completedColumns.map(() => '<col class="tracker-completed-procedure-track">').join('')}</colgroup><thead><tr><th scope="col" class="tracker-completed-code-column">${codeHeader}</th><th scope="col" class="tracker-completed-project-column">${projectHeader}</th>${completedColumns.map(column => `<th scope="col" class="tracker-completed-procedure-column"><strong title="${escapeHtml(column.title)}">${escapeHtml(column.title)}</strong></th>`).join('')}</tr></thead><tbody>${visibleProjects.length ? visibleProjects.map(project => `<tr class="tracker-completed-project-row is-collapsed" data-project-id="${escapeHtml(project.id)}"><th scope="row" class="tracker-completed-code-cell">${escapeHtml(project.code || `DA-${String(project.id).padStart(4, '0')}`)}</th><td class="tracker-completed-project-cell"><div class="tracker-completed-project-header-content"><div class="tracker-completed-project-main-info"><button type="button" class="tracker-completed-project-name-btn" onclick="openCompletedProjectDetailDrawer(${getInlineJavaScriptLiteral(project.id)})" title="${escapeHtml(viewDetailTitle)}"><strong>${escapeHtml(project.name || unnamedProject)}</strong></button><small>${escapeHtml(getProjectOwner(project) || noOwner)}</small></div><button type="button" class="tracker-completed-card-toggle" onclick="toggleTrackerCompletedCard(this, event)" aria-label="${escapeHtml(toggleAria)}" aria-expanded="false" title="${escapeHtml(expandDetail)}"><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button></div></td>${completedColumns.map(column => `<td class="tracker-completed-procedure-cell" data-label="${escapeHtml(column.title)}" title="${escapeHtml(column.title)}">${renderTrackerCompletedResultCell(project, column)}</td>`).join('')}</tr>`).join('') : `<tr><td colspan="13"><div class="tracker-completed-empty"><i class="fa-regular fa-folder-open" aria-hidden="true"></i><strong>${escapeHtml(emptyTitle)}</strong><span>${escapeHtml(emptyHint)}</span></div></td></tr>`}</tbody></table>`;
}

function toggleTrackerCompletedCard(button, event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const row = button?.closest('tr');
    if (!row) return;
    const isCollapsed = row.classList.toggle('is-collapsed');
    const expanded = !isCollapsed;
    const expandText = window.DLegalI18n?.t?.('tracker.completed.expandDetail', {}, 'Mở rộng chi tiết') || 'Mở rộng chi tiết';
    const collapseText = window.DLegalI18n?.t?.('tracker.completed.collapseDetail', {}, 'Thu gọn chi tiết') || 'Thu gọn chi tiết';
    button.setAttribute('aria-expanded', expanded ? 'true' : 'false');
    button.setAttribute('title', expanded ? collapseText : expandText);
    button.setAttribute('aria-label', expanded ? collapseText : expandText);
}
window.toggleTrackerCompletedCard = toggleTrackerCompletedCard;

function toggleTrackerCreatePanel(trigger, event) {
    if (event) {
        event.stopPropagation();
    }
    const panel = trigger?.closest('.tracker-create-panel') || document.getElementById('trackerCreatePanel');
    if (!panel) return;
    const isCollapsed = panel.classList.toggle('is-collapsed');
    const expanded = !isCollapsed;
    const toggleBtn = panel.querySelector('.tracker-create-panel-toggle');
    if (toggleBtn) {
        toggleBtn.setAttribute('aria-expanded', expanded ? 'true' : 'false');
        toggleBtn.setAttribute('title', expanded ? 'Thu gọn khởi tạo dự án' : 'Mở rộng khởi tạo dự án');
        toggleBtn.setAttribute('aria-label', expanded ? 'Thu gọn khởi tạo dự án' : 'Mở rộng khởi tạo dự án');
    }
}
window.toggleTrackerCreatePanel = toggleTrackerCreatePanel;

const completedProjectDetailDrawerState = {
    returnFocus: null
};

function ensureCompletedProjectDetailDrawer() {
    let drawer = document.getElementById('completedProjectDetailDrawer');
    if (drawer) return drawer;
    drawer = document.createElement('div');
    drawer.id = 'completedProjectDetailDrawer';
    drawer.className = 'tracker-completed-create-drawer tracker-completed-detail-drawer';
    drawer.dataset.state = 'closed';
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML = `<button type="button" class="tracker-completed-create-drawer__backdrop" data-completed-project-detail-close aria-label="Đóng chi tiết dự án"></button><aside class="tracker-completed-create-drawer__panel" role="dialog" aria-modal="true" aria-labelledby="completedProjectDetailDrawerTitle"><header class="tracker-completed-create-drawer__head"><div><span id="completedProjectDetailDrawerKicker">Dự án đã thực hiện</span><h3 id="completedProjectDetailDrawerTitle">Chi tiết dự án</h3></div><button type="button" class="btn-icon" data-completed-project-detail-close aria-label="Đóng"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header><div class="tracker-completed-create-drawer__body" id="completedProjectDetailDrawerBody"></div></aside>`;
    drawer.addEventListener('click', event => {
        if (event.target.closest('[data-completed-project-detail-close]')) {
            closeCompletedProjectDetailDrawer();
        }
    });
    drawer.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeCompletedProjectDetailDrawer();
    });
    document.body.appendChild(drawer);
    return drawer;
}

function closeCompletedProjectDetailDrawer({ restoreFocus = true } = {}) {
    const drawer = document.getElementById('completedProjectDetailDrawer');
    if (drawer) {
        drawer.dataset.state = 'closed';
        drawer.setAttribute('aria-hidden', 'true');
        drawer.hidden = true;
    }
    document.body.classList.remove('tracker-completed-create-drawer-open');
    if (restoreFocus && completedProjectDetailDrawerState.returnFocus?.isConnected) {
        completedProjectDetailDrawerState.returnFocus.focus({ preventScroll: true });
    }
    completedProjectDetailDrawerState.returnFocus = null;
}

function setCompletedProjectEditDrawerError(message = '') {
    const errorEl = document.querySelector('[data-completed-project-edit-error]');
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.hidden = !message;
}

async function saveCompletedProjectEditDrawer(projId) {
    if (!canEditProjectInfo(projId)) {
        const project = projects.find(item => String(item.id) === String(projId));
        setCompletedProjectEditDrawerError(isProjectArchived(project)
            ? 'Hãy khôi phục dự án trước khi chỉnh sửa thông tin.'
            : 'Bạn không có quyền chỉnh sửa thông tin dự án.');
        return;
    }
    const drawer = document.getElementById('completedProjectDetailDrawer');
    const form = drawer?.querySelector('[data-completed-project-edit-form]');
    const submitButton = form?.querySelector('.project-edit-submit');
    const project = projects.find(item => String(item.id) === String(projId));
    if (!drawer || !form || !submitButton || !project || submitButton.disabled) return;

    const fields = new FormData(form);
    const syncOptions = getProjectSyncOptions(project);
    const projectSnapshot = cloneProjectEditSnapshot(project);
    const code = String(fields.get('code') || '').trim() || String(project.code || '').trim();
    const shortName = String(fields.get('shortName') || '').trim();
    const name = String(fields.get('name') || '').trim();
    const investor = String(fields.get('investor') || '').trim();
    const address = String(fields.get('address') || '').trim();
    const scaleDescription = String(fields.get('scaleDescription') || '').trim();
    const industrialPark = String(fields.get('industrialPark') || '').trim();
    const industrialZoneId = String(form.querySelector('[data-industrial-zone-input]')?.dataset.industrialZoneId || '').trim();
    const locationType = String(fields.get('locationType') || project.locationType || project.location || (industrialPark ? 'kcn' : 'outside')).trim();
    const hasApprovedUpperPlan = String(fields.get('hasApprovedUpperPlan') || project.hasApprovedUpperPlan || 'yes').trim();
    const province = String(fields.get('province') || '').trim();
    const scale = String(fields.get('scale') || 'nhom-b');
    const constructionLevel = String(fields.get('constructionLevel') || 'cap-ii');
    const legacyPermitExempt = project.isPermitExempt === true || project.permitAssessment === 'exempt_confirmed';
    const permitFields = window.DLegalProjectRequirements?.derivePermitFields?.({
        scaleDescription,
        landAreaHa: scaleDescription ? null : project.landAreaHa,
        constructionGroup: project.constructionGroup || 'industrial',
        constructionLevel,
        location: locationType,
        locationType,
        industrialPark,
        industrialZoneId,
        appraisalType: project.appraisalType,
        permitAssessment: legacyPermitExempt ? 'exempt_confirmed' : 'auto',
        isPermitExempt: legacyPermitExempt,
        hasApprovedUpperPlan,
        singleInvestor: project.singleInvestor
    });
    const permitAssessment = permitFields?.permitAssessment || 'auto';
    const isPermitExempt = permitFields?.isPermitExempt === true;
    const logoFile = form.querySelector('input[name="logo"]')?.files?.[0] || null;
    const renderingFiles = Array.from(form.querySelector('input[name="renderings"]')?.files || []);
    const flushProjectChanges = window.flushDLegalProjectChanges;

    if (!name) {
        setCompletedProjectEditDrawerError('Vui lòng nhập tên dự án.');
        form.querySelector('input[name="name"]')?.focus();
        return;
    }
    if (!province) {
        setCompletedProjectEditDrawerError('Vui lòng chọn tỉnh/thành của dự án.');
        form.querySelector('select[name="province"]')?.focus();
        return;
    }
    if (projects.some(item => String(item.id) !== String(project.id) && String(item.code || '').trim().toUpperCase() === code.toUpperCase())) {
        setCompletedProjectEditDrawerError('Mã dự án đã tồn tại. Vui lòng nhập mã khác.');
        form.querySelector('input[name="code"]')?.focus();
        return;
    }
    if (logoFile && (!['image/png', 'image/jpeg'].includes(logoFile.type) || logoFile.size <= 0 || logoFile.size > 10 * 1024 * 1024)) {
        setCompletedProjectEditDrawerError('Ảnh logo phải là PNG/JPEG và không vượt quá 10 MB.');
        return;
    }
    if (renderingFiles.some(file => !['image/png', 'image/jpeg'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024)) {
        setCompletedProjectEditDrawerError('Ảnh phối cảnh phải là PNG/JPEG và không vượt quá 10 MB mỗi ảnh.');
        return;
    }
    if (isProjectArchived(project) && (logoFile || renderingFiles.length)) {
        setCompletedProjectEditDrawerError('Khôi phục dự án trước khi thay logo hoặc ảnh phối cảnh.');
        return;
    }

    setCompletedProjectEditDrawerError('');
    const controls = drawer.querySelectorAll('button, input, select');
    controls.forEach(control => { control.disabled = true; });
    const initialHtml = submitButton.innerHTML;
    submitButton.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> Đang lưu...';
    try {
        Object.assign(project, {
            code,
            shortName,
            name,
            investor,
            address,
            scaleDescription,
            industrialPark,
            province,
            scale,
            constructionLevel,
            location: locationType,
            locationType,
            hasApprovedUpperPlan,
            permitAssessment,
            isPermitExempt,
            ...(permitFields?.profile ? {
                workflowRequirementProfile: permitFields.profile,
                workflowStepOverrides: permitFields.profile.workflowStepOverrides,
                landAreaHa: permitFields.profile.input.landAreaHa,
                constructionGroup: permitFields.profile.input.constructionGroup
            } : {})
        });
        if (industrialZoneId) project.industrialZoneId = industrialZoneId;
        else delete project.industrialZoneId;
        saveProjectsState();
        if (typeof flushProjectChanges === 'function') {
            const initialSync = await flushProjectChanges(syncOptions);
            if (initialSync && !initialSync.ok) {
                throw new Error(initialSync?.error?.message || 'Không thể đồng bộ thông tin dự án trước khi tải tệp.');
            }
        }
        await submitIndustrialZoneSuggestionIfNeeded({ industrialPark, province, industrialZoneId });

        if (logoFile || renderingFiles.length) {
            if (typeof flushProjectChanges !== 'function') {
                throw new Error('Dịch vụ đồng bộ dự án chưa sẵn sàng để lưu logo hoặc ảnh phối cảnh.');
            }
            const [newLogo, newRenderings] = await Promise.all([
                logoFile ? window.dLegalCloudStore.uploadProjectLogo(project, logoFile) : Promise.resolve(null),
                renderingFiles.length
                    ? Promise.all(renderingFiles.map(file => window.dLegalCloudStore.uploadProjectRendering(project, file)))
                    : Promise.resolve([])
            ]);
            const updatedProject = applyUploadedProjectImages(project.id, {
                logo: newLogo,
                renderings: newRenderings
            });
            if (!updatedProject) throw new Error('Không tìm thấy dự án để lưu logo hoặc ảnh phối cảnh.');
            saveProjectsState();
            const mediaSync = await flushProjectChanges(syncOptions);
            if (!mediaSync?.ok) {
                throw new Error(mediaSync?.error?.message || 'Không thể lưu liên kết logo hoặc ảnh phối cảnh vào dự án.');
            }
        }

        closeCompletedProjectDetailDrawer();
        renderTracker();
        renderTrackerCompletedWorkspace();
        showProjectWorkflowToast('Đã cập nhật thông tin dự án.', 'success');
    } catch (error) {
        let rollbackError = null;
        try {
            await rollbackProjectEditSnapshot(project, projectSnapshot, syncOptions, flushProjectChanges);
        } catch (errorDuringRollback) {
            rollbackError = errorDuringRollback;
        }
        controls.forEach(control => { control.disabled = false; });
        submitButton.innerHTML = initialHtml;
        const message = error?.message || 'Không thể lưu thông tin dự án. Vui lòng thử lại.';
        setCompletedProjectEditDrawerError(rollbackError
            ? `${message} Không thể hoàn tác thay đổi trên máy chủ; vui lòng tải lại trước khi thử lại.`
            : message);
        submitButton.focus();
    }
}

function renderCompletedProjectDetailContent(project) {
    const industrialParkPlaceholder = escapeHtml(projectWorkflowStaticText('Chọn tên chuẩn hoặc nhập mới để gửi duyệt'));
    const archived = isProjectArchived(project);
    const editable = canEditProjectInfo(project.id);
    return `
        <form class="tracker-completed-edit-form" data-completed-project-edit-form aria-labelledby="completedProjectDetailDrawerTitle">
            <div class="tracker-completed-edit-form__body">
                <p class="tracker-completed-edit-desc">${archived
                    ? (editable
                        ? 'Dự án đang lưu trữ. Owner/Admin có thể cập nhật thông tin; hãy khôi phục trước khi thay logo hoặc ảnh phối cảnh.'
                        : 'Dự án đang lưu trữ. Bạn có thể xem thông tin và kết quả thủ tục tại bảng.')
                    : 'Cập nhật thông tin nhận diện dự án. Lộ trình, đầu việc, lịch và lịch sử check-in vẫn được giữ nguyên.'}</p>
                <div class="project-edit-fields">
                    <label class="project-edit-field">
                        <span>Mã dự án</span>
                        <input type="text" name="code" value="${escapeHtml(project.code || '')}" maxlength="64" autocomplete="off">
                    </label>
                    <label class="project-edit-field">
                        <span>Tên viết tắt</span>
                        <input type="text" name="shortName" value="${escapeHtml(project.shortName || '')}" maxlength="64" autocomplete="off" placeholder="Ví dụ: Relats P02">
                    </label>
                    <label class="project-edit-field">
                        <span>Tên dự án <b aria-hidden="true">*</b></span>
                        <input type="text" name="name" value="${escapeHtml(project.name || '')}" maxlength="240" required>
                    </label>
                    <label class="project-edit-field">
                        <span>Chủ đầu tư</span>
                        <input type="text" name="investor" value="${escapeHtml(project.investor || '')}" maxlength="240">
                    </label>
                    <label class="project-edit-field">
                        <span>Địa chỉ dự án</span>
                        <input type="text" name="address" value="${escapeHtml(project.address || '')}" maxlength="240" placeholder="Địa chỉ chi tiết (xã/phường/huyện/quận…)">
                    </label>
                    <label class="project-edit-field">
                        <span>Khu công nghiệp</span>
                        <span class="industrial-zone-autocomplete" data-industrial-zone-autocomplete>
                            <input type="text" name="industrialPark" value="${escapeHtml(project.industrialPark || '')}" maxlength="240" autocomplete="off"
                                data-industrial-zone-input data-industrial-zone-id="${escapeHtml(project.industrialZoneId || '')}"
                                data-industrial-zone-name="${escapeHtml(project.industrialPark || '')}"
                                aria-autocomplete="list" aria-controls="completedProjectEditIndustrialZoneResults"
                                placeholder="${industrialParkPlaceholder}">
                            <span class="industrial-zone-menu" id="completedProjectEditIndustrialZoneResults" role="listbox" hidden></span>
                        </span>
                    </label>
                    <label class="project-edit-field">
                        <span>Vị trí dự án</span>
                        <select name="locationType">${renderProjectEditOptions([
                            ['kcn', 'Khu công nghiệp'],
                            ['ccn', 'Cụm công nghiệp'],
                            ['outside', 'Ngoài KCN/CCN']
                        ], project.locationType || (project.industrialPark ? 'kcn' : 'outside'))}</select>
                    </label>
                    <label class="project-edit-field">
                        <span>Quy hoạch cấp trên</span>
                        <select name="hasApprovedUpperPlan">${renderProjectEditOptions([
                            ['yes', 'Đã có'],
                            ['no', 'Chưa có']
                        ], project.hasApprovedUpperPlan || 'yes')}</select>
                    </label>
                    <label class="project-edit-field">
                        <span>Quy mô</span>
                        <input type="text" name="scaleDescription" value="${escapeHtml(formatSquareMetersInput(project.scaleDescription) || project.scaleDescription || '')}" maxlength="240" placeholder="Ví dụ: 15.000 m²">
                    </label>
                    <label class="project-edit-field">
                        <span>Tỉnh/thành <b aria-hidden="true">*</b></span>
                        <select name="province" required>${renderProjectEditProvinceOptions(project.province || getProjectProvince(project))}</select>
                    </label>
                    <label class="project-edit-field">
                        <span>Nhóm dự án</span>
                        <select name="scale">${renderProjectEditOptions([
                            ['nhom-a', 'Dự án Nhóm A'],
                            ['nhom-b', 'Dự án Nhóm B'],
                            ['nhom-c', 'Dự án Nhóm C']
                        ], project.scale || 'nhom-b')}</select>
                    </label>
                    <label class="project-edit-field">
                        <span>Cấp công trình</span>
                        <select name="constructionLevel">${renderProjectEditOptions([
                            ['cap-i', 'Cấp công trình I'],
                            ['cap-ii', 'Cấp công trình II'],
                            ['cap-iii', 'Cấp công trình III'],
                            ['cap-iv', 'Cấp công trình IV'],
                            ['cap-v', 'Cấp công trình V']
                        ], project.constructionLevel || 'cap-ii')}</select>
                    </label>
                    <label class="project-edit-field tracker-rendering-upload">
                        <span>Thay đổi / Bổ sung ảnh logo</span>
                        <span class="tracker-file-input-control">
                            <input type="file" name="logo" accept="image/png,image/jpeg" aria-label="Chọn ảnh logo dự án" data-project-image-file-input onchange="syncProjectImageFileInputLabel(this)">
                            <span class="tracker-file-input-surface" aria-hidden="true">
                                <span class="tracker-file-input-button">${escapeHtml(projectWorkflowText('file.choose', 'Chọn tệp'))}</span>
                                <span class="tracker-file-input-name">${escapeHtml(projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'))}</span>
                            </span>
                        </span>
                        <small>${hasProjectLogo(project) ? 'Đã có logo (tệp mới sẽ thay thế); PNG/JPEG, tối đa 10 MB.' : 'PNG/JPEG, tối đa 10 MB.'}</small>
                    </label>
                    <label class="project-edit-field tracker-rendering-upload">
                        <span>Bổ sung ảnh phối cảnh</span>
                        <span class="tracker-file-input-control">
                            <input type="file" name="renderings" accept="image/png,image/jpeg" multiple aria-label="Chọn ảnh phối cảnh dự án" data-project-image-file-input onchange="syncProjectImageFileInputLabel(this)">
                            <span class="tracker-file-input-surface" aria-hidden="true">
                                <span class="tracker-file-input-button">${escapeHtml(projectWorkflowText('file.chooseMultiple', 'Chọn các tệp'))}</span>
                                <span class="tracker-file-input-name">${escapeHtml(projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'))}</span>
                            </span>
                        </span>
                        <small>${Array.isArray(project.renderings) ? project.renderings.length : 0} ảnh đã lưu; PNG/JPEG, tối đa 10 MB mỗi ảnh.</small>
                    </label>
                </div>
                <div class="project-edit-error" data-completed-project-edit-error role="alert" hidden></div>
            </div>
            <div class="tracker-completed-detail-actions">
                <div class="tracker-completed-detail-actions__left">
                    ${canDeleteTrackedProject(project.id) ? `<button type="button" class="btn btn-outline" onclick="closeCompletedProjectDetailDrawer(); updateProjectArchive(${getInlineJavaScriptLiteral(project.id)}, false)" title="Khôi phục dự án"><i class="fa-solid fa-box-open" aria-hidden="true"></i> <span>Khôi phục dự án</span></button>` : ''}
                    ${canDeleteTrackedProject(project.id) ? `<button type="button" class="btn btn-outline tracker-danger-outline" onclick="closeCompletedProjectDetailDrawer(); openProjectActions(${getInlineJavaScriptLiteral(project.id)})" title="Xóa dự án"><i class="fa-solid fa-trash" aria-hidden="true"></i> <span>Xóa dự án</span></button>` : ''}
                </div>
                <div class="tracker-completed-detail-actions__right">
                    <button type="button" class="btn btn-outline" onclick="closeCompletedProjectDetailDrawer()" title="Hủy"><span>Hủy</span></button>
                    ${canEditProjectInfo(project.id) ? `<button type="submit" class="tracker-primary-btn project-edit-submit" style="margin-top: 0;" title="Lưu thay đổi"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> <span>Lưu thay đổi</span></button>` : ''}
                </div>
            </div>
        </form>
    `;
}

function openCompletedProjectDetailDrawer(projectId) {
    const project = getProjectById(projectId);
    if (!project) return;
    const drawer = ensureCompletedProjectDetailDrawer();
    const kicker = drawer.querySelector('#completedProjectDetailDrawerKicker');
    const title = drawer.querySelector('#completedProjectDetailDrawerTitle');
    const body = drawer.querySelector('#completedProjectDetailDrawerBody');
    const kickerText = trackerLifecycleText('tracker.completed.kicker', 'Dự án đã thực hiện');
    const archived = isProjectArchived(project);
    const editable = canEditProjectInfo(project.id);
    const titleText = projectWorkflowStaticText(editable ? 'Chỉnh sửa thông tin dự án' : 'Thông tin dự án');
    if (kicker) kicker.textContent = `${kickerText} · ${project.code || `DA-${String(project.id).padStart(4, '0')}`}`;
    if (title) title.textContent = titleText;
    if (body) {
        body.innerHTML = renderCompletedProjectDetailContent(project);
        if (!editable) {
            body.querySelectorAll('.tracker-completed-edit-form__body input, .tracker-completed-edit-form__body select, .tracker-completed-edit-form__body textarea')
                .forEach(control => { control.disabled = true; });
        } else if (archived) {
            body.querySelectorAll('.tracker-completed-edit-form__body input[type="file"]')
                .forEach(control => {
                    control.disabled = true;
                    control.title = 'Khôi phục dự án trước khi thay logo hoặc ảnh phối cảnh.';
                });
        }
        setupSquareMetersInputHandler(body.querySelector('input[name="scaleDescription"]'));
        setupProjectIndustrialZoneAutocomplete(body, body.querySelector('select[name="province"]'));
        body.querySelector('[data-completed-project-edit-form]')?.addEventListener('submit', event => {
            event.preventDefault();
            saveCompletedProjectEditDrawer(projectId);
        });
    }

    completedProjectDetailDrawerState.returnFocus = document.activeElement;
    drawer.hidden = false;
    drawer.dataset.state = 'open';
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('tracker-completed-create-drawer-open');
    (editable ? body?.querySelector('input[name="name"]') : drawer.querySelector('.tracker-completed-detail-close'))
        ?.focus({ preventScroll: true });
}

window.openCompletedProjectDetailDrawer = openCompletedProjectDetailDrawer;
window.closeCompletedProjectDetailDrawer = closeCompletedProjectDetailDrawer;

const completedProjectCreateDrawerState = {
    originalParent: null,
    originalNextSibling: null,
    returnFocus: null
};

function ensureCompletedProjectCreateDrawer() {
    let drawer = document.getElementById('completedProjectCreateDrawer');
    if (drawer) return drawer;
    drawer = document.createElement('div');
    drawer.id = 'completedProjectCreateDrawer';
    drawer.className = 'tracker-completed-create-drawer';
    drawer.dataset.state = 'closed';
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    const kickerText = escapeHtml(trackerLifecycleText('tracker.completed.kicker', 'Dự án đã thực hiện'));
    const createTitleText = escapeHtml(trackerLifecycleText('project.completed.createTitle', 'Thêm dự án đã thực hiện'));
    const closeAria = escapeHtml(projectWorkflowStaticText('Đóng'));
    const closeFormAria = escapeHtml(projectWorkflowStaticText('Đóng biểu mẫu thêm dự án') || 'Đóng biểu mẫu thêm dự án');
    drawer.innerHTML = `<button type="button" class="tracker-completed-create-drawer__backdrop" data-completed-project-create-close aria-label="${closeFormAria}"></button><aside class="tracker-completed-create-drawer__panel" role="dialog" aria-modal="true" aria-labelledby="completedProjectCreateDrawerTitle"><header class="tracker-completed-create-drawer__head"><div><span>${kickerText}</span><h3 id="completedProjectCreateDrawerTitle">${createTitleText}</h3></div><button type="button" class="btn-icon" data-completed-project-create-close aria-label="${closeAria}"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></header><div class="tracker-completed-create-drawer__body" data-completed-project-create-body></div></aside>`;
    drawer.addEventListener('click', event => {
        if (event.target.closest('[data-completed-project-create-close]')) {
            closeCompletedProjectCreateDrawer();
        }
    });
    drawer.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeCompletedProjectCreateDrawer();
    });
    document.body.appendChild(drawer);
    return drawer;
}

function closeCompletedProjectCreateDrawer({ restoreFocus = true } = {}) {
    const drawer = document.getElementById('completedProjectCreateDrawer');
    const createPanel = document.getElementById('trackerCreatePanel');
    const originalParent = completedProjectCreateDrawerState.originalParent;
    const originalNextSibling = completedProjectCreateDrawerState.originalNextSibling;
    if (createPanel && originalParent) {
        if (originalNextSibling?.parentNode === originalParent) {
            originalParent.insertBefore(createPanel, originalNextSibling);
        } else {
            originalParent.appendChild(createPanel);
        }
        const isDetailActive = Boolean(document.getElementById('trackerProjectDetailView')?.classList.contains('active'));
        createPanel.hidden = isDetailActive || trackerDashboardScope === 'completed' || !(
            typeof canCreateProjectWorkspace === 'function' && canCreateProjectWorkspace()
        );
        createPanel.classList.add('is-collapsed');
        const toggleBtn = createPanel.querySelector('.tracker-create-panel-toggle');
        if (toggleBtn) {
            toggleBtn.setAttribute('aria-expanded', 'false');
            toggleBtn.setAttribute('title', 'Mở rộng khởi tạo dự án');
            toggleBtn.setAttribute('aria-label', 'Mở rộng khởi tạo dự án');
        }
    }
    if (drawer) {
        drawer.dataset.state = 'closed';
        drawer.setAttribute('aria-hidden', 'true');
        drawer.hidden = true;
    }
    document.body.classList.remove('tracker-completed-create-drawer-open');
    if (typeof setProjectWorkItemDialogSuspended === 'function') setProjectWorkItemDialogSuspended(false);
    if (restoreFocus && completedProjectCreateDrawerState.returnFocus?.isConnected) {
        completedProjectCreateDrawerState.returnFocus.focus({ preventScroll: true });
    }
    completedProjectCreateDrawerState.originalParent = null;
    completedProjectCreateDrawerState.originalNextSibling = null;
    completedProjectCreateDrawerState.returnFocus = null;
}

function openCompletedProjectCreateDrawer() {
    if (!(typeof canCreateProjectWorkspace === 'function' && canCreateProjectWorkspace() && canDeleteTrackedProject())) {
        showProjectWorkflowToast('Bạn không có quyền thêm dự án đã thực hiện.', 'warning');
        return;
    }
    const createPanel = document.getElementById('trackerCreatePanel');
    const drawer = ensureCompletedProjectCreateDrawer();
    const body = drawer?.querySelector('[data-completed-project-create-body]');
    if (!createPanel || !body) return;
    if (createPanel.parentNode !== body) {
        completedProjectCreateDrawerState.originalParent = createPanel.parentNode;
        completedProjectCreateDrawerState.originalNextSibling = createPanel.nextSibling;
        body.appendChild(createPanel);
    }
    completedProjectCreateDrawerState.returnFocus = document.activeElement;
    const createTitle = document.getElementById('trackerCreatePanelTitle');
    const createButtonLabel = document.querySelector('#trackerCreateProjectButton span');
    if (createTitle) createTitle.textContent = trackerLifecycleText('project.completed.createTitle', 'Thêm dự án đã thực hiện');
    if (createButtonLabel) createButtonLabel.textContent = trackerLifecycleText('project.completed.createAction', 'Thêm vào dự án đã thực hiện');
    createPanel.classList.remove('is-collapsed');
    createPanel.hidden = false;
    drawer.hidden = false;
    drawer.dataset.state = 'open';
    drawer.setAttribute('aria-hidden', 'false');
    document.body.classList.add('tracker-completed-create-drawer-open');
    if (typeof setProjectWorkItemDialogSuspended === 'function') setProjectWorkItemDialogSuspended(true);
    requestAnimationFrame(() => document.getElementById('newProjCode')?.focus({ preventScroll: true }));
}

function renderTracker() {
    const tableBody = document.getElementById('projectsTableBody');
    if (!tableBody) return;
    setupSquareMetersInputHandler(document.getElementById('newProjScaleDescription'));
    const createPanel = document.getElementById('trackerCreatePanel');
    const isDetailActive = Boolean(document.getElementById('trackerProjectDetailView')?.classList.contains('active'));
    const isCompletedScope = trackerDashboardScope === 'completed';
    const isCompletedCreateDrawerOpen = document.getElementById('completedProjectCreateDrawer')?.dataset.state === 'open';
    if (createPanel) {
        createPanel.hidden = !isCompletedCreateDrawerOpen && (isDetailActive || isCompletedScope || !(
            typeof canCreateProjectWorkspace === 'function' &&
            canCreateProjectWorkspace()
        ));
        if (!createPanel.hidden && !isCompletedScope) {
            void ensureProjectCreationScheduleTemplate();
        }
    }
    const createTitle = document.getElementById('trackerCreatePanelTitle');
    const createButtonLabel = document.querySelector('#trackerCreateProjectButton span');
    if (createTitle) {
        createTitle.textContent = isCompletedScope
            ? trackerLifecycleText('project.completed.createTitle', 'Thêm dự án đã thực hiện')
            : trackerLifecycleText('project.active.createTitle', 'Khởi tạo dự án mới');
    }
    if (createButtonLabel && !document.getElementById('trackerCreateProjectButton')?.hasAttribute('aria-busy')) {
        createButtonLabel.textContent = isCompletedScope
            ? trackerLifecycleText('project.completed.createAction', 'Thêm vào dự án đã thực hiện')
            : trackerLifecycleText('project.active.createAction', 'Thêm dự án');
    }
    renderTrackerProjectsSubNav();

    if (projectWorkflowState.itemsByProject.size === 0 && typeof window.DLegalWorkItemCache?.restore === 'function') {
        window.DLegalWorkItemCache.restore(projectWorkflowState.itemsByProject);
    }

    const scopedProjects = getTrackerLifecycleProjects(projects);
    if (scopedProjects.length && typeof canAccessProjectWorkspace === 'function' && canAccessProjectWorkspace()) {
        const subscribableProjects = scopedProjects.filter(project => !window.DLegalProjectCreateFastPath?.isPending?.(project.id));
        const scopedActiveId = subscribableProjects.some(project => String(project.id) === String(currentActiveProjectId))
            ? currentActiveProjectId
            : (isCompletedScope ? null : subscribableProjects[0]?.id || null);
        if (isCompletedScope) {
            stopProjectWorkItemsSubscription();
            stopProjectWorkItemScheduleSubscription();
        } else {
            const dashboardHydration = window.DLegalDashboardWorkItemHydration;
            const hydrationOptions = {
                isDetailActive,
                dashboardScope: trackerDashboardScope,
                scopedActiveId,
                assigneeUid: !isDetailActive && trackerDashboardScope === 'mine'
                    ? getProjectWorkflowCurrentUserId()
                    : '',
                ensure: ensureProjectWorkItemsSubscription,
                stop: stopProjectWorkItemsSubscription
            };
            if (typeof dashboardHydration?.sync === 'function') {
                dashboardHydration.sync(hydrationOptions);
            } else if (scopedActiveId) {
                ensureProjectWorkItemsSubscription(scopedActiveId, {
                    scope: !isDetailActive && ['portfolio', 'mine'].includes(trackerDashboardScope)
                        ? 'portfolio'
                        : 'project',
                    assigneeUid: !isDetailActive && trackerDashboardScope === 'mine'
                        ? getProjectWorkflowCurrentUserId()
                        : ''
                });
            } else {
                stopProjectWorkItemsSubscription();
            }
        }
    } else {
        stopProjectWorkItemsSubscription();
        if (isCompletedScope) {
            stopProjectWorkItemScheduleSubscription();
        }
    }

    if (isCompletedScope) {
        renderTrackerCompletedWorkspace(scopedProjects);
        updateTrackerDashboardScopeUI();
        updateTrackerOverviewModeUI();
        updateNotificationBadge();
        if (!document.getElementById('notificationPanel')?.hidden) renderNotificationPanel();
        return;
    }

    populateProvinceSelects();
    const filteredProjects = getFilteredTrackerProjects();
    const countAll = scopedProjects.length;
    const countOnTrack = scopedProjects.filter(project => getTrackerProjectStatus(project) === 'on-track').length;
    const countWarning = scopedProjects.filter(project => getTrackerProjectStatus(project) === 'warning').length;
    const countOverdue = scopedProjects.filter(project => getTrackerProjectStatus(project) === 'overdue').length;
    const stats = getTrackerProcedureStats(scopedProjects);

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

    renderTrackerPersonalDashboard();
    renderTrackerChartView(stats);
    renderTrackerStageProgressList();
    renderTrackerUpcomingList();
    renderTrackerRiskList(stats);
    updateTrackerDashboardScopeUI();
    updateTrackerOverviewModeUI();
    updateNotificationBadge();
    if (!document.getElementById('notificationPanel')?.hidden) renderNotificationPanel();

    if (!filteredProjects.length) {
        const emptyMessage = scopedProjects.length
            ? trackerLifecycleText('tracker.table.emptyFiltered', 'Không có dự án phù hợp với bộ lọc hiện tại.')
            : trackerDashboardScope === 'completed'
                ? trackerLifecycleText('project.lifecycle.empty', 'Chưa có dự án nào trong kho lưu trữ.')
                : trackerLifecycleText('tracker.table.emptyDefault', 'Chưa có dự án nào. Hãy thêm dự án mới để bắt đầu theo dõi pháp lý.');
        tableBody.innerHTML = `
                    <tr>
                        <td colspan="11" class="tracker-empty-projects">${emptyMessage}</td>
                    </tr>
                `;
    } else {
        tableBody.innerHTML = filteredProjects.map(project => {
            const status = getTrackerProjectStatus(project);
            const summary = getProjectProcedureSummary(project);
            const activeStepId = getDerivedProjectActiveStepId(project);
            const activeStep = getTrackerSteps(project).find(s => s.id === activeStepId);
            const activeStepTitle = activeStep ? getTrackerStepTitle(activeStep) : `Bước ${activeStepId}`;
            const isCreatePending = Boolean(window.DLegalProjectCreateFastPath?.isPending?.(project.id));
            const statusClass = isCreatePending ? 'yellow' : isProjectArchived(project) ? 'gray' : status === 'overdue' ? 'red' : status === 'warning' ? 'yellow' : 'green';
            const dueSoonCount = status === 'warning' ? Math.max(1, summary.dueSoon) : 0;
            const overdueCount = status === 'overdue' ? Math.max(1, summary.overdue) : 0;
            const projLogoUrl = getProjectLogoUrl(project);
            const projLogoStoragePath = getProjectMediaStoragePath(project.logo)
                || getProjectMediaStoragePath(project.logoUrl)
                || getProjectMediaStoragePath(project.logo_url);
            const initials = getProjectAssigneeInitials(project.shortName || project.name || project.code || 'DA');
            const iconBgClass = getProjectIconBgClass(project);

            return `
                        <tr class="${project.id === currentActiveProjectId ? 'active-row' : ''}"
                            role="button" tabindex="0"
                            onclick="selectProject(${getInlineJavaScriptLiteral(project.id)})"
                            onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectProject(${getInlineJavaScriptLiteral(project.id)}); }">
                            <td class="tracker-code-cell">${escapeHtml(project.code || `DA-${String(project.id).padStart(4, '0')}`)}</td>
                            <td>
                                <div class="tracker-project-name-cell">
                                    <div class="tracker-side-proj-icon ${iconBgClass}">
                                        ${projLogoUrl ? `<img src="${escapeHtml(projLogoUrl)}" alt="Logo" onerror="this.style.display='none'; if (this.nextElementSibling) this.nextElementSibling.style.display='inline-flex';"><span style="display:none;">${escapeHtml(initials)}</span>` : projLogoStoragePath ? `<span data-logo-storage-path="${escapeHtml(projLogoStoragePath)}">${escapeHtml(initials)}</span>` : `<span>${escapeHtml(initials)}</span>`}
                                    </div>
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
                                    <div><i style="width:${summary.progress}%" aria-hidden="true"></i></div>
                                </div>
                            </td>
                            <td class="tracker-status-cell"><span class="tracker-status-pill ${statusClass}"${isCreatePending ? ' aria-live="polite"' : ''}>${isCreatePending ? 'Đang lưu…' : isProjectArchived(project) ? trackerLifecycleText('project.lifecycle.archived', 'Kho lưu trữ') : getStatusText(status)}</span></td>
                            <td class="tracker-action-cell">
                                <div class="tracker-row-actions">
                                    ${!isCreatePending && canDeleteTrackedProject(project.id) ? `<button type="button" class="tracker-archive-btn" title="${isProjectArchived(project) ? trackerLifecycleText('project.lifecycle.restore', 'Khôi phục dự án') : trackerLifecycleText('project.lifecycle.archive', 'Lưu trữ dự án')}" aria-label="${isProjectArchived(project) ? trackerLifecycleText('project.lifecycle.restore', 'Khôi phục dự án') : trackerLifecycleText('project.lifecycle.archive', 'Lưu trữ dự án')} ${escapeHtml(project.name)}" onclick="event.stopPropagation(); updateProjectArchive(${getInlineJavaScriptLiteral(project.id)}, ${isProjectArchived(project) ? 'false' : 'true'})"><i class="fa-solid ${isProjectArchived(project) ? 'fa-box-open' : 'fa-box-archive'}" aria-hidden="true"></i></button>` : ''}
                                    ${!isCreatePending && canDeleteTrackedProject(project.id) ? `<button type="button" class="tracker-delete-btn" title="${trackerLifecycleText('tracker.table.deleteProjectTitle', 'Xóa dự án')}" aria-label="${trackerLifecycleText('tracker.table.deleteProjectAria', 'Xóa dự án {name}', { name: project.name })}" onclick="event.stopPropagation(); openProjectActions(${getInlineJavaScriptLiteral(project.id)})"><i class="fa-regular fa-trash-can" aria-hidden="true"></i></button>` : ''}
                                </div>
                            </td>
                        </tr>
                    `;
        }).join('');
        hydrateProjectLogoImages(tableBody);
    }

    document.querySelectorAll('.tracker-kpi-card').forEach(card => card.classList.remove('active-filter'));
    const activeCardId = currentProjFilter === 'all' ? 'statTotal' :
        currentProjFilter === 'on-track' ? 'statDoneProcedures' :
            currentProjFilter === 'warning' ? 'statInProgressProcedures' : 'statOverdueProcedures';
    document.getElementById(activeCardId)?.closest('.tracker-kpi-card')?.classList.add('active-filter');

    renderProjectHealthCards();
    renderPriorityActionCenter();
}

function setTrackerDashboardScope(scope) {
    if (scope !== 'completed' && document.getElementById('completedProjectCreateDrawer')?.dataset.state === 'open') {
        closeCompletedProjectCreateDrawer({ restoreFocus: false });
    }
    trackerDashboardScope = ['portfolio', 'completed', 'mine'].includes(scope) ? scope : 'portfolio';
    localStorage.setItem('tracker_dashboard_scope', trackerDashboardScope);
    window.DLegalUiState?.replaceUiState?.({ scope: trackerDashboardScope, tab: 'tracker' });
    updateTrackerDashboardScopeUI();
    updateTrackerOverviewModeUI();
    renderTracker();
}

function updateTrackerDashboardScopeUI() {
    const trackerShell = document.getElementById('tabTracker');
    const dashboard = document.getElementById('trackerDashboardView');
    const personalDashboard = document.getElementById('trackerPersonalDashboard');
    const completedWorkspace = document.getElementById('trackerCompletedWorkspace');
    const portfolioTab = document.getElementById('trackerPortfolioScopeTab');
    const completedTab = document.getElementById('trackerCompletedScopeTab');
    const myWorkTab = document.getElementById('trackerMyWorkScopeTab');
    const isPersonal = trackerDashboardScope === 'mine';
    const isCompleted = trackerDashboardScope === 'completed';

    trackerShell?.classList.toggle('tracker-sidebar-collapsed', isCompleted || isPersonal);
    dashboard?.classList.toggle('personal-mode', isPersonal);
    dashboard?.classList.toggle('completed-mode', isCompleted);
    if (personalDashboard) personalDashboard.hidden = !isPersonal;
    if (completedWorkspace) completedWorkspace.hidden = !isCompleted;
    [
        'trackerPortfolioKpiSection',
        'trackerChartView',
        'trackerPortfolioAnalyticsSection',
        'trackerPortfolioProjectSection',
        'trackerPortfolioPrioritySection'
    ].forEach(id => {
        const section = document.getElementById(id);
        if (section) section.hidden = isPersonal || isCompleted;
    });
    [
        [portfolioTab, !isPersonal && !isCompleted],
        [completedTab, isCompleted],
        [myWorkTab, isPersonal]
    ].forEach(([tab, selected]) => {
        if (!tab) return;
        tab.classList.toggle('is-active', selected);
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
    });
}

function handleTrackerScopeTabKeydown(event) {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(event?.key)) return;
    const tabs = [
        { element: document.getElementById('trackerPortfolioScopeTab'), scope: 'portfolio' },
        { element: document.getElementById('trackerCompletedScopeTab'), scope: 'completed' },
        { element: document.getElementById('trackerMyWorkScopeTab'), scope: 'mine' }
    ].filter(item => item.element);
    if (!tabs.length) return;
    let index = tabs.findIndex(item => item.element === event.target);
    if (index < 0) index = tabs.findIndex(item => item.element.getAttribute('aria-selected') === 'true');
    if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = tabs.length - 1;
    else if (event.key === 'ArrowRight') index = (index + 1 + tabs.length) % tabs.length;
    else index = (index - 1 + tabs.length) % tabs.length;
    event.preventDefault();
    setTrackerDashboardScope(tabs[index].scope);
    tabs[index].element.focus();
}

window.handleTrackerScopeTabKeydown = handleTrackerScopeTabKeydown;

function toggleTrackerOverviewMode() {
    trackerOverviewMode = trackerOverviewMode === 'chart' ? 'detail' : 'chart';
    localStorage.setItem('tracker_overview_mode', trackerOverviewMode);
    updateTrackerOverviewModeUI();
    renderTrackerChartView();
}

function updateTrackerOverviewModeUI() {
    const btn = document.getElementById('trackerOverviewModeBtn');
    const icon = document.getElementById('trackerOverviewModeIcon');
    const dashboard = document.getElementById('trackerDashboardView');
    const chartView = document.getElementById('trackerChartView');
    const isTrackerTab = currentTab === 'tracker';
    const isChartMode = trackerOverviewMode === 'chart';
    const isPersonalScope = trackerDashboardScope === 'mine';
    const isCompletedScope = trackerDashboardScope === 'completed';

    if (btn) {
        btn.hidden = !isTrackerTab || isPersonalScope || isCompletedScope;
        btn.classList.toggle('active', isTrackerTab && isChartMode && !isPersonalScope && !isCompletedScope);
        btn.title = projectWorkflowStaticText(isChartMode ? 'Chuyển sang dạng chi tiết' : 'Chuyển sang dạng biểu đồ');
        btn.setAttribute('aria-label', btn.title);
    }
    if (icon) {
        icon.className = isChartMode ? 'fa-solid fa-table-list' : 'fa-solid fa-chart-pie';
    }
    if (dashboard) {
        dashboard.classList.toggle('chart-mode', isTrackerTab && isChartMode && !isPersonalScope && !isCompletedScope);
    }
    if (chartView) {
        chartView.classList.toggle('hidden', !isChartMode || isPersonalScope || isCompletedScope);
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

function buildTrackerGanttDependencyLinkModels(barModels, scheduleTasks) {
    const visibleBars = new Map((Array.isArray(barModels) ? barModels : []).map((bar, index) => [
        String(bar?.stepId || ''),
        {
            index,
            left: Number(bar?.left) || 0,
            width: Math.max(0, Number(bar?.width) || 0)
        }
    ]));
    if (!scheduleTasks || typeof scheduleTasks !== 'object' || Array.isArray(scheduleTasks)) return [];

    return (Array.isArray(barModels) ? barModels : []).flatMap((bar, targetIndex) => {
        const stepId = String(bar?.stepId || '');
        const target = visibleBars.get(stepId);
        const dependencies = Array.isArray(scheduleTasks[stepId]?.dependencies)
            ? scheduleTasks[stepId].dependencies
            : [];
        return dependencies.flatMap(dependency => {
            const source = visibleBars.get(String(dependency?.predecessorId || ''));
            if (!source || !target || source.index === targetIndex) return [];
            const candidateType = String(dependency?.type || '').trim().toUpperCase();
            const type = candidateType || 'FS';
            if (!['FS', 'SS', 'FF', 'SF'].includes(type)) return [];
            const sourceX = ['FS', 'FF'].includes(type) ? source.left + source.width : source.left;
            const targetX = ['FS', 'SS'].includes(type) ? target.left : target.left + target.width;
            return [{
                type,
                sourceX,
                sourceY: source.index + 0.5,
                targetX,
                targetY: targetIndex + 0.5
            }];
        });
    });
}

function buildTrackerGanttDependencyLinks(barModels, scheduleTasks) {
    const links = buildTrackerGanttDependencyLinkModels(barModels, scheduleTasks);
    if (!links.length) return '';
    const paths = links.map(link => {
        const sourceExitX = link.sourceX + (['FS', 'FF'].includes(link.type) ? 1.2 : -1.2);
        const targetEntryX = link.targetX + (['FS', 'SS'].includes(link.type) ? -1.2 : 1.2);
        const d = `M ${link.sourceX} ${link.sourceY} H ${sourceExitX} V ${link.targetY} H ${targetEntryX} H ${link.targetX}`;
        return `<path class="tracker-chart-gantt-link" data-dependency-type="${link.type}" d="${d}" marker-end="url(#trackerChartGanttArrow)"></path>`;
    }).join('');
    return `
        <svg class="tracker-chart-gantt-links" viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <defs>
                <marker id="trackerChartGanttArrow" viewBox="0 0 8 6" refX="7.5" refY="3" markerWidth="7.5" markerHeight="5.5" orient="auto">
                    <path class="tracker-chart-gantt-arrow" d="M 0 0 L 8 3 L 0 6 z"></path>
                </marker>
            </defs>
            ${paths}
        </svg>
    `;
}

function renderTrackerChartView(stats = getTrackerProcedureStats(getTrackerLifecycleProjects(projects))) {
    const holder = document.getElementById('trackerChartView');
    if (!holder) return;

    const scaleFilter = document.getElementById('trackerScaleFilter');
    if (scaleFilter && scaleFilter.value !== 'all') scaleFilter.value = 'all';

    const dashboardProjects = getTrackerLifecycleProjects(projects);
    const projectStats = getTrackerProjectStats(dashboardProjects);
    const completedPct = stats.total ? Math.round((stats.done / stats.total) * 100) : 0;
    const inProgressPct = stats.total ? Math.round((stats.inProgress / stats.total) * 100) : 0;
    const overduePct = stats.total ? Math.round((stats.overdue / stats.total) * 100) : 0;
    const dueSoonPct = stats.total ? Math.round((stats.dueSoon / stats.total) * 100) : 0;
    const projectRows = dashboardProjects.map(project => {
        const summary = getProjectProcedureSummary(project);
        const status = getTrackerProjectStatus(project);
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
        { label: 'Dự án trễ hạn', value: dashboardProjects.filter(project => getTrackerProjectStatus(project) === 'overdue').length, color: 'var(--accent-red)', action: "filterProjects('overdue')" },
        { label: 'Thiếu người phụ trách', value: dashboardProjects.filter(hasProjectAssignmentGap).length, color: 'var(--accent-orange)', action: "filterProjectBottleneck('unassigned')" },
        { label: 'Tiến độ dưới 25%', value: dashboardProjects.filter(hasLowProjectProgress).length, color: '#f5b82e', action: "filterProjectBottleneck('low-progress')" },
        { label: 'Chưa khởi động hồ sơ', value: dashboardProjects.filter(hasUnstartedProject).length, color: 'var(--accent-blue)', action: "filterProjectBottleneck('unstarted')" }
    ];
    const riskTotal = riskRows.reduce((sum, item) => sum + item.value, 0);
    const matrixSteps = getTrackerSteps();
    const matrixRows = projectRows.map(row => ({
        ...row,
        steps: matrixSteps.map(step => {
            if (!isProjectWorkflowStepEnabled(row.project, step.id)) {
                return {
                    step,
                    title: getTrackerStepTitle(step),
                    done: 0,
                    total: 0,
                    pct: 0,
                    state: 'not-applicable',
                    label: projectWorkflowText('schedule.notApplicable', 'Không áp dụng'),
                    startDate: '',
                    deadline: '',
                    assignee: 'Không thuộc lộ trình dự án'
                };
            }
            const items = getStepDocuments(row.project, step.id);
            const done = items.reduce((sum, item, index) => sum + (isItemCompleted(row.project, step.id, index, item) ? 1 : 0), 0);
            const total = items.reduce((sum, item, index) => sum + (isItemNotApplicable(row.project, step.id, index, item) ? 0 : 1), 0);
            const pct = total ? Math.round((done / total) * 100) : 0;
            const isComplete = total === 0 || pct >= 100;
            const isActive = getDerivedProjectActiveStepId(row.project) === step.id;
            const isStarted = done > 0 || items.some((item, index) => [PROJECT_WORK_ITEM_STATUS.IN_PROGRESS, PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED].includes(getProjectWorkItemRecord(row.project, step.id, index, item).status));
            let state = 'idle';
            let label = projectWorkflowText('dashboard.status.notStarted', 'Chưa chạy');
            if (isComplete) {
                state = 'complete';
                label = projectWorkflowText('dashboard.status.completed', 'Hoàn thành');
            } else if (isActive && row.status === 'overdue') {
                state = 'overdue';
                label = projectWorkflowText('dashboard.status.overdue', 'Quá hạn');
            } else if (isActive && row.status === 'warning') {
                state = 'warning';
                label = projectWorkflowText('dashboard.status.dueSoon', 'Sắp đến hạn');
            } else if (isActive) {
                state = 'active';
                label = projectWorkflowText('dashboard.status.inProgress', 'Đang thực hiện');
            } else if (isStarted) {
                state = 'started';
                label = projectWorkflowText('dashboard.status.started', 'Đã khởi động');
            }
            const startDate = row.project.startDates?.[step.id] || '';
            const deadline = row.project.deadlines?.[step.id] || '';
            const assignment = getStepAssignmentSummary(row.project, step.id);
            const assignee = projectWorkflowText('dashboard.assignedWorkItems', `${assignment.assigned}/${assignment.total} đầu việc đã giao`, assignment);
            return { step, title: getTrackerStepTitle(step), done, total, pct, state, label, startDate, deadline, assignee };
        })
    }));
    const today = getLocalToday();
    const upcoming = dashboardProjects
        .flatMap(project => getTrackerSteps(project)
            .filter(step => !getDerivedProjectCompletedStepIds(project).includes(step.id))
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
        const dateLabel = date ? `${date.getDate()}/${date.getMonth() + 1}` : '--/--';
        return `<strong>${dateLabel}</strong>`;
    };
    const getStepTone = cell => {
        if (cell.state === 'not-applicable') return 'not-applicable';
        if (cell.state === 'complete') return 'done';
        if (cell.state === 'overdue') return 'danger';
        if (cell.state === 'warning') return 'warn';
        if (cell.state === 'idle') return 'zero';
        return 'active';
    };
    const getHeatTone = cell => {
        if (cell.state === 'not-applicable') return 'hx';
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
    const getCompactStepTitle = step => {
        const compactTitle = projectWorkflowText(`dashboard.compactStep.${Number(step?.id)}`, '');
        return compactTitle || escapeHtml(getTrackerStepTitle(step));
    };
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
    // Keep every progress page at five visual slots. The final page therefore
    // preserves the same row rhythm instead of stretching its last projects.
    const progressPlaceholderRows = pagedProgressRows.length
        ? Array.from({ length: Math.max(0, progressPageSize - pagedProgressRows.length) }, () => `
            <tr class="tracker-chart-progress-placeholder" aria-hidden="true">
                <td class="project-code-col"></td>
                <td class="project-col"></td>
                <td></td>
                ${matrixSteps.map(() => '<td></td>').join('')}
                <td class="issue-col"></td>
            </tr>
        `).join('')
        : '';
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
    const chartEmptyMessage = dashboardProjects.length
        ? 'Không có dự án phù hợp với bộ lọc hiện tại.'
        : trackerDashboardScope === 'completed'
            ? trackerLifecycleText('project.lifecycle.empty', 'Chưa có dự án nào trong kho lưu trữ.')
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
            const activeSteps = row.steps
                .filter(cell => cell.state !== 'not-applicable' && (cell.total || cell.pct || cell.state !== 'idle'))
                .slice(0, 8);
            const displaySteps = activeSteps.length ? activeSteps : row.steps.slice(0, 8);
            const ganttBarModels = displaySteps.map((cell, index) => {
                const range = getGanttCellDates(cell, index);
                const left = clampPercent((diffDays(ganttRangeStart, range.start) / ganttTimelineDaySpan) * 100);
                const rawWidth = (Math.max(1, diffDays(range.start, addDays(range.end, 1))) / ganttTimelineDaySpan) * 100;
                return {
                    cell,
                    range,
                    workingDays: countWorkingDays(range.start, range.end),
                    stepId: String(cell.step.id),
                    left,
                    width: Math.max(3, Math.min(100 - left, rawWidth)),
                    fill: clampPercent(cell.pct || 0)
                };
            });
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
                                    ${ganttBarModels.map(({ cell, workingDays }) => {
                return `
                                            <button type="button" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})">
                                                ${workingDays}
                                            </button>
                                        `;
            }).join('')}
                                </div>
                                <div class="tracker-chart-gantt-meta start">
                                    ${ganttBarModels.map(({ cell, range }) => {
                return `
                                            <button type="button" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})">
                                                ${escapeHtml(formatGanttDate(range.start))}
                                            </button>
                                        `;
            }).join('')}
                                </div>
                                <div class="tracker-chart-gantt-meta finish">
                                    ${ganttBarModels.map(({ cell, range }) => {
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
                                    ${buildTrackerGanttDependencyLinks(ganttBarModels, row.project.schedule?.tasks)}
                                    ${ganttTodayVisible ? '<div class="tracker-chart-gantt-today-line" aria-hidden="true"></div>' : ''}
                                    ${ganttBarModels.map(({ cell, workingDays, left, width, fill }) => {
                return `
                                            <div class="tracker-chart-gantt-bar-row">
                                                <button type="button" class="tracker-chart-gantt-bar ${getGanttTone(cell)}" style="--left:${left}%;--width:${width}%;--fill:${fill}%;" onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})" title="${escapeHtml(`${row.code} - ${cell.title}: ${cell.pct}%${cell.startDate ? ` - Bắt đầu ${formatDate(cell.startDate)}` : ''}${cell.deadline ? ` - Kết thúc ${formatDate(cell.deadline)}` : ''} - ${workingDays} ngày làm việc`)}">
                                                    <i aria-hidden="true"></i><span>${cell.pct}%</span>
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
    const chartViewOptions = [
        {
            value: 'progress',
            icon: 'fa-bars-progress',
            label: 'Tiến độ thực hiện các thủ tục theo từng dự án (%)'
        },
        {
            value: 'heatmap',
            icon: 'fa-table-cells-large',
            label: 'Ma trận tiến độ tổng quan (Dự án × Thủ tục)'
        }
    ];
    const activeChartView = chartViewOptions.find(option => option.value === trackerChartViewMode) || chartViewOptions[0];
    const chartViewSelect = `
                <div class="tracker-chart-view-select-wrap tracker-dashboard-select"
                     data-tracker-dashboard-select
                     onkeydown="handleTrackerDashboardSelectKeydown(this, event)">
                    <button type="button"
                            class="tracker-dashboard-select-trigger tracker-chart-view-select"
                            aria-label="Chọn kiểu xem tiến độ"
                            aria-haspopup="listbox"
                            aria-expanded="false"
                            onclick="toggleTrackerDashboardSelect(this, event)">
                        <i class="fa-solid ${activeChartView.icon} tracker-dashboard-select-leading-icon" aria-hidden="true"></i>
                        <span class="tracker-dashboard-select-value">${escapeHtml(activeChartView.label)}</span>
                        <i class="fa-solid fa-chevron-down tracker-dashboard-select-chevron" aria-hidden="true"></i>
                    </button>
                    <div class="tracker-dashboard-select-menu" role="listbox" aria-label="Kiểu xem tiến độ">
                        ${chartViewOptions.map(option => `
                            <button type="button"
                                    class="tracker-dashboard-select-option ${option.value === activeChartView.value ? 'is-selected' : ''}"
                                    role="option"
                                    aria-selected="${option.value === activeChartView.value}"
                                    onclick="setTrackerChartViewMode('${option.value}')">
                                <i class="fa-solid ${option.icon}" aria-hidden="true"></i>
                                <span>${escapeHtml(option.label)}</span>
                                <i class="fa-solid fa-check" aria-hidden="true"></i>
                            </button>
                        `).join('')}
                    </div>
                </div>
            `;

    holder.innerHTML = `
                <div class="tracker-chart-dashboard">
                    <div class="tracker-chart-kpi-grid">
                        <article class="tracker-chart-kpi"><i class="fa-regular fa-folder-open" aria-hidden="true"></i><div><span>Tổng số dự án</span><strong>${formatCompact(projectStats.total)}</strong><small>Dự án</small></div></article>
                        <article class="tracker-chart-kpi blue"><i class="fa-regular fa-file-lines" aria-hidden="true"></i><div><span>Tổng thủ tục</span><strong>${formatCompact(stats.total)}</strong><small>Thủ tục</small></div></article>
                        <article class="tracker-chart-kpi green"><i class="fa-regular fa-circle-check" aria-hidden="true"></i><div><span>Đã hoàn thành</span><strong>${formatCompact(stats.done)}</strong><small>${formatPercent(stats.done, stats.total)}</small></div></article>
                        <article class="tracker-chart-kpi blue"><i class="fa-regular fa-clock" aria-hidden="true"></i><div><span>Đang thực hiện</span><strong>${formatCompact(stats.inProgress)}</strong><small>${formatPercent(stats.inProgress, stats.total)}</small></div></article>
                        <article class="tracker-chart-kpi red"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><div><span>Quá hạn</span><strong>${formatCompact(stats.overdue)}</strong><small>${formatPercent(stats.overdue, stats.total)}</small></div></article>
                        <article class="tracker-chart-kpi orange"><i class="fa-regular fa-calendar-plus" aria-hidden="true"></i><div><span>Sắp đến hạn (7 ngày)</span><strong>${formatCompact(stats.dueSoon)}</strong><small>${formatPercent(stats.dueSoon, stats.total)}</small></div></article>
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
                                                        <span>${getCompactStepTitle(step)}</span>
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
                                                        <div><i style="width:${row.summary.progress}%" aria-hidden="true"></i></div>
                                                    </td>
                                                    ${row.steps.map(cell => `
                                                        <td class="tracker-chart-progress-cell ${getStepTone(cell)}" ${getComplianceStepNavigationAttributes(row.project, cell)} title="${escapeHtml(`${cell.title}: ${cell.label} - ${cell.done}/${cell.total} hồ sơ - ${cell.pct}%${cell.startDate ? ` - Ngày bắt đầu ${formatDate(cell.startDate)}` : ''}${cell.deadline ? ` - Ngày kết thúc ${formatDate(cell.deadline)}` : ''} - Phụ trách ${cell.assignee}`)}">
                                                            ${cell.state === 'not-applicable'
                                                                ? '<strong>—</strong><small>Không áp dụng</small>'
                                                                : `<strong>${cell.pct}%</strong><div><i style="width:${cell.pct}%" aria-hidden="true"></i></div>`
                                                            }
                                                        </td>
                                                    `).join('')}
                                                    <td class="tracker-chart-issue-cell ${getIssueToneClass(getProjectIssueCount(row))}">
                                                        <i aria-hidden="true"></i><strong>${getProjectIssueCount(row)}</strong>
                                                    </td>
                                                </tr>
                                            `).join('') || `<tr><td colspan="${matrixSteps.length + 4}" class="tracker-empty-projects tracker-chart-empty-row">${chartEmptyMessage}</td></tr>`}
                                            ${progressPlaceholderRows}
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
                                                        <button type="button" class="tracker-chart-mobile-step ${getStepTone(cell)}" ${cell.state === 'not-applicable' ? 'disabled' : `onclick="selectComplianceStep(${mobileSelectedRow.project.id}, ${cell.step.id})"`}>
                                                            <span>
                                                                <i class="fa-solid ${getStepIcon(cell.step.id)}" aria-hidden="true"></i>
                                                                <b>${escapeHtml(cell.title)}</b>
                                                                <small>${cell.state === 'not-applicable'
                                                                    ? escapeHtml(projectWorkflowText('dashboard.notApplicableProject', 'Không áp dụng cho dự án'))
                                                                    : escapeHtml(projectWorkflowText('dashboard.procedureProgress', `${cell.done}/${cell.total} hồ sơ · ${cell.label}`, { done: cell.done, total: cell.total, status: cell.label }))}</small>
                                                            </span>
                                                            <strong>${cell.state === 'not-applicable' ? '—' : `${cell.pct}%`}</strong>
                                                            ${cell.state === 'not-applicable' ? '' : `<div><i style="width:${cell.pct}%" aria-hidden="true"></i></div>`}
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
                                    <div class="tracker-chart-heatmap-head-tools">
                                        <div class="tracker-chart-project-legend tracker-chart-status-legend tracker-chart-heatmap-legend">
                                            <span><i class="green" aria-hidden="true"></i> Hoàn thành (100%)</span>
                                            <span><i class="blue" aria-hidden="true"></i> Đang thực hiện</span>
                                            <span><i class="orange" aria-hidden="true"></i> Sắp đến hạn</span>
                                            <span><i class="red" aria-hidden="true"></i> Quá hạn</span>
                                            <span><i class="gray" aria-hidden="true"></i> Chưa bắt đầu</span>
                                        </div>
                                        ${hasHeatmapPages ? `<div class="tracker-chart-pager tracker-chart-heatmap-desktop-pager">${renderChartPager('heatmap', trackerChartHeatmapPage, heatmapTotalPages)}</div>` : ''}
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
        return `<td class="${getHeatTone(cell)}" ${getComplianceStepNavigationAttributes(row.project, cell)} title="${escapeHtml(`${row.code} - ${cell.title}: ${cell.label}`)}">${cell.state === 'not-applicable' ? '—' : `${cell.pct}%`}</td>`;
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
                                                            <button type="button" class="tracker-chart-mobile-matrix-cell ${getHeatTone(cell)}" ${cell.state === 'not-applicable' ? 'disabled' : `onclick="selectComplianceStep(${row.project.id}, ${cell.step.id})"`} title="${escapeHtml(`${row.code} - ${cell.title}: ${cell.label}`)}">
                                                                ${cell.state === 'not-applicable' ? '—' : `${cell.pct}%`}
                                                            </button>
                                                        `;
    }).join('')}
                                                `).join('')}
                                            </div>
                                            ${hasMobileHeatmapPages ? `<div class="tracker-chart-pager tracker-chart-mobile-matrix-pager">${renderChartPager('mobileHeatmap', trackerChartMobileHeatmapPage, mobileHeatmapTotalPages)}</div>` : ''}
                                        ` : `<div class="tracker-chart-empty">${chartEmptyMessage}</div>`}
                                    </div>
                                </div>
                            </article>

                        </div>
                        <aside class="tracker-chart-focus-side">
                            <article class="tracker-chart-card">
                                <div class="tracker-chart-head"><span>Điểm nghẽn dự án</span><button type="button" class="tracker-chart-inline-link" onclick="filterProjectBottleneck('issues')">Xem chi tiết <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button></div>
                                <div class="tracker-chart-risk-layout">
                                    <div class="tracker-chart-donut risk" style="--chart:${buildConicGradient(riskRows)}">
                                        <div><strong>${formatCompact(riskTotal)}</strong><span>${escapeHtml(projectWorkflowText('dashboard.bottleneckSummary', `${riskTotal} điểm nghẽn cần xử lý`, { count: riskTotal })).replace(/^\d+\s*/, '')}</span></div>
                                    </div>
                                    <div class="tracker-chart-risk-list">
                                        ${riskRows.map(row => `
                                            <button type="button" class="tracker-chart-risk-item" onclick="${row.action}" aria-label="Lọc ${escapeHtml(row.label)}">
                                                <i style="--legend-color:${row.color}" aria-hidden="true"></i>
                                                <span>${row.label}</span>
                                                <strong>${formatCompact(row.value)}</strong>
                                            </button>
                                        `).join('')}
                                    </div>
                                </div>
                            </article>

                            <article class="tracker-chart-card tracker-chart-upcoming-card">
                                <div class="tracker-chart-head"><span>Lịch sắp tới <small>(${escapeHtml(projectWorkflowText('dashboard.itemCount', `${upcomingPreview.length || 0} mục`, { count: upcomingPreview.length || 0 }))})</small></span><button type="button" class="tracker-chart-inline-link" onclick="filterProjects('warning')">Xem tất cả <i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button></div>
                                <div class="tracker-chart-timeline">
                                    ${upcomingPreview.map(item => `
                                        <button type="button" class="tracker-chart-timeline-item" onclick="openDashboardProject(${item.project.id})" aria-label="Mở dự án ${escapeHtml(item.project.name)}">
                                            <div class="tracker-chart-date">${renderTimelineDate(item.deadline)}</div>
                                            <div>
                                                <strong>${escapeHtml(getTrackerStepTitle(item.step))}</strong>
                                                <span>${escapeHtml(item.project.name)}</span>
                                            </div>
                                            <em>${escapeHtml(projectWorkflowText('schedule.daysRemaining', `Còn ${item.days} ngày`, { days: item.days }))}</em>
                                        </button>
                                    `).join('') || emptyState}
                                </div>
                            </article>
                        </aside>

                        <article class="tracker-chart-card tracker-chart-gantt-card">
                            <div class="tracker-chart-head">
                                <span>Tiến độ tổng quan theo thời gian <small>(Gantt Chart)</small></span>
                                <div class="tracker-chart-gantt-head-tools">
                                    <div class="tracker-chart-gantt-scale-select tracker-dashboard-select"
                                         data-tracker-dashboard-select
                                         onkeydown="handleTrackerDashboardSelectKeydown(this, event)">
                                        <button type="button"
                                                class="tracker-dashboard-select-trigger"
                                                aria-label="Chọn mức hiển thị timeline"
                                                aria-haspopup="listbox"
                                                aria-expanded="false"
                                                onclick="toggleTrackerDashboardSelect(this, event)">
                                            <span class="tracker-dashboard-select-prefix">Hiển thị:</span>
                                            <strong class="tracker-dashboard-select-value">${trackerChartGanttGranularity === 'month' ? 'Tháng' : trackerChartGanttGranularity === 'week' ? 'Tuần' : 'Ngày'}</strong>
                                            <i class="fa-solid fa-chevron-down tracker-dashboard-select-chevron" aria-hidden="true"></i>
                                        </button>
                                        <div class="tracker-dashboard-select-menu is-compact is-right-aligned" role="listbox" aria-label="Mức hiển thị timeline">
                                            ${[
                                                ['day', 'Ngày'],
                                                ['week', 'Tuần'],
                                                ['month', 'Tháng']
                                            ].map(([value, label]) => `
                                                <button type="button"
                                                        class="tracker-dashboard-select-option ${trackerChartGanttGranularity === value ? 'is-selected' : ''}"
                                                        role="option"
                                                        aria-selected="${trackerChartGanttGranularity === value}"
                                                        onclick="setTrackerGanttGranularity('${value}')">
                                                    <span>${label}</span>
                                                    <i class="fa-solid fa-check" aria-hidden="true"></i>
                                                </button>
                                            `).join('')}
                                        </div>
                                    </div>
                                    ${visibleMatrixRows.length ? `<div class="tracker-chart-gantt-project-select tracker-dashboard-select"
                                         data-tracker-dashboard-select
                                         onkeydown="handleTrackerDashboardSelectKeydown(this, event)">
                                        <button type="button"
                                                class="tracker-dashboard-select-trigger"
                                                aria-label="Chọn dự án hiển thị Gantt Chart"
                                                aria-haspopup="listbox"
                                                aria-expanded="false"
                                                onclick="toggleTrackerDashboardSelect(this, event)">
                                            <span class="tracker-dashboard-select-project tracker-dashboard-select-value">
                                                <strong>${escapeHtml(selectedGanttRow?.code || '')}</strong>
                                                <span>${escapeHtml(selectedGanttRow?.project?.name || '')}</span>
                                            </span>
                                            <i class="fa-solid fa-chevron-down tracker-dashboard-select-chevron" aria-hidden="true"></i>
                                        </button>
                                        <div class="tracker-dashboard-select-menu is-project-list is-right-aligned" role="listbox" aria-label="Dự án hiển thị Gantt Chart">
                                            ${visibleMatrixRows.map(row => `
                                                <button type="button"
                                                        class="tracker-dashboard-select-option ${selectedGanttRow && row.project.id === selectedGanttRow.project.id ? 'is-selected' : ''}"
                                                        role="option"
                                                        aria-selected="${Boolean(selectedGanttRow && row.project.id === selectedGanttRow.project.id)}"
                                                        onclick="selectTrackerGanttProject('${escapeHtml(String(row.project.id))}')">
                                                    <span class="tracker-dashboard-select-project">
                                                        <strong>${escapeHtml(row.code)}</strong>
                                                        <span>${escapeHtml(row.project.name)}</span>
                                                    </span>
                                                    <i class="fa-solid fa-check" aria-hidden="true"></i>
                                                </button>
                                            `).join('')}
                                        </div>
                                    </div>` : ''}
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

function getStepProcedureProgress(stepId, projectList = projects) {
    return projectList.reduce((acc, project) => {
        const items = getStepDocuments(project, stepId);
        items.forEach((item, idx) => {
            if (isItemNotApplicable(project, stepId, idx, item)) return;
            acc.total += 1;
            if (isItemCompleted(project, stepId, idx, item)) acc.done += 1;
        });
        return acc;
    }, { total: 0, done: 0 });
}

function renderTrackerStageProgressList() {
    const holder = document.getElementById('trackerStageProgressList');
    if (!holder) return;

    const dashboardProjects = getTrackerLifecycleProjects(projects);
    if (dashboardProjects.length && !dashboardProjects.some(project => project.id === currentStageProjectId)) {
        currentStageProjectId = currentActiveProjectId || dashboardProjects[0].id;
    }

    const selectedProject = dashboardProjects.find(project => project.id === currentStageProjectId) || dashboardProjects[0] || null;
    const projectList = selectedProject ? [selectedProject] : [];
    const optionsHtml = dashboardProjects.map(project => `
                <option value="${escapeHtml(String(project.id))}" ${selectedProject?.id === project.id ? 'selected' : ''}>
                    ${escapeHtml(project.code || `DA-${String(project.id).padStart(4, '0')}`)} - ${escapeHtml(project.name)}
                </option>
            `).join('');

    const stages = getTrackerSteps(selectedProject)
        .map(step => {
            const progress = getStepProcedureProgress(step.id, projectList);
            const pct = progress.total ? Math.round((progress.done / progress.total) * 100) : 0;
            const title = getTrackerStepTitle(step);
            return { title, done: progress.done, total: progress.total, pct };
        });

    holder.innerHTML = `
                <div class="tracker-stage-project-select">
                    <select id="trackerStageProjectSelect" onchange="changeStageProject(this.value)" aria-label="Chọn dự án để xem tình trạng pháp lý" data-i18n-aria-label="tracker.analytics.legalStatus">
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
                            <div class="tracker-stage-progress-track"><i style="width:${stage.pct}%" aria-hidden="true"></i></div>
                            <small>${stage.done}/${stage.total} ${trackerLifecycleText('tracker.analytics.recordsCompleted', 'hồ sơ hoàn thành')}</small>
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
    const upcoming = getTrackerLifecycleProjects(projects)
        .flatMap(project => {
            return getTrackerSteps(project)
                .filter(step => !getDerivedProjectCompletedStepIds(project).includes(step.id))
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
        const dateLabel = date ? `${date.getDate()}/${date.getMonth() + 1}` : '--/--';
        const badge = item.days < 0
            ? projectWorkflowText('schedule.late', `Trễ ${Math.abs(item.days)} ngày`, { days: Math.abs(item.days) })
            : item.days === 0
                ? projectWorkflowText('schedule.dueToday', 'Đến hạn hôm nay')
                : projectWorkflowText('schedule.daysRemaining', `Còn ${item.days} ngày`, { days: item.days });
        const tone = item.days < 0 ? 'red' : item.days <= 7 ? 'orange' : 'blue';
        return `
                    <button type="button" class="tracker-upcoming-item" onclick="openDashboardProject(${item.project.id})">
                        <div class="tracker-date-tile ${tone}" aria-label="${escapeHtml(dateLabel)}"><strong>${dateLabel}</strong></div>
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

    const dashboardProjects = getTrackerLifecycleProjects(projects);
    const overdueProjects = dashboardProjects.filter(project => getTrackerProjectStatus(project) === 'overdue').length;
    const unassignedProjects = dashboardProjects.filter(hasProjectAssignmentGap).length;
    const lowProgressProjects = dashboardProjects.filter(hasLowProjectProgress).length;
    const unstartedProjects = dashboardProjects.filter(hasUnstartedProject).length;

    const rows = [
        {
            type: 'red',
            icon: 'fa-circle-exclamation',
            title: projectWorkflowText('dashboard.overdueProjects', `${overdueProjects} dự án đang trễ hạn`, { count: overdueProjects }),
            note: projectWorkflowStaticText('Cần rà soát hạn chốt và đầu việc bị kẹt'),
            action: "filterProjects('overdue')"
        },
        {
            type: 'orange',
            icon: 'fa-user-clock',
            title: projectWorkflowText('dashboard.unassignedProjects', `${unassignedProjects} dự án chưa rõ phụ trách`, { count: unassignedProjects }),
            note: projectWorkflowStaticText('Cần phân công nhân sự để tránh đứt luồng xử lý'),
            action: "filterProjectBottleneck('unassigned')"
        },
        {
            type: 'orange',
            icon: 'fa-chart-line',
            title: projectWorkflowText('dashboard.lowProgressProjects', `${lowProgressProjects} dự án tiến độ dưới 25%`, { count: lowProgressProjects }),
            note: projectWorkflowStaticText('Cần ưu tiên tháo gỡ các hồ sơ đầu tuyến'),
            action: "filterProjectBottleneck('low-progress')"
        },
        {
            type: 'red',
            icon: 'fa-hourglass-start',
            title: projectWorkflowText('dashboard.unstartedProjects', `${unstartedProjects} dự án chưa khởi động hồ sơ`, { count: unstartedProjects }),
            note: projectWorkflowStaticText('Cần kiểm tra dữ liệu đầu vào và người phụ trách'),
            action: "filterProjectBottleneck('unstarted')"
        }
    ];

    holder.innerHTML = rows.map(row => `
                <button type="button" class="tracker-risk-item ${row.type}" onclick="${row.action}">
                    <span class="tracker-risk-icon"><i class="fa-solid ${row.icon}" aria-hidden="true"></i></span>
                    <span>
                        <strong>${row.title}</strong>
                        <small>${row.note}</small>
                    </span>
                    <i class="fa-solid fa-chevron-right" aria-hidden="true"></i>
                </button>
            `).join('');
}

function getStatusLabel(status) {
    if (status === 'overdue') return projectWorkflowStaticText('Rủi ro cao');
    if (status === 'warning') return projectWorkflowStaticText('Cần theo dõi');
    return projectWorkflowStaticText('Ổn định');
}

function getStatusBadgeClass(status) {
    if (status === 'overdue') return 'red';
    if (status === 'warning') return 'yellow';
    return 'green';
}

function getDaysToDeadline(project) {
    const projection = getDerivedProjectWorkflowProjection(project);
    if (projection.progress >= 100) return null;
    const deadlineStr = project.deadlines?.[projection.activeStep];
    if (!deadlineStr) return null;
    const today = getLocalToday();
    const deadline = parseDateInput(deadlineStr);
    if (!deadline) return null;
    return Math.ceil((deadline.getTime() - today.getTime()) / (1000 * 3600 * 24));
}

function renderProjectHealthCards() {
    const grid = document.getElementById('projectHealthGrid');
    if (!grid) return;

    const filteredProjects = getTrackerLifecycleProjects(projects).filter(p => currentProjFilter === 'all' || getTrackerProjectStatus(p) === currentProjFilter);
    grid.innerHTML = filteredProjects.map(proj => {
        const status = getTrackerProjectStatus(proj);
        const progress = getDerivedProjectWorkflowProjection(proj).progress;
        const days = getDaysToDeadline(proj);
        const schedule = days == null
            ? trackerLifecycleText('common.notSet', 'Chưa đặt')
            : days < 0
                ? projectWorkflowText('schedule.late', `${Math.abs(days)} ngày trễ`, { days: Math.abs(days) })
                : days === 0
                    ? projectWorkflowText('schedule.dueToday', 'Hôm nay')
                    : projectWorkflowText('schedule.daysRemaining', `${days} ngày`, { days });
        const risk = status === 'overdue'
            ? projectWorkflowStaticText('Cao')
            : status === 'warning'
                ? projectWorkflowStaticText('Trung bình')
                : projectWorkflowStaticText('Thấp');
        const badge = getStatusLabel(status);
        return `
                    <article class="project-health-card ${status}" role="button" tabindex="0"
                        onclick="selectProject(${getInlineJavaScriptLiteral(proj.id)})"
                        onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectProject(${getInlineJavaScriptLiteral(proj.id)}); }">
                        <div class="project-health-head">
                            <div>
                                <div class="project-health-title">${escapeHtml(proj.name)}</div>
                                <div class="project-health-id">${trackerLifecycleText('tracker.table.code', 'Mã')}: ${escapeHtml(proj.code || `DA-${String(proj.id).padStart(4, '0')}`)}</div>
                            </div>
                            <span class="status-badge ${getStatusBadgeClass(status)}">${badge}</span>
                        </div>
                        <div class="project-health-metrics">
                            <div class="project-health-metric"><span>${trackerLifecycleText('tracker.table.progress', 'Tiến độ')}</span><strong>${progress}%</strong></div>
                            <div class="project-health-metric"><span>${projectWorkflowStaticText('Hạn bước')}</span><strong>${schedule}</strong></div>
                            <div class="project-health-metric"><span>${projectWorkflowStaticText('Rủi ro')}</span><strong>${risk}</strong></div>
                        </div>
                    </article>
                `;
    }).join('');
}

function renderPriorityActionCenter() {
    const body = document.getElementById('priorityActionBody');
    if (!body) return;

    const rows = getTrackerLifecycleProjects(projects)
        .map(proj => {
            const status = getTrackerProjectStatus(proj);
            const activeStep = STEPS_DATA.find(s => s.id === getDerivedProjectActiveStepId(proj));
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

    const summaryEl = document.getElementById('prioritySummary');
    if (summaryEl) {
        summaryEl.innerText = trackerLifecycleText('tracker.priority.summaryCount', `${rows.length} đầu việc cần chú ý`, { count: rows.length });
    }

    // Cập nhật header của table động theo góc nhìn
    const tableEl = document.querySelector('.priority-table');
    if (tableEl) {
        const thead = tableEl.querySelector('thead');
        if (thead) {
            thead.innerHTML = `
                        <tr>
                            <th class="priority-col-status" data-i18n="tracker.priority.colStatus">${trackerLifecycleText('tracker.priority.colStatus', 'Tình trạng')}</th>
                            <th class="priority-col-project" data-i18n="tracker.priority.colProject">${trackerLifecycleText('tracker.priority.colProject', 'Dự án')}</th>
                            <th data-i18n="tracker.priority.colWorkItem">${trackerLifecycleText('tracker.priority.colWorkItem', 'Việc cần xử lý')}</th>
                            <th class="priority-col-deadline" data-i18n="tracker.priority.colDeadline">${trackerLifecycleText('tracker.priority.colDeadline', 'Hạn xử lý')}</th>
                        </tr>
                    `;
        }
    }

    body.innerHTML = rows.map(row => {
        const urgency = row.status === 'overdue'
            ? trackerLifecycleText('tracker.priority.urgent', 'Khẩn cấp')
            : row.status === 'warning'
                ? trackerLifecycleText('tracker.priority.warning', 'Cảnh báo')
                : trackerLifecycleText('tracker.priority.info', 'Thông tin');
        const sla = row.days == null
            ? trackerLifecycleText('common.notSet', 'Chưa đặt')
            : row.days < 0
                ? projectWorkflowText('schedule.late', `${Math.abs(row.days)} ngày trễ`, { days: Math.abs(row.days) })
                : row.days === 0
                    ? projectWorkflowText('schedule.dueToday', 'Hôm nay')
                    : projectWorkflowText('schedule.daysRemaining', `${row.days} ngày`, { days: row.days });
        const taskText = row.activeStep
            ? `${row.activeStep.title}: ${row.firstTask?.task || trackerLifecycleText('tracker.priority.stepTaskFallback', 'Rà soát hồ sơ bước hiện tại')}`
            : trackerLifecycleText('tracker.priority.taskFallback', 'Rà soát hồ sơ');
        return `
                    <tr role="button" tabindex="0" onclick="selectProject(${getInlineJavaScriptLiteral(row.proj.id)})"
                        onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectProject(${getInlineJavaScriptLiteral(row.proj.id)}); }">
                        <td><span class="status-badge ${getStatusBadgeClass(row.status)}">${urgency}</span></td>
                        <td><strong>${escapeHtml(row.proj.name)}</strong></td>
                        <td>${renderTaskCell(taskText)}</td>
                        <td><strong class="priority-sla ${row.days < 0 ? 'priority-sla--overdue' : ''}">${escapeHtml(sla)}</strong></td>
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

function renderTaskCell(task, isBold = false) {
    return isBold ? `<strong>${escapeHtml(task)}</strong>` : escapeHtml(task);
}

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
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

function renderBasisCell(basis) {
    if (!basis) return `<span class="law-basis-empty">${escapeHtml(projectWorkflowText('roadmap.unlinkedBasis', 'Chưa gắn căn cứ riêng'))}</span>`;
    return `
                <span class="law-basis-cell">${escapeHtml(projectWorkflowStaticText(basis))}</span>
                <button type="button" class="basis-popup-btn" onclick="event.stopPropagation(); openBasisPopup('${encodeURIComponent(basis)}')" title="Xem đầy đủ căn cứ pháp lý">
                    <i class="fa-solid fa-circle-info" aria-hidden="true"></i>
                </button>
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
            const basis = summarizedBasis
                ? escapeHtml(projectWorkflowStaticText(summarizedBasis))
                : escapeHtml(projectWorkflowText('roadmap.detailBasisFallback', 'Căn cứ tại các đầu việc chi tiết'));
            return `
                        <div class="mindmap-task">
                            <strong>${escapeHtml(projectWorkflowStaticText(row.task))}</strong>
                            <span><i class="fa-solid fa-scale-balanced" aria-hidden="true"></i> ${basis}</span>
                        </div>
                    `;
        }).join('');

        const moreCount = stepRows.length - branchRows.length;

        return `
                    <article class="mindmap-step" onclick="selectStep(${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectStep(${step.id}); }">
                        <div class="mindmap-step-head">
                            <span class="mindmap-step-index">${step.id}</span>
                            <div>
                                <div class="mindmap-step-title">${escapeHtml(projectWorkflowStaticText(getTrackerStepTitle(step)))}</div>
                                <div class="mindmap-step-count">${escapeHtml(projectWorkflowText('roadmap.appliedCount', '{count} đầu việc áp dụng', { count: stepRows.length }))}</div>
                            </div>
                        </div>
                        <div class="mindmap-task-list">
                            ${branchHtml || `<div class="mindmap-task"><strong>${escapeHtml(projectWorkflowText('roadmap.noMatchingTasks', 'Không có đầu việc phù hợp bộ lọc'))}</strong></div>`}
                            ${moreCount > 0 ? `<div class="mindmap-more">${escapeHtml(projectWorkflowText('roadmap.moreTasks', '+ {count} đầu việc khác, bấm để xem chi tiết', { count: moreCount }))}</div>` : ''}
                        </div>
                    </article>
                `;
    }).join('');

    holder.innerHTML = `
                <section class="legal-work-matrix">
                    <div class="legal-work-matrix-header">
                        <div>
                            <h4>${escapeHtml(projectWorkflowStaticText('Quy trình pháp lý đầu tư dự án xây dựng'))}</h4>
                            <span>${escapeHtml(projectWorkflowText('roadmap.mindmapSummary', 'Mindmap {count} đầu việc và căn cứ pháp lý theo giai đoạn.', { count: totalTasks }))}</span>
                        </div>
                        <div class="roadmap-overview-actions" aria-label="${escapeHtml(projectWorkflowStaticText('Công cụ sơ đồ quy trình'))}">
                            <a class="action-btn-custom roadmap-full-mindmap-btn" href="mindmap.html" target="_blank" rel="noopener noreferrer">
                                <i class="fa-solid fa-diagram-project" aria-hidden="true"></i> ${escapeHtml(projectWorkflowStaticText('Mindmap Tổng thể'))}
                            </a>
                            <a class="action-btn-custom roadmap-flowchart-btn" href="flowchart.html" target="_blank" rel="noopener noreferrer">
                                <i class="fa-solid fa-sitemap" aria-hidden="true"></i> ${escapeHtml(projectWorkflowStaticText('Sơ đồ khối'))}
                            </a>
                        </div>
                    </div>
                    <div class="roadmap-mindmap-scroll">
                        <div class="roadmap-mindmap">
                            <div class="mindmap-branches">
                                ${stepNodes || `<div class="mindmap-step"><div class="mindmap-step-title">${escapeHtml(projectWorkflowText('roadmap.noFilteredData', 'Không có dữ liệu phù hợp với bộ lọc hiện tại.'))}</div></div>`}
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

    const currentStep = activeStepId || (project ? getDerivedProjectActiveStepId(project) : null) || currentActiveStepId || 1;
    const completed = new Set(project ? getDerivedProjectCompletedStepIds(project) : []);
    const isProjectProgress = Boolean(project);
    const flowSteps = steps || (isProjectProgress ? getTrackerSteps(project) : STEPS_DATA);

    const nodes = flowSteps.map(step => {
        let nodeState = isProjectProgress ? 'pending' : 'overview';
        let meta = isProjectProgress
            ? projectWorkflowText('roadmap.flow.next', 'Chưa tới bước')
            : projectWorkflowText('roadmap.flow.step', 'Bước quy trình');
        const stepIcons = ['file-shield', 'clipboard-list', 'comments', 'seedling', 'shield-halved', 'compass-drafting', 'magnifying-glass', 'helmet-safety', 'industry'];
        const stepIcon = stepIcons[step.id - 1] || 'route';
        const nodeTitle = projectWorkflowStaticText(getTrackerStepTitle(step));

        if (isProjectProgress) {
            const stepState = getComplianceStepViewState(project, step, status);
            if (stepState.isDone) {
                nodeState = 'done';
                meta = projectWorkflowText('roadmap.flow.done', 'Đã hoàn thành');
            } else if (stepState.isOverdue) {
                nodeState = 'overdue';
                meta = projectWorkflowText('roadmap.flow.overdue', 'Đang bị trễ');
            } else if (stepState.isActive) {
                nodeState = 'current';
                meta = projectWorkflowText('roadmap.flow.current', 'Đang thực hiện');
            }
        } else {
            nodeState = activeStepId && step.id === currentStep ? 'viewing' : 'overview';
            meta = activeStepId && step.id === currentStep
                ? projectWorkflowText('roadmap.flow.viewing', 'Đang xem')
                : projectWorkflowText('roadmap.flow.step', 'Bước quy trình');
        }

        const isSelected = step.id === currentStep;
        const roadmapClickAttrs = isProjectProgress
            ? `onclick="selectComplianceStep(${getInlineJavaScriptLiteral(project.id)}, ${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectComplianceStep(${getInlineJavaScriptLiteral(project.id)}, ${step.id}); }"`
            : `onclick="selectStep(${step.id})" role="button" tabindex="0" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectStep(${step.id}); }"`;

        return `
                    <div class="flow-node ${nodeState} ${isSelected ? 'selected' : ''}" data-step-id="${step.id}" title="${nodeTitle}" ${roadmapClickAttrs}>
                        <div class="flow-node-header">
                            <span class="flow-node-badge">${step.id}</span>
                            <span class="flow-node-icon"><i class="fa-solid fa-${stepIcon}" aria-hidden="true"></i></span>
                        </div>
                        <div class="flow-node-title">${nodeTitle}</div>
                        <div class="flow-node-meta">${meta}</div>
                    </div>
                `;
    }).join('');

    return `
                <section class="flow-board ${compact ? 'compact' : ''}">
                    <div class="flow-board-title">
                        <h4>${escapeHtml(projectWorkflowStaticText(title))}</h4>
                        ${isProjectProgress ? `
                            <div class="flow-legend">
                                <span><i class="legend-dot done" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('roadmap.flow.legend.done', 'Xong'))}</span>
                                <span><i class="legend-dot current" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('roadmap.flow.legend.current', 'Đang thực hiện'))}</span>
                                <span><i class="legend-dot warning" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('roadmap.flow.legend.warning', 'Cảnh báo'))}</span>
                                <span><i class="legend-dot overdue" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('roadmap.flow.legend.overdue', 'Trễ'))}</span>
                            </div>
                        ` : `
                            <div class="flow-legend">
                                <span>${escapeHtml(projectWorkflowText('roadmap.flow.help', 'Bấm vào từng khối để xem đầu việc và căn cứ pháp lý; sơ đồ này không thể hiện tiến độ dự án'))}</span>
                            </div>
                        `}
                    </div>
                    <div class="flow-strip">${nodes}</div>
                </section>
            `;
}

function showProjectDashboard(options = {}) {
    const syncHistory = options?.syncHistory !== false;
    if (options?.skipDraftGuard !== true
        && typeof confirmProjectScheduleDraftNavigation === 'function'
        && !confirmProjectScheduleDraftNavigation()) {
        return false;
    }
    if (projectWorkflowState.drawer?.open && typeof closeProjectWorkItemDrawer === 'function') {
        closeProjectWorkItemDrawer({ force: true, restoreFocus: false, syncHistory: false });
    }
    currentActiveProjectId = null;
    currentActiveStepId = null;
    projectWorkflowState.activeProjectId = null;
    projectWorkflowState.isDeadlineMode = false;
    projectWorkflowState.deadlineModeStepId = null;
    if (syncHistory) {
        window.DLegalUiState?.replaceUiState?.({
            tab: 'tracker',
            project: '',
            step: '',
            item: '',
            drawerTab: ''
        });
    }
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
    document.getElementById('trackerDashboardLink')?.classList.add('active');
    const group = document.getElementById('trackerDashboardGroup');
    if (group) group.classList.remove('expanded');
    renderTracker();
}

function requireProjectEditAccess(projectId = '') {
    if (projectId && canEditProjectInfo(projectId)) return true;
    if (!projectId && typeof canEditProjectWorkspace === 'function' && canEditProjectWorkspace()) return true;
    window.dLegalAuthUI?.openModal?.();
    return false;
}

function requireProjectCreateAccess() {
    if (typeof canCreateProjectWorkspace === 'function' && canCreateProjectWorkspace()) return true;
    showProjectWorkflowToast('Bạn không có quyền tạo dự án.', 'warning');
    return false;
}

function getProjectWorkItemCatalogMetadata(stepId, item) {
    const normalizedStepId = Number(stepId);
    const itemKey = String(item?.key || '').trim();
    if (!Number.isInteger(normalizedStepId) || !itemKey) return null;
    const baseItemKey = itemKey.replace(/__(?:amendment)_([1-9]\d*)$/, '');
    return (STEP_DOCUMENTS[normalizedStepId] || []).find(candidate => (
        String(candidate?.key || '').trim() === itemKey
        || String(candidate?.key || '').trim() === baseItemKey
    )) || null;
}

function getStepDocuments(project, stepId, iterationId = null) {
    const numStepId = Number(stepId);
    const configuredItems = project?.workflowWorkItems && typeof project.workflowWorkItems === 'object'
        ? project.workflowWorkItems[String(numStepId)]
        : undefined;
    // A project snapshot may intentionally contain an empty configured list
    // (all items disabled). Only projects without a snapshot fall back to the
    // bundled catalog, preserving legacy projects and their existing records.
    const migratedConfiguredItems = Array.isArray(configuredItems)
        ? window.DLegalProjectRequirements?.mergeLegacyWorkflowItems?.(
            numStepId,
            configuredItems,
            window.DLEGAL_PROJECT_WORKFLOW_STEPS || STEP_DOCUMENTS
        ) || configuredItems
        : configuredItems;
    const rawBaseItems = Array.isArray(migratedConfiguredItems)
        ? migratedConfiguredItems
        : (STEP_DOCUMENTS[numStepId] || STEP_DOCUMENTS[stepId] || []);
    let baseItems = rawBaseItems.map((item, idx) => {
        const normalizedItem = {
            ...item,
            isBase: true,
            key: item.key || `base_${numStepId}_${idx}`
        };
        const catalogItem = getProjectWorkItemCatalogMetadata(numStepId, normalizedItem);
        if (!catalogItem) return normalizedItem;
        return {
            ...normalizedItem,
            isAutoFromStep1: normalizedItem.isAutoFromStep1 === true || catalogItem.isAutoFromStep1 === true,
            isAutoFromStep6: normalizedItem.isAutoFromStep6 === true || catalogItem.isAutoFromStep6 === true,
            isConditionalPermit: normalizedItem.isConditionalPermit === true || catalogItem.isConditionalPermit === true
        };
    });
    // Resolve context-sensitive labels and applicability at read time.  The
    // stored project snapshot remains backward compatible while the same
    // policy is shared by Admin and Tracker.
    const requirementsResolver = window.DLegalProjectRequirements?.resolveWorkflowItems;
    if (typeof requirementsResolver === 'function') {
        baseItems = requirementsResolver(numStepId, baseItems, project);
    }
    const scopedCustomItems = getIterationScopedProjectValue(project, 'customStepItems', numStepId, iterationId);
    const customItems = Array.isArray(scopedCustomItems)
        ? scopedCustomItems
        : [];

    let allItems = [...baseItems, ...customItems];

    const deletedKeys = getIterationScopedProjectValue(project, 'deletedStepItemKeys', numStepId, iterationId);
    if (Array.isArray(deletedKeys) && deletedKeys.length > 0) {
        const deletedSet = new Set(deletedKeys);
        allItems = allItems.filter(item => !deletedSet.has(item.key) && !deletedSet.has(item.text));
    }

    const titleOverrides = getIterationScopedProjectValue(project, 'stepItemTitleOverrides', numStepId, iterationId);
    if (titleOverrides && typeof titleOverrides === 'object') {
        allItems = allItems.map(item => {
            const override = titleOverrides[item.key] || titleOverrides[item.text];
            return override ? { ...item, text: override } : item;
        });
    }

    return allItems;
}

function getStepProgressForProject(project, stepId) {
    const items = getStepDocuments(project, stepId);
    if (items.length === 0) return 0;

    let completedCount = 0;
    let applicableCount = 0;
    items.forEach((item, idx) => {
        if (isItemNotApplicable(project, stepId, idx, item)) return;
        applicableCount += 1;
        if (isItemCompleted(project, stepId, idx, item)) {
            completedCount++;
        }
    });

    return applicableCount ? Math.round((completedCount / applicableCount) * 100) : 100;
}

function getComplianceStepViewState(project, step, status) {
    const progress = getStepProgressForProject(project, step.id);
    const items = getStepDocuments(project, step.id);
    const entries = items.map((item, index) => ({ item, record: getProjectWorkItemRecord(project, step.id, index, item) }));
    const records = entries.map(entry => entry.record);
    const hasRevisionRequest = records.some(record => record.status === PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED);
    const hasActivity = records.some(record => [
        PROJECT_WORK_ITEM_STATUS.IN_PROGRESS,
        PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT,
        PROJECT_WORK_ITEM_STATUS.COMPLETED,
        PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED
    ].includes(record.status));
    const applicableEntries = entries.filter(({ record }) => record.status !== PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE);
    const isCustomProcedureWithoutItems = Boolean(step?.isCustomWorkflowStep) && entries.length === 0;
    const isComplete = !isCustomProcedureWithoutItems && (applicableEntries.length === 0 || applicableEntries.every(({ item, record }) => (
        isProjectWorkItemCompletionConfirmed(record, item)
    )));
    const isActive = !isComplete && (step.id === getDerivedProjectActiveStepId(project) || hasActivity);
    const startDate = project.startDates?.[step.id] || '';
    const deadline = project.deadlines?.[step.id] || '';
    const today = getLocalToday();
    const deadlineDate = deadline ? parseDateInput(deadline) : null;
    const isOverdue = !isComplete && deadlineDate && deadlineDate < today;
    const assignment = getStepAssignmentSummary(project, step.id);
    const cardClass = isComplete ? 'done' : isOverdue ? 'overdue' : hasRevisionRequest ? 'needs-revision' : isActive ? 'active' : 'pending';
    const badgeText = isComplete
        ? projectWorkflowText('report.status.completed', 'Hoàn thành')
        : isOverdue
            ? projectWorkflowText('report.status.delayed', 'Đang bị trễ')
            : hasRevisionRequest
                ? projectWorkflowText('report.status.revisionRequired', 'Cần chỉnh sửa')
                : isActive
                    ? projectWorkflowText('report.status.inProgress', 'Đang thực hiện')
                    : projectWorkflowText('report.status.pending', 'Chờ xử lý');
    const statusTone = isComplete ? 'green' : isOverdue ? 'red' : hasRevisionRequest ? 'orange' : isActive ? 'blue' : 'gray';
    return { isDone: isComplete, isActive, isOverdue, progress, startDate, deadline, items, assignment, cardClass, badgeText, statusTone };
}

function openChecklistTemplateFile(stepId, itemIndex, fileIndex = 0) {
    const proj = projectWorkflowState.activeProject || (typeof projects !== 'undefined' ? projects[0] : null);
    const items = proj ? getStepDocuments(proj, Number(stepId)) : (STEP_DOCUMENTS[stepId] || []);
    const item = items?.[itemIndex];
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
                            <i class="fa-regular fa-file-word" aria-hidden="true"></i> ${escapeHtml(file.label)}
                        </button>
                        <a class="checklist-template-btn" href="${encodeURI(file.path)}" download onclick="event.stopPropagation()">
                            <i class="fa-solid fa-download" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('common.download', 'Tải'))}
                        </a>
                    `).join('')}
                </div>
            `;
}

function projectWorkflowTimestampToDate(value) {
    if (!value) return null;
    if (typeof value.toDate === 'function') return value.toDate();
    if (Number.isFinite(value.seconds)) return new Date(value.seconds * 1000);
    if (Number.isFinite(value._seconds)) return new Date(value._seconds * 1000);
    if (value instanceof Date) return value;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function formatProjectWorkflowDateTime(value, fallback = 'Chưa cập nhật') {
    const date = projectWorkflowTimestampToDate(value);
    if (!date) return fallback;
    if (window.DLegalI18n?.formatDate) {
        return window.DLegalI18n.formatDate(date, {
            day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
        });
    }
    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
    }).format(date);
}

function formatProjectWorkflowDate(value, fallback = 'Chưa cập nhật') {
    const normalized = String(value || '').trim();
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(normalized);
    if (dateOnly) {
        const date = new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
        return window.DLegalI18n?.formatDate
            ? window.DLegalI18n.formatDate(date, { day: '2-digit', month: '2-digit', year: 'numeric' })
            : `${dateOnly[3]}/${dateOnly[2]}/${dateOnly[1]}`;
    }
    const date = projectWorkflowTimestampToDate(value);
    if (!date) return fallback;
    return new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit', month: '2-digit', year: 'numeric'
    }).format(date);
}

function getProjectWorkItemLatestRevisionNo(record) {
    const value = Number(record?.latestRevision?.revisionNo ?? record?.latestRevision ?? 0);
    return Number.isInteger(value) && value > 0 ? value : 0;
}

function getProjectWorkItemRevisionCycle(record) {
    const latestRevisionNo = getProjectWorkItemLatestRevisionNo(record);
    const latestRevisionId = String(record?.latestRevisionId || '');
    const status = String(record?.status || PROJECT_WORK_ITEM_STATUS.NOT_STARTED);
    const nextRevisionNo = latestRevisionNo + 1;

    if (status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE) {
        return {
            revisionNo: 0,
            shortLabel: '—',
            stateLabel: 'Không áp dụng',
            label: 'Không áp dụng',
            tone: 'muted',
            isVerifiedComplete: false,
            isLegacyComplete: false
        };
    }
    if (status === PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT) {
        return {
            revisionNo: latestRevisionNo,
            shortLabel: latestRevisionNo ? `R${latestRevisionNo}` : '—',
            stateLabel: 'Đã check-in',
            label: latestRevisionNo ? `R${latestRevisionNo} đã check-in` : 'Đã check-in · Chờ kết quả',
            tone: 'info',
            isVerifiedComplete: Boolean(latestRevisionNo && latestRevisionId),
            isLegacyComplete: false
        };
    }
    if (status === PROJECT_WORK_ITEM_STATUS.COMPLETED) {
        if (record?.isAutoLinked) {
            return {
                revisionNo: latestRevisionNo,
                shortLabel: latestRevisionNo ? `R${latestRevisionNo}` : 'Liên kết',
                stateLabel: 'Đã check-in',
                label: latestRevisionNo ? `R${latestRevisionNo} đã check-in` : 'Hoàn thành từ đầu việc liên kết',
                tone: 'success',
                isVerifiedComplete: Boolean(latestRevisionNo && latestRevisionId),
                isLegacyComplete: false
            };
        }
        if (latestRevisionNo && latestRevisionId) {
            return {
                revisionNo: latestRevisionNo,
                shortLabel: `R${latestRevisionNo}`,
                stateLabel: 'Đã check-in',
                label: `R${latestRevisionNo} đã check-in`,
                tone: 'success',
                isVerifiedComplete: true,
                isLegacyComplete: false
            };
        }
        if (latestRevisionNo) {
            return {
                revisionNo: latestRevisionNo,
                shortLabel: `R${latestRevisionNo}`,
                stateLabel: 'Cần kiểm tra',
                label: `R${latestRevisionNo} thiếu liên kết xác minh`,
                tone: 'warning',
                isVerifiedComplete: false,
                isLegacyComplete: false
            };
        }
        return {
            revisionNo: 0,
            shortLabel: 'Dữ liệu cũ',
            stateLabel: 'Đã xong',
            label: 'Hoàn thành lịch sử — chưa có revision',
            tone: 'success',
            isVerifiedComplete: false,
            isLegacyComplete: true
        };
    }
    if (status === PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED) {
        return {
            revisionNo: nextRevisionNo,
            shortLabel: `R${nextRevisionNo}`,
            stateLabel: 'Cần chỉnh sửa',
            label: `R${nextRevisionNo} cần chỉnh sửa`,
            tone: 'warning',
            isVerifiedComplete: false,
            isLegacyComplete: false
        };
    }
    if (status === PROJECT_WORK_ITEM_STATUS.IN_PROGRESS) {
        return {
            revisionNo: nextRevisionNo,
            shortLabel: `R${nextRevisionNo}`,
            stateLabel: 'Đang thực hiện',
            label: `R${nextRevisionNo} đang thực hiện`,
            tone: 'info',
            isVerifiedComplete: false,
            isLegacyComplete: false
        };
    }
    return {
        revisionNo: nextRevisionNo,
        shortLabel: `R${nextRevisionNo}`,
        stateLabel: projectWorkflowText('revision.planned', 'Dự kiến', { revision: '' }).trim(),
        label: `R${nextRevisionNo}`,
        tone: 'neutral',
        isVerifiedComplete: false,
        isLegacyComplete: false
    };
}

function getProjectWorkItemRevisionTableLabel(revisionCycle) {
    const shortLabel = String(revisionCycle?.shortLabel || '').trim();
    return shortLabel === 'Dữ liệu cũ' ? 'Cũ' : shortLabel || '—';
}

function getProjectWorkItemAssigneeLabel(record) {
    const names = getProjectWorkItemAssigneeNames(record);
    if (names.length) return names.join(', ');
    if (hasProjectWorkItemAssignees(record)) return `${getProjectWorkItemAssigneeUids(record).length} người phụ trách`;
    if (record?.isLegacyFallback && record?.legacyAssigneeLabel) return String(record.legacyAssigneeLabel);
    return 'Chưa phân công';
}

function renderProjectWorkItemAssigneeControl(project, step, item, itemIndex, record) {
    if (isProjectWorkItemInherited(item)) {
        const inheritedStepId = getProjectWorkItemInheritedStepId(item);
        const assigneeNames = getProjectWorkItemAssigneeNames(record);
        const assigneeUids = getProjectWorkItemAssigneeUids(record);
        const memberList = (projectWorkflowState.members || []);
        const avatarsHtml = assigneeUids.map(uid => {
            const member = memberList.find(candidate => String(candidate.uid) === String(uid))
                || { displayName: record.assignees?.[uid] || 'Người phụ trách' };
            return renderProjectAssigneeAvatar(member);
        }).join('');
        const inheritedLabel = assigneeNames.join(', ') || 'Theo bước nguồn';
        const title = `Tự động đồng bộ theo người phụ trách của Bước ${inheritedStepId}: ${inheritedLabel}`;
        return `<span class="pwi-assignee pwi-assignee--linked pwi-assignee--avatar-only" title="${escapeHtml(title)}">
            ${avatarsHtml ? `<span class="pwi-assignee-avatar-stack">${avatarsHtml}</span>` : '<i class="fa-solid fa-link" aria-hidden="true"></i>'}
        </span>`;
    }

    const assigneeNames = getProjectWorkItemAssigneeNames(record);
    const assigneeUids = getProjectWorkItemAssigneeUids(record);
    const fullTitle = assigneeNames.length ? assigneeNames.join(', ') : (record.legacyAssigneeLabel || 'Chưa phân công người phụ trách');

    if (!canManageProjectWorkItems()) {
        const legacyClass = !hasProjectWorkItemAssignees(record) && record.legacyAssigneeLabel ? ' pwi-assignee--legacy' : '';
        const memberList = (projectWorkflowState.members || []);
        const avatarsHtml = assigneeUids.map(uid => {
            const member = memberList.find(m => String(m.uid) === String(uid)) || { displayName: record.assignees?.[uid] || 'Người phụ trách' };
            return renderProjectAssigneeAvatar(member);
        }).join('');
        return `<span class="pwi-assignee${legacyClass} pwi-assignee--avatar-only" title="${escapeHtml(fullTitle)}">${avatarsHtml || `<span class="pwi-assignee-avatar">${escapeHtml(getProjectAssigneeInitials(fullTitle))}</span>`}</span>`;
    }

    if (!projectWorkflowState.membersLoaded) {
        return `
            <button type="button" class="pwi-assignee pwi-assignee--button pwi-assignee--avatar-only" title="${escapeHtml(fullTitle)}" onclick="event.stopPropagation(); ensureProjectAssignableMembers();" ${projectWorkflowState.membersLoading ? 'disabled' : ''}>
                <span class="pwi-assignee-avatar pwi-assignee-avatar--unassigned" title="Đang tải danh sách thành viên..."><i class="fa-solid ${projectWorkflowState.membersLoading ? 'fa-spinner fa-spin' : 'fa-user-plus'}" aria-hidden="true"></i></span>
            </button>
        `;
    }

    const memberList = (projectWorkflowState.members || []);
    const avatarsHtml = assigneeUids.map(uid => {
        const member = memberList.find(m => String(m.uid) === String(uid)) || { displayName: record.assignees?.[uid] || 'Người phụ trách' };
        return renderProjectAssigneeAvatar(member);
    }).join('');

    return `
        <button type="button" class="pwi-assignee pwi-assignee--button pwi-assignee--avatar-only" title="${escapeHtml(fullTitle)} (Bấm để thay đổi)"
                aria-label="Người phụ trách: ${escapeHtml(fullTitle)}"
                onclick="event.stopPropagation(); openProjectWorkItemAssigneeDialog(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex});">
            ${avatarsHtml ? `<span class="pwi-assignee-avatar-stack">${avatarsHtml}</span>` : `<span class="pwi-assignee-avatar pwi-assignee-avatar--unassigned" title="Chưa phân công người phụ trách"><i class="fa-solid fa-user-plus" aria-hidden="true"></i></span>`}
        </button>
    `;
}

function renderProjectWorkItemStatusControl(project, step, item, itemIndex, record) {
    const displayStatus = getProjectWorkItemDisplayStatus(record, item);
    if (!displayStatus.result) {
        if (canPromptProjectWorkItemResult(record, item) && canUpdateProjectWorkItem(record, item)) {
            const revisionLabel = getProjectWorkItemRevisionTableLabel(getProjectWorkItemRevisionCycle(record));
            return `
                <button type="button" class="pwi-status-badge pwi-status-badge--info pwi-result-link"
                        title="Đã check-in · Ghi nhận kết quả"
                        aria-label="Đã check-in; ghi nhận kết quả ${escapeHtml(revisionLabel)} cho đầu việc ${escapeHtml(item.text)}"
                        onclick="event.stopPropagation(); openProjectWorkItemResultCapture(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex});">
                    <span>Chờ kết quả</span>
                </button>
            `;
        }
        return `<span class="pwi-status-badge pwi-status-badge--${escapeHtml(displayStatus.tone)}">${escapeHtml(displayStatus.label)}</span>`;
    }
    const revisionLabel = getProjectWorkItemRevisionTableLabel(getProjectWorkItemRevisionCycle(record));
    const resultAriaLabel = projectWorkflowText(
        'projectWorkflow.action.viewResultAria',
        `Xem kết quả ${displayStatus.result.subject} của đầu việc ${item.text}, ${revisionLabel}`,
        { result: displayStatus.result.subject, workItem: item.text, revision: revisionLabel }
    );
    return `
        <button type="button" class="pwi-status-badge pwi-status-badge--success pwi-result-link"
                 title="${escapeHtml(displayStatus.result.subject)}"
                aria-label="${escapeHtml(resultAriaLabel)}"
                 onclick="event.stopPropagation(); openProjectWorkItemResult(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex}, ${getInlineJavaScriptLiteral(displayStatus.result.documentId)});">
            <i class="fa-solid fa-link" aria-hidden="true"></i><span>${escapeHtml(projectWorkflowText('projectWorkflow.action.viewResult', 'Xem kết quả'))}</span>
        </button>
    `;
}

function getProjectWorkItemRevisionLabel(record) {
    const revisionCycle = getProjectWorkItemRevisionCycle(record);
    return `R${revisionCycle.revisionNo || getProjectWorkItemLatestRevisionNo(record) + 1}`;
}

function renderProjectWorkItemActionControl(project, step, item, itemIndex, record) {
    let standardAction = '';
    if (!isProjectWorkItemInherited(item) && record.status !== PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE && canUpdateProjectWorkItem(record, item)) {
        const revisionLabel = getProjectWorkItemRevisionLabel(record);
        const checkInLabel = getProjectWorkItemCheckInLabel(revisionLabel);
        const quickAllowed = [PROJECT_WORK_ITEM_STATUS.NOT_STARTED, PROJECT_WORK_ITEM_STATUS.IN_PROGRESS].includes(record.status)
            && !String(record.reopenReason || '').trim();
        if (quickAllowed) {
            standardAction = `
                <button type="button" class="pwi-work-action pwi-work-action--quick"
                        title="${escapeHtml(projectWorkflowText('projectWorkflow.action.quickCheckInTitle', `${checkInLabel} không cần ghi chú hoặc tệp`, { label: checkInLabel }))}"
                        aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.action.quickCheckInAria', `${checkInLabel} nhanh cho đầu việc: ${item.text}`, { label: checkInLabel, workItem: item.text }))}"
                        onclick="event.stopPropagation(); openProjectWorkItemQuickCheckIn(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex});">
                    <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i><span>${escapeHtml(checkInLabel)}</span>
                </button>
            `;
        } else if ([PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED, PROJECT_WORK_ITEM_STATUS.IN_PROGRESS].includes(record.status)) {
            standardAction = `
                <button type="button" class="pwi-work-action"
                        title="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateRevisionTitle', `Cập nhật ${revisionLabel} kèm nội dung hoặc tệp`, { revision: revisionLabel }))}"
                        aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.action.updateRevisionAria', `Mở biểu mẫu cập nhật ${revisionLabel} cho đầu việc: ${item.text}`, { revision: revisionLabel, workItem: item.text }))}"
                        onclick="event.stopPropagation(); openProjectWorkItemDrawer(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex}, { tab: 'revisions' });">
                    <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i><span>${escapeHtml(projectWorkflowText('projectWorkflow.action.updateRevision', `Cập nhật ${revisionLabel}`, { revision: revisionLabel }))}</span>
                </button>
            `;
        } else if (canPromptProjectWorkItemResult(record, item)) {
            standardAction = `
                <button type="button" class="pwi-work-action pwi-work-action--result"
                        aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.action.recordResultAria', `Ghi nhận kết quả cho đầu việc: ${item.text}`, { workItem: item.text }))}"
                        onclick="event.stopPropagation(); openProjectWorkItemResultCapture(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex});">
                    <i class="fa-solid fa-circle-check" aria-hidden="true"></i><span>${escapeHtml(projectWorkflowText('projectWorkflow.action.recordResult', 'Ghi kết quả'))}</span>
                </button>
            `;
        }
    }

    if (item.isCustom) {
        return `
            <div class="pwi-work-action-group">
                ${standardAction}
                <button type="button" class="pwi-work-action pwi-work-action--danger"
                        title="Xóa đầu việc tùy chỉnh này"
                        aria-label="Xóa đầu việc tùy chỉnh: ${escapeHtml(item.text)}"
                        onclick="event.stopPropagation(); deleteCustomWorkItem(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex});">
                    <i class="fa-solid fa-trash-can" aria-hidden="true"></i><span>Xóa</span>
                </button>
            </div>
        `;
    }
    if (isProjectWorkItemInherited(item) || record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE) {
        return '<span class="pwi-work-action-empty" aria-label="Không có thao tác trực tiếp">—</span>';
    }
    if (!canUpdateProjectWorkItem(record, item)) {
        return '<span class="pwi-work-action-empty" aria-label="Không có thao tác trực tiếp">—</span>';
    }

    return standardAction || '<span class="pwi-work-action-empty" aria-label="Không có thao tác trực tiếp">—</span>';
}

function normalizeProjectWorkItemScheduleMode(value) {
    const normalized = String(value || '').trim().toLowerCase();
    return Object.values(PROJECT_WORK_ITEM_SCHEDULE_MODE).includes(normalized)
        ? normalized
        : PROJECT_WORK_ITEM_SCHEDULE_MODE.INHERIT;
}

function getProjectWorkItemStoredScheduleTarget(project, stepId, record, includeDraft = true) {
    const workItemId = String(record?.id || '');
    const stored = project.schedule?.workItemTargets?.[workItemId] || {};
    const cloud = record && Object.prototype.hasOwnProperty.call(record, 'scheduleMode')
        ? {
            mode: record.scheduleMode,
            plannedStartDate: record.plannedStartDate,
            plannedDurationWorkingDays: record.plannedDurationWorkingDays,
            plannedDeadlineDate: record.plannedDeadlineDate,
            predecessorWorkItemId: record.predecessorWorkItemId,
            lagWorkingDays: record.lagWorkingDays,
            scheduleRevision: record.scheduleRevision
        }
        : {};
    const draft = includeDraft ? project.schedule?.draft?.workItemTargets?.[workItemId] || {} : {};
    const storedRevision = Math.max(0, Number(stored.scheduleRevision) || 0);
    const cloudRevision = Math.max(0, Number(cloud.scheduleRevision) || 0);
    const persisted = storedRevision >= cloudRevision ? { ...cloud, ...stored } : { ...stored, ...cloud };
    const target = { ...persisted, ...draft };
    return {
        workItemId,
        stepId: Number(stepId),
        mode: normalizeProjectWorkItemScheduleMode(target.mode),
        plannedStartDate: String(target.plannedStartDate || ''),
        plannedDurationWorkingDays: Math.max(0, Number(target.plannedDurationWorkingDays) || 0),
        plannedDeadlineDate: String(target.plannedDeadlineDate || ''),
        predecessorWorkItemId: String(target.predecessorWorkItemId || ''),
        lagWorkingDays: Math.max(0, Number(target.lagWorkingDays) || 0),
        scheduleRevision: Math.max(0, Number(target.scheduleRevision) || 0)
    };
}

function getProjectWorkItemProcedureScheduleTarget(project, stepId, includeDraft = true) {
    return window.DLegalLinkedDeadline?.getProcedureScheduleTarget?.(project, stepId, includeDraft) || {
        mode: PROJECT_WORK_ITEM_SCHEDULE_MODE.INHERIT,
        plannedStartDate: '',
        plannedDurationWorkingDays: 0,
        plannedDeadlineDate: '',
        predecessorWorkItemId: '',
        lagWorkingDays: 0,
        isInherited: true
    };
}

function getProjectWorkItemEffectiveScheduleTarget(project, stepId, record, includeDraft = true) {
    const isCompleted = isProjectWorkItemCompletionConfirmed(record, null);
    const target = getProjectWorkItemStoredScheduleTarget(project, stepId, record, isCompleted ? false : includeDraft);
    const procedureTarget = getProjectWorkItemProcedureScheduleTarget(project, stepId, includeDraft);
    const hasCanonicalSnapshot = Boolean(
        target.scheduleRevision > 0
        && target.plannedStartDate
        && target.plannedDurationWorkingDays > 0
        && target.plannedDeadlineDate
    );

    if (target.mode === PROJECT_WORK_ITEM_SCHEDULE_MODE.INHERIT && !(isCompleted && hasCanonicalSnapshot)) {
        return {
            ...target,
            ...procedureTarget,
            isInherited: true
        };
    }

    return {
        ...target,
        plannedStartDate: target.plannedStartDate,
        plannedDurationWorkingDays: target.plannedDurationWorkingDays
            || countProjectWorkingDaysInclusive(
                project,
                parseDateInput(target.plannedStartDate),
                parseDateInput(target.plannedDeadlineDate)
            ),
        plannedDeadlineDate: target.plannedDeadlineDate,
        isInherited: target.mode === PROJECT_WORK_ITEM_SCHEDULE_MODE.INHERIT,
        isHistoricalSnapshot: Boolean(isCompleted && hasCanonicalSnapshot)
    };
}

function getWorkingDayDelta(project, fromDate, toDate) {
    const from = parseDateInput(fromDate);
    const to = parseDateInput(toDate);
    if (!from || !to || from.getTime() === to.getTime()) return 0;
    const direction = to > from ? 1 : -1;
    const customHolidays = getProjectCalendarHolidayDates(project);
    let count = 0;
    for (let cursor = addCalendarDays(from, direction); direction > 0 ? cursor <= to : cursor >= to; cursor = addCalendarDays(cursor, direction)) {
        if (!isProjectNonWorkingDay(project, cursor, customHolidays)) count += direction;
    }
    return count;
}

function shiftProjectWorkItemWorkingDate(project, value, workingDayDelta) {
    const date = parseDateInput(value);
    const delta = Number(workingDayDelta) || 0;
    if (!date || delta === 0) return value || '';
    const direction = delta > 0 ? 1 : -1;
    const customHolidays = getProjectCalendarHolidayDates(project);
    let remaining = Math.abs(delta);
    let cursor = new Date(date);
    while (remaining > 0) {
        cursor = addCalendarDays(cursor, direction);
        if (!isProjectNonWorkingDay(project, cursor, customHolidays)) remaining -= 1;
    }
    return formatDateInputValue(cursor);
}

function getProjectWorkItemActualFinish(record, item) {
    if (!isProjectWorkItemCompletionConfirmed(record, item)) return '';
    const value = record.actualCompletionDate || record.latestResultAt || record.completedAt || (record.isLegacyFallback ? record.updatedAt : '') || '';
    const date = projectWorkflowTimestampToDate(value);
    return date ? formatDateInputValue(date) : value;
}

function getProjectWorkItemDeadlineMeta(project, stepId, item, record, includeDraft = true) {
    let target = getProjectWorkItemEffectiveScheduleTarget(project, stepId, record, includeDraft);
    const linkedSourceStepId = getProjectWorkItemInheritedStepId(item) || getProjectWorkItemInheritedStepId(record);
    if (linkedSourceStepId) {
        target = {
            ...target,
            ...getProjectWorkItemProcedureScheduleTarget(project, linkedSourceStepId, includeDraft),
            isLinkedSource: true,
            linkedSourceStepId
        };
    }
    const start = parseDateInput(target.plannedStartDate);
    const deadline = parseDateInput(target.plannedDeadlineDate);
    const planningProject = includeDraft ? getPlanningView(project) : project;
    const scheduleStepId = linkedSourceStepId || stepId;
    const procedureStart = parseDateInput(planningProject.startDates?.[scheduleStepId]);
    const procedureDeadline = parseDateInput(planningProject.deadlines?.[scheduleStepId]);
    const modeLabel = isProjectWorkItemInherited(item)
        ? projectWorkflowText('schedule.fromSourceWorkItem', 'Theo đầu việc nguồn')
        : projectWorkflowText('schedule.withinProcedureWindow', 'Trong khung thủ tục');
    const conflict = Boolean(
        (start && procedureStart && start < procedureStart)
        || (deadline && procedureDeadline && deadline > procedureDeadline)
    );

    if (record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE) {
        return {
            target,
            deadline: null,
            dateLabel: '—',
            statusLabel: projectWorkflowText('schedule.notApplicable', 'Không áp dụng'),
            tone: 'muted',
            modeLabel,
            conflict: false
        };
    }
    if (!deadline) {
        return {
            target,
            deadline: null,
            dateLabel: projectWorkflowText('schedule.notScheduled', 'Chưa đặt'),
            statusLabel: modeLabel,
            tone: 'neutral',
            modeLabel,
            conflict: false
        };
    }

    const actualFinish = parseDateInput(getProjectWorkItemActualFinish(record, item));
    if (actualFinish) {
        const variance = getWorkingDayDelta(project, deadline, actualFinish);
        const statusLabel = variance > 0
            ? projectWorkflowText('schedule.finishedLate', `Xong trễ ${variance} ngày`, { days: variance })
            : variance < 0
                ? projectWorkflowText('schedule.finishedEarly', `Xong sớm ${Math.abs(variance)} ngày`, { days: Math.abs(variance) })
                : projectWorkflowText('schedule.finishedOnTime', 'Xong đúng hạn');
        return {
            target,
            deadline,
            dateLabel: formatProjectWorkflowDate(target.plannedDeadlineDate, projectWorkflowText('schedule.notScheduled', 'Chưa đặt')),
            statusLabel,
            tone: variance > 0 ? 'danger' : 'success',
            modeLabel,
            conflict
        };
    }

    const today = getLocalToday();
    const days = getWorkingDayDelta(project, today, deadline);
    const statusLabel = deadline < today
        ? days < 0
            ? projectWorkflowText('schedule.late', `Trễ ${Math.abs(days)} ngày`, { days: Math.abs(days) })
            : projectWorkflowText('schedule.pastDue', 'Đã quá hạn')
        : deadline.getTime() === today.getTime()
            ? projectWorkflowText('schedule.dueToday', 'Đến hạn hôm nay')
            : days <= 2
                ? projectWorkflowText('schedule.dueSoon', `Sắp hạn · Còn ${Math.max(0, days)} ngày`, { days: Math.max(0, days) })
                : projectWorkflowText('schedule.daysRemaining', `Còn ${days} ngày`, { days });
    return {
        target,
        deadline,
        dateLabel: formatProjectWorkflowDate(target.plannedDeadlineDate, projectWorkflowText('schedule.notScheduled', 'Chưa đặt')),
        statusLabel,
        tone: deadline < today ? 'danger' : days <= 2 ? 'warning' : 'info',
        modeLabel,
        conflict
    };
}

function renderProjectWorkItemDeadlineDisplay(project, step, item, record, extraClass = '') {
    const meta = getProjectWorkItemDeadlineMeta(project, step.id, item, record, true);
    const titleParts = [meta.deadline ? `Deadline ${meta.dateLabel}` : meta.dateLabel, meta.statusLabel];
    if (meta.conflict) titleParts.push(projectWorkflowText('schedule.outsideProcedureWindow', 'Ngoài khung thủ tục'));
    return `
        <span class="pwi-deadline-display pwi-deadline-display--${escapeHtml(meta.tone)} ${escapeHtml(extraClass)}" title="${escapeHtml(titleParts.join(' · '))}">
            ${meta.deadline
                ? `<time datetime="${escapeHtml(meta.target.plannedDeadlineDate)}">${escapeHtml(meta.dateLabel)}</time>`
                : `<span class="pwi-deadline-empty">${escapeHtml(meta.dateLabel)}</span>`}
            <small>${escapeHtml(meta.statusLabel)}</small>
            ${meta.conflict ? `<em><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('schedule.outsideProcedureWindow', 'Ngoài khung thủ tục'))}</em>` : ''}
        </span>
    `;
}

function renderProjectWorkItemDeadlineEditor(project, step, item, itemIndex, record) {
    const meta = getProjectWorkItemDeadlineMeta(project, step.id, item, record, true);
    const target = meta.target;
    const locked = isProjectWorkItemInherited(item)
        || record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE
        || isProjectWorkItemCompletionConfirmed(record, item)
        || !canManageProjectSchedule(project.id);
    const planningProject = getPlanningView(project);
    const procedureStartDate = String(planningProject.startDates?.[step.id] || '');
    const procedureDeadlineDate = String(planningProject.deadlines?.[step.id] || '');
    const minimumDeadlineDate = [procedureStartDate, target.plannedStartDate]
        .filter(Boolean)
        .sort()
        .at(-1) || '';
    const displayValue = formatVietnamDate(target.plannedDeadlineDate);
    const nativeValue = formatDateInputValue(target.plannedDeadlineDate);
    return `
        <div class="pwi-deadline-editor ${meta.conflict ? 'has-conflict' : ''}"${meta.conflict ? ' title="Deadline đầu việc nằm ngoài khung thủ tục"' : ''}>
            <span class="pwi-date-picker is-editing">
                <input type="text"
                       class="pwi-date-display-input"
                       inputmode="numeric"
                       placeholder="dd/mm/yyyy"
                       autocomplete="off"
                       value="${escapeHtml(displayValue)}"
                       ${locked ? 'disabled' : ''}
                       aria-label="Deadline: ${escapeHtml(item.text)}"
                       onchange="handlePwiDisplayDateChange(this, ${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex});">
                <input type="date"
                       class="pwi-date-native-input pwi-deadline-date-input"
                       tabindex="-1"
                       aria-hidden="true"
                       value="${escapeHtml(nativeValue)}"
                       ${minimumDeadlineDate ? `min="${escapeHtml(minimumDeadlineDate)}"` : ''}
                       ${procedureDeadlineDate ? `max="${escapeHtml(procedureDeadlineDate)}"` : ''}
                       ${locked ? 'disabled' : ''}
                       onchange="handlePwiNativeDateChange(this, ${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${itemIndex});">
                <button type="button"
                        class="pwi-date-picker-btn"
                        aria-label="Chọn ngày deadline"
                        ${locked ? 'disabled' : ''}
                        onclick="triggerPwiNativePicker(this);">
                    <i class="fa-regular fa-calendar" aria-hidden="true"></i>
                </button>
            </span>
            ${meta.conflict ? '<span class="pwi-deadline-conflict" aria-label="Ngoài khung thủ tục"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i></span>' : ''}
        </div>
    `;
}

function renderComplianceStepChecklist(project, step, state) {
    const items = state.items || [];
    if (items.length === 0) {
        return '<div class="checklist-empty-state">Chưa có hồ sơ chi tiết cho bước này.</div>';
    }

    const isDeleteMode = Boolean(projectWorkflowState.isDeleteMode && projectWorkflowState.deleteModeStepId === Number(step.id));
    const isEditMode = Boolean(projectWorkflowState.isEditMode && projectWorkflowState.editModeStepId === Number(step.id));
    const isDeadlineMode = Boolean(projectWorkflowState.isDeadlineMode && projectWorkflowState.deadlineModeStepId === Number(step.id));
    const derivedPermitProfile = project.workflowRequirementProfile?.permit
        ? project.workflowRequirementProfile
        : window.DLegalProjectRequirements?.deriveProjectRequirements?.(project);
    const derivedPermitStatus = project.appraisalType === 'cqcm'
        ? 'exempt_confirmed'
        : (derivedPermitProfile?.permit?.status || (project.isPermitExempt === true ? 'exempt_confirmed' : 'review_required'));
    const projectSyncState = projectWorkflowState.projectStatus.get(String(project.id));
    const syncNotice = projectSyncState?.status === 'error'
        ? `<div class="pwi-sync-notice pwi-sync-notice--error" role="alert"><i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i><span>${escapeHtml(projectSyncState.message || 'Không thể đồng bộ đầu việc. Đang hiển thị dữ liệu cũ.')}</span></div>`
        : projectSyncState?.status === 'loading'
            ? '<div class="pwi-sync-notice" role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Đang đồng bộ đầu việc...</span></div>'
            : projectSyncState?.status === 'legacy'
                ? '<div class="pwi-sync-notice" role="status"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i><span>Đang hiển thị dữ liệu lịch sử; chức năng check-in chưa sẵn sàng.</span></div>'
                : '';

    const isAdjustingSchedule = Boolean(project.schedule?.draft?.adjustingSteps?.[step.id]);
    const isEditingScheduleOnTable = isAdjustingSchedule || isDeadlineMode;
    const rowsHtml = items.map((item, idx) => {
        const record = getProjectWorkItemRecord(project, step.id, idx, item);
        const comment = getChecklistComment(project, step.id, idx);
        const statusMeta = getProjectWorkItemDisplayStatus(record, item);
        const revisionCycle = getProjectWorkItemRevisionCycle(record);
        const isLocked = isProjectWorkItemInherited(item) || record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE;
        const canComment = getProjectWorkflowAccessState().canEdit === true;
        const inheritedStepId = getProjectWorkItemInheritedStepId(item);
        const note = inheritedStepId
            ? `<span class="checklist-note-inline">Tự động liên kết từ Bước ${inheritedStepId}</span>`
            : record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE
                ? '<span class="checklist-note-inline">Miễn cấp phép theo điều kiện dự án</span>'
                : '';
        const commentHtml = comment?.text ? `
            <div class="checklist-comment-child pwi-work-comment-note ${comment.done ? 'done' : ''}" role="note">
                ${canComment ? `
                    <button type="button" class="comment-check-btn" title="${comment.done ? 'Mở lại comment' : 'Đánh dấu đã xử lý'}" aria-label="${comment.done ? 'Mở lại' : 'Đánh dấu đã xử lý'} comment đầu việc" onclick="event.stopPropagation(); toggleChecklistCommentDone(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                        <i class="fa-solid fa-check" aria-hidden="true"></i>
                    </button>
                ` : '<span class="pwi-work-comment-status" aria-hidden="true"><i class="fa-regular fa-note-sticky" aria-hidden="true"></i></span>'}
                <span>${escapeHtml(comment.text)}</span>
                ${canComment ? `
                    <button type="button" class="comment-edit-btn" title="Sửa comment" aria-label="Sửa comment đầu việc" onclick="event.stopPropagation(); openChecklistCommentModal(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                        <i class="fa-regular fa-pen-to-square" aria-hidden="true"></i>
                    </button>
                    <button type="button" class="comment-delete-btn" title="Xóa comment" aria-label="Xóa comment đầu việc" onclick="event.stopPropagation(); deleteChecklistComment(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                        <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
                    </button>
                ` : ''}
            </div>
        ` : '';

        return `
            <tr class="pwi-work-row pwi-work-row--${statusMeta.tone} ${isLocked ? 'pwi-work-row--locked' : ''} ${comment?.text ? 'pwi-work-row--has-comment' : ''}" data-work-item-id="${escapeHtml(record.id)}">
                ${isDeleteMode ? `
                    <td class="pwi-work-select-cell">
                        <input type="checkbox"
                               class="pwi-delete-item-checkbox"
                               data-item-index="${idx}"
                               onchange="updateBatchDeleteCount()">
                    </td>
                ` : ''}
                <td class="pwi-work-index-cell"><span>${idx + 1}</span></td>
                <th scope="row" class="pwi-work-title-cell">
                    <div class="pwi-work-title-main">
                        ${isEditMode ? `
                            <input type="text"
                                   class="pwi-edit-item-title-input"
                                   data-item-index="${idx}"
                                   value="${escapeHtml(item.text)}"
                                   onclick="event.stopPropagation();">
                        ` : `
                            <button type="button" class="pwi-work-title-button" onclick="event.stopPropagation(); openProjectWorkItemDrawer(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});" aria-label="Mở chi tiết đầu việc: ${escapeHtml(item.text)}" title="Mở chi tiết đầu việc">
                                <strong>${escapeHtml(item.text)}</strong>
                                ${note}
                                ${renderProjectWorkItemDeadlineDisplay(project, step, item, record, 'pwi-mobile-deadline')}
                            </button>
                        `}
                        ${canComment && !comment?.text ? `
                            <button type="button"
                                    class="pwi-work-comment-trigger"
                                    title="Thêm comment đầu việc"
                                    aria-label="Thêm comment cho đầu việc: ${escapeHtml(item.text)}"
                                    onclick="event.stopPropagation(); openChecklistCommentModal(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                                <i class="fa-solid fa-plus" aria-hidden="true"></i>
                            </button>
                        ` : ''}
                    </div>
                    ${commentHtml}
                </th>
                <td class="pwi-work-assignee-cell">
                    ${renderProjectWorkItemAssigneeControl(project, step, item, idx, record)}
                </td>
                <td class="pwi-work-status-cell">
                    ${renderProjectWorkItemStatusControl(project, step, item, idx, record)}
                </td>
                <td class="pwi-work-revision-cell">
                    <span class="pwi-revision-badge" title="${escapeHtml(revisionCycle.label)}">${escapeHtml(getProjectWorkItemRevisionTableLabel(revisionCycle))}</span>
                </td>
                <td class="pwi-work-deadline-cell">
                    ${isEditingScheduleOnTable
                        ? renderProjectWorkItemDeadlineEditor(project, step, item, idx, record)
                        : renderProjectWorkItemDeadlineDisplay(project, step, item, record)}
                </td>
                <td class="pwi-work-action-cell">
                    ${renderProjectWorkItemActionControl(project, step, item, idx, record)}
                </td>
            </tr>
        `;
    }).join('');

    const mobileCardsHtml = items.map((item, idx) => {
        const record = getProjectWorkItemRecord(project, step.id, idx, item);
        const comment = getChecklistComment(project, step.id, idx);
        const statusMeta = getProjectWorkItemDisplayStatus(record, item);
        const revisionCycle = getProjectWorkItemRevisionCycle(record);
        const isLocked = isProjectWorkItemInherited(item) || record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE;
        const canComment = canManageProjectResults(project.id);
        const inheritedStepId = getProjectWorkItemInheritedStepId(item);
        const note = inheritedStepId
            ? `<span class="checklist-note-inline">Tự động liên kết từ Bước ${inheritedStepId}</span>`
            : record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE
                ? '<span class="checklist-note-inline">Miễn cấp phép theo lựa chọn thẩm định</span>'
                : '';
        const commentHtml = comment?.text ? `
            <div class="checklist-comment-child pwi-work-comment-note ${comment.done ? 'done' : ''}" role="note">
                ${canComment ? `
                    <button type="button" class="comment-check-btn" title="${comment.done ? 'Mở lại comment' : 'Đánh dấu đã xử lý'}" aria-label="${comment.done ? 'Mở lại' : 'Đánh dấu đã xử lý'} comment đầu việc" onclick="event.stopPropagation(); toggleChecklistCommentDone(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                        <i class="fa-solid fa-check" aria-hidden="true"></i>
                    </button>
                ` : '<span class="pwi-work-comment-status" aria-hidden="true"><i class="fa-regular fa-note-sticky" aria-hidden="true"></i></span>'}
                <span>${escapeHtml(comment.text)}</span>
                ${canComment ? `
                    <button type="button" class="comment-edit-btn" title="Sửa comment" aria-label="Sửa comment đầu việc" onclick="event.stopPropagation(); openChecklistCommentModal(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                        <i class="fa-regular fa-pen-to-square" aria-hidden="true"></i>
                    </button>
                    <button type="button" class="comment-delete-btn" title="Xóa comment" aria-label="Xóa comment đầu việc" onclick="event.stopPropagation(); deleteChecklistComment(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                        <i class="fa-regular fa-trash-can" aria-hidden="true"></i>
                    </button>
                ` : ''}
            </div>
        ` : '';
        const addCommentHtml = canComment && !comment?.text ? `
            <button type="button" class="pwi-work-comment-trigger" title="Thêm comment đầu việc" aria-label="Thêm comment cho đầu việc: ${escapeHtml(item.text)}" onclick="event.stopPropagation(); openChecklistCommentModal(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});">
                <i class="fa-solid fa-plus" aria-hidden="true"></i>
            </button>
        ` : '';
        return `
            <article class="pwi-work-card pwi-work-card--${statusMeta.tone} ${isLocked ? 'pwi-work-card--locked' : ''}" data-work-item-id="${escapeHtml(record.id)}">
                <div class="pwi-work-card-head">
                    ${isDeleteMode ? `<label class="pwi-work-card-select"><input type="checkbox" class="pwi-delete-item-checkbox" data-item-index="${idx}" onchange="updateBatchDeleteCount()"><span>Chọn</span></label>` : ''}
                    <span class="pwi-work-card-index">STT ${idx + 1}</span>
                    ${isEditMode ? `<input type="text" class="pwi-edit-item-title-input" data-item-index="${idx}" value="${escapeHtml(item.text)}" onclick="event.stopPropagation();">` : `<button type="button" class="pwi-work-card-title" onclick="event.stopPropagation(); openProjectWorkItemDrawer(${getInlineJavaScriptLiteral(project.id)}, ${step.id}, ${idx});"><strong>${escapeHtml(item.text)}</strong>${note}</button>`}
                    ${addCommentHtml}
                </div>
                ${commentHtml}
                <dl class="pwi-work-card-meta">
                    <div><dt>Trạng thái</dt><dd>${renderProjectWorkItemStatusControl(project, step, item, idx, record)}</dd></div>
                    <div><dt>Revision</dt><dd><span class="pwi-revision-badge">${escapeHtml(getProjectWorkItemRevisionTableLabel(revisionCycle))}</span></dd></div>
                    <div><dt>Người phụ trách</dt><dd>${renderProjectWorkItemAssigneeControl(project, step, item, idx, record)}</dd></div>
                    <div><dt>Deadline</dt><dd>${isEditingScheduleOnTable ? renderProjectWorkItemDeadlineEditor(project, step, item, idx, record) : renderProjectWorkItemDeadlineDisplay(project, step, item, record)}</dd></div>
                </dl>
                <div class="pwi-work-card-actions">${renderProjectWorkItemActionControl(project, step, item, idx, record)}</div>
            </article>
        `;
    }).join('');

    let extraOptionsHtml = '';
    if (step.id === 5) {
        extraOptionsHtml = `
                    <div class="appraisal-toggle compliance-detail-option">
                        <label>Hình thức thẩm định BCNCKT</label>
                        <div>
                            <label>
                                <input type="radio" name="appraisalType_${escapeHtml(String(project.id))}_${step.id}" value="cdt" ${project.appraisalType !== 'cqcm' ? 'checked' : ''} onchange="updateAppraisalType(${getInlineJavaScriptLiteral(project.id)}, 'cdt')">
                                Chủ đầu tư tự thẩm định
                            </label>
                            <label>
                                <input type="radio" name="appraisalType_${escapeHtml(String(project.id))}_${step.id}" value="cqcm" ${project.appraisalType === 'cqcm' ? 'checked' : ''} onchange="updateAppraisalType(${getInlineJavaScriptLiteral(project.id)}, 'cqcm')">
                                Cơ quan chuyên môn thẩm định
                            </label>
                        </div>
                    </div>
                `;
    }

    if (step.id === 8) {
        extraOptionsHtml = derivedPermitStatus === 'exempt_confirmed' ? `
            <div class="permit-exemption-notice compliance-detail-notice success">
                <i class="fa-solid fa-circle-check" aria-hidden="true"></i>
                        <div><strong>Miễn Giấy phép xây dựng:</strong> Hệ thống đã tự động nhận diện theo thông tin quy mô/cấp công trình hoặc dự án đã được Cơ quan chuyên môn về xây dựng thẩm định; vẫn cần rà soát điều kiện trước khởi công.</div>
                    </div>
                ` : derivedPermitStatus === 'required' ? `
                    <div class="permit-required-notice compliance-detail-notice warning">
                        <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
                        <div><strong>Yêu cầu Giấy phép xây dựng:</strong> Hệ thống tự động xác định dự án phải thực hiện thủ tục cấp GPXD theo quy mô và cấp công trình.</div>
                    </div>
                ` : `
                    <div class="permit-required-notice compliance-detail-notice warning">
                        <i class="fa-solid fa-circle-exclamation" aria-hidden="true"></i>
                        <div><strong>Cần rà soát điều kiện GPXD:</strong> Chưa đủ dữ liệu quy mô hoặc cấp công trình để tự động kết luận; hãy bổ sung thông tin dự án trước khi chốt hồ sơ.</div>
                    </div>
                `;
    }

    return `
                ${extraOptionsHtml}
                ${syncNotice}
                <div class="checklist-table-card compliance-detail-checklist pwi-work-table-wrap" role="region" tabindex="0" aria-label="Bảng danh sách đầu việc">
                    <table class="pwi-work-table ${isEditingScheduleOnTable ? 'is-schedule-editing' : ''} ${isDeleteMode ? 'is-delete-mode' : ''}">
                        <caption class="pwi-visually-hidden">Danh sách đầu việc: ${escapeHtml(getTrackerStepTitle(step))}</caption>
                        <colgroup>
                            ${isDeleteMode ? '<col class="pwi-work-col-select">' : ''}
                            <col class="pwi-work-col-index">
                            <col class="pwi-work-col-title">
                            <col class="pwi-work-col-assignee">
                            <col class="pwi-work-col-status">
                            <col class="pwi-work-col-revision">
                            <col class="pwi-work-col-deadline">
                            <col class="pwi-work-col-action">
                        </colgroup>
                        <thead>
                            <tr>
                                ${isDeleteMode ? '<th scope="col" class="pwi-work-select-head"><input type="checkbox" aria-label="Chọn tất cả" title="Chọn tất cả đầu việc tùy chỉnh" onchange="toggleSelectAllDeleteItems(this)"></th>' : ''}
                                <th scope="col">STT</th>
                                <th scope="col">Đầu việc</th>
                                <th scope="col">Người phụ trách</th>
                                <th scope="col">Trạng thái</th>
                                <th scope="col">Revision</th>
                                <th scope="col">Deadline</th>
                                <th scope="col">Check-in</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                    <div class="pwi-mobile-work-cards" aria-label="Danh sách đầu việc dạng thẻ trên thiết bị di động">${mobileCardsHtml}</div>
                </div>
            `;
}

function renderComplianceRoadmap(project, status) {
    const steps = getTrackerSteps(project);
    if (!steps.length) return '';

    const derivedActiveStepId = getDerivedProjectActiveStepId(project);
    const fallbackStepId = steps.some(step => step.id === derivedActiveStepId) ? derivedActiveStepId : steps[steps.length - 1].id;
    const selectedStepId = steps.some(step => step.id === currentActiveStepId) ? currentActiveStepId : fallbackStepId;
    const selectedStep = steps.find(step => step.id === selectedStepId) || steps[0];
    currentActiveStepId = selectedStep.id;
    const selectedState = getComplianceStepViewState(project, selectedStep, status);
    const planVersions = getConfirmedProjectSchedulePlans(project);
    const baselinePlan = planVersions.find(plan => plan.kind === 'baseline' || Number(plan.version) === 0);
    const latestPlan = planVersions.at(-1);
    const latestPlanVersion = Number(latestPlan?.version ?? 0);
    const hasInitialPlan = Boolean(baselinePlan)
        || Array.isArray(project.schedule?.baselines) && project.schedule.baselines.length > 0;
    const isStepProcedureAdjusting = Boolean(project.schedule?.draft?.adjustingSteps?.[selectedStep.id] && !project.schedule?.draft?.adjustingSteps?.[selectedStep.id]?.isWorkItemBatchEdit);
    const canManageSchedule = canManageProjectSchedule(project.id);
    const canManageWorkItems = canManageProjectWorkItems(project.id);
    const scheduleHydrationState = getProjectWorkItemScheduleHydrationState(project.id);
    const scheduleHydrationReady = scheduleHydrationState === 'ready';
    const planStatusMeta = !scheduleHydrationReady
        ? scheduleHydrationState === 'error'
            ? { state: 'is-error', label: 'Lỗi đồng bộ kế hoạch — bấm để thử lại' }
            : { state: 'is-syncing', label: 'Đang đồng bộ kế hoạch' }
        : !hasInitialPlan
            ? { state: 'is-unconfirmed', label: 'Khung tiến độ · Chưa có Kế hoạch gốc' }
            : isStepProcedureAdjusting
                ? { state: 'is-adjusting', label: 'Kế hoạch đang được chỉnh sửa' }
                : { state: 'is-confirmed', label: latestPlanVersion > 0 ? `Kế hoạch đã chốt · ${latestPlan?.name || `R${latestPlanVersion}`}` : 'Kế hoạch đã chốt · Kế hoạch gốc' };
    const planStatusControl = scheduleHydrationState === 'error'
        ? `<button type="button" class="step-plan-status ${planStatusMeta.state}" title="${planStatusMeta.label}" aria-label="${planStatusMeta.label}" onclick="event.stopPropagation(); retryProjectWorkItemScheduleHydration(${getInlineJavaScriptLiteral(project.id)});"><i class="fa-solid fa-rotate-right" aria-hidden="true"></i></button>`
        : `<span class="step-plan-status ${planStatusMeta.state}" role="img" tabindex="0" title="${planStatusMeta.label}" aria-label="${planStatusMeta.label}"></span>`;
    const scheduleActionDisabledTitle = !canManageSchedule
        ? 'Bạn không có quyền sửa kế hoạch'
        : scheduleHydrationState === 'error'
            ? 'Hãy thử đồng bộ lại kế hoạch deadline'
            : 'Đang đồng bộ kế hoạch deadline';
    const planningProject = getPlanningView(project);
    const selectedPlanningStartDate = planningProject.startDates?.[selectedStep.id] || selectedState.startDate;
    const selectedPlanningDeadline = planningProject.deadlines?.[selectedStep.id] || selectedState.deadline;

    const timelineHtml = steps.map(step => {
        const state = getComplianceStepViewState(project, step, status);
        const selected = step.id === selectedStep.id;
        const iterations = getStepIterations(project, step.id);
        const amendmentCount = iterations.filter(i => i !== 'initial' && i !== 'original').length;
        const activeIter = getStepActiveIteration(project, step.id);
        const hasAmendment = amendmentCount > 0;
        let amendmentText = '';
        if (hasAmendment) {
            if (typeof activeIter === 'string' && activeIter.startsWith('amendment_')) {
                const num = activeIter.replace('amendment_', '');
                amendmentText = projectWorkflowText('projectWorkflow.amendmentRound', `Điều chỉnh lần ${num}`, { number: num });
            } else {
                amendmentText = projectWorkflowText('projectWorkflow.amendmentRound', `Điều chỉnh lần ${amendmentCount}`, { number: amendmentCount });
            }
        }

        return `
                    <button type="button" class="compliance-timeline-step ${state.cardClass} ${selected ? 'selected' : ''} ${hasAmendment ? 'has-amendments' : ''}" onclick="selectComplianceStep(${getInlineJavaScriptLiteral(project.id)}, ${step.id})">
                        <span class="compliance-timeline-marker">${step.id}</span>
                        <span class="compliance-timeline-main">
                            <span class="compliance-timeline-title">${escapeHtml(getTrackerStepTitle(step))}</span>
                            <span class="compliance-timeline-meta">${escapeHtml(projectWorkflowText('projectWorkflow.recordCount', `${state.items.length} hồ sơ`, { count: state.items.length }))} · ${state.progress}%</span>
                            <span class="compliance-timeline-bar"><span style="width:${state.progress}%;"></span></span>
                            <span class="compliance-timeline-footer">
                                <span class="compliance-timeline-status ${state.statusTone}">${state.badgeText}</span>
                                ${hasAmendment ? `
                                    <span class="compliance-timeline-amendment-badge" title="Thủ tục này có ${amendmentCount} đợt điều chỉnh">
                                        <i class="fa-solid fa-rotate-right" aria-hidden="true"></i> ${escapeHtml(amendmentText)}
                                    </span>
                                ` : ''}
                            </span>
                        </span>
                    </button>
                `;
    }).join('');

    return `
                <div class="compliance-split-layout">
                    <aside class="compliance-timeline-panel">
                        <div class="compliance-panel-heading">
                            <span>${escapeHtml(projectWorkflowText('projectWorkflow.legalProcedures', 'Các bước pháp lý'))}</span>
                            <div class="compliance-panel-heading-actions">
                                <small>${escapeHtml(projectWorkflowText('projectWorkflow.stepCount', `${steps.length} bước`, { count: steps.length }))}</small>
                                ${canConfigureProjectWorkflow(project.id) ? `
                                    <button type="button" class="compliance-steps-config-button" onclick="openProjectWorkflowStepsModal(${getInlineJavaScriptLiteral(project.id)})" title="Thêm hoặc bỏ bước thủ tục">
                                        <i class="fa-solid fa-sliders" aria-hidden="true"></i>
                                        ${escapeHtml(projectWorkflowText('projectWorkflow.customize', 'Tùy chỉnh'))}
                                    </button>
                                ` : ''}
                            </div>
                        </div>
                        <div class="compliance-timeline-list">
                            ${timelineHtml}
                        </div>
                    </aside>

                    <article class="compliance-detail-panel ${selectedState.cardClass}" data-step-id="${selectedStep.id}">
                        <div class="compliance-detail-head">
                            <div class="compliance-detail-title-group">
                                <div class="compliance-detail-progress-circle ${selectedState.statusTone}" style="--progress-val:${selectedState.progress};" title="Bước ${selectedStep.id}: ${selectedState.badgeText} (${selectedState.progress}%)">
                                    <span class="compliance-detail-progress-circle-text">${selectedStep.id}</span>
                                </div>
                                <div>
                                    <h3 class="compliance-detail-title">${escapeHtml(getTrackerStepTitle(selectedStep))}</h3>
                                    <p class="compliance-detail-summary">
                                        <span>${escapeHtml(projectWorkflowText('projectWorkflow.recordCount', `${selectedState.items.length} hồ sơ`, { count: selectedState.items.length }))}</span>
                                        <span class="compliance-detail-summary-separator" aria-hidden="true">·</span>
                                        <span>${escapeHtml(projectWorkflowText('projectWorkflow.assignedWorkItems', `Đã giao ${selectedState.assignment.assigned}/${selectedState.assignment.total} đầu việc`, selectedState.assignment)).replace(`${selectedState.assignment.assigned}/${selectedState.assignment.total}`, `<strong>${selectedState.assignment.assigned}/${selectedState.assignment.total}</strong>`)}</span>
                                        <span class="compliance-detail-summary-separator" aria-hidden="true">·</span>
                                        <span class="compliance-detail-status-pill ${selectedState.statusTone}">${selectedState.badgeText} (${selectedState.progress}%)</span>
                                    </p>
                                </div>
                            </div>
                            <div class="step-meta-grid compliance-detail-meta">
                                <div class="step-meta-row step-meta-iteration">
                                    ${renderStepIterationControl(project, selectedStep.id)}
                                </div>
                                <div class="step-meta-row step-meta-duration">
                                    <span class="step-meta-label step-duration-label">
                                        ${escapeHtml(projectWorkflowText('projectWorkflow.schedule.days', 'Số ngày:'))}
                                        <span class="step-duration-help" tabindex="0" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.schedule.workingDaysHint', 'Số ngày làm việc, trừ Thứ 7, Chủ nhật và ngày Lễ'))}">
                                            i
                                            <span class="step-duration-tooltip">${escapeHtml(projectWorkflowText('projectWorkflow.schedule.workingDaysHint', 'Số ngày làm việc, trừ Thứ 7, Chủ nhật và ngày Lễ'))}</span>
                                        </span>
                                    </span>
                                    ${renderStepDurationInput(planningProject, selectedStep.id, selectedPlanningStartDate, selectedPlanningDeadline, !isStepProcedureAdjusting || !canManageSchedule)}
                                </div>
                                <div class="step-meta-row step-meta-start">
                                    <span class="step-meta-label">${escapeHtml(projectWorkflowText('projectWorkflow.schedule.startDate', 'Ngày bắt đầu:'))}</span>
                                    ${renderStepDatePicker(project.id, selectedStep.id, selectedPlanningStartDate, 'updateStepStartDate', '', !isStepProcedureAdjusting || !canManageSchedule)}
                                </div>
                                <div class="step-meta-row step-meta-finish">
                                    <span class="step-meta-label">${escapeHtml(projectWorkflowText('projectWorkflow.schedule.endDate', 'Ngày kết thúc:'))}</span>
                                    ${renderStepDatePicker(project.id, selectedStep.id, selectedPlanningDeadline, 'updateStepDeadline', 'step-deadline-input', !isStepProcedureAdjusting || !canManageSchedule)}
                                </div>
                                <div class="step-meta-actions" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.schedule.actions', 'Thao tác lịch của thủ tục'))}">
                                    ${canManageSchedule ? `
                                        <button type="button" class="action-btn-custom step-schedule-adjust-btn" ${
                                            isStepProcedureAdjusting || scheduleHydrationReady ? '' : 'disabled title="' + scheduleActionDisabledTitle + '"'
                                        } onclick="event.stopPropagation(); ${isStepProcedureAdjusting ? `cancelStepScheduleAdjustment(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})` : `beginStepScheduleAdjustment(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})`};"><i class="fa-solid ${isStepProcedureAdjusting ? 'fa-xmark' : 'fa-pen-to-square'}" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText(isStepProcedureAdjusting ? 'projectWorkflow.cancelEdit' : 'projectWorkflow.edit', isStepProcedureAdjusting ? 'Hủy sửa' : 'Sửa'))}</button>
                                        ${isStepProcedureAdjusting ? `<button type="button" class="action-btn-custom primary step-schedule-save-btn" ${scheduleHydrationReady ? '' : 'disabled'} onclick="event.stopPropagation(); saveStepScheduleDraft(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id});"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.schedule.save', 'Lưu lịch'))}</button>` : ''}
                                    ` : ''}
                                    ${planStatusControl}
                                </div>
                            </div>
                        </div>

                        <div class="pending-docs-panel compliance-detail-docs">
                            <div class="pending-docs-head">
                            <span>${escapeHtml(projectWorkflowText('projectWorkflow.workItemListCount', `Danh sách đầu việc (${selectedState.items.length})`, { count: selectedState.items.length }))}</span>
                                <div class="pending-docs-actions">
                                    ${canManageWorkItems ? (
                                        projectWorkflowState.isDeleteMode && projectWorkflowState.deleteModeStepId === Number(selectedStep.id) ? `
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-delete-confirm-btn" onclick="confirmBatchDeleteWorkItems(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-trash-can" aria-hidden="true"></i> Xác nhận xóa (<span id="pwiDeleteSelectedCount">0</span>)
                                            </button>
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-delete-cancel-btn" onclick="exitProjectWorkItemDeleteMode(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-xmark" aria-hidden="true"></i> Hủy xóa
                                            </button>
                                        ` : projectWorkflowState.isEditMode && projectWorkflowState.editModeStepId === Number(selectedStep.id) ? `
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-save-edit-btn" onclick="saveBatchEditWorkItemTitles(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Lưu tên đầu việc
                                            </button>
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-cancel-edit-btn" onclick="exitProjectWorkItemEditMode(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-xmark" aria-hidden="true"></i> Hủy sửa
                                            </button>
                                        ` : projectWorkflowState.isDeadlineMode && projectWorkflowState.deadlineModeStepId === Number(selectedStep.id) ? `
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-save-deadline-btn" onclick="saveBatchEditWorkItemDeadlines(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Lưu lịch
                                            </button>
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-cancel-deadline-btn" onclick="exitProjectWorkItemDeadlineEditMode(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-xmark" aria-hidden="true"></i> Hủy sửa
                                            </button>
                                        ` : `
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-add-work-item-btn" data-project-id="${escapeHtml(String(project.id))}" data-step-id="${selectedStep.id}" title="Bổ sung đầu việc mới vào bước này">
                                                <i class="fa-solid fa-plus" aria-hidden="true"></i> Thêm đầu việc
                                            </button>
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-edit-mode-btn" title="Chỉnh sửa tên các đầu việc" onclick="toggleProjectWorkItemEditMode(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> Sửa đầu việc
                                            </button>
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-deadline-mode-btn" title="Chỉnh sửa nhanh lịch các đầu việc" onclick="toggleProjectWorkItemDeadlineEditMode(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-regular fa-calendar-days" aria-hidden="true"></i> Sửa lịch
                                            </button>
                                            <button type="button" class="action-btn-custom primary pwi-header-btn pwi-delete-mode-btn" title="Bật chế độ chọn đầu việc cần xóa" onclick="toggleProjectWorkItemDeleteMode(${getInlineJavaScriptLiteral(project.id)}, ${selectedStep.id})">
                                                <i class="fa-solid fa-trash-can" aria-hidden="true"></i> Xóa đầu việc
                                            </button>
                                        `
                                    ) : ''}
                                </div>
                            </div>
                            ${renderComplianceStepChecklist(project, selectedStep, selectedState)}
                        </div>
                    </article>
                </div>
            `;
}

function selectComplianceStep(projId, stepId) {
    return selectProject(projId, { stepId });
}

function getComplianceStepNavigationAttributes(project, cell) {
    if (!project || !cell?.step || cell.state === 'not-applicable') return '';
    const stepId = Number(cell.step.id);
    const action = `selectComplianceStep(${getInlineJavaScriptLiteral(project.id)}, ${stepId})`;
    const projectName = String(project.name || project.code || 'dự án').trim();
    const stepTitle = String(cell.title || getTrackerStepTitle(cell.step) || `Bước ${stepId}`).trim();
    const ariaLabel = escapeHtml(`Mở ${projectName} tại bước ${stepId}: ${stepTitle}`);
    return `role="button" tabindex="0" aria-label="${ariaLabel}" onclick="${action}" onkeydown="if(event.key === 'Enter' || event.key === ' ') { event.preventDefault(); ${action}; }"`;
}

function ensureProjectWorkflowStepsModal() {
    let modal = document.getElementById('projectWorkflowStepsModal');
    if (modal) return modal;

    modal = document.createElement('div');
    modal.id = 'projectWorkflowStepsModal';
    modal.className = 'project-workflow-steps-modal';
    modal.hidden = true;
    modal.innerHTML = `
        <section class="project-workflow-steps-dialog" role="dialog" aria-modal="true" aria-labelledby="projectWorkflowStepsTitle">
            <h3 id="projectWorkflowStepsTitle">${escapeHtml(projectWorkflowText('projectWorkflow.customize.title', 'Tùy chỉnh thủ tục'))}</h3>
            <div class="project-workflow-steps-tabs" role="tablist" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.customize.title', 'Tùy chỉnh thủ tục'))}">
                <button type="button" class="project-workflow-steps-tab is-active" role="tab" aria-selected="true" aria-controls="projectWorkflowAmendmentPanel" id="projectWorkflowAmendmentTab" data-workflow-tab="amendment">${escapeHtml(projectWorkflowText('projectWorkflow.customize.amendments', 'Điều chỉnh giấy phép'))}</button>
                <button type="button" class="project-workflow-steps-tab" role="tab" aria-selected="false" aria-controls="projectWorkflowInitialPanel" id="projectWorkflowInitialTab" data-workflow-tab="initial" tabindex="-1">${escapeHtml(projectWorkflowText('projectWorkflow.customize.initialLicense', 'Giấy phép cấp mới lần đầu'))}</button>
            </div>
            <section id="projectWorkflowAmendmentPanel" class="project-workflow-steps-tab-panel" role="tabpanel" aria-labelledby="projectWorkflowAmendmentTab" data-workflow-tab-panel="amendment">
                <p>${escapeHtml(projectWorkflowText('projectWorkflow.customize.amendmentDescription', 'Chọn các bước thủ tục cần bổ sung đợt điều chỉnh giấy phép. Mỗi bước được tích chọn bên dưới sẽ được cộng thêm 1 đợt điều chỉnh mới với dữ liệu và tiến độ quản lý độc lập.'))}</p>
                <div class="project-workflow-steps-summary">
                    <strong data-workflow-amendment-count>${escapeHtml(projectWorkflowText('projectWorkflow.customize.amendmentCount', '0 bước thủ tục được chọn điều chỉnh', { count: 0 }))}</strong>
                    <span>${escapeHtml(projectWorkflowText('projectWorkflow.customize.amendmentHint', 'Tất cả dữ liệu đợt điều chỉnh cũ và bản gốc vẫn được bảo lưu nguyên vẹn.'))}</span>
                </div>
                <div class="project-workflow-steps-toolbar">
                    <label class="project-workflow-step-check-all">
                        <input type="checkbox" data-workflow-amendment-check-all>
                        <span><strong>Chọn tất cả</strong></span>
                    </label>
                </div>
                <div class="project-workflow-steps-list" data-workflow-amendment-list></div>
                <div class="project-workflow-steps-error" data-workflow-amendment-error role="alert" hidden></div>
            </section>
            <section id="projectWorkflowInitialPanel" class="project-workflow-steps-tab-panel" role="tabpanel" aria-labelledby="projectWorkflowInitialTab" data-workflow-tab-panel="initial" hidden>
                <p>Chọn các thủ tục áp dụng cho dự án. Chỉ các thủ tục được chọn mới xuất hiện trong tiến độ, lộ trình, lịch và báo cáo hiện hành.</p>
                <div class="project-workflow-steps-summary">
                    <strong data-workflow-initial-count>0 thủ tục cấp mới đang áp dụng</strong>
                    <span>Bỏ chọn chỉ ẩn thủ tục khỏi luồng hiện hành; đầu việc, hồ sơ, lịch, comment và các đợt điều chỉnh vẫn được bảo lưu.</span>
                </div>
                <div class="project-workflow-steps-toolbar">
                    <label class="project-workflow-step-check-all">
                        <input type="checkbox" data-workflow-initial-check-all>
                        <span><strong>Chọn tất cả</strong></span>
                    </label>
                </div>
                <div class="project-workflow-steps-list" data-workflow-initial-list></div>
                <div class="project-workflow-steps-error" data-workflow-initial-error role="alert" hidden></div>
            </section>
            <div class="project-workflow-steps-actions">
                <button type="button" class="project-workflow-steps-cancel">Hủy</button>
                <button type="button" class="project-workflow-steps-save" data-workflow-step-save disabled>
                    <i class="fa-solid fa-plus" aria-hidden="true"></i>
                    Thêm đợt điều chỉnh
                </button>
            </div>
        </section>
    `;

    const close = () => closeProjectWorkflowStepsModal();
    modal.querySelector('.project-workflow-steps-cancel')?.addEventListener('click', close);
    modal.querySelector('.project-workflow-steps-save')?.addEventListener('click', saveProjectWorkflowSteps);
    modal.querySelectorAll('[data-workflow-tab]').forEach(tab => {
        tab.addEventListener('click', () => setProjectWorkflowStepsModalTab(modal, tab.dataset.workflowTab, { focus: true }));
    });
    modal.querySelector('.project-workflow-steps-tabs')?.addEventListener('keydown', event => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
        const tabs = [...modal.querySelectorAll('[data-workflow-tab]')];
        const currentIndex = tabs.findIndex(tab => tab.dataset.workflowTab === modal.dataset.activeTab);
        const nextIndex = event.key === 'Home' ? 0
            : event.key === 'End' ? tabs.length - 1
                : (currentIndex + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
        event.preventDefault();
        setProjectWorkflowStepsModalTab(modal, tabs[nextIndex]?.dataset.workflowTab, { focus: true });
    });
    ['amendment', 'initial'].forEach(tabId => {
        const config = getProjectWorkflowStepsModalTabConfig(modal, tabId);
        config?.list?.addEventListener('change', updateProjectWorkflowStepsModalState);
        config?.checkAll?.addEventListener('change', event => {
            config.panel?.querySelectorAll(config.inputSelector).forEach(input => {
                input.checked = event.target.checked;
            });
            updateProjectWorkflowStepsModalState();
        });
    });
    modal.addEventListener('click', event => {
        if (event.target === modal) close();
    });
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !modal.hidden) close();
    });
    document.body.appendChild(modal);
    return modal;
}

function getProjectWorkflowStepsModalTabConfig(modal, tabId = modal?.dataset.activeTab) {
    const normalizedTabId = tabId === 'initial' ? 'initial' : 'amendment';
    const panel = modal?.querySelector(`[data-workflow-tab-panel="${normalizedTabId}"]`);
    const config = normalizedTabId === 'initial'
        ? {
            inputSelector: '[data-workflow-initial-checkbox]',
            countSelector: '[data-workflow-initial-count]',
            checkAllSelector: '[data-workflow-initial-check-all]',
            errorSelector: '[data-workflow-initial-error]',
            listSelector: '[data-workflow-initial-list]',
            countText: count => `${count} thủ tục cấp mới đang áp dụng`,
            selectedStateText: 'Áp dụng cho dự án',
            unselectedStateText: 'Không áp dụng trong luồng hiện hành',
            saveButtonHtml: '<i class="fa-solid fa-check" aria-hidden="true"></i>Cập nhật thủ tục cấp mới'
        }
        : {
            inputSelector: '[data-workflow-amendment-checkbox]',
            countSelector: '[data-workflow-amendment-count]',
            checkAllSelector: '[data-workflow-amendment-check-all]',
            errorSelector: '[data-workflow-amendment-error]',
            listSelector: '[data-workflow-amendment-list]',
            countText: count => `${count} bước thủ tục được chọn điều chỉnh`,
            selectedStateText: 'Sẽ cộng +1 đợt điều chỉnh',
            unselectedStateText: 'Tích chọn để thêm +1 điều chỉnh',
            saveButtonHtml: '<i class="fa-solid fa-plus" aria-hidden="true"></i>Thêm đợt điều chỉnh'
        };
    return {
        ...config,
        id: normalizedTabId,
        panel,
        list: panel?.querySelector(config.listSelector),
        checkAll: panel?.querySelector(config.checkAllSelector),
        count: panel?.querySelector(config.countSelector),
        error: panel?.querySelector(config.errorSelector)
    };
}

function getProjectWorkflowStepsModalSelectedStepIds(modal, tabId) {
    const config = getProjectWorkflowStepsModalTabConfig(modal, tabId);
    const project = getProjectById(modal?.dataset?.projectId);
    const allowedStepIds = new Set(getProjectWorkflowAvailableSteps(project).map(step => Number(step.id)));
    return config?.panel
        ? [...config.panel.querySelectorAll(`${config.inputSelector}:checked`)]
            .map(input => Number(input.value))
            .filter(stepId => Number.isInteger(stepId) && allowedStepIds.has(stepId))
        : [];
}

function setProjectWorkflowStepsModalTab(modal, tabId, options = {}) {
    if (!modal) return;
    const activeTabId = tabId === 'initial' ? 'initial' : 'amendment';
    modal.dataset.activeTab = activeTabId;
    modal.querySelectorAll('[data-workflow-tab]').forEach(tab => {
        const isActive = tab.dataset.workflowTab === activeTabId;
        tab.classList.toggle('is-active', isActive);
        tab.setAttribute('aria-selected', String(isActive));
        tab.tabIndex = isActive ? 0 : -1;
    });
    modal.querySelectorAll('[data-workflow-tab-panel]').forEach(panel => {
        panel.hidden = panel.dataset.workflowTabPanel !== activeTabId;
    });
    updateProjectWorkflowStepsModalState();
    if (options.focus) modal.querySelector(`[data-workflow-tab="${activeTabId}"]`)?.focus({ preventScroll: true });
}

function updateProjectWorkflowStepsModalState() {
    const modal = document.getElementById('projectWorkflowStepsModal');
    if (!modal || modal.hidden) return;
    const config = getProjectWorkflowStepsModalTabConfig(modal);
    if (!config?.panel) return;
    const allInputs = [...config.panel.querySelectorAll(config.inputSelector)];
    const checked = [...config.panel.querySelectorAll(`${config.inputSelector}:checked`)];
    const { checkAll, count, error } = config;
    const saveButton = modal.querySelector('.project-workflow-steps-save');

    if (checkAll) {
        if (checked.length === 0) {
            checkAll.checked = false;
            checkAll.indeterminate = false;
        } else if (checked.length === allInputs.length && allInputs.length > 0) {
            checkAll.checked = true;
            checkAll.indeterminate = false;
        } else {
            checkAll.checked = false;
            checkAll.indeterminate = true;
        }
    }

    if (count) count.textContent = config.countText(checked.length);
    if (saveButton) {
        saveButton.disabled = config.id === 'amendment' && checked.length === 0;
        saveButton.innerHTML = config.saveButtonHtml;
    }
    if (error) {
        const hasEmptyInitialSelection = config.id === 'initial' && checked.length === 0;
        error.hidden = !hasEmptyInitialSelection;
        error.textContent = hasEmptyInitialSelection ? 'Dự án cần có ít nhất 1 thủ tục cấp mới.' : '';
    }
    config.panel.querySelectorAll('.project-workflow-step-option').forEach(option => {
        const input = option.querySelector(config.inputSelector);
        const isChecked = Boolean(input?.checked);
        option.classList.toggle('is-selected', isChecked);
        const state = option.querySelector('[data-workflow-step-state]');
        if (state) state.textContent = isChecked ? config.selectedStateText : config.unselectedStateText;
    });
}

function openProjectWorkflowStepsModal(projId) {
    if (!canConfigureProjectWorkflow(projId)) {
        showProjectWorkflowToast('Bạn không có quyền tùy chỉnh thủ tục dự án.', 'error');
        return;
    }
    const project = projects.find(item => String(item.id) === String(projId));
    if (!project) {
        showProjectWorkflowToast('Không tìm thấy dữ liệu dự án.', 'error');
        return;
    }
    const modal = ensureProjectWorkflowStepsModal();
    modal.dataset.projectId = String(project.id);
    const amendmentSteps = getTrackerSteps(project);
    const initialSteps = getProjectWorkflowAvailableSteps(project);
    const enabledStepIds = new Set(getProjectWorkflowStepIds(project));

    modal.querySelector('[data-workflow-amendment-list]').innerHTML = amendmentSteps.map(step => {
        const iterations = getStepIterations(project, step.id);
        const amendmentCount = iterations.filter(i => i !== 'initial' && i !== 'original').length;
        const currentSummary = amendmentCount > 0
            ? `Hiện có: CP lần đầu + ${amendmentCount} đợt điều chỉnh`
            : 'Hiện có: CP lần đầu (Gốc)';

        return `
            <label class="project-workflow-step-option">
                <input type="checkbox" data-workflow-amendment-checkbox value="${step.id}">
                <span class="project-workflow-step-number">${step.id}</span>
                <span class="project-workflow-step-copy">
                    <strong>${escapeHtml(getTrackerStepTitle(step))}</strong>
                    <small>${escapeHtml(currentSummary)}</small>
                </span>
                <span class="project-workflow-step-state" data-workflow-step-state>${escapeHtml(projectWorkflowText('projectWorkflow.customize.amendmentUnselectedState', 'Tích chọn để thêm +1 điều chỉnh'))}</span>
            </label>
        `;
    }).join('');
    modal.querySelector('[data-workflow-initial-list]').innerHTML = initialSteps.map(step => {
        const isEnabled = enabledStepIds.has(step.id);
        return `
            <label class="project-workflow-step-option${isEnabled ? ' is-selected' : ''}">
                <input type="checkbox" data-workflow-initial-checkbox value="${step.id}"${isEnabled ? ' checked' : ''}>
                <span class="project-workflow-step-number">${step.id}</span>
                <span class="project-workflow-step-copy">
                    <strong>${escapeHtml(getTrackerStepTitle(step))}</strong>
                    <small>${isEnabled ? escapeHtml(projectWorkflowText('projectWorkflow.customize.activeForProject', 'Đang áp dụng cho dự án')) : escapeHtml(projectWorkflowText('projectWorkflow.customize.inactiveForProject', 'Chưa áp dụng cho dự án'))}</small>
                </span>
                <span class="project-workflow-step-state" data-workflow-step-state>${isEnabled ? escapeHtml(projectWorkflowText('projectWorkflow.customize.initialSelectedState', 'Áp dụng cho dự án')) : escapeHtml(projectWorkflowText('projectWorkflow.customize.initialUnselectedState', 'Không áp dụng trong luồng hiện hành'))}</span>
            </label>
        `;
    }).join('');

    modal.hidden = false;
    document.body.classList.add('project-workflow-steps-modal-open');
    setProjectWorkflowStepsModalTab(modal, 'amendment');
    modal.querySelector('[data-workflow-amendment-checkbox]')?.focus({ preventScroll: true });
}

function closeProjectWorkflowStepsModal() {
    const modal = document.getElementById('projectWorkflowStepsModal');
    if (!modal) return;
    modal.hidden = true;
    delete modal.dataset.projectId;
    document.body.classList.remove('project-workflow-steps-modal-open');
}

async function flushProjectWorkflowStepsChanges(project, snapshot) {
    saveProjectsState();
    if (typeof window.flushDLegalProjectChanges !== 'function') return true;
    try {
        const result = await window.flushDLegalProjectChanges();
        if (result && !result.ok) {
            restoreProjectEditSnapshot(project, snapshot);
            showProjectWorkflowToast(result.error?.message || 'Không thể lưu tùy chỉnh thủ tục. Vui lòng thử lại.', 'error');
            return false;
        }
        return true;
    } catch (error) {
        restoreProjectEditSnapshot(project, snapshot);
        showProjectWorkflowToast(error?.message || 'Không thể lưu tùy chỉnh thủ tục. Vui lòng thử lại.', 'error');
        return false;
    }
}

async function saveProjectWorkflowSteps() {
    const modal = document.getElementById('projectWorkflowStepsModal');
    if (!modal || modal.hidden || !canConfigureProjectWorkflow(modal.dataset.projectId)) return;
    const project = projects.find(item => String(item.id) === String(modal.dataset.projectId));
    if (!project) return;
    const projectSnapshot = cloneProjectEditSnapshot(project);
    const activeTabId = modal.dataset.activeTab === 'initial' ? 'initial' : 'amendment';
    const selectedStepIds = getProjectWorkflowStepsModalSelectedStepIds(modal, activeTabId);

    if (activeTabId === 'initial') {
        const result = applyProjectInitialWorkflowStepSelection(project, selectedStepIds);
        if (!result.ok) {
            updateProjectWorkflowStepsModalState();
            showProjectWorkflowToast('Vui lòng chọn ít nhất 1 thủ tục cấp mới cho dự án.', 'warning');
            return;
        }

        const fallbackStepId = getProjectWorkflowFallbackStepId(project, currentActiveStepId);
        if (!await flushProjectWorkflowStepsChanges(project, projectSnapshot)) return;
        closeProjectWorkflowStepsModal();
        selectProject(project.id, { stepId: fallbackStepId });
        showProjectWorkflowToast(`Đã cập nhật ${result.stepIds.length} thủ tục cấp mới cho dự án.`, 'success');
        return;
    }

    if (!selectedStepIds.length) {
        showProjectWorkflowToast('Vui lòng chọn ít nhất 1 bước thủ tục để thêm đợt điều chỉnh.', 'warning');
        return;
    }

    let addedCount = 0;
    selectedStepIds.forEach(stepId => {
        const current = getStepIterations(project, stepId);
        const newIterId = createNextStepIteration(project, stepId);
        project[`step_${stepId}_iterations`] = [...current, newIterId];
        project[`step_${stepId}_active_iteration`] = newIterId;
        addedCount++;
    });

    if (!await flushProjectWorkflowStepsChanges(project, projectSnapshot)) return;
    closeProjectWorkflowStepsModal();
    const firstSelectedStepId = selectedStepIds[0];
    selectProject(project.id, { stepId: firstSelectedStepId });
    showProjectWorkflowToast(`Đã bổ sung 1 đợt điều chỉnh mới cho ${addedCount} bước thủ tục được chọn.`, 'success');
}

// Thông số lịch được chỉnh trong phần chi tiết chỉ là bản nháp.  Không ghi vào
// kế hoạch hiện hành cho đến khi người dùng bấm "Lưu kế hoạch".
function getScheduleDraft(project) {
    if (!project.schedule) project.schedule = {};
    if (!project.schedule.draft) {
        project.schedule.draft = { startDates: {}, deadlines: {}, stepDurations: {}, stepAssignees: {}, workItemTargets: {}, adjustingSteps: {} };
    }
    if (!project.schedule.draft.workItemTargets) project.schedule.draft.workItemTargets = {};
    if (!project.schedule.draft.adjustingSteps) project.schedule.draft.adjustingSteps = {};
    return project.schedule.draft;
}

function getPlanningView(project) {
    if (!project) return null;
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

function getProjectWorkItemScheduleEntries(project, stepId) {
    return getStepDocuments(project, stepId).map((item, itemIndex) => ({
        item,
        itemIndex,
        record: getProjectWorkItemRecord(project, stepId, itemIndex, item)
    }));
}

function getProjectSlug(proj) {
    if (!proj) return '';
    if (proj.code && proj.shortName) {
        return `${String(proj.code).trim()}_${String(proj.shortName).trim()}`;
    }
    return proj.code ? String(proj.code).trim() : String(proj.id || '');
}

function getProjectById(projId) {
    if (!projId) return null;
    const list = typeof projects !== 'undefined' && Array.isArray(projects) ? projects : [];
    const target = String(projId).trim().toLowerCase();
    const exactIdMatch = list.find(p => p && String(p.id) === String(projId));
    if (exactIdMatch) return exactIdMatch;

    const combinedMatch = list.find(p => {
        if (!p || !p.code || !p.shortName) return false;
        const combined = `${String(p.code).trim()}_${String(p.shortName).trim()}`.toLowerCase();
        if (combined === target) return true;
        const hyphenated = `${String(p.code).trim()}-${String(p.shortName).trim()}`.toLowerCase();
        return hyphenated === target;
    });
    if (combinedMatch) return combinedMatch;

    const codeMatch = list.find(p => p && p.code && String(p.code).trim().toLowerCase() === target);
    if (codeMatch) return codeMatch;

    const shortNameMatch = list.find(p => p && p.shortName && String(p.shortName).trim().toLowerCase() === target);
    if (shortNameMatch) return shortNameMatch;

    return null;
}
window.getProjectSlug = getProjectSlug;
window.getProjectById = getProjectById;

function ensureAddCustomWorkItemModal() {
    let modal = document.getElementById('addCustomWorkItemModal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'addCustomWorkItemModal';
    modal.className = 'comment-modal-overlay hidden';
    modal.innerHTML = `
        <div class="comment-modal-box custom-work-item-box" role="dialog" aria-modal="true" aria-labelledby="addCustomWorkItemTitle">
            <div class="comment-modal-head">
                <div>
                    <strong id="addCustomWorkItemTitle">Thêm đầu việc mới</strong>
                    <span id="addCustomWorkItemSubtitle">Bổ sung hồ sơ / đầu việc mới cho bước thủ tục này</span>
                </div>
                <button type="button" class="comment-modal-close" aria-label="Đóng"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
            </div>
            <form id="addCustomWorkItemForm" onsubmit="event.preventDefault(); submitAddCustomWorkItemForm();">
                <input type="hidden" id="addCustomWorkItemProjectId">
                <input type="hidden" id="addCustomWorkItemStepId">
                <div class="comment-modal-body">
                    <div class="comment-field-group">
                        <label for="addCustomWorkItemTextInput">Tên đầu việc mới <span class="form-required-marker">*</span></label>
                        <input type="text" id="addCustomWorkItemTextInput" class="comment-modal-input" placeholder="Ví dụ: Bản vẽ thỏa thuận TMB và đấu nối HTKT…" required autocomplete="off">
                    </div>
                    <div class="comment-field-row">
                        <div class="comment-field-group">
                            <label for="addCustomWorkItemAssigneeInput">Người phụ trách <small class="form-optional-note">(tùy chọn)</small></label>
                            <select id="addCustomWorkItemAssigneeInput" class="comment-modal-input">
                                <option value="">-- Chưa chọn người phụ trách --</option>
                            </select>
                        </div>
                        <div class="comment-field-group">
                            <label for="addCustomWorkItemDeadlineTextInput">Deadline hoàn thành <small class="form-optional-note">(tùy chọn)</small></label>
                            <div class="tracker-date-picker-wrap">
                                <input type="text" id="addCustomWorkItemDeadlineTextInput" inputmode="numeric" placeholder="dd/mm/yyyy" class="comment-modal-input" autocomplete="off" onchange="const p = parseDateInput(this.value); if(p){ this.value = formatVietnamDate(p); const n = this.parentElement.querySelector('.tracker-date-native-picker'); if(n) n.value = formatDateInputValue(p); }">
                                <input type="date" id="addCustomWorkItemDeadlineNativeInput" class="tracker-date-native-picker" tabindex="-1" aria-hidden="true" onchange="if(this.value){ const t = this.parentElement.querySelector('#addCustomWorkItemDeadlineTextInput'); if(t) t.value = formatVietnamDate(this.value); }">
                                <button type="button" class="tracker-date-picker-btn" aria-label="Chọn ngày" tabindex="-1" onclick="const p = this.parentElement.querySelector('.tracker-date-native-picker'); p.focus({preventScroll:true}); if(typeof p.showPicker==='function'){ p.showPicker(); } else { p.click(); }">
                                    <i class="fa-regular fa-calendar" aria-hidden="true"></i>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="comment-modal-actions">
                    <button type="button" class="comment-cancel-btn comment-secondary-btn">Hủy</button>
                    <button type="submit" class="comment-primary-btn"><i class="fa-solid fa-plus" aria-hidden="true"></i> Thêm đầu việc</button>
                </div>
            </form>
        </div>
    `;

    const close = () => modal.classList.add('hidden');
    modal.querySelector('.comment-modal-close')?.addEventListener('click', close);
    modal.querySelector('.comment-cancel-btn')?.addEventListener('click', close);
    modal.addEventListener('click', event => {
        if (event.target === modal) close();
    });
    document.body.appendChild(modal);
    return modal;
}

function populateAddCustomWorkItemAssigneeOptions() {
    const select = document.getElementById('addCustomWorkItemAssigneeInput');
    if (!select) return;
    const selectedUid = String(select.value || '').trim();
    const members = Array.isArray(projectWorkflowState.members) ? projectWorkflowState.members : [];
    const optionsHtml = ['<option value="">-- Chưa chọn người phụ trách --</option>'];
    members.forEach(member => {
        const name = member.displayName || member.name || member.email || 'Thành viên';
        optionsHtml.push(`<option value="${escapeHtml(String(member.uid))}">${escapeHtml(name)}</option>`);
    });
    select.innerHTML = optionsHtml.join('');
    if (selectedUid && members.some(member => String(member.uid) === selectedUid)) {
        select.value = selectedUid;
    }
}

function openAddCustomWorkItemModal(projId, stepId) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền quản trị để thực hiện thao tác này.', 'warning');
        return;
    }
    try {
        if (typeof ensureProjectAssignableMembers === 'function') {
            ensureProjectAssignableMembers().catch(() => {});
        }
    } catch (e) { /* ignore */ }

    const modal = ensureAddCustomWorkItemModal();
    let project = projId ? getProjectById(projId) : null;
    if (!project) project = projectWorkflowState.activeProject || (typeof projects !== 'undefined' ? projects[0] : null);

    const actualProjId = project ? project.id : projId;
    const actualStepId = Number(stepId) || (projectWorkflowState.selectedStepId ? Number(projectWorkflowState.selectedStepId) : 1);

    const steps = project ? getTrackerSteps(project) : [];
    const step = steps.find(s => s.id === Number(actualStepId));

    modal.querySelector('#addCustomWorkItemProjectId').value = actualProjId || '';
    modal.querySelector('#addCustomWorkItemStepId').value = actualStepId || 1;
    modal.querySelector('#addCustomWorkItemSubtitle').textContent = step ? `Bổ sung đầu việc mới cho bước: ${getTrackerStepTitle(step)}` : 'Bổ sung đầu việc mới';
    modal.querySelector('#addCustomWorkItemTextInput').value = '';

    try {
        populateAddCustomWorkItemAssigneeOptions();
    } catch (e) { /* ignore */ }

    const defaultDeadline = project?.deadlines?.[actualStepId] || '';
    const textInput = modal.querySelector('#addCustomWorkItemDeadlineTextInput');
    const nativeInput = modal.querySelector('#addCustomWorkItemDeadlineNativeInput');
    if (textInput) textInput.value = formatVietnamDate(defaultDeadline);
    if (nativeInput) nativeInput.value = formatDateInputValue(parseDateInput(defaultDeadline));

    modal.classList.remove('hidden');
    window.requestAnimationFrame(() => {
        modal.querySelector('#addCustomWorkItemTextInput')?.focus();
    });
}

async function submitAddCustomWorkItemForm() {
    const modal = document.getElementById('addCustomWorkItemModal');
    if (!modal || modal.__submittingCustomWorkItem) return { ok: false, reason: 'busy' };

    const projId = modal.querySelector('#addCustomWorkItemProjectId')?.value;
    const stepId = Number(modal.querySelector('#addCustomWorkItemStepId')?.value);
    const text = String(modal.querySelector('#addCustomWorkItemTextInput')?.value || '').trim();
    const assigneeUid = String(modal.querySelector('#addCustomWorkItemAssigneeInput')?.value || '').trim();
    const deadlineRaw = modal.querySelector('#addCustomWorkItemDeadlineTextInput')?.value
        || modal.querySelector('#addCustomWorkItemDeadlineNativeInput')?.value
        || '';
    if (!projId || !stepId || !text) return { ok: false, reason: 'invalid-input' };

    const project = getProjectById(projId);
    if (!project) return { ok: false, reason: 'missing-project' };
    const stateKey = getStepIterationStateKey(project, stepId);
    const submitButton = modal.querySelector('.comment-primary-btn');
    const submitWasDisabled = Boolean(submitButton?.disabled);
    let newCustomItem = null;
    let recordId = '';
    let assignmentSucceeded = false;
    modal.__submittingCustomWorkItem = true;
    if (submitButton) submitButton.disabled = true;

    try {
        const customItems = ensureIterationScopedProjectValue(project, 'customStepItems', stepId, null, []);

        const customKey = 'custom_' + stepId + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
        newCustomItem = { key: customKey, text, isCustom: true };
        customItems.push(newCustomItem);

        const allItems = getStepDocuments(project, stepId);
        const itemIndex = allItems.findIndex(item => item.key === customKey);
        if (itemIndex < 0) throw new Error('Không thể khởi tạo đầu việc mới.');
        const record = getProjectWorkItemRecord(project, stepId, itemIndex, newCustomItem);
        recordId = String(record.id || '');

        const parsedDeadline = parseDateInput(deadlineRaw);
        const deadlineDate = parsedDeadline ? formatDateInputValue(parsedDeadline) : '';
        if (deadlineDate) {
            markProjectWorkItemScheduleDraft(project, stepId, record, {
                mode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
                plannedStartDate: project.startDates?.[stepId] || formatDateInputValue(getLocalToday()),
                plannedDeadlineDate: deadlineDate
            });
        }

        if (assigneeUid) {
            const members = Array.isArray(projectWorkflowState.members) ? projectWorkflowState.members : [];
            const member = members.find(candidate => String(candidate.uid) === assigneeUid);
            const assigneeName = String(member?.displayName || member?.name || 'Người phụ trách').trim();
            const assignmentPicker = {
                querySelectorAll(selector) {
                    return selector === 'input[name="assigneeUid"]:checked'
                        ? [{ value: assigneeUid, dataset: { name: assigneeName } }]
                        : [];
                },
                querySelector() { return null; }
            };
            const assignmentResult = await assignProjectWorkItem(project.id, stepId, itemIndex, assignmentPicker, {
                closeDialogOnSuccess: false,
                showErrorToast: false,
                refreshOnError: false
            });
            if (!assignmentResult?.ok) {
                throw assignmentResult?.error || new Error(assignmentResult?.message || 'Không thể lưu người phụ trách.');
            }
            assignmentSucceeded = true;
        }

        if (typeof saveProjectsState === 'function') saveProjectsState();
        modal.classList.add('hidden');
        selectProject(project.id, { stepId });
        showProjectWorkflowToast('Đã thêm đầu việc mới thành công!', 'success');
        return { ok: true };
    } catch (err) {
        if (newCustomItem && !assignmentSucceeded) {
            const customList = project.customStepItems?.[stateKey];
            const customIndex = Array.isArray(customList)
                ? customList.findIndex(item => item.key === newCustomItem.key)
                : -1;
            if (customIndex >= 0) customList.splice(customIndex, 1);
            if (Array.isArray(customList) && customList.length === 0) delete project.customStepItems[stateKey];
            if (recordId) {
                delete project.schedule?.draft?.workItemTargets?.[recordId];
                getProjectWorkItemMap(project.id).delete(recordId);
            }
        }
        console.error('Lỗi thêm đầu việc:', err);
        showProjectWorkflowToast(err?.message || 'Không thể thêm đầu việc mới.', 'error');
        return { ok: false, error: err };
    } finally {
        modal.__submittingCustomWorkItem = false;
        if (submitButton && submitButton.isConnected !== false) submitButton.disabled = submitWasDisabled;
    }
}

function deleteCustomWorkItem(projId, stepId, itemIndex) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền quản trị để thực hiện thao tác này.', 'warning');
        return;
    }
    const project = getProjectById(projId);
    if (!project) return;
    const numStepId = Number(stepId);
    const numItemIndex = Number(itemIndex);
    const iterationId = getStepActiveIteration(project, numStepId);
    const items = getStepDocuments(project, numStepId);
    const targetItem = items[numItemIndex];
    if (!targetItem) return;

    if (!confirm(`Bạn có chắc chắn muốn xóa đầu việc "${targetItem.text}" không?`)) return;

    const deletedKeys = ensureIterationScopedProjectValue(
        project,
        'deletedStepItemKeys',
        numStepId,
        iterationId,
        []
    );

    if (targetItem.isCustom) {
        const customList = ensureIterationScopedProjectValue(
            project,
            'customStepItems',
            numStepId,
            iterationId,
            []
        );
        if (Array.isArray(customList)) {
            const foundIndex = customList.findIndex(c => c.key === targetItem.key || c.text === targetItem.text);
            if (foundIndex >= 0) {
                customList.splice(foundIndex, 1);
            } else {
                const baseCount = (STEP_DOCUMENTS[numStepId] || []).length;
                const customIndex = numItemIndex - baseCount;
                if (customIndex >= 0 && customList[customIndex]) {
                    customList.splice(customIndex, 1);
                }
            }
        }
    } else {
        const itemKey = targetItem.key || targetItem.text;
        if (itemKey && !deletedKeys.includes(itemKey)) {
            deletedKeys.push(itemKey);
        }
    }

    remapProjectStepComments(project, numStepId, items, iterationId);
    remapProjectStepLegacyCompletedItems(project, numStepId, items, iterationId);

    if (typeof saveProjectsState === 'function') saveProjectsState();
    selectProject(project.id, { stepId: numStepId });
    showProjectWorkflowToast('Đã xóa đầu việc thành công.', 'info');
}

function toggleProjectWorkItemDeleteMode(projId, stepId) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền quản trị để thực hiện thao tác này.', 'warning');
        return;
    }
    const targetStepId = Number(stepId);
    if (projectWorkflowState.isDeleteMode && projectWorkflowState.deleteModeStepId === targetStepId) {
        projectWorkflowState.isDeleteMode = false;
        projectWorkflowState.deleteModeStepId = null;
    } else {
        projectWorkflowState.isDeleteMode = true;
        projectWorkflowState.deleteModeStepId = targetStepId;
        projectWorkflowState.isEditMode = false;
        projectWorkflowState.editModeStepId = null;
    }
    selectProject(projId, { stepId: targetStepId });
}

function exitProjectWorkItemDeleteMode(projId, stepId) {
    projectWorkflowState.isDeleteMode = false;
    projectWorkflowState.deleteModeStepId = null;
    selectProject(projId, { stepId: Number(stepId) });
}

function toggleProjectWorkItemEditMode(projId, stepId) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền quản trị để thực hiện thao tác này.', 'warning');
        return;
    }
    const targetStepId = Number(stepId);
    if (projectWorkflowState.isEditMode && projectWorkflowState.editModeStepId === targetStepId) {
        projectWorkflowState.isEditMode = false;
        projectWorkflowState.editModeStepId = null;
    } else {
        projectWorkflowState.isEditMode = true;
        projectWorkflowState.editModeStepId = targetStepId;
        projectWorkflowState.isDeleteMode = false;
        projectWorkflowState.deleteModeStepId = null;
    }
    selectProject(projId, { stepId: targetStepId });
}

function exitProjectWorkItemEditMode(projId, stepId) {
    projectWorkflowState.isEditMode = false;
    projectWorkflowState.editModeStepId = null;
    selectProject(projId, { stepId: Number(stepId) });
}

function toggleProjectWorkItemDeadlineEditMode(projId, stepId) {
    if (!canManageProjectSchedule(projId)) {
        showProjectWorkflowToast('Bạn không có quyền quản lý tiến độ để thực hiện thao tác này.', 'warning');
        return;
    }
    const proj = getProjectById(projId);
    if (!proj) return;
    if (!isProjectWorkItemScheduleHydrationReady(proj.id)) {
        ensureProjectWorkItemScheduleHydrated(proj.id).catch(() => {});
        showProjectWorkflowToast('Đang đồng bộ kế hoạch deadline. Vui lòng thử lại sau giây lát.', 'warning');
        return;
    }
    const targetStepId = Number(stepId);
    if (projectWorkflowState.isDeadlineMode && projectWorkflowState.deadlineModeStepId === targetStepId) {
        exitProjectWorkItemDeadlineEditMode(projId, stepId);
        return;
    }
    if (!confirmProjectScheduleDraftBeforeNavigation(projId, targetStepId)) return;
    projectWorkflowState.isDeadlineMode = true;
    projectWorkflowState.deadlineModeStepId = targetStepId;
    projectWorkflowState.isEditMode = false;
    projectWorkflowState.editModeStepId = null;
    projectWorkflowState.isDeleteMode = false;
    projectWorkflowState.deleteModeStepId = null;

    const draft = getScheduleDraft(proj);
    draft.adjustingSteps = draft.adjustingSteps || {};
    draft.adjustingSteps[targetStepId] = {
        startedAt: new Date().toISOString(),
        expectedScheduleRevision: getProjectWorkItemScheduleExpectedRevision(proj, targetStepId),
        applyTemplateCascade: false,
        templateRevision: null,
        markAsBaseline: false,
        adjustmentNote: '',
        scheduleSetupCaptured: false,
        isDrawerEdit: true,
        isWorkItemBatchEdit: true
    };
    selectProject(projId, { stepId: targetStepId });
}

function exitProjectWorkItemDeadlineEditMode(projId, stepId) {
    const proj = getProjectById(projId);
    const targetStepId = Number(stepId);
    if (hasUnsavedProjectWorkItemDeadlineDraft(proj, targetStepId)
        && typeof window.confirm === 'function'
        && !window.confirm('Bạn có thay đổi lịch chưa lưu. Bạn có chắc muốn bỏ thay đổi không?')) {
        return false;
    }
    projectWorkflowState.isDeadlineMode = false;
    projectWorkflowState.deadlineModeStepId = null;
    discardProjectWorkItemScheduleDraft(proj, targetStepId);
    selectProject(projId, { stepId: targetStepId });
    return true;
}

async function saveBatchEditWorkItemDeadlines(projId, stepId) {
    const proj = getProjectById(projId);
    const targetStepId = Number(stepId);
    if (!proj) return;
    try {
        await saveStepScheduleDraft(projId, targetStepId, { isDrawerEdit: true });
        projectWorkflowState.isDeadlineMode = false;
        projectWorkflowState.deadlineModeStepId = null;
        selectProject(projId, { stepId: targetStepId });
    } catch (error) {
        showProjectWorkflowToast(error?.message || 'Không thể lưu deadline đầu việc.', 'error');
    }
}

function toggleSelectAllDeleteItems(selectAllCheckbox) {
    const table = selectAllCheckbox.closest('table');
    if (!table) return;
    const checkboxes = table.querySelectorAll('.pwi-delete-item-checkbox:not([disabled])');
    checkboxes.forEach(cb => { cb.checked = selectAllCheckbox.checked; });
    updateBatchDeleteCount();
}

function updateBatchDeleteCount() {
    const checked = document.querySelectorAll('.pwi-delete-item-checkbox:checked').length;
    const countEl = document.getElementById('pwiDeleteSelectedCount');
    if (countEl) countEl.textContent = checked;
}

function confirmBatchDeleteWorkItems(projId, stepId) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền quản trị để thực hiện thao tác này.', 'warning');
        return;
    }
    const project = getProjectById(projId);
    if (!project) return;
    const numStepId = Number(stepId);
    const iterationId = getStepActiveIteration(project, numStepId);
    const checkedBoxes = [...document.querySelectorAll('.pwi-delete-item-checkbox:checked')];
    if (!checkedBoxes.length) {
        showProjectWorkflowToast('Vui lòng chọn ít nhất 1 đầu việc cần xóa.', 'warning');
        return;
    }

    if (!confirm(`Bạn có chắc chắn muốn xóa ${checkedBoxes.length} đầu việc đã chọn không?`)) return;

    const deletedKeys = ensureIterationScopedProjectValue(
        project,
        'deletedStepItemKeys',
        numStepId,
        iterationId,
        []
    );

    const indicesToDelete = checkedBoxes.map(cb => Number(cb.dataset.itemIndex)).sort((a, b) => b - a);
    const previousItems = getStepDocuments(project, numStepId, iterationId);
    const baseCount = (STEP_DOCUMENTS[numStepId] || []).length;
    const customList = ensureIterationScopedProjectValue(
        project,
        'customStepItems',
        numStepId,
        iterationId,
        []
    );

    let count = 0;
    indicesToDelete.forEach(itemIdx => {
        const items = getStepDocuments(project, numStepId);
        const targetItem = items[itemIdx];
        if (targetItem) {
            if (targetItem.isCustom) {
                const foundIndex = customList.findIndex(c => c.key === targetItem.key || c.text === targetItem.text);
                if (foundIndex >= 0) {
                    customList.splice(foundIndex, 1);
                    count++;
                } else {
                    const customIndex = itemIdx - baseCount;
                    if (customIndex >= 0 && customList[customIndex]) {
                        customList.splice(customIndex, 1);
                        count++;
                    }
                }
            } else {
                const itemKey = targetItem.key || targetItem.text;
                if (itemKey && !deletedKeys.includes(itemKey)) {
                    deletedKeys.push(itemKey);
                    count++;
                }
            }
        }
    });
    remapProjectStepComments(project, numStepId, previousItems, iterationId);
    remapProjectStepLegacyCompletedItems(project, numStepId, previousItems, iterationId);

    projectWorkflowState.isDeleteMode = false;
    projectWorkflowState.deleteModeStepId = null;

    if (typeof saveProjectsState === 'function') saveProjectsState();
    selectProject(project.id, { stepId: numStepId });
    showProjectWorkflowToast(`Đã xóa ${count} đầu việc thành công.`, 'info');
}

function saveBatchEditWorkItemTitles(projId, stepId) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền quản trị để thực hiện thao tác này.', 'warning');
        return;
    }
    const project = getProjectById(projId);
    if (!project) return;
    const numStepId = Number(stepId);
    const inputs = [...document.querySelectorAll('.pwi-edit-item-title-input')];
    const items = getStepDocuments(project, numStepId);
    const baseCount = (STEP_DOCUMENTS[numStepId] || []).length;
    const customList = ensureIterationScopedProjectValue(
        project,
        'customStepItems',
        numStepId,
        null,
        []
    );
    const titleOverrides = ensureIterationScopedProjectValue(
        project,
        'stepItemTitleOverrides',
        numStepId,
        null,
        {}
    );

    let updatedCount = 0;
    inputs.forEach(input => {
        const itemIdx = Number(input.dataset.itemIndex);
        const newTitle = input.value.trim();
        const targetItem = items[itemIdx];
        if (targetItem && newTitle && targetItem.text !== newTitle) {
            if (targetItem.isCustom) {
                const foundIndex = customList.findIndex(c => c.key === targetItem.key || c.text === targetItem.text);
                if (foundIndex >= 0) {
                    customList[foundIndex].text = newTitle;
                    updatedCount++;
                } else {
                    const customIndex = itemIdx - baseCount;
                    if (customIndex >= 0 && customList[customIndex]) {
                        customList[customIndex].text = newTitle;
                        updatedCount++;
                    }
                }
            } else {
                const itemKey = targetItem.key || targetItem.text;
                if (itemKey) {
                    titleOverrides[itemKey] = newTitle;
                    updatedCount++;
                }
            }
        }
    });

    projectWorkflowState.isEditMode = false;
    projectWorkflowState.editModeStepId = null;

    if (typeof saveProjectsState === 'function') saveProjectsState();
    selectProject(project.id, { stepId: numStepId });
    showProjectWorkflowToast(updatedCount > 0 ? `Đã lưu tên ${updatedCount} đầu việc thành công.` : 'Đã lưu chỉnh sửa.', 'success');
}

window.getProjectById = getProjectById;
window.openAddCustomWorkItemModal = openAddCustomWorkItemModal;
window.submitAddCustomWorkItemForm = submitAddCustomWorkItemForm;
window.deleteCustomWorkItem = deleteCustomWorkItem;
window.toggleProjectWorkItemDeleteMode = toggleProjectWorkItemDeleteMode;
window.exitProjectWorkItemDeleteMode = exitProjectWorkItemDeleteMode;
window.toggleSelectAllDeleteItems = toggleSelectAllDeleteItems;
window.updateBatchDeleteCount = updateBatchDeleteCount;
window.confirmBatchDeleteWorkItems = confirmBatchDeleteWorkItems;

if (typeof document !== 'undefined' && !window.__pwiAddWorkItemListenerAttached) {
    window.__pwiAddWorkItemListenerAttached = true;
    document.addEventListener('click', event => {
        const btn = event.target.closest('.pwi-add-work-item-btn');
        if (!btn) return;
        event.preventDefault();
        event.stopPropagation();
        const projId = btn.dataset.projectId || projectWorkflowState.activeProject?.id || (typeof projects !== 'undefined' && projects?.[0]?.id);
        const stepId = Number(btn.dataset.stepId) || projectWorkflowState.selectedStepId || 1;
        openAddCustomWorkItemModal(projId, stepId);
    });
}

function markProjectWorkItemScheduleDraft(project, stepId, record, patch) {
    const draft = getScheduleDraft(project);
    const workItemId = String(record.id);
    const current = draft.workItemTargets[workItemId] || {};
    draft.workItemTargets[workItemId] = {
        ...current,
        ...patch,
        workItemId,
        stepId: Number(stepId)
    };
    draft.updatedAt = new Date().toISOString();
}

function hasProjectWorkItemStepScheduleDraftChanges(project, stepId) {
    const normalizedStepId = Number(stepId);
    const draft = project.schedule?.draft || {};
    const hasStepFieldChange = ['startDates', 'deadlines', 'stepDurations', 'stepAssignees']
        .some(field => Object.prototype.hasOwnProperty.call(draft[field] || {}, stepId));
    if (hasStepFieldChange) return true;
    return Object.values(draft.workItemTargets || {})
        .some(target => Number(target?.stepId) === normalizedStepId);
}

function hasUnsavedProjectWorkItemDeadlineDraft(project, stepId) {
    if (!project) return false;
    const normalizedStepId = Number(stepId);
    const draft = project.schedule?.draft || {};
    const canonical = project;
    for (const field of ['startDates', 'deadlines', 'stepDurations', 'stepAssignees']) {
        if (!Object.prototype.hasOwnProperty.call(draft[field] || {}, normalizedStepId)
            && !Object.prototype.hasOwnProperty.call(draft[field] || {}, String(normalizedStepId))) continue;
        const value = draft[field][normalizedStepId] ?? draft[field][String(normalizedStepId)];
        const canonicalValue = canonical[field]?.[normalizedStepId] ?? canonical[field]?.[String(normalizedStepId)];
        if (String(value ?? '') !== String(canonicalValue ?? '')) return true;
    }
    const entries = getProjectWorkItemScheduleEntries(project, normalizedStepId);
    return entries.some(({ record }) => {
        const target = draft.workItemTargets?.[String(record.id)];
        if (!target) return false;
        const persisted = getProjectWorkItemEffectiveScheduleTarget(project, normalizedStepId, record, false);
        return ['mode', 'plannedStartDate', 'plannedDurationWorkingDays', 'plannedDeadlineDate', 'predecessorWorkItemId', 'lagWorkingDays']
            .some(field => String(target[field] ?? '') !== String(persisted[field] ?? ''));
    });
}

function discardProjectWorkItemScheduleDraft(project, stepId) {
    if (!project) return false;
    const normalizedStepId = Number(stepId);
    if (!Number.isInteger(normalizedStepId)) return false;
    const draft = project.schedule?.draft;
    if (!draft) return false;
    ['startDates', 'deadlines', 'stepDurations', 'stepAssignees'].forEach(field => {
        const values = draft[field];
        if (!values || typeof values !== 'object') return;
        delete values[normalizedStepId];
        delete values[String(normalizedStepId)];
    });
    Object.entries(draft.workItemTargets || {}).forEach(([workItemId, target]) => {
        if (Number(target?.stepId) === normalizedStepId) delete draft.workItemTargets[workItemId];
    });
    if (draft.adjustingSteps) {
        delete draft.adjustingSteps[normalizedStepId];
        delete draft.adjustingSteps[String(normalizedStepId)];
    }
    if (draft.workItems) {
        delete draft.workItems[normalizedStepId];
        delete draft.workItems[String(normalizedStepId)];
    }
    return true;
}

function hasAnyUnsavedProjectWorkItemScheduleDraft(project) {
    if (!project) return false;
    const draft = project.schedule?.draft || {};
    const stepIds = new Set([
        ...['startDates', 'deadlines', 'stepDurations', 'stepAssignees']
            .flatMap(field => Object.keys(draft[field] || {})),
        ...Object.values(draft.workItemTargets || {}).map(target => String(target?.stepId || ''))
    ].filter(Boolean));
    return [...stepIds].some(stepId => hasUnsavedProjectWorkItemDeadlineDraft(project, stepId));
}

function confirmProjectScheduleDraftNavigation() {
    const dirtyProjects = projects.filter(hasAnyUnsavedProjectWorkItemScheduleDraft);
    if (!dirtyProjects.length && !projectWorkflowState.drawer.draftDirty) return true;
    if (typeof window.confirm === 'function'
        && !window.confirm('Bạn có thay đổi lịch chưa lưu. Bạn có chắc muốn bỏ thay đổi không?')) {
        return false;
    }
    dirtyProjects.forEach(project => {
        const draft = project.schedule?.draft || {};
        const stepIds = new Set([
            ...['startDates', 'deadlines', 'stepDurations', 'stepAssignees']
                .flatMap(field => Object.keys(draft[field] || {})),
            ...Object.values(draft.workItemTargets || {}).map(target => String(target?.stepId || ''))
        ].filter(Boolean));
        stepIds.forEach(stepId => discardProjectWorkItemScheduleDraft(project, stepId));
    });
    projectWorkflowState.drawer.draftDirty = false;
    return true;
}

window.confirmProjectScheduleDraftNavigation = confirmProjectScheduleDraftNavigation;

function confirmProjectScheduleDraftBeforeNavigation(projectId, stepId) {
    const currentProjectId = String(
        (typeof currentActiveProjectId !== 'undefined' ? currentActiveProjectId : '')
        || projectWorkflowState.activeProjectId
        || ''
    ).trim();
    const drawerState = projectWorkflowState.drawer || {};
    const currentStepId = Number(
        projectWorkflowState.deadlineModeStepId
        || (drawerState.open && drawerState.projectId === currentProjectId ? drawerState.stepId : '')
        || (typeof currentActiveStepId !== 'undefined' ? currentActiveStepId : '')
    );
    const targetProjectId = String(projectId || '').trim();
    const targetStepId = Number(stepId);
    const currentProject = getProjectById(currentProjectId);
    const hasDraft = hasUnsavedProjectWorkItemDeadlineDraft(currentProject, currentStepId);
    const hasDeadlineContext = Boolean(projectWorkflowState.isDeadlineMode || hasDraft);
    if (!hasDeadlineContext) return true;

    if (currentProjectId === targetProjectId
        && Number.isInteger(currentStepId)
        && Number.isInteger(targetStepId)
        && currentStepId === targetStepId) {
        return true;
    }

    if (hasDraft
        && typeof window.confirm === 'function'
        && !window.confirm('Bạn có thay đổi lịch chưa lưu. Bạn có chắc muốn bỏ thay đổi không?')) {
        return false;
    }
    if (hasDraft) discardProjectWorkItemScheduleDraft(currentProject, currentStepId);
    if (hasDraft
        && drawerState.open
        && drawerState.projectId === currentProjectId
        && typeof closeProjectWorkItemDrawer === 'function') {
        closeProjectWorkItemDrawer({ force: true, restoreFocus: false, syncHistory: false });
    }
    projectWorkflowState.isDeadlineMode = false;
    projectWorkflowState.deadlineModeStepId = null;
    return true;
}

window.confirmProjectScheduleDraftBeforeNavigation = confirmProjectScheduleDraftBeforeNavigation;

function requireProjectScheduleManageAccess(projectId = '') {
    if (canManageProjectSchedule(projectId)) return true;
    showProjectWorkflowToast('Bạn không có quyền sửa và lưu kế hoạch deadline.', 'warning');
    return false;
}

function focusStepSchedule(projId, stepId) {
    const panel = document.querySelector(`.compliance-detail-panel[data-step-id="${stepId}"]`) || document.querySelector('.compliance-detail-panel');
    const input = panel?.querySelector('.step-meta-start .tracker-date-input');
    input?.focus({ preventScroll: false });
}

function refreshProjectScheduleViews(projId, options = {}) {
    if (options?.drawerOnly) {
        const drawerTargetsProject = projectWorkflowState.drawer.open
            && projectWorkflowState.drawer.projectId === String(projId);
        if (drawerTargetsProject) renderProjectWorkItemDrawer();
        return;
    }
    const currentScrollY = typeof window !== 'undefined' ? window.scrollY : 0;
    selectProject(projId, { syncHistory: options?.syncHistory !== false });
    if (typeof window !== 'undefined' && typeof currentScrollY === 'number') {
        window.scrollTo({ top: currentScrollY, behavior: 'instant' });
    }
    const drawerTargetsProject = projectWorkflowState.drawer.open
        && projectWorkflowState.drawer.projectId === String(projId);
    if (drawerTargetsProject) renderProjectWorkItemDrawer();
}

function getScheduleTemplateCalendar(anchorDate) {
    return getProjectCreationScheduleCalendar(anchorDate);
}

function shiftScheduleTemplateWorkingDate(value, offset, scheduleEngine, calendar) {
    const movement = Number(offset) || 0;
    if (!movement) return scheduleEngine.toISODate(scheduleEngine.addWorkingDays(value, 1, calendar));
    if (movement > 0) {
        return scheduleEngine.toISODate(scheduleEngine.addWorkingDays(value, movement + 1, calendar));
    }
    return scheduleEngine.toISODate(scheduleEngine.subtractWorkingDays(value, Math.abs(movement) + 1, calendar));
}

function resolveTemplateCascadeSchedule(templateApi, template, anchorDate, calendar, scheduleEngine) {
    const seeded = templateApi.instantiateScheduleTemplate(template, anchorDate, { calendar });
    const seededById = new Map(seeded.tasks.map(task => [String(task.id), task]));
    const firstStart = seeded.tasks.map(task => task.plannedStart).sort()[0];
    const scheduled = scheduleEngine.scheduleProject(template.workflowStepIds.map(stepId => {
        const id = String(stepId);
        const task = template.tasks[id];
        const seededTask = seededById.get(id);
        return {
            id,
            name: `Bước ${id}`,
            // Các bước có tiền nhiệm chỉ nhận mốc sớm nhất. Ngày của chúng
            // phải do liên kết trong mẫu quyết định, không bị ngày neo cũ
            // giữ lại khi Owner/Admin đổi bước neo của mẫu.
            start: task.dependencies.length ? firstStart : seededTask.plannedStart,
            durationWorkingDays: task.durationWorkingDays,
            dependencies: task.dependencies
        };
    }), { calendar });
    return { ...scheduled, template: seeded.template, anchorDate: seeded.anchorDate };
}

function instantiateTemplateFromReferenceStep(templateApi, template, referenceStepId, referenceStartDate, calendar, scheduleEngine) {
    let anchorDate = referenceStartDate;
    let scheduled = null;
    for (let attempt = 0; attempt < 6; attempt += 1) {
        scheduled = resolveTemplateCascadeSchedule(templateApi, template, anchorDate, calendar, scheduleEngine);
        const referenceTask = scheduled.tasks.find(task => String(task.id) === String(referenceStepId));
        if (!referenceTask) {
            throw new Error(`Mẫu tiến độ chưa bật ${getTemplateProposalTaskName(referenceStepId, template)}.`);
        }
        const offset = scheduleEngine.workingDayOffset(referenceTask.plannedStart, referenceStartDate, calendar);
        if (offset === 0) return scheduled;
        anchorDate = shiftScheduleTemplateWorkingDate(anchorDate, offset, scheduleEngine, calendar);
    }
    throw new Error(`Không thể đặt ${getTemplateProposalTaskName(referenceStepId, template)} làm mốc cho mẫu tiến độ hiện tại.`);
}

function getTemplateProposalTaskName(stepId, template = null) {
    const customTitle = String(template?.customSteps?.[String(stepId)]?.title || '').trim();
    if (customTitle) return customTitle;
    return getTrackerStepTitle(STEPS_DATA.find(step => String(step.id) === String(stepId)) || { id: stepId });
}

function getProjectTemplateCascadeSnapshot(project, templateApi = getProjectCreationScheduleApi()) {
    const activeStepIds = getProjectWorkflowStepIds(project).map(String);
    const storedTasks = project?.schedule?.tasks;
    if (!activeStepIds.length || !storedTasks || typeof storedTasks !== 'object' || Array.isArray(storedTasks)) {
        return null;
    }
    const tasks = {};
    for (const stepId of activeStepIds) {
        const task = storedTasks[stepId];
        if (!task || typeof task !== 'object') return null;
        tasks[stepId] = {
            durationWorkingDays: Number(task.durationWorkingDays),
            dependencies: Array.isArray(task.dependencies)
                ? task.dependencies.map(dependency => ({
                    predecessorId: String(dependency?.predecessorId || ''),
                    type: String(dependency?.type || 'FS').toUpperCase(),
                    lagWorkingDays: Number(dependency?.lagWorkingDays)
                }))
                : []
        };
    }
    const templateMeta = project?.schedule?.template || {};
    const storedAnchorStepId = String(templateMeta.anchorStepId || '');
    const candidate = {
        schemaVersion: 1,
        id: String(templateMeta.id || 'default'),
        name: String(templateMeta.name || 'Mẫu tiến độ của dự án'),
        revision: Number(templateMeta.revision) || 0,
        workflowStepIds: activeStepIds,
        anchorStepId: activeStepIds.includes(storedAnchorStepId) ? storedAnchorStepId : activeStepIds[0],
        customSteps: Object.fromEntries(Object.entries(getProjectCustomWorkflowSteps(project))
            .map(([stepId, step]) => [String(stepId), { title: String(step?.title || '').trim() }])
            .filter(([, step]) => step.title)),
        tasks
    };
    try {
        return typeof templateApi?.validateScheduleTemplate === 'function'
            ? templateApi.validateScheduleTemplate(candidate)
            : candidate;
    } catch (error) {
        return null;
    }
}

function buildTemplateCascadeProposal(project, changedStepId, changedStepSchedule, template, createdAt = new Date().toISOString(), options = {}) {
    const templateApi = getProjectCreationScheduleApi();
    const scheduleEngine = window.ProjectScheduleEngine || globalThis.ProjectScheduleEngine;
    const activeStepIds = getProjectWorkflowStepIds(project).map(String);
    const normalizedChangedStepId = String(changedStepId);
    const changedStart = String(changedStepSchedule?.plannedStartDate || '');
    const changedFinish = String(changedStepSchedule?.plannedDeadlineDate || '');
    const changedDuration = Number(changedStepSchedule?.plannedDurationWorkingDays) || 0;
    const requestedProjectStart = String(options?.projectStartDate || '');
    const requestedProjectFinish = String(options?.projectEndDate || '');
    const hasProjectWindow = Boolean(requestedProjectStart && requestedProjectFinish);
    if (!['1', '2'].includes(normalizedChangedStepId) || !activeStepIds.includes(normalizedChangedStepId)) {
        throw new Error('Chỉ Bước 1 hoặc Bước 2 mới có thể làm mốc áp dụng tiến độ chuẩn.');
    }
    if ((!hasProjectWindow && (!changedStart || !changedFinish || !changedDuration)) || !templateApi?.instantiateScheduleTemplate || !scheduleEngine?.toISODate) {
        throw new Error('Lịch của bước mốc chưa đủ thông tin để áp dụng tiến độ chuẩn.');
    }
    if (normalizedChangedStepId === '1' && !activeStepIds.includes('2')) {
        throw new Error('Cần áp dụng Bước 2 để tính các thủ tục còn lại từ mốc Bước 1.');
    }

    const calendar = getScheduleTemplateCalendar(requestedProjectStart || changedStart);
    if (!calendar) throw new Error('Bộ máy lịch chưa sẵn sàng. Vui lòng tải lại trang và thử lại.');
    if (hasProjectWindow) {
        const parsedStart = parseDateInput(requestedProjectStart);
        const parsedFinish = parseDateInput(requestedProjectFinish);
        if (!parsedStart || !parsedFinish || parsedFinish < parsedStart) {
            throw new Error('Khoảng thời gian dự án không hợp lệ.');
        }
        if (isProjectNonWorkingDay(project, parsedStart) || isProjectNonWorkingDay(project, parsedFinish)) {
            throw new Error('Ngày bắt đầu và Ngày kết thúc dự án phải là ngày làm việc.');
        }
    }
    const explicitTemplate = options?.preferExplicitTemplate === true ? template : null;
    const templateForCascade = JSON.parse(JSON.stringify(
        explicitTemplate || getProjectTemplateCascadeSnapshot(project, templateApi) || template
    ));
    if (!templateForCascade?.tasks?.[normalizedChangedStepId]) {
        throw new Error(`Mẫu tiến độ chưa bật ${getTemplateProposalTaskName(normalizedChangedStepId, templateForCascade)}.`);
    }
    // Khi người dùng chọn một Revision cụ thể, lần áp dụng đầu tiên phải dùng
    // nguyên thời lượng Owner đã cấu hình cho cả thủ tục mốc và các thủ tục
    // phụ thuộc. Với luồng dùng snapshot hiện tại của dự án (không chọn
    // Revision mới), thủ tục mốc vẫn dùng giá trị người dùng vừa nhập để giữ
    // hành vi điều chỉnh lịch thủ công.
    if (!explicitTemplate) {
        templateForCascade.tasks[normalizedChangedStepId].durationWorkingDays = changedDuration;
    }
    const referenceStepId = hasProjectWindow ? activeStepIds[0] : normalizedChangedStepId;
    const referenceStartDate = hasProjectWindow ? requestedProjectStart : changedStart;
    const scheduled = instantiateTemplateFromReferenceStep(
        templateApi,
        templateForCascade,
        referenceStepId,
        referenceStartDate,
        calendar,
        scheduleEngine
    );
    const scheduledById = new Map(scheduled.tasks.map(task => [String(task.id), task]));
    const existingTask = stepId => ({
        plannedStart: String(project.startDates?.[stepId] || project.schedule?.tasks?.[stepId]?.plannedStart || ''),
        plannedFinish: String(project.deadlines?.[stepId] || project.schedule?.tasks?.[stepId]?.plannedFinish || ''),
        durationWorkingDays: Number(project.stepDurations?.[stepId] || project.schedule?.tasks?.[stepId]?.durationWorkingDays) || 0
    });
    const toProposalTask = stepId => {
        const scheduledTask = scheduledById.get(stepId);
        const existing = existingTask(stepId);
        const useCurrentAnchor = stepId === normalizedChangedStepId;
        const preserveEarlierAnchor = !explicitTemplate
            && normalizedChangedStepId === '2'
            && stepId === '1'
            && existing.plannedStart
            && existing.plannedFinish
            && existing.durationWorkingDays;
        const source = hasProjectWindow
            ? scheduledTask
            : useCurrentAnchor
                ? (explicitTemplate
                    ? scheduledTask
                    : { plannedStart: changedStart, plannedFinish: changedFinish, durationWorkingDays: changedDuration })
                : preserveEarlierAnchor
                    ? existing
                    : scheduledTask;
        if (!source?.plannedStart || !source?.plannedFinish || !source?.durationWorkingDays) {
            throw new Error(`Không thể lập lịch chuẩn cho ${getTemplateProposalTaskName(stepId, templateForCascade)}.`);
        }
        return {
            id: stepId,
            name: getTemplateProposalTaskName(stepId, templateForCascade),
            plannedStart: source.plannedStart,
            plannedFinish: source.plannedFinish,
            durationWorkingDays: Number(source.durationWorkingDays),
            dependencies: (scheduledTask?.dependencies || [])
                .filter(dependency => activeStepIds.includes(String(dependency.predecessorId)))
                .map(dependency => ({ ...dependency }))
        };
    };
    const tasks = activeStepIds.map(toProposalTask);
    const projectStart = tasks.map(task => task.plannedStart).sort()[0];
    const calculatedProjectFinish = tasks.map(task => task.plannedFinish).sort().at(-1);
    let projectFinish = calculatedProjectFinish;
    if (hasProjectWindow) {
        if (projectStart !== requestedProjectStart) {
            throw new Error('Không thể căn Ngày bắt đầu dự án theo Mẫu tiến độ đã chọn.');
        }
        if (requestedProjectFinish < calculatedProjectFinish) {
            throw new Error(`Ngày kết thúc sớm nhất theo Mẫu tiến độ là ${formatProjectWorkflowDate(calculatedProjectFinish)}.`);
        }
        projectFinish = requestedProjectFinish;
    }
    return {
        id: `template_cascade_${String(project.id)}_${Date.now()}`,
        type: 'template',
        status: 'draft',
        createdAt,
        createdBy: 'Hệ thống',
        reason: `Áp dụng mẫu tiến độ sau khi điều chỉnh ${getTemplateProposalTaskName(normalizedChangedStepId, templateForCascade)}.`,
        template: {
            id: String(scheduled.template.id || 'default'),
            revision: Number(scheduled.template.revision) || 0,
            name: String(scheduled.template.name || 'Mẫu tiến độ mặc định'),
            anchorStepId: String(scheduled.template.anchorStepId || '2'),
            anchorDate: scheduled.anchorDate,
            seedOnly: true,
            createdAt
        },
        workflowStepIds: activeStepIds.map(Number),
        proposedSchedule: {
            projectStart,
            projectFinish,
            projectDurationWorkingDays: Number(scheduled.projectDurationWorkingDays) || 0,
            tasks
        }
    };
}

function getProjectScheduleSetupDefaults(project, stepIdOrToday = '', suppliedToday = formatDateInputValue(getLocalToday())) {
    const isLegacyTodayArgument = /^\d{4}-\d{2}-\d{2}$/.test(String(stepIdOrToday || ''));
    const stepId = isLegacyTodayArgument ? '' : String(stepIdOrToday || '');
    const today = isLegacyTodayArgument ? String(stepIdOrToday) : suppliedToday;
    const plans = getConfirmedProjectSchedulePlans(project);
    const hasBaseline = plans.some(plan => plan.kind === 'baseline' || Number(plan.version) === 0);
    const storedStartDates = Object.values(project?.startDates || {}).map(String).filter(Boolean).sort();
    const storedEndDates = Object.values(project?.deadlines || {}).map(String).filter(Boolean).sort();
    const storedProjectStart = String(project?.schedule?.projectStartDate || '');
    const storedProjectEnd = String(project?.schedule?.projectEndDate || '');
    const fallbackStartDate = storedProjectStart || storedStartDates[0] || String(today || '');
    const fallbackEndDate = storedProjectEnd || storedEndDates.at(-1) || '';
    const selectedTask = project?.schedule?.tasks?.[stepId] || {};
    const selectedStepStart = String(project?.startDates?.[stepId] || selectedTask.plannedStart || '');
    const selectedStepEnd = String(project?.deadlines?.[stepId] || selectedTask.plannedFinish || '');
    const defaults = {
        projectStartDate: selectedStepStart || fallbackStartDate,
        projectEndDate: selectedStepEnd || fallbackEndDate,
        // Nút gạt Kế hoạch gốc bật sẵn cho đến khi dự án có Baseline thật
        // (kể cả khi lịch chưa phiên bản hóa đã tồn tại); sau đó mặc định tắt.
        markAsBaseline: !hasBaseline,
        hasBaseline
    };
    return defaults;
}

function resolveProjectScheduleVersionIntent(project, markAsBaseline, { allowRevision = true } = {}) {
    const plans = getConfirmedProjectSchedulePlans(project);
    const hasBaseline = plans.some(plan => plan.kind === 'baseline' || Number(plan.version) === 0);
    const nextVersion = plans.reduce((highest, plan) => Math.max(highest, Number(plan.version) || 0), 0) + 1;
    if (!hasBaseline && markAsBaseline !== true) return null;
    if (hasBaseline) {
        // Chỉ Bước 1/2 thuộc luồng Revision hiện tại; các thủ tục còn lại lưu
        // lịch không phát sinh Revision tiến độ.
        if (!allowRevision) return null;
        return { kind: 'revision', setAsBaseline: markAsBaseline === true, version: nextVersion };
    }
    return { kind: 'baseline', setAsBaseline: true, version: 0 };
}

function resolveTemplateCascadeSelection(revisionValue, applyTemplateCascade) {
    const value = String(revisionValue ?? '').trim();
    const isCustomSchedule = value === 'custom';
    const parsedRevision = !isCustomSchedule && /^\d+$/.test(value)
        ? Number(value)
        : null;
    const canApplyTemplate = Boolean(applyTemplateCascade)
        && !isCustomSchedule
        && Number.isInteger(parsedRevision)
        && parsedRevision >= 0;
    return {
        isCustomSchedule,
        applyTemplateCascade: canApplyTemplate,
        templateRevision: canApplyTemplate ? parsedRevision : null
    };
}

async function showTemplateCascadeChoice(project, stepId, options = {}) {
    const showRevisionSelect = options.showRevisionSelect !== false;
    const cloudStore = window.dLegalCloudStore;
    const loadCurrent = cloudStore?.getDefaultScheduleTemplate;
    const listRevisions = cloudStore?.listDefaultScheduleTemplateRevisions;
    if (showRevisionSelect && (typeof loadCurrent !== 'function' || typeof listRevisions !== 'function')) {
        throw new Error('Dịch vụ tải Revision tiến độ chưa sẵn sàng.');
    }
    const [currentTemplate, revisionSummaries] = showRevisionSelect
        ? await Promise.all([
            loadCurrent(),
            listRevisions().catch(error => {
                console.warn('Không thể tải đầy đủ danh sách Revision tiến độ, dùng template hiện hành.', error);
                return [];
            })
        ])
        : [null, []];
    const revisions = [...new Map([
        currentTemplate,
        ...(Array.isArray(revisionSummaries) ? revisionSummaries : [])
    ].filter(Boolean).map(item => [Number(item.revision) || 0, item])).values()]
        .sort((left, right) => (Number(right.revision) || 0) - (Number(left.revision) || 0));
    const scheduleDefaults = getProjectScheduleSetupDefaults(project, stepId);
    if (typeof document === 'undefined' || !document.body?.appendChild) {
        return {
            applyTemplateCascade: false,
            templateRevision: null,
            scheduleMode: 'custom',
            ...scheduleDefaults
        };
    }
    let modal = document.getElementById('trackerTemplateCascadeModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'trackerTemplateCascadeModal';
        modal.className = 'comment-modal-overlay hidden';
        modal.innerHTML = `
            <div class="comment-modal-box tracker-template-cascade-box" role="dialog" aria-modal="true" aria-labelledby="trackerTemplateCascadeTitle">
                <div class="comment-modal-head">
                    <div><strong id="trackerTemplateCascadeTitle">Điều chỉnh Tiến độ của thủ tục pháp lý</strong><span>Tiến độ dự án</span></div>
                    <button type="button" class="comment-modal-close" aria-label="Đóng"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
                </div>
                <div class="comment-modal-body">
                    <p class="tracker-template-cascade-message"></p>
                    <div class="tracker-baseline-missing-warning" data-baseline-missing-alert hidden>
                        <i class="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                        <div>
                            <strong>Dự án chưa thiết lập Kế hoạch gốc (Baseline)</strong>
                            <p>Kế hoạch gốc là mốc chuẩn quan trọng nhất để làm căn cứ so sánh, đo lường độ lệch tiến độ và theo dõi các lần điều chỉnh sau này. Hãy bật nút gạt <em>"Đây có phải là Kế hoạch gốc/Ban đầu không?"</em> để xác lập mốc chuẩn cho dự án.</p>
                        </div>
                    </div>
                    <div class="tracker-project-schedule-window">
                        <label for="trackerProjectScheduleStart"><span>Ngày bắt đầu</span><span class="tracker-template-date-picker"><input id="trackerProjectScheduleStart" type="text" inputmode="numeric" placeholder="dd/mm/yyyy" autocomplete="off"><input id="trackerProjectScheduleStartNative" type="date" tabindex="-1" aria-hidden="true"><button type="button" class="tracker-template-date-picker-btn" aria-label="Chọn ngày bắt đầu"><i class="fa-regular fa-calendar" aria-hidden="true"></i></button></span></label>
                        <label for="trackerProjectScheduleEnd"><span>Ngày kết thúc</span><span class="tracker-template-date-picker"><input id="trackerProjectScheduleEnd" type="text" inputmode="numeric" placeholder="dd/mm/yyyy" autocomplete="off"><input id="trackerProjectScheduleEndNative" type="date" tabindex="-1" aria-hidden="true"><button type="button" class="tracker-template-date-picker-btn" aria-label="Chọn ngày kết thúc"><i class="fa-regular fa-calendar" aria-hidden="true"></i></button></span></label>
                    </div>
                    <label class="tracker-template-revision-field" for="trackerTemplateRevisionSelect">
                        <span>Revision tiến độ</span>
                        <select id="trackerTemplateRevisionSelect"></select>
                        <small>Chọn Tự đặt lịch để nhập thủ công, hoặc chọn Revision để điền nhanh theo mẫu; bạn vẫn có thể điều chỉnh từng lịch trước khi lưu.</small>
                    </label>
                    <label class="tracker-baseline-toggle" for="trackerProjectBaselineToggle">
                        <span class="tracker-baseline-toggle__summary">
                            <span class="tracker-baseline-toggle__heading"><strong>Đây có phải là Kế hoạch gốc/Ban đầu không?</strong><input id="trackerProjectBaselineToggle" type="checkbox" role="switch"></span>
                        </span>
                    </label>
                    <label class="tracker-template-revision-field" for="trackerAdjustmentNoteInput" data-adjustment-note-row hidden>
                        <span>Thông tin mốc tiến độ điều chỉnh <span class="tracker-required-mark">*</span></span>
                        <input id="trackerAdjustmentNoteInput" type="text" maxlength="200" autocomplete="off" placeholder="Ví dụ: Dời mốc sau khi ký phụ lục hợp đồng">
                        <div class="tracker-note-suggestions" role="group" aria-label="Gợi ý lý do điều chỉnh">
                            <span class="tracker-note-suggestions-label">Gợi ý nhanh:</span>
                            <div class="tracker-note-suggestions-list">
                                <button type="button" class="tracker-note-pill" data-suggestion="Ký phụ lục hợp đồng">Ký phụ lục HĐ</button>
                                <button type="button" class="tracker-note-pill" data-suggestion="Chờ phê duyệt quy hoạch">Chờ duyệt QH</button>
                                <button type="button" class="tracker-note-pill" data-suggestion="Thay đổi thiết kế cơ sở">Đổi thiết kế</button>
                                <button type="button" class="tracker-note-pill" data-suggestion="Chờ thẩm duyệt PCCC">Thẩm duyệt PCCC</button>
                                <button type="button" class="tracker-note-pill" data-suggestion="Gia hạn thời gian thực hiện">Gia hạn thời gian</button>
                                <button type="button" class="tracker-note-pill" data-suggestion="Điều chỉnh tiến độ tổng thể">Đ/c tiến độ tổng thể</button>
                            </div>
                        </div>
                        <small>Ghi chú nội dung thay đổi để lưu vào lịch sử điều chỉnh kế hoạch.</small>
                    </label>
                </div>
                <div class="comment-modal-actions">
                    <button type="button" class="comment-primary-btn" data-template-cascade-choice="apply">Áp dụng</button>
                </div>
            </div>`;
        document.body.appendChild(modal);
        [['trackerProjectScheduleStart', 'trackerProjectScheduleStartNative'], ['trackerProjectScheduleEnd', 'trackerProjectScheduleEndNative']].forEach(([displayId, nativeId]) => {
            const displayInput = modal.querySelector(`#${displayId}`);
            const nativeInput = modal.querySelector(`#${nativeId}`);
            const pickerButton = nativeInput?.parentElement?.querySelector('.tracker-template-date-picker-btn');
            const syncDateValue = (value, shouldSnap = false) => {
                let parsed = parseDateInput(value);
                if (!parsed) return false;
                if (shouldSnap && isProjectNonWorkingDay(project, parsed)) {
                    parsed = snapToProjectWorkingDay(project, parsed, 1);
                }
                displayInput.value = formatVietnamDate(parsed);
                nativeInput.value = formatDateInputValue(parsed);
                return true;
            };
            displayInput?.addEventListener('input', () => syncDateValue(displayInput.value));
            displayInput?.addEventListener('change', () => syncDateValue(displayInput.value, true));
            nativeInput?.addEventListener('change', () => syncDateValue(nativeInput.value, true));
            pickerButton?.addEventListener('click', () => {
                nativeInput?.focus({ preventScroll: true });
                if (typeof nativeInput?.showPicker === 'function') nativeInput.showPicker();
                else nativeInput?.click();
            });
        });
    }
    const title = getTemplateProposalTaskName(stepId);
    modal.querySelector('.tracker-template-cascade-message').textContent = showRevisionSelect
        ? `Sau khi lưu ${title}, hãy chọn Tự đặt lịch hoặc một Revision để điền nhanh lịch cho các thủ tục còn lại. Bạn vẫn có thể sửa từng lịch sau đó.`
        : `Bạn đang điều chỉnh lịch của ${title}. Hãy xác nhận khoảng thời gian và lựa chọn đây có phải Kế hoạch gốc hay không trước khi lưu.`;
    const revisionSelect = modal.querySelector('#trackerTemplateRevisionSelect');
    const projectStartInput = modal.querySelector('#trackerProjectScheduleStart');
    const projectEndInput = modal.querySelector('#trackerProjectScheduleEnd');
    const projectStartNativeInput = modal.querySelector('#trackerProjectScheduleStartNative');
    const projectEndNativeInput = modal.querySelector('#trackerProjectScheduleEndNative');
    const baselineToggle = modal.querySelector('#trackerProjectBaselineToggle');
    const adjustmentNoteInput = modal.querySelector('#trackerAdjustmentNoteInput');
    const adjustmentNoteRow = modal.querySelector('[data-adjustment-note-row]');
    const revisionOptions = revisions.map(item => {
        const revision = Number(item.revision) || 0;
        const displayRevision = Number(item.displayRevision) || revision;
        const customName = String(item.revisionName || '').trim();
        const currentSuffix = revision === Number(currentTemplate?.revision) ? ' · hiện hành' : '';
        return `<option value="${revision}">Revision ${displayRevision}${customName ? ` - ${escapeHtml(customName)}` : ''}${currentSuffix}</option>`;
    }).join('');
    revisionSelect.innerHTML = showRevisionSelect
        ? `<option value="custom" selected>Tự đặt lịch</option>${revisionOptions}`
        : '';
    const setProjectScheduleDate = (displayInput, nativeInput, value) => {
        let parsed = parseDateInput(value);
        if (parsed && isProjectNonWorkingDay(project, parsed)) {
            parsed = snapToProjectWorkingDay(project, parsed, 1);
        }
        displayInput.value = formatVietnamDate(parsed);
        nativeInput.value = formatDateInputValue(parsed);
    };
    setProjectScheduleDate(projectStartInput, projectStartNativeInput, scheduleDefaults.projectStartDate);
    setProjectScheduleDate(projectEndInput, projectEndNativeInput, scheduleDefaults.projectEndDate);
    baselineToggle.checked = scheduleDefaults.markAsBaseline;
    const revisionField = modal.querySelector('.tracker-template-revision-field');
    if (revisionField) revisionField.hidden = !showRevisionSelect;
    const applyActionButton = modal.querySelector('[data-template-cascade-choice="apply"]');
    if (applyActionButton) applyActionButton.textContent = showRevisionSelect ? 'Áp dụng' : 'Lưu lịch';
    const baselineAlert = modal.querySelector('[data-baseline-missing-alert]');
    modal.querySelectorAll('.tracker-note-pill').forEach(pill => {
        pill.onclick = e => {
            e.preventDefault();
            e.stopPropagation();
            const val = pill.getAttribute('data-suggestion') || pill.textContent.trim();
            if (adjustmentNoteInput) {
                adjustmentNoteInput.value = val;
                adjustmentNoteInput.focus();
            }
            modal.querySelectorAll('.tracker-note-pill').forEach(p => p.classList.toggle('is-active', p === pill));
        };
    });
    adjustmentNoteInput?.addEventListener('input', () => {
        const val = adjustmentNoteInput.value.trim();
        modal.querySelectorAll('.tracker-note-pill').forEach(p => p.classList.toggle('is-active', p.getAttribute('data-suggestion') === val));
    });
    if (adjustmentNoteInput) adjustmentNoteInput.value = '';
    modal.querySelectorAll('.tracker-note-pill').forEach(p => p.classList.remove('is-active'));
    const syncAdjustmentNoteVisibility = () => {
        if (adjustmentNoteRow) adjustmentNoteRow.hidden = baselineToggle.checked === true;
        if (adjustmentNoteInput && baselineToggle.checked === true) {
            adjustmentNoteInput.value = '';
            modal.querySelectorAll('.tracker-note-pill').forEach(p => p.classList.remove('is-active'));
        }
        if (baselineAlert) {
            baselineAlert.hidden = Boolean(scheduleDefaults.hasBaseline) || baselineToggle.checked === true;
        }
    };
    baselineToggle.onchange = syncAdjustmentNoteVisibility;
    syncAdjustmentNoteVisibility();
    modal.classList.remove('hidden');
    const returnFocus = document.activeElement;
    return new Promise(resolve => {
        let settled = false;
        const onKeydown = event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                finish(null);
                return;
            }
            if (event.key === 'Tab') {
                const focusable = Array.from(modal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'));
                const first = focusable[0];
                const last = focusable.at(-1);
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last?.focus?.();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first?.focus?.();
                }
            }
        };
        const finish = value => {
            if (settled) return;
            settled = true;
            modal.removeEventListener('keydown', onKeydown);
            modal.classList.add('hidden');
            if (returnFocus?.focus && returnFocus.isConnected !== false) {
                returnFocus.focus({ preventScroll: true });
            }
            resolve(value);
        };
        const finishChoice = applyTemplateCascade => {
            const projectStartDate = formatDateInputValue(parseDateInput(projectStartInput.value));
            const projectEndDate = formatDateInputValue(parseDateInput(projectEndInput.value));
            if (!projectStartDate || !projectEndDate) {
                showProjectWorkflowToast('Hãy nhập đủ Ngày bắt đầu và Ngày kết thúc.', 'warning');
                (projectStartDate ? projectEndInput : projectStartInput).focus?.();
                return;
            }
            if (projectEndDate < projectStartDate) {
                showProjectWorkflowToast('Ngày kết thúc không thể sớm hơn Ngày bắt đầu.', 'warning');
                projectEndInput.focus?.();
                return;
            }
            const adjustmentNote = String(adjustmentNoteInput?.value || '').trim();
            if (baselineToggle.checked !== true && !adjustmentNote) {
                showProjectWorkflowToast('Hãy nhập thông tin mốc tiến độ điều chỉnh hoặc bật xác nhận đây là Kế hoạch gốc.', 'warning');
                adjustmentNoteInput?.focus?.();
                return;
            }
            const selection = resolveTemplateCascadeSelection(revisionSelect?.value, applyTemplateCascade);
            finish({
                applyTemplateCascade: selection.applyTemplateCascade,
                templateRevision: selection.templateRevision,
                scheduleMode: selection.isCustomSchedule
                    ? 'custom'
                    : selection.applyTemplateCascade
                        ? 'template'
                        : 'manual',
                projectStartDate,
                projectEndDate,
                markAsBaseline: baselineToggle.checked === true,
                adjustmentNote,
                hasBaseline: scheduleDefaults.hasBaseline
            });
        };
        const close = modal.querySelector('.comment-modal-close');
        const applyButton = modal.querySelector('[data-template-cascade-choice="apply"]');
        close.onclick = () => finish(null);
        applyButton.onclick = () => finishChoice(showRevisionSelect);
        modal.onclick = event => { if (event.target === modal) finish(null); };
        modal.addEventListener('keydown', onKeydown);
        applyButton?.focus?.({ preventScroll: true });
    });
}

function canOfferTemplateCascade(project, stepId) {
    // Popup điều chỉnh tiến độ thống nhất áp dụng cho mọi thủ tục của dự án.
    return getProjectWorkflowStepIds(project).includes(Number(stepId));
}

async function beginStepScheduleAdjustment(projId, stepId) {
    if (!requireProjectScheduleManageAccess(projId)) return;
    const proj = projects.find(project => project.id === projId);
    if (!proj) return;
    if (!isProjectWorkItemScheduleHydrationReady(proj.id)) {
        ensureProjectWorkItemScheduleHydrated(proj.id).catch(() => {});
        showProjectWorkflowToast('Đang đồng bộ kế hoạch deadline. Vui lòng thử lại sau giây lát.', 'warning');
        return;
    }
    const panel = document.querySelector(`.compliance-detail-panel[data-step-id="${stepId}"]`) || document.querySelector('.compliance-detail-panel');
    const adjustBtn = panel?.querySelector('.step-schedule-adjust-btn');
    const originalBtnHtml = adjustBtn ? adjustBtn.innerHTML : '';
    if (adjustBtn) {
        adjustBtn.disabled = true;
        adjustBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> ' + escapeHtml(projectWorkflowText('projectWorkflow.edit', 'Sửa'));
    }
    try {
        const shouldOfferTemplate = canOfferTemplateCascade(proj, stepId);
        let templateChoice = { applyTemplateCascade: false };
        if (shouldOfferTemplate) {
            try {
                templateChoice = await showTemplateCascadeChoice(proj, stepId, {
                    showRevisionSelect: ['1', '2'].includes(String(stepId))
                });
                if (!templateChoice) return;
            } catch (error) {
                showProjectWorkflowToast(error?.message || 'Không thể tải danh sách Revision tiến độ.', 'error');
                return;
            }
        }
        const draft = getScheduleDraft(proj);
        if (templateChoice.applyTemplateCascade === true) {
            try {
                const selectedStepSchedule = {
                    plannedStartDate: templateChoice.projectStartDate,
                    plannedDeadlineDate: templateChoice.projectEndDate,
                    plannedDurationWorkingDays: countProjectWorkingDaysInclusive(
                        proj,
                        parseDateInput(templateChoice.projectStartDate),
                        parseDateInput(templateChoice.projectEndDate)
                    )
                };
                const preview = await prepareTemplateCascadeProposal(
                    proj,
                    stepId,
                    selectedStepSchedule,
                    Number(templateChoice.templateRevision)
                );
                const selectedTask = preview.proposedSchedule.tasks.find(task => String(task.id) === String(stepId));
                if (!selectedTask) throw new Error('Mẫu tiến độ không có lịch cho thủ tục đang chỉnh sửa.');
                draft.startDates[stepId] = selectedTask.plannedStart;
                draft.deadlines[stepId] = selectedTask.plannedFinish;
                draft.stepDurations[stepId] = selectedTask.durationWorkingDays;
            } catch (error) {
                showProjectWorkflowToast(error?.message || 'Không thể thiết lập lịch thủ tục theo Mẫu tiến độ.', 'error');
                return;
            }
        } else {
            if (templateChoice.projectStartDate) draft.startDates[stepId] = templateChoice.projectStartDate;
            if (templateChoice.projectEndDate) {
                draft.deadlines[stepId] = templateChoice.projectEndDate;
                draft.stepDurations[stepId] = countProjectWorkingDaysInclusive(
                    proj,
                    parseDateInput(templateChoice.projectStartDate),
                    parseDateInput(templateChoice.projectEndDate)
                );
            }
        }
        draft.adjustingSteps = draft.adjustingSteps || {};
        draft.adjustingSteps[stepId] = {
            startedAt: new Date().toISOString(),
            expectedScheduleRevision: getProjectWorkItemScheduleExpectedRevision(proj, stepId),
            applyTemplateCascade: templateChoice.applyTemplateCascade === true,
            templateRevision: templateChoice.applyTemplateCascade === true
                ? Number(templateChoice.templateRevision)
                : null,
            scheduleMode: templateChoice.scheduleMode || (templateChoice.applyTemplateCascade === true ? 'template' : 'custom'),
            markAsBaseline: templateChoice.markAsBaseline === true,
            adjustmentNote: String(templateChoice.adjustmentNote || '').trim(),
            scheduleSetupCaptured: shouldOfferTemplate
        };
        refreshProjectScheduleViews(projId);
        requestAnimationFrame(() => focusStepSchedule(projId, stepId));
    } finally {
        if (adjustBtn && adjustBtn.isConnected && !proj?.schedule?.draft?.adjustingSteps?.[stepId]) {
            adjustBtn.disabled = false;
            adjustBtn.innerHTML = originalBtnHtml;
        }
    }
}

function cancelStepScheduleAdjustment(projId, stepId, options = {}) {
    if (!requireProjectScheduleManageAccess(projId)) return;
    const proj = projects.find(project => project.id === projId);
    if (!proj) return;
    if (hasUnsavedProjectWorkItemDeadlineDraft(proj, stepId)
        && typeof window.confirm === 'function'
        && !window.confirm('Bạn có thay đổi lịch chưa lưu. Bạn có chắc muốn bỏ thay đổi không?')) {
        return false;
    }
    discardProjectWorkItemScheduleDraft(proj, stepId);
    const isDrawerOpen = projectWorkflowState.drawer.open
        && projectWorkflowState.drawer.projectId === String(projId);
    refreshProjectScheduleViews(projId, { drawerOnly: options?.drawerOnly ?? isDrawerOpen });
    return true;
}

function updateProjectWorkItemDeadline(projId, stepId, itemIndex, value) {
    if (!requireProjectScheduleManageAccess(projId)) return;
    const project = getProjectById(projId);
    if (!project) return;
    const items = getStepDocuments(project, Number(stepId));
    const item = items?.[Number(itemIndex)];
    if (!item) return;
    const isStepAdjusting = Boolean(project.schedule?.draft?.adjustingSteps?.[stepId]);
    const isDeadlineMode = Boolean(projectWorkflowState.isDeadlineMode && projectWorkflowState.deadlineModeStepId === Number(stepId));
    if (!isStepAdjusting && !isDeadlineMode) return;
    const record = getProjectWorkItemRecord(project, stepId, itemIndex, item);
    if (isProjectWorkItemInherited(item) || isProjectWorkItemCompletionConfirmed(record, item)) return;
    let parsedDeadline = parseDateInput(value);
    const isDrawerOpen = projectWorkflowState.drawer.open
        && projectWorkflowState.drawer.projectId === String(projId);
    if (!parsedDeadline) {
        showProjectWorkflowToast('Hãy chọn một deadline hợp lệ cho đầu việc.', 'error');
        refreshProjectScheduleViews(projId, { drawerOnly: isDrawerOpen });
        return;
    }
    if (isProjectNonWorkingDay(project, parsedDeadline)) {
        parsedDeadline = snapToProjectWorkingDay(project, parsedDeadline, 1);
        showProjectWorkflowToast('Đã tự động chuyển deadline sang ngày làm việc hợp lệ.', 'info');
    }
    const current = getProjectWorkItemEffectiveScheduleTarget(project, stepId, record, true);
    const planningProject = getPlanningView(project);
    const procedureStartDate = String(planningProject.startDates?.[stepId] || '');
    const procedureDeadlineDate = String(planningProject.deadlines?.[stepId] || '');
    const plannedStartDate = current.plannedStartDate || procedureStartDate;
    const parsedStart = parseDateInput(plannedStartDate);
    const parsedProcedureStart = parseDateInput(procedureStartDate);
    const parsedProcedureDeadline = parseDateInput(procedureDeadlineDate);
    if (
        (parsedStart && parsedDeadline < parsedStart)
        || (parsedProcedureStart && parsedDeadline < parsedProcedureStart)
        || (parsedProcedureDeadline && parsedDeadline > parsedProcedureDeadline)
    ) {
        const rangeLabel = procedureStartDate && procedureDeadlineDate
            ? `${formatProjectWorkflowDate(procedureStartDate)} đến ${formatProjectWorkflowDate(procedureDeadlineDate)}`
            : 'khung thời gian thủ tục';
        showProjectWorkflowToast(`Deadline đầu việc phải nằm trong ${rangeLabel}. Muốn chọn ngoài khoảng này, hãy sửa lịch thủ tục trước.`, 'error');
        refreshProjectScheduleViews(projId, { drawerOnly: isDrawerOpen });
        return;
    }
    const plannedDeadlineDate = formatDateInputValue(parsedDeadline);
    const plannedDurationWorkingDays = parsedStart && parsedDeadline
        ? countProjectWorkingDaysInclusive(project, parsedStart, parsedDeadline)
        : 0;
    markProjectWorkItemScheduleDraft(project, stepId, record, {
        mode: PROJECT_WORK_ITEM_SCHEDULE_MODE.FIXED,
        plannedStartDate,
        plannedDurationWorkingDays,
        plannedDeadlineDate,
        predecessorWorkItemId: '',
        lagWorkingDays: 0
    });
    refreshProjectScheduleViews(projId, { drawerOnly: isDrawerOpen });
}

function editProjectWorkItemScheduleFromDrawer(projId, stepId, itemIndex) {
    if (!requireProjectScheduleManageAccess(projId)) return;
    const proj = projects.find(project => project.id === projId);
    if (!proj) return;
    if (!isProjectWorkItemScheduleHydrationReady(proj.id)) {
        ensureProjectWorkItemScheduleHydrated(proj.id).catch(() => {});
        showProjectWorkflowToast('Đang đồng bộ kế hoạch deadline. Vui lòng thử lại sau giây lát.', 'warning');
        return;
    }
    const draft = getScheduleDraft(proj);
    draft.adjustingSteps = draft.adjustingSteps || {};
    draft.adjustingSteps[stepId] = {
        startedAt: new Date().toISOString(),
        expectedScheduleRevision: getProjectWorkItemScheduleExpectedRevision(proj, stepId),
        applyTemplateCascade: false,
        templateRevision: null,
        markAsBaseline: false,
        adjustmentNote: '',
        scheduleSetupCaptured: false,
        isDrawerEdit: true
    };
    refreshProjectScheduleViews(projId, { drawerOnly: true });
    window.requestAnimationFrame(() => {
        const editor = document.querySelector('#projectWorkItemDrawerContent .pwi-schedule-summary');
        const input = editor?.querySelector('.pwi-date-display-input');
        input?.focus({ preventScroll: true });
        input?.select?.();
    });
}

function triggerPwiNativePicker(btn) {
    const picker = btn.closest('.pwi-date-picker');
    const nativeInput = picker?.querySelector('.pwi-date-native-input');
    if (!nativeInput) return;
    nativeInput.focus({ preventScroll: true });
    if (typeof nativeInput.showPicker === 'function') {
        try { nativeInput.showPicker(); } catch (_) { nativeInput.click(); }
    } else {
        nativeInput.click();
    }
}

function handlePwiDisplayDateChange(input, projId, stepId, itemIndex) {
    const raw = String(input.value || '').trim();
    const isDrawerOpen = Boolean(projectWorkflowState.drawer.open && projectWorkflowState.drawer.projectId === String(projId));
    if (!raw) {
        showProjectWorkflowToast('Vui lòng chọn một ngày deadline hợp lệ.', 'error');
        refreshProjectScheduleViews(projId, { drawerOnly: isDrawerOpen });
        return;
    }
    const parsed = parseDateInput(raw);
    if (!parsed) {
        showProjectWorkflowToast('Định dạng ngày không hợp lệ. Vui lòng nhập theo dd/mm/yyyy.', 'error');
        refreshProjectScheduleViews(projId, { drawerOnly: isDrawerOpen });
        return;
    }
    const proj = projects.find(project => project.id === projId);
    let finalDate = parsed;
    if (proj && isProjectNonWorkingDay(proj, parsed)) {
        finalDate = snapToProjectWorkingDay(proj, parsed, 1);
        showProjectWorkflowToast(`Ngày rơi vào ngày nghỉ/cuối tuần, đã tự động chuyển sang ngày làm việc: ${formatVietnamDate(finalDate)}`, 'info');
    }
    const isoDate = formatDateInputValue(finalDate);
    input.value = formatVietnamDate(finalDate);
    const picker = input.closest('.pwi-date-picker');
    const nativeInput = picker?.querySelector('.pwi-date-native-input');
    if (nativeInput) nativeInput.value = isoDate;
    updateProjectWorkItemDeadline(projId, stepId, itemIndex, isoDate);
}

function handlePwiNativeDateChange(input, projId, stepId, itemIndex) {
    const rawIsoDate = input.value;
    const picker = input.closest('.pwi-date-picker');
    const displayInput = picker?.querySelector('.pwi-date-display-input');
    const parsed = parseDateInput(rawIsoDate);
    if (!parsed) return;
    const proj = projects.find(project => project.id === projId);
    let finalDate = parsed;
    if (proj && isProjectNonWorkingDay(proj, parsed)) {
        finalDate = snapToProjectWorkingDay(proj, parsed, 1);
        showProjectWorkflowToast(`Ngày rơi vào ngày nghỉ/cuối tuần, đã tự động chuyển sang ngày làm việc: ${formatVietnamDate(finalDate)}`, 'info');
    }
    const isoDate = formatDateInputValue(finalDate);
    if (displayInput) displayInput.value = formatVietnamDate(finalDate);
    input.value = isoDate;
    updateProjectWorkItemDeadline(projId, stepId, itemIndex, isoDate);
}

window.triggerPwiNativePicker = triggerPwiNativePicker;
window.handlePwiDisplayDateChange = handlePwiDisplayDateChange;
window.handlePwiNativeDateChange = handlePwiNativeDateChange;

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
                <button type="button" class="comment-modal-close" aria-label="Đóng thông báo"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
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

function getProjectWorkItemScheduleExpectedRevision(project, stepId) {
    const capturedRevision = Number(project.schedule?.draft?.adjustingSteps?.[stepId]?.expectedScheduleRevision);
    if (Number.isInteger(capturedRevision) && capturedRevision >= 0) return capturedRevision;
    return Math.max(
        0,
        Number(project.schedule?.workItemScheduleRevision) || 0,
        ...getProjectWorkItemScheduleEntries(project, stepId).map(({ record }) => Number(record.scheduleRevision) || 0)
    );
}

function hasProjectWorkItemStepSchedulePlan(project, stepId) {
    const storedStep = project.schedule?.workItemStepSchedules?.[String(stepId)]
        || project.schedule?.workItemStepSchedules?.[stepId];
    if (storedStep && Number(storedStep.scheduleRevision) > 0) return true;
    return getProjectWorkItemScheduleEntries(project, stepId).some(({ record }) => {
        const target = getProjectWorkItemStoredScheduleTarget(project, stepId, record, false);
        return target.scheduleRevision > 0
            && Boolean(target.plannedStartDate)
            && target.plannedDurationWorkingDays > 0
            && Boolean(target.plannedDeadlineDate);
    });
}

function normalizeScheduleDateForPayload(value) {
    const raw = String(value || '').trim();
    const parsed = parseDateInput(raw);
    return parsed ? formatDateInputValue(parsed) : raw;
}

function buildProjectWorkItemSchedulePayload(project, stepId, reason) {
    const planningProject = getPlanningView(project);
    const plannedStartDate = normalizeScheduleDateForPayload(planningProject.startDates?.[stepId]);
    const plannedDeadlineDate = normalizeScheduleDateForPayload(planningProject.deadlines?.[stepId]);
    const plannedDurationWorkingDays = Number(planningProject.stepDurations?.[stepId])
        || countProjectWorkingDaysInclusive(project, parseDateInput(plannedStartDate), parseDateInput(plannedDeadlineDate));
    return {
        expectedScheduleRevision: getProjectWorkItemScheduleExpectedRevision(project, stepId),
        reason,
        stepId: Number(stepId),
        stepSchedule: {
            plannedStartDate,
            plannedDurationWorkingDays: Math.max(0, Number(plannedDurationWorkingDays) || 0),
            plannedDeadlineDate
        },
        workItems: getProjectWorkItemScheduleEntries(project, stepId).map(({ record }) => {
            const target = getProjectWorkItemEffectiveScheduleTarget(project, stepId, record, true);
            return {
                workItemId: String(record.id),
                scheduleMode: target.mode,
                plannedStartDate: normalizeScheduleDateForPayload(target.plannedStartDate),
                plannedDurationWorkingDays: Math.max(0, Number(target.plannedDurationWorkingDays) || 0),
                plannedDeadlineDate: normalizeScheduleDateForPayload(target.plannedDeadlineDate),
                predecessorWorkItemId: target.predecessorWorkItemId,
                lagWorkingDays: target.lagWorkingDays
            };
        })
    };
}

function applyProjectWorkItemScheduleResult(project, stepId, payload, result = {}) {
    project.schedule = project.schedule || {};
    project.schedule.workItemTargets = project.schedule.workItemTargets || {};
    project.schedule.workItemStepSchedules = project.schedule.workItemStepSchedules || {};
    const committedScheduleRevision = Math.max(
        0,
        Number(result.scheduleRevision) || Number(payload.expectedScheduleRevision) + 1
    );
    project.startDates = { ...(project.startDates || {}), [stepId]: payload.stepSchedule.plannedStartDate };
    project.stepDurations = { ...(project.stepDurations || {}), [stepId]: payload.stepSchedule.plannedDurationWorkingDays };
    project.deadlines = { ...(project.deadlines || {}), [stepId]: payload.stepSchedule.plannedDeadlineDate };
    const committedProjectStart = String(result.canonicalSchedule?.projectStartDate || payload.projectStartDate || '');
    const committedProjectEnd = String(result.canonicalSchedule?.projectEndDate || payload.projectEndDate || '');
    if (committedProjectStart && committedProjectEnd) {
        project.schedule.projectStartDate = committedProjectStart;
        project.schedule.projectEndDate = committedProjectEnd;
    }
    project.schedule.workItemStepSchedules[String(stepId)] = {
        stepId: Number(stepId),
        ...payload.stepSchedule,
        scheduleRevision: committedScheduleRevision
    };

    const returnedItems = Array.isArray(result.updatedWorkItems)
        ? result.updatedWorkItems
        : Array.isArray(result.canonicalSchedule?.workItems)
            ? result.canonicalSchedule.workItems
            : [];
    const returnedById = new Map(returnedItems.map(item => [String(item.workItemId || item.id || ''), item]));
    payload.workItems.forEach(item => {
        const returned = returnedById.get(String(item.workItemId)) || {};
        const canonical = {
            workItemId: String(item.workItemId),
            stepId: Number(stepId),
            mode: normalizeProjectWorkItemScheduleMode(returned.scheduleMode || returned.mode || item.scheduleMode),
            plannedStartDate: String(returned.plannedStartDate ?? item.plannedStartDate ?? ''),
            plannedDurationWorkingDays: Math.max(0, Number(returned.plannedDurationWorkingDays ?? item.plannedDurationWorkingDays) || 0),
            plannedDeadlineDate: String(returned.plannedDeadlineDate ?? item.plannedDeadlineDate ?? ''),
            predecessorWorkItemId: String(returned.predecessorWorkItemId ?? item.predecessorWorkItemId ?? ''),
            lagWorkingDays: Math.max(0, Number(returned.lagWorkingDays ?? item.lagWorkingDays) || 0),
            scheduleRevision: Math.max(0, Number(returned.scheduleRevision) || committedScheduleRevision)
        };
        project.schedule.workItemTargets[item.workItemId] = canonical;
        const record = getProjectWorkItemMap(project.id).get(String(item.workItemId));
        if (record) {
            getProjectWorkItemMap(project.id).set(String(item.workItemId), {
                ...record,
                scheduleMode: canonical.mode,
                plannedStartDate: canonical.plannedStartDate,
                plannedDurationWorkingDays: canonical.plannedDurationWorkingDays,
                plannedDeadlineDate: canonical.plannedDeadlineDate,
                predecessorWorkItemId: canonical.predecessorWorkItemId,
                lagWorkingDays: canonical.lagWorkingDays,
                scheduleRevision: canonical.scheduleRevision
            });
        }
    });
    project.schedule.workItemScheduleRevision = committedScheduleRevision;
    if (Number.isFinite(Number(result.version))) project.schedule.workItemPlanVersion = Math.max(0, Number(result.version));
    const draft = getScheduleDraft(project);
    ['startDates', 'deadlines', 'stepDurations', 'stepAssignees'].forEach(field => {
        if (draft[field]) delete draft[field][stepId];
    });
    payload.workItems.forEach(item => delete draft.workItemTargets?.[String(item.workItemId)]);
    delete draft.adjustingSteps?.[stepId];
    Object.entries(draft.adjustingSteps || {}).forEach(([draftStepId, adjustment]) => {
        if (
            String(draftStepId) === String(stepId)
            || Number(adjustment?.expectedScheduleRevision) !== Number(payload.expectedScheduleRevision)
        ) return;
        draft.adjustingSteps[draftStepId] = {
            ...adjustment,
            expectedScheduleRevision: committedScheduleRevision,
            rebasedAt: new Date().toISOString()
        };
    });
}

async function prepareTemplateCascadeProposal(project, stepId, stepSchedule, selectedRevision = null, options = {}) {
    const loadTemplate = window.dLegalCloudStore?.getDefaultScheduleTemplate;
    const loadTemplateRevision = window.dLegalCloudStore?.getDefaultScheduleTemplateRevision;
    const hasExplicitRevision = selectedRevision !== null
        && Number.isInteger(Number(selectedRevision))
        && Number(selectedRevision) >= 0;
    const projectTemplate = hasExplicitRevision ? null : getProjectTemplateCascadeSnapshot(project);
    const needsHistoricalRevision = hasExplicitRevision && Number(selectedRevision) > 0;
    if (needsHistoricalRevision ? typeof loadTemplateRevision !== 'function' : (!projectTemplate && typeof loadTemplate !== 'function')) {
        throw new Error('Dịch vụ áp dụng tiến độ chuẩn chưa sẵn sàng. Vui lòng thử lại sau.');
    }
    const template = needsHistoricalRevision
        ? await loadTemplateRevision(Number(selectedRevision))
        : hasExplicitRevision
            ? await loadTemplate()
            : (projectTemplate || await loadTemplate());
    return buildTemplateCascadeProposal(
        project,
        stepId,
        stepSchedule,
        template,
        new Date().toISOString(),
        { preferExplicitTemplate: hasExplicitRevision, ...options }
    );
}

function countProposalMilestoneChanges(plan, proposal) {
    if (!plan?.tasks?.length) return proposal?.proposedSchedule?.tasks?.length || 0;
    const previousById = new Map(plan.tasks.map(task => [String(task.id), task]));
    return (proposal?.proposedSchedule?.tasks || []).reduce((count, task) => {
        const previous = previousById.get(String(task.id));
        const changed = !previous
            || String(previous.plannedStart || '') !== String(task.plannedStart || '')
            || String(previous.plannedFinish || '') !== String(task.plannedFinish || '')
            || Number(previous.durationWorkingDays || 0) !== Number(task.durationWorkingDays || 0)
            || JSON.stringify(previous.dependencies || []) !== JSON.stringify(task.dependencies || []);
        return count + (changed ? 1 : 0);
    }, 0);
}

async function applyTemplateCascadeAfterAnchorSave(project, stepId, stepSchedule, selectedRevision = null, preparedProposal = null) {
    const acceptProposal = window.dLegalCloudStore?.acceptProjectScheduleProposal;
    const flush = window.flushDLegalProjectChanges;
    const applyAggregate = window.applyDLegalProjectAggregateMutation;
    if (typeof acceptProposal !== 'function' || typeof flush !== 'function' || typeof applyAggregate !== 'function') {
        throw new Error('Dịch vụ áp dụng tiến độ chuẩn chưa sẵn sàng. Lịch của bước mốc đã được lưu; hãy thử lại sau.');
    }
    const proposal = preparedProposal || await prepareTemplateCascadeProposal(project, stepId, stepSchedule, selectedRevision);
    project.schedule = project.schedule || {};
    project.schedule.proposals = [...(project.schedule.proposals || []), proposal];
    saveProjectsState();
    const savedDraft = await flush();
    if (!savedDraft?.ok) {
        throw new Error(savedDraft?.error?.message || 'Không thể lưu đề xuất tiến độ chuẩn.');
    }
    const expectedRevision = window.getDLegalProjectsRevision?.();
    if (!Number.isInteger(expectedRevision)) {
        throw new Error('Không thể xác nhận revision dữ liệu dự án hiện tại.');
    }
    const accepted = await acceptProposal({
        projectId: project.id,
        proposalId: proposal.id,
        expectedRevision,
        reason: proposal.reason
    });
    if (!accepted?.ok || !applyAggregate(accepted)) {
        throw new Error(accepted?.error?.message || 'Không thể áp dụng tiến độ chuẩn cho các thủ tục còn lại.');
    }
    return accepted;
}

function getConfirmedProjectSchedulePlans(project) {
    const plans = Array.isArray(project?.schedule?.planVersions)
        ? project.schedule.planVersions.filter(plan => plan && typeof plan === 'object')
        : [];
    const isGeneratedFrame = plan => Number(plan?.version) === 0
        && String(plan?.createdBy || '') === 'Hệ thống'
        && /^Áp dụng\s/u.test(String(plan?.reason || ''));
    const hasGeneratedFrame = plans.some(isGeneratedFrame);
    const explicitPlans = plans.filter(plan => !isGeneratedFrame(plan));
    const hasExplicitBaseline = explicitPlans.some(plan => (
        plan.kind === 'baseline' || (Number(plan.schemaVersion) >= 2 && Number(plan.version) === 0)
    ));
    return hasGeneratedFrame && !hasExplicitBaseline ? [] : explicitPlans;
}

function countProjectScheduleChangesSincePlan(project, plan) {
    if (!plan?.tasks?.length) return getProjectWorkflowStepIds(project).length;
    const previousByStep = new Map(plan.tasks.map(task => [String(task.id), task]));
    const changedStepIds = new Set();
    getProjectWorkflowStepIds(project).forEach(stepId => {
        const key = String(stepId);
        const previous = previousByStep.get(key);
        const stored = project.schedule?.tasks?.[key] || {};
        const plannedStart = project.startDates?.[key] ?? stored.plannedStart ?? '';
        const plannedFinish = project.deadlines?.[key] ?? stored.plannedFinish ?? '';
        const durationWorkingDays = Number(project.stepDurations?.[key] ?? stored.durationWorkingDays) || 0;
        const dependencies = Array.isArray(stored.dependencies) ? stored.dependencies : [];
        const changed = !previous
            || String(previous.plannedStart || '') !== String(plannedStart || '')
            || String(previous.plannedFinish || '') !== String(plannedFinish || '')
            || Number(previous.durationWorkingDays || 0) !== durationWorkingDays
            || JSON.stringify(previous.dependencies || []) !== JSON.stringify(dependencies)
            || String(previous.assignee || '') !== String(project.stepAssignees?.[key] || '');
        if (changed) changedStepIds.add(key);
    });
    const previousTargets = new Map((plan.workItemTargets || []).map(target => [String(target.workItemId), target]));
    const currentTargets = new Map(Object.entries(project.schedule?.workItemTargets || {}).map(([id, target]) => [String(target?.workItemId || id), {
        workItemId: String(target?.workItemId || id),
        stepId: Number(target?.stepId) || 0,
        mode: String(target?.scheduleMode || target?.mode || ''),
        plannedStartDate: String(target?.plannedStartDate || ''),
        plannedDurationWorkingDays: Math.max(0, Number(target?.plannedDurationWorkingDays) || 0),
        plannedDeadlineDate: String(target?.plannedDeadlineDate || ''),
        predecessorWorkItemId: String(target?.predecessorWorkItemId || ''),
        lagWorkingDays: Math.max(0, Number(target?.lagWorkingDays) || 0)
    }]));
    new Set([...previousTargets.keys(), ...currentTargets.keys()]).forEach(workItemId => {
        const previous = previousTargets.get(workItemId);
        const current = currentTargets.get(workItemId);
        if (JSON.stringify(previous || null) !== JSON.stringify(current || null)) {
            changedStepIds.add(String(current?.stepId || previous?.stepId || ''));
        }
    });
    changedStepIds.delete('');
    return changedStepIds.size;
}

function getUnversionedProjectScheduleChangeCount(project) {
    const plans = getConfirmedProjectSchedulePlans(project);
    if (!plans.length) return getProjectWorkflowStepIds(project).length;
    const activePlanId = String(project?.schedule?.activePlanId || '');
    const activePlan = plans.find(plan => String(plan.id || '') === activePlanId) || plans.at(-1);
    return countProjectScheduleChangesSincePlan(project, activePlan);
}

function showProjectScheduleVersionDialog(project, { directChangeCount = 1, affectedMilestoneCount = 1 } = {}) {
    const plans = getConfirmedProjectSchedulePlans(project);
    const hasBaseline = plans.some(plan => plan.kind === 'baseline' || Number(plan.version) === 0);
    const nextVersion = plans.reduce((highest, plan) => Math.max(highest, Number(plan.version) || 0), 0) + 1;
    if (typeof document === 'undefined' || !document.body?.appendChild) {
        return Promise.resolve({ kind: hasBaseline ? 'revision' : 'baseline', revisionName: '', version: hasBaseline ? nextVersion : 0, setAsBaseline: !hasBaseline });
    }
    let modal = document.getElementById('trackerScheduleVersionModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'trackerScheduleVersionModal';
        modal.className = 'comment-modal-overlay hidden';
        modal.innerHTML = `
            <div class="comment-modal-box tracker-schedule-version-box" role="dialog" aria-modal="true" aria-labelledby="trackerScheduleVersionTitle">
                <div class="comment-modal-head">
                    <div><strong id="trackerScheduleVersionTitle"></strong><span>Tiến độ dự án</span></div>
                    <button type="button" class="comment-modal-close" aria-label="Hủy"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>
                </div>
                <div class="comment-modal-body">
                    <p class="tracker-schedule-version-message"></p>
                    <dl class="tracker-schedule-version-summary">
                        <div data-version-row="revision"><dt>Revision</dt><dd class="tracker-schedule-version-code"></dd></div>
                        <div data-version-row="name"><dt><label for="trackerScheduleRevisionName">Tên Revision</label></dt><dd><input id="trackerScheduleRevisionName" type="text" maxlength="120" autocomplete="off" placeholder="Ví dụ: IRC Milestone"></dd></div>
                        <div><dt>Số mốc thay đổi</dt><dd class="tracker-schedule-direct-count"></dd></div>
                        <div><dt>Số mốc bị ảnh hưởng</dt><dd class="tracker-schedule-affected-count"></dd></div>
                        <div><dt>Ngày lưu</dt><dd class="tracker-schedule-save-date"></dd></div>
                    </dl>
                    <label class="tracker-baseline-toggle" for="trackerScheduleBaselineToggle" data-version-baseline-row hidden>
                        <span class="tracker-baseline-toggle__summary">
                            <span class="tracker-baseline-toggle__heading"><strong>Đây có phải là Kế hoạch gốc/Ban đầu không?</strong><input id="trackerScheduleBaselineToggle" type="checkbox" role="switch"></span>
                            <small>Bật để ghi nhận Revision này là Kế hoạch gốc hiện hành của dự án.</small>
                        </span>
                    </label>
                </div>
                <div class="comment-modal-actions">
                    <button type="button" class="comment-secondary-btn" data-schedule-version-action="cancel">Hủy</button>
                    <button type="button" class="comment-primary-btn" data-schedule-version-action="confirm"></button>
                </div>
            </div>`;
        document.body.appendChild(modal);
    }
    const kind = hasBaseline ? 'revision' : 'baseline';
    const titleElement = modal.querySelector?.('#trackerScheduleVersionTitle');
    const messageElement = modal.querySelector?.('.tracker-schedule-version-message');
    const summaryElement = modal.querySelector?.('.tracker-schedule-version-summary');
    const codeElement = modal.querySelector?.('.tracker-schedule-version-code');
    const directCountElement = modal.querySelector?.('.tracker-schedule-direct-count');
    const affectedCountElement = modal.querySelector?.('.tracker-schedule-affected-count');
    const saveDateElement = modal.querySelector?.('.tracker-schedule-save-date');
    const nameInput = modal.querySelector?.('#trackerScheduleRevisionName');
    const baselineToggle = modal.querySelector?.('#trackerScheduleBaselineToggle');
    const baselineRow = modal.querySelector?.('[data-version-baseline-row]');
    const confirmButton = modal.querySelector?.('[data-schedule-version-action="confirm"]');
    if (!titleElement || !messageElement || !summaryElement || !codeElement || !directCountElement
        || !affectedCountElement || !saveDateElement || !nameInput || !confirmButton) {
        return Promise.resolve({ kind, revisionName: '', version: hasBaseline ? nextVersion : 0, setAsBaseline: !hasBaseline });
    }
    titleElement.textContent = hasBaseline
        ? 'LƯU THAY ĐỔI TIẾN ĐỘ'
        : 'XÁC NHẬN KẾ HOẠCH GỐC';
    messageElement.textContent = hasBaseline
        ? 'Bạn đang thay đổi tiến độ so với Kế hoạch gốc. Các thay đổi này sẽ được lưu thành một Revision mới.'
        : 'Bạn có muốn sử dụng tiến độ hiện tại làm Kế hoạch gốc (Baseline) của dự án? Sau khi xác nhận, các thay đổi về sau sẽ được ghi nhận thành Revision để so sánh.';
    summaryElement.hidden = !hasBaseline;
    modal.querySelectorAll('[data-version-row]').forEach(row => row.hidden = !hasBaseline);
    if (baselineRow) baselineRow.hidden = !hasBaseline;
    if (baselineToggle) baselineToggle.checked = false;
    codeElement.textContent = `R${nextVersion}`;
    directCountElement.textContent = `${Math.max(0, Number(directChangeCount) || 0)} mốc`;
    affectedCountElement.textContent = `${Math.max(0, Number(affectedMilestoneCount) || 0)} mốc`;
    saveDateElement.textContent = new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric'
    }).format(new Date());
    nameInput.value = '';
    confirmButton.textContent = hasBaseline ? `Lưu R${nextVersion}` : 'Xác nhận Kế hoạch gốc';
    modal.classList.remove('hidden');
    const returnFocus = document.activeElement;
    return new Promise(resolve => {
        let settled = false;
        const finish = value => {
            if (settled) return;
            settled = true;
            modal.removeEventListener('keydown', onKeydown);
            modal.classList.add('hidden');
            if (returnFocus?.focus && returnFocus.isConnected !== false) returnFocus.focus({ preventScroll: true });
            resolve(value);
        };
        const onKeydown = event => {
            if (event.key === 'Escape') {
                event.preventDefault();
                finish(null);
                return;
            }
            if (event.key === 'Tab') {
                const focusable = Array.from(modal.querySelectorAll('button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'));
                const first = focusable[0];
                const last = focusable.at(-1);
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last?.focus?.();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first?.focus?.();
                }
            }
        };
        modal.querySelector('.comment-modal-close').onclick = () => finish(null);
        modal.querySelector('[data-schedule-version-action="cancel"]').onclick = () => finish(null);
        confirmButton.onclick = () => finish({
            kind,
            revisionName: hasBaseline ? String(nameInput.value || '').trim() : '',
            version: hasBaseline ? nextVersion : 0,
            setAsBaseline: hasBaseline ? baselineToggle?.checked === true : true
        });
        modal.onclick = event => { if (event.target === modal) finish(null); };
        modal.addEventListener('keydown', onKeydown);
        (hasBaseline ? nameInput : confirmButton).focus?.({ preventScroll: true });
    });
}

window.showProjectScheduleVersionDialog = showProjectScheduleVersionDialog;

async function saveStepScheduleDraft(projId, stepId, options = {}) {
    if (!requireProjectScheduleManageAccess(projId)) return;
    const proj = projects.find(project => project.id === projId);
    if (!proj) return;
    const draft = getScheduleDraft(proj);
    const fields = ['startDates', 'deadlines', 'stepDurations', 'stepAssignees'];
    const workItemIds = new Set(getProjectWorkItemScheduleEntries(proj, stepId).map(({ record }) => String(record.id)));
    const changedWorkItemCount = Object.keys(draft.workItemTargets || {}).filter(id => workItemIds.has(id)).length;
    const changed = fields.some(field => Object.prototype.hasOwnProperty.call(draft[field] || {}, stepId)) || changedWorkItemCount > 0;
    const hasPlan = hasProjectWorkItemStepSchedulePlan(proj, stepId);
    const hasBaseline = getConfirmedProjectSchedulePlans(proj)
        .some(plan => plan.kind === 'baseline' || Number(plan.version) === 0);
    const unversionedChangeCount = hasBaseline ? getUnversionedProjectScheduleChangeCount(proj) : 0;
    if (!changed && hasPlan && hasBaseline && unversionedChangeCount === 0) {
        showTrackerScheduleNotice('Chưa có thay đổi', 'Bạn chưa thay đổi lịch của thủ tục này.');
        return;
    }
    const scheduleAdjustment = draft.adjustingSteps?.[stepId] || {};
    const cascadeRequested = scheduleAdjustment.applyTemplateCascade === true;
    const rawTemplateRevision = scheduleAdjustment.templateRevision;
    const selectedTemplateRevision = rawTemplateRevision !== null
        && rawTemplateRevision !== undefined
        && Number.isInteger(Number(rawTemplateRevision))
        ? Number(rawTemplateRevision)
        : null;
    const payload = buildProjectWorkItemSchedulePayload(proj, stepId, '');
    const hasIncompleteStepSchedule = !payload.stepSchedule.plannedStartDate
        || !payload.stepSchedule.plannedDeadlineDate
        || !payload.stepSchedule.plannedDurationWorkingDays;
    const stepStartDate = parseDateInput(payload.stepSchedule.plannedStartDate);
    const stepDeadlineDate = parseDateInput(payload.stepSchedule.plannedDeadlineDate);
    const hasInvalidStepCalendar = !hasIncompleteStepSchedule && (
        isProjectNonWorkingDay(proj, stepStartDate)
        || isProjectNonWorkingDay(proj, stepDeadlineDate)
        || countProjectWorkingDaysInclusive(proj, stepStartDate, stepDeadlineDate) !== payload.stepSchedule.plannedDurationWorkingDays
    );
    const invalidTarget = payload.workItems.find(item => {
        const startDate = parseDateInput(item.plannedStartDate);
        const deadlineDate = parseDateInput(item.plannedDeadlineDate);
        return !startDate
            || !deadlineDate
            || !item.plannedDurationWorkingDays
            || isProjectNonWorkingDay(proj, startDate)
            || isProjectNonWorkingDay(proj, deadlineDate)
            || countProjectWorkingDaysInclusive(proj, startDate, deadlineDate) !== item.plannedDurationWorkingDays;
    });
    if (hasIncompleteStepSchedule || hasInvalidStepCalendar || invalidTarget) {
        showTrackerScheduleNotice(
            'Kế hoạch chưa đủ thông tin',
            hasIncompleteStepSchedule
                ? 'Lịch thủ tục cần có đủ ngày bắt đầu, thời lượng và deadline.'
                : hasInvalidStepCalendar
                    ? 'Ngày bắt đầu, thời lượng và deadline thủ tục phải khớp lịch ngày làm việc của dự án.'
                    : 'Mỗi đầu việc cần có ngày bắt đầu, thời lượng và deadline khớp lịch ngày làm việc của dự án.'
        );
        return;
    }
    const conflicts = payload.workItems.filter(item => (
        (item.plannedStartDate
            && payload.stepSchedule.plannedStartDate
            && parseDateInput(item.plannedStartDate) < parseDateInput(payload.stepSchedule.plannedStartDate))
        || (item.plannedDeadlineDate
            && payload.stepSchedule.plannedDeadlineDate
            && parseDateInput(item.plannedDeadlineDate) > parseDateInput(payload.stepSchedule.plannedDeadlineDate))
    )).length;
    if (conflicts > 0) {
        showTrackerScheduleNotice(
            'Deadline đầu việc vượt khung thủ tục',
            `${conflicts} đầu việc đang nằm ngoài thời gian từ ${formatProjectWorkflowDate(payload.stepSchedule.plannedStartDate, 'chưa đặt')} đến ${formatProjectWorkflowDate(payload.stepSchedule.plannedDeadlineDate, 'chưa đặt')}. Hãy đưa deadline đầu việc về trong khoảng này, hoặc sửa lịch thủ tục trước.`
        );
        return;
    }
    const procedureDeadlineChanged = Object.prototype.hasOwnProperty.call(draft.deadlines || {}, stepId);
    const affectedDeadlineCount = Math.min(
        payload.workItems.length,
        changedWorkItemCount + (procedureDeadlineChanged
            ? payload.workItems.filter(item => item.scheduleMode === PROJECT_WORK_ITEM_SCHEDULE_MODE.INHERIT).length
            : 0)
    );
    let preparedCascadeProposal = null;
    let directMilestoneCount = changed ? 1 : unversionedChangeCount;
    let affectedMilestoneCount = Math.max(1, unversionedChangeCount || (affectedDeadlineCount ? 1 : 0));
    if (cascadeRequested) {
        try {
            preparedCascadeProposal = await prepareTemplateCascadeProposal(
                proj,
                stepId,
                payload.stepSchedule,
                selectedTemplateRevision
            );
            const plans = getConfirmedProjectSchedulePlans(proj);
            const latestPlan = plans.at(-1);
            const baselinePlan = plans.find(plan => plan.kind === 'baseline' || Number(plan.version) === 0);
            directMilestoneCount = countProposalMilestoneChanges(latestPlan, preparedCascadeProposal);
            affectedMilestoneCount = countProposalMilestoneChanges(baselinePlan, preparedCascadeProposal);
        } catch (error) {
            showTrackerScheduleNotice('Không thể kiểm tra Revision tiến độ', error?.message || 'Vui lòng tải lại và thử lại.');
            return;
        }
    }
    const isDrawerEdit = scheduleAdjustment.isDrawerEdit === true
        || scheduleAdjustment.isWorkItemBatchEdit === true
        || options.isDrawerEdit === true;
    const adjustmentNote = String(scheduleAdjustment.adjustmentNote || '').trim();
    const versionIntent = isDrawerEdit
        ? null
        : (scheduleAdjustment.scheduleSetupCaptured === true
            ? resolveProjectScheduleVersionIntent(proj, scheduleAdjustment.markAsBaseline === true, {
                allowRevision: true
            })
            : await showProjectScheduleVersionDialog(proj, {
                directChangeCount: directMilestoneCount,
                affectedMilestoneCount
            }));
    if (!isDrawerEdit && scheduleAdjustment.scheduleSetupCaptured !== true && !versionIntent) return;
    payload.reason = isDrawerEdit
        ? 'Cập nhật tiến độ đầu việc'
        : (!versionIntent
            ? (adjustmentNote || 'Lưu lịch chưa xác nhận Kế hoạch gốc')
            : versionIntent.kind === 'baseline'
                ? 'Xác nhận Kế hoạch gốc'
                : `Lưu R${versionIntent.version}${versionIntent.revisionName || adjustmentNote ? ` - ${versionIntent.revisionName || adjustmentNote}` : ''}`);

    const saveSchedule = window.dLegalCloudStore?.saveWorkItemSchedulePlan;
    if (typeof saveSchedule !== 'function') {
        showTrackerScheduleNotice('Chưa thể lưu kế hoạch', 'Dịch vụ lưu kế hoạch chưa sẵn sàng. Bản nháp vẫn được giữ trên màn hình và chưa thay đổi dữ liệu chính thức.');
        return;
    }
    let anchorSaved = false;
    try {
        let result = null;
        if (changed || !hasPlan) {
            result = await saveSchedule(String(proj.id), payload);
            if (!result || result.ok === false) throw new Error(result?.message || 'Máy chủ không xác nhận kế hoạch.');
            applyProjectWorkItemScheduleResult(proj, stepId, payload, result);
            anchorSaved = true;
        }
        if (cascadeRequested) {
            await applyTemplateCascadeAfterAnchorSave(
                proj,
                stepId,
                payload.stepSchedule,
                selectedTemplateRevision,
                preparedCascadeProposal
            );
        } else {
            saveProjectsState();
            const synced = await window.flushDLegalProjectChanges?.();
            if (!synced?.ok) throw new Error(synced?.error?.message || 'Không thể đồng bộ tiến độ hiện tại.');
        }
        if (versionIntent) {
            const expectedRevision = window.getDLegalProjectsRevision?.();
            const saveVersion = window.dLegalCloudStore?.saveProjectScheduleVersion;
            const applyAggregate = window.applyDLegalProjectAggregateMutation;
            if (!Number.isInteger(expectedRevision) || typeof saveVersion !== 'function' || typeof applyAggregate !== 'function') {
                throw new Error('Dịch vụ lưu Kế hoạch gốc/Revision chưa sẵn sàng.');
            }
            const versionResult = await saveVersion({
                projectId: proj.id,
                expectedRevision,
                kind: versionIntent.kind,
                revisionName: (versionIntent.revisionName || adjustmentNote).slice(0, 120),
                setAsBaseline: versionIntent.setAsBaseline === true,
                directChangeCount: directMilestoneCount
            });
            if (!versionResult?.ok || !applyAggregate(versionResult)) {
                throw new Error(versionResult?.error?.message || 'Không thể lưu Kế hoạch gốc/Revision.');
            }
        }
        refreshProjectScheduleViews(projId);
        showTrackerScheduleNotice(
            isDrawerEdit
                ? 'Đã lưu kế hoạch đầu việc'
                : (!versionIntent
                    ? 'Đã lưu lịch chưa xác nhận Kế hoạch gốc'
                    : versionIntent.kind === 'baseline'
                        ? 'Đã xác nhận Kế hoạch gốc'
                        : versionIntent.setAsBaseline
                            ? `Đã chọn R${versionIntent.version} làm Kế hoạch gốc`
                            : `Đã lưu R${versionIntent.version}${versionIntent.revisionName ? ` - ${versionIntent.revisionName}` : ''}`),
            isDrawerEdit
                ? 'Thời hạn hoàn thành của đầu việc đã được cập nhật thành công.'
                : (cascadeRequested
                    ? 'Tiến độ chuẩn đã được áp dụng cho các thủ tục còn lại. Bạn vẫn có thể sửa từng lịch khi cần.'
                    : `${payload.workItems.length} deadline đầu việc đã được liên kết với lịch thủ tục.`)
        );
    } catch (error) {
        console.error('Không thể lưu kế hoạch deadline đầu việc.', error);
        showTrackerScheduleNotice(
            cascadeRequested && anchorSaved ? 'Đã lưu bước mốc, chưa áp dụng được mẫu' : 'Không thể lưu kế hoạch',
            cascadeRequested && anchorSaved
                ? `${error?.message || 'Không thể áp dụng tiến độ chuẩn cho các thủ tục còn lại.'} Bạn có thể thử lại khi sửa lịch bước mốc.`
                : (error?.message || 'Vui lòng tải lại dữ liệu và thử lại.')
        );
    }
}

function ensureProjectWorkflowToastRegion() {
    let region = document.getElementById('projectWorkflowToastRegion');
    if (region) return region;
    region = document.createElement('div');
    region.id = 'projectWorkflowToastRegion';
    region.className = 'pwi-toast-region';
    region.setAttribute('aria-live', 'polite');
    region.setAttribute('aria-atomic', 'false');
    document.body.appendChild(region);
    return region;
}

function showProjectWorkflowToast(message, type = 'info') {
    const region = ensureProjectWorkflowToastRegion();
    const toast = document.createElement('div');
    toast.className = `pwi-toast pwi-toast--${['success', 'error', 'warning'].includes(type) ? type : 'info'}`;
    toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
    const icon = document.createElement('i');
    icon.className = `fa-solid ${type === 'success' ? 'fa-circle-check' : type === 'error' ? 'fa-circle-exclamation' : type === 'warning' ? 'fa-triangle-exclamation' : 'fa-circle-info'}`;
    icon.setAttribute('aria-hidden', 'true');
    const textNode = document.createElement('span');
    textNode.textContent = String(message || '');
    toast.append(icon, textNode);
    region.appendChild(toast);
    window.setTimeout(() => toast.remove(), 5500);
}

function stopProjectWorkItemsSubscription() {
    projectWorkflowState.subscriptionToken += 1;
    projectWorkflowState.subscriptionPending = false;
    projectWorkflowState.subscriptionProjectId = '';
    projectWorkflowState.subscriptionMode = '';
    window.clearTimeout(projectWorkflowState.refreshTimer);
    projectWorkflowState.refreshTimer = null;
    projectWorkflowState.pendingRefreshProjectIds.clear();
    if (typeof projectWorkflowState.unsubscribe === 'function') {
        try {
            projectWorkflowState.unsubscribe();
        } catch (error) {
            console.warn('Không thể dừng theo dõi đầu việc dự án.', error);
        }
    }
    projectWorkflowState.unsubscribe = null;
}

function stopProjectWorkItemScheduleSubscription() {
    projectWorkflowState.scheduleSubscriptionToken += 1;
    if (typeof projectWorkflowState.scheduleUnsubscribe === 'function') {
        try {
            projectWorkflowState.scheduleUnsubscribe();
        } catch (error) {
            console.warn('Không thể dừng theo dõi kế hoạch deadline.', error);
        }
    }
    projectWorkflowState.scheduleUnsubscribe = null;
    projectWorkflowState.scheduleSubscriptionProjectId = '';
    projectWorkflowState.scheduleSubscriptionPending = false;
}

window.stopProjectWorkItemsSubscription = stopProjectWorkItemsSubscription;
window.stopProjectWorkItemScheduleSubscription = stopProjectWorkItemScheduleSubscription;

async function retryProjectWorkItemScheduleHydration(projectId) {
    const normalizedProjectId = String(projectId || '');
    if (!normalizedProjectId) return;
    stopProjectWorkItemScheduleSubscription();
    projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'loading');
    refreshProjectWorkflowView(normalizedProjectId);
    await ensureProjectWorkItemScheduleHydrated(normalizedProjectId, { force: true });
}

function hydrateProjectWorkItemSchedule(project, response) {
    const canonical = response?.canonicalSchedule || response?.schedule || response;
    if (!project || !canonical || typeof canonical !== 'object') return;
    project.schedule = project.schedule || {};
    const incomingScheduleRevision = Math.max(
        0,
        Number(canonical.scheduleRevision || response?.scheduleRevision) || 0
    );
    const currentScheduleRevision = Math.max(0, Number(project.schedule.workItemScheduleRevision) || 0);
    if (incomingScheduleRevision < currentScheduleRevision) {
        projectWorkflowState.scheduleHydrationByProject.set(String(project.id), 'ready');
        return;
    }
    project.schedule.workItemTargets = project.schedule.workItemTargets || {};
    project.schedule.workItemStepSchedules = project.schedule.workItemStepSchedules || {};
    const workItems = Array.isArray(canonical.workItems)
        ? canonical.workItems
        : canonical.workItemTargets && typeof canonical.workItemTargets === 'object'
            ? Object.values(canonical.workItemTargets)
            : Array.isArray(response?.updatedWorkItems)
                ? response.updatedWorkItems
                : [];
    workItems.forEach(item => {
        const workItemId = String(item.workItemId || item.id || '');
        if (!workItemId) return;
        project.schedule.workItemTargets[workItemId] = {
            workItemId,
            stepId: Math.max(0, Number(item.stepId) || 0),
            mode: normalizeProjectWorkItemScheduleMode(item.scheduleMode || item.mode),
            plannedStartDate: String(item.plannedStartDate || ''),
            plannedDurationWorkingDays: Math.max(0, Number(item.plannedDurationWorkingDays) || 0),
            plannedDeadlineDate: String(item.plannedDeadlineDate || ''),
            predecessorWorkItemId: String(item.predecessorWorkItemId || ''),
            lagWorkingDays: Math.max(0, Number(item.lagWorkingDays) || 0),
            scheduleRevision: Math.max(0, Number(item.scheduleRevision || canonical.scheduleRevision) || 0)
        };
    });
    project.schedule.workItemScheduleRevision = incomingScheduleRevision;
    if (canonical.projectStartDate && canonical.projectEndDate) {
        project.schedule.projectStartDate = String(canonical.projectStartDate);
        project.schedule.projectEndDate = String(canonical.projectEndDate);
    }
    const canonicalVersion = canonical.latestVersion ?? canonical.version ?? response?.latestVersion ?? response?.version;
    if (Number.isFinite(Number(canonicalVersion))) {
        project.schedule.workItemPlanVersion = Math.max(0, Number(canonicalVersion));
    }
    const stepSchedules = Array.isArray(canonical.steps)
        ? canonical.steps
        : canonical.stepSchedules && typeof canonical.stepSchedules === 'object'
            ? Object.values(canonical.stepSchedules)
            : canonical.stepSchedule && canonical.stepId
                ? [{ ...canonical.stepSchedule, stepId: canonical.stepId }]
                : [];
    stepSchedules.forEach(step => {
        const stepId = Number(step.stepId || step.id);
        if (!stepId) return;
        project.schedule.workItemStepSchedules[String(stepId)] = {
            ...step,
            stepId,
            scheduleRevision: Math.max(0, Number(step.scheduleRevision || canonical.scheduleRevision) || 0)
        };
        project.startDates = { ...(project.startDates || {}), [stepId]: String(step.plannedStartDate || '') };
        project.stepDurations = { ...(project.stepDurations || {}), [stepId]: Math.max(0, Number(step.plannedDurationWorkingDays) || 0) };
        project.deadlines = { ...(project.deadlines || {}), [stepId]: String(step.plannedDeadlineDate || '') };
    });
    const draft = getScheduleDraft(project);
    Object.entries(draft.adjustingSteps || {}).forEach(([draftStepId, adjustment]) => {
        if (
            hasProjectWorkItemStepScheduleDraftChanges(project, draftStepId)
            || Number(adjustment?.expectedScheduleRevision) >= incomingScheduleRevision
        ) return;
        draft.adjustingSteps[draftStepId] = {
            ...adjustment,
            expectedScheduleRevision: incomingScheduleRevision,
            rebasedAt: new Date().toISOString()
        };
    });
    projectWorkflowState.scheduleHydrationByProject.set(String(project.id), 'ready');
}

async function ensureProjectWorkItemScheduleHydrated(projectId, { force = false } = {}) {
    const normalizedProjectId = String(projectId);
    const targetProject = projects.find(candidate => String(candidate?.id || '') === normalizedProjectId);
    if (isProjectArchived(targetProject)) {
        stopProjectWorkItemScheduleSubscription();
        projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'ready');
        return;
    }
    const state = projectWorkflowState.scheduleHydrationByProject.get(normalizedProjectId);
    if (!force && state === 'error') return;
    const subscribeSchedule = window.dLegalCloudStore?.subscribeProjectWorkItemSchedule;
    if (typeof subscribeSchedule === 'function') {
        if (!force
            && projectWorkflowState.scheduleSubscriptionProjectId === normalizedProjectId
            && (projectWorkflowState.scheduleSubscriptionPending || typeof projectWorkflowState.scheduleUnsubscribe === 'function')) return;
        if (typeof projectWorkflowState.scheduleUnsubscribe === 'function') {
            try {
                projectWorkflowState.scheduleUnsubscribe();
            } catch (error) {
                console.warn('Không thể dừng theo dõi kế hoạch deadline cũ.', error);
            }
        }
        projectWorkflowState.scheduleUnsubscribe = null;
        projectWorkflowState.scheduleSubscriptionProjectId = normalizedProjectId;
        projectWorkflowState.scheduleSubscriptionPending = true;
        const scheduleSubscriptionToken = ++projectWorkflowState.scheduleSubscriptionToken;
        projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'loading');
        try {
            const unsubscribe = await subscribeSchedule(normalizedProjectId, canonical => {
                if (projectWorkflowState.scheduleSubscriptionProjectId !== normalizedProjectId
                    || projectWorkflowState.scheduleSubscriptionToken !== scheduleSubscriptionToken) return;
                const project = projects.find(candidate => String(candidate.id) === normalizedProjectId);
                if (project && canonical) {
                    hydrateProjectWorkItemSchedule(project, canonical);
                } else if (project && canonical === null) {
                    project.schedule = project.schedule || {};
                    project.schedule.workItemTargets = {};
                    project.schedule.workItemStepSchedules = {};
                    project.schedule.workItemScheduleRevision = 0;
                    project.schedule.workItemPlanVersion = 0;
                }
                projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'ready');
                refreshProjectWorkflowView(normalizedProjectId);
            }, error => {
                if (projectWorkflowState.scheduleSubscriptionProjectId !== normalizedProjectId
                    || projectWorkflowState.scheduleSubscriptionToken !== scheduleSubscriptionToken) return;
                projectWorkflowState.scheduleSubscriptionPending = false;
                if (typeof projectWorkflowState.scheduleUnsubscribe === 'function') {
                    try {
                        projectWorkflowState.scheduleUnsubscribe();
                    } catch (unsubscribeError) {
                        console.warn('Không thể dừng theo dõi deadline sau lỗi.', unsubscribeError);
                    }
                }
                projectWorkflowState.scheduleUnsubscribe = null;
                projectWorkflowState.scheduleSubscriptionProjectId = '';
                projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'error');
                refreshProjectWorkflowView(normalizedProjectId);
                console.warn('Không thể theo dõi kế hoạch deadline đầu việc.', error);
            });
            if (projectWorkflowState.scheduleSubscriptionProjectId !== normalizedProjectId
                || projectWorkflowState.scheduleSubscriptionToken !== scheduleSubscriptionToken) {
                if (typeof unsubscribe === 'function') unsubscribe();
                return;
            }
            projectWorkflowState.scheduleUnsubscribe = typeof unsubscribe === 'function' ? unsubscribe : null;
            projectWorkflowState.scheduleSubscriptionPending = false;
            return;
        } catch (error) {
            projectWorkflowState.scheduleSubscriptionPending = false;
            projectWorkflowState.scheduleUnsubscribe = null;
            projectWorkflowState.scheduleSubscriptionProjectId = '';
            projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'error');
            refreshProjectWorkflowView(normalizedProjectId);
            console.warn('Không thể khởi tạo theo dõi kế hoạch deadline.', error);
        }
    }
    if (!force && ['loading', 'ready'].includes(state)) return;
    const loadSchedule = window.dLegalCloudStore?.loadProjectWorkItemSchedule;
    if (typeof loadSchedule !== 'function') return;
    projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'loading');
    try {
        const response = await loadSchedule(normalizedProjectId);
        const project = projects.find(candidate => String(candidate.id) === normalizedProjectId);
        if (project && response) hydrateProjectWorkItemSchedule(project, response);
        projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'ready');
        refreshProjectWorkflowView(normalizedProjectId);
    } catch (error) {
        projectWorkflowState.scheduleHydrationByProject.set(normalizedProjectId, 'error');
        refreshProjectWorkflowView(normalizedProjectId);
        console.warn('Không thể tải kế hoạch deadline đầu việc.', error);
    }
}

async function ensureProjectWorkItemsSubscription(projectId, {
    scope = 'project',
    assigneeUid = '',
    projectIds = []
} = {}) {
    const normalizedProjectId = String(projectId);
    projectWorkflowState.activeProjectId = normalizedProjectId;
    const targetProject = projects.find(candidate => String(candidate?.id || '') === normalizedProjectId);
    if (isProjectArchived(targetProject)) {
        stopProjectWorkItemsSubscription();
        stopProjectWorkItemScheduleSubscription();
        projectWorkflowState.projectStatus.set(normalizedProjectId, { status: 'legacy', message: '' });
        refreshProjectWorkflowView(normalizedProjectId);
        return;
    }
    ensureProjectWorkItemScheduleHydrated(normalizedProjectId).catch(() => {});
    const subscribeAll = window.dLegalCloudStore?.subscribeAllProjectWorkItems;
    const subscribeOne = window.dLegalCloudStore?.subscribeProjectWorkItems;
    const usePortfolioSubscription = scope === 'portfolio' && typeof subscribeAll === 'function';
    const normalizedAssigneeUid = usePortfolioSubscription ? String(assigneeUid || '').trim() : '';
    const subscriptionKey = usePortfolioSubscription
        ? (normalizedAssigneeUid ? `mine:${normalizedAssigneeUid}` : '*')
        : normalizedProjectId;
    if ((projectWorkflowState.subscriptionProjectId === subscriptionKey && projectWorkflowState.unsubscribe)
        || (projectWorkflowState.subscriptionProjectId === subscriptionKey && projectWorkflowState.subscriptionPending)) {
        return;
    }

    stopProjectWorkItemsSubscription();
    if (!usePortfolioSubscription && typeof subscribeOne !== 'function') {
        projectWorkflowState.projectStatus.set(normalizedProjectId, { status: 'legacy', message: '' });
        refreshProjectWorkflowView(normalizedProjectId);
        return;
    }

    const token = ++projectWorkflowState.subscriptionToken;
    projectWorkflowState.subscriptionProjectId = subscriptionKey;
    projectWorkflowState.subscriptionMode = usePortfolioSubscription ? 'portfolio' : 'project';
    projectWorkflowState.subscriptionPending = true;
    const trackedProjectIds = usePortfolioSubscription
        ? (Array.isArray(projectIds) && projectIds.length
            ? [...new Set(projectIds.map(id => String(id || '').trim()).filter(Boolean))]
            : projects
                .filter(project => !isProjectArchived(project))
                .map(project => String(project.id || '').trim())
                .filter(Boolean))
        : [normalizedProjectId];
    trackedProjectIds.forEach(id => projectWorkflowState.projectStatus.set(id, { status: 'loading', message: '' }));
    refreshProjectWorkflowView();

    try {
        const onItems = workItems => {
            if (token !== projectWorkflowState.subscriptionToken) return;
            projectWorkflowState.subscriptionPending = false;
            const groupedItems = new Map();
            for (const project of projects) {
                const pid = String(project.id);
                const existing = projectWorkflowState.itemsByProject.get(pid);
                groupedItems.set(pid, existing instanceof Map ? new Map(existing) : new Map());
            }
            (Array.isArray(workItems) ? workItems : []).forEach(record => {
                if (!record?.id || !record.projectId) return;
                const recordProjectId = String(record.projectId);
                if (!groupedItems.has(recordProjectId)) groupedItems.set(recordProjectId, new Map());
                groupedItems.get(recordProjectId).set(String(record.id), { ...record, id: String(record.id) });
            });
            if (usePortfolioSubscription) {
                projectWorkflowState.itemsByProject = groupedItems;
                groupedItems.forEach((value, id) => projectWorkflowState.projectStatus.set(id, { status: 'ready', message: '' }));
                if (typeof window.DLegalWorkItemCache?.save === 'function') {
                    window.DLegalWorkItemCache.save(groupedItems);
                }
                refreshProjectWorkflowView();
            } else {
                projectWorkflowState.itemsByProject.set(normalizedProjectId, groupedItems.get(normalizedProjectId) || new Map());
                projectWorkflowState.projectStatus.set(normalizedProjectId, { status: 'ready', message: '' });
                if (typeof window.DLegalWorkItemCache?.save === 'function') {
                    window.DLegalWorkItemCache.save(projectWorkflowState.itemsByProject);
                }
                refreshProjectWorkflowView(normalizedProjectId);
            }
        };
        const onError = error => {
            if (token !== projectWorkflowState.subscriptionToken) return;
            projectWorkflowState.subscriptionPending = false;
            const affectedIds = usePortfolioSubscription ? projects.map(project => String(project.id)) : [normalizedProjectId];
            affectedIds.forEach(id => projectWorkflowState.projectStatus.set(id, {
                status: 'error', message: error?.message || 'Không thể đồng bộ đầu việc dự án.'
            }));
            refreshProjectWorkflowView();
        };
        const unsubscribe = usePortfolioSubscription
            ? await subscribeAll(onItems, onError, {
                assigneeUid: normalizedAssigneeUid,
                projectIds: trackedProjectIds
            })
            : await subscribeOne(normalizedProjectId, onItems, onError);

        if (token !== projectWorkflowState.subscriptionToken) {
            if (typeof unsubscribe === 'function') unsubscribe();
            return;
        }
        projectWorkflowState.unsubscribe = typeof unsubscribe === 'function' ? unsubscribe : null;
        projectWorkflowState.subscriptionPending = false;
        refreshProjectWorkflowView();
    } catch (error) {
        if (token !== projectWorkflowState.subscriptionToken) return;
        projectWorkflowState.subscriptionPending = false;
        const affectedIds = usePortfolioSubscription ? projects.map(project => String(project.id)) : [normalizedProjectId];
        affectedIds.forEach(id => projectWorkflowState.projectStatus.set(id, {
            status: 'error', message: error?.message || 'Không thể khởi tạo đồng bộ đầu việc.'
        }));
        refreshProjectWorkflowView();
    }
}

function refreshProjectWorkflowView(projectId) {
    if (projectId !== undefined && projectId !== null && String(projectId)) {
        projectWorkflowState.pendingRefreshProjectIds.add(String(projectId));
    }
    window.clearTimeout(projectWorkflowState.refreshTimer);
    projectWorkflowState.refreshTimer = window.setTimeout(flushProjectWorkflowViews, 60);
}

function flushProjectWorkflowViews() {
    projectWorkflowState.refreshTimer = null;
    const refreshedIds = new Set(projectWorkflowState.pendingRefreshProjectIds);
    projectWorkflowState.pendingRefreshProjectIds.clear();
    if (typeof canAccessProjectWorkspace === 'function' && canAccessProjectWorkspace()) renderTracker();

    const normalizedProjectId = String(currentActiveProjectId || '');
    const project = projects.find(item => String(item.id) === normalizedProjectId);
    if (!project || (refreshedIds.size && !refreshedIds.has(normalizedProjectId))) return;

    const detailView = document.getElementById('trackerProjectDetailView');
    const roadmap = detailView?.querySelector('.compliance-roadmap');
    const hydrationState = window.DLegalProjectWorkflowHydration?.getState?.(normalizedProjectId);
    const workItemsReady = projectWorkflowState.projectStatus.get(normalizedProjectId)?.status === 'ready';
    if (detailView?.classList.contains('active')
        && !roadmap
        && (hydrationState?.status === 'loading'
            || window.DLegalProjectWorkflowHydration?.isEnabled?.() !== true)
        && workItemsReady) {
        // The realtime work-item snapshot is often faster than the complete
        // project-detail RPC.  Render once from that current snapshot instead
        // of keeping the user on the loading state while the same data is
        // already available; the detail response will rehydrate custom fields
        // and perform one final render when it arrives.
        selectProject(normalizedProjectId, { syncHistory: false, skipProjectDetailsHydration: true });
        return;
    }
    if (roadmap && detailView.classList.contains('active')) {
        roadmap.innerHTML = renderComplianceRoadmap(getPlanningView(project), getTrackerProjectStatus(project));
        mountProjectDetailInformationPanel(project, detailView.querySelector('#projectDetailInformationPanel'));
    }

    const drawer = document.getElementById('projectWorkItemDrawer');
    const activeElement = document.activeElement;
    const hasActiveDraft = drawer?.contains(activeElement) && activeElement?.closest?.('.pwi-form');
    const nestedOrganizationDrawerOpen = isProjectOrganizationDrawerOpen();
    if (projectWorkflowState.drawer.open
        && projectWorkflowState.drawer.projectId === normalizedProjectId
        && !projectWorkflowState.drawer.busy
        && !projectWorkflowState.drawer.draftDirty
        && !hasActiveDraft
        && !nestedOrganizationDrawerOpen) {
        renderProjectWorkItemDrawer();
    }
}

function setProjectWorkItemAssignmentBusy(isBusy) {
    const state = projectWorkflowState.drawer;
    state.busy = Boolean(isBusy);
    const drawer = document.getElementById('projectWorkItemDrawer');
    const dialog = drawer?.querySelector('.pwi-drawer');
    if (dialog) {
        if (state.busy) dialog.setAttribute('aria-busy', 'true');
        else dialog.removeAttribute('aria-busy');
    }
    drawer?.querySelectorAll('button, input, select, textarea').forEach(element => {
        if (state.busy) {
            element.dataset.pwiAssignmentWasDisabled = element.disabled ? 'true' : 'false';
            element.disabled = true;
        } else if (Object.prototype.hasOwnProperty.call(element.dataset, 'pwiAssignmentWasDisabled')) {
            element.disabled = element.dataset.pwiAssignmentWasDisabled === 'true';
            delete element.dataset.pwiAssignmentWasDisabled;
        }
    });
    if (!state.busy && state.closeAfterBusy) {
        state.closeAfterBusy = false;
        state.draftDirty = false;
        closeProjectWorkItemDrawer({ force: true, restoreFocus: false });
    }
}

function isProjectOrganizationDrawerOpen() {
    const organizationDrawer = document.getElementById('internalOrganizationDrawer');
    return Boolean(organizationDrawer
        && !organizationDrawer.hidden
        && organizationDrawer.getAttribute('aria-hidden') !== 'true');
}

async function ensureProjectAssignableMembers({ force = false } = {}) {
    const membersAreFresh = projectWorkflowState.membersLoaded &&
        Date.now() - Number(projectWorkflowState.membersLoadedAt || 0) < PROJECT_ASSIGNABLE_MEMBERS_TTL_MS;
    if (!canManageProjectWorkItems() || projectWorkflowState.membersLoading || (!force && membersAreFresh)) return;
    const listMembers = window.dLegalCloudStore?.listAssignableMembers;
    if (typeof listMembers !== 'function') {
        projectWorkflowState.membersError = 'Chức năng tải danh sách thành viên chưa sẵn sàng.';
        refreshProjectWorkflowView(projectWorkflowState.activeProjectId);
        return;
    }

    const requestToken = ++projectWorkflowState.membersRequestToken;
    projectWorkflowState.membersLoading = true;
    projectWorkflowState.membersError = '';
    refreshProjectWorkflowView(projectWorkflowState.activeProjectId);
    try {
        const members = await listMembers();
        if (requestToken !== projectWorkflowState.membersRequestToken || !canManageProjectWorkItems()) return;
        projectWorkflowState.members = (Array.isArray(members) ? members : [])
            .filter(member => member?.uid && ['owner', 'admin', 'moderator', 'editor', 'viewer'].includes(member.role))
            .map(member => ({
                uid: String(member.uid),
                displayName: String(member.displayName || 'Người dùng'),
                role: String(member.role),
                activationPending: member.activationPending === true,
                ...(isProjectAssigneeAvatar(member.avatarImageData)
                    ? { avatarImageData: member.avatarImageData }
                    : {})
            }))
            .sort((left, right) => left.displayName.localeCompare(right.displayName, 'vi'));
        projectWorkflowState.membersLoaded = true;
        projectWorkflowState.membersLoadedAt = Date.now();
    } catch (error) {
        if (requestToken !== projectWorkflowState.membersRequestToken) return;
        projectWorkflowState.membersLoadedAt = 0;
        projectWorkflowState.membersError = error?.message || 'Không thể tải danh sách người phụ trách.';
        showProjectWorkflowToast(projectWorkflowState.membersError, 'error');
    } finally {
        if (requestToken === projectWorkflowState.membersRequestToken) {
            projectWorkflowState.membersLoading = false;
            refreshProjectWorkflowView(projectWorkflowState.activeProjectId);
            populateAddCustomWorkItemAssigneeOptions();
        }
    }
}

async function refreshProjectAssignmentAccessAfterError(error) {
    if (isProjectWorkItemConflictError(error)) return;
    projectWorkflowState.membersRequestToken += 1;
    projectWorkflowState.members = [];
    projectWorkflowState.membersLoading = false;
    projectWorkflowState.membersLoaded = false;
    projectWorkflowState.membersLoadedAt = 0;
    projectWorkflowState.membersError = '';
    try {
        const profile = await window.dLegalCloudStore?.refreshAccessProfile?.();
        if (profile && profile.canAdmin !== true) {
            await window.dLegalProjectSync?.retry?.();
            return;
        }
    } catch (refreshError) {
        console.warn('Không thể làm mới quyền phân công đầu việc.', refreshError);
    }
    await ensureProjectAssignableMembers({ force: true });
}

function getProjectWorkItemTarget(projectId, stepId, itemIndex) {
    const project = getProjectById(projectId);
    if (!project) return null;
    const items = getStepDocuments(project, Number(stepId));
    const item = items[Number(itemIndex)];
    if (!item) return null;
    return {
        project,
        stepId: Number(stepId),
        itemIndex: Number(itemIndex),
        item,
        record: getProjectWorkItemRecord(project, Number(stepId), Number(itemIndex), item)
    };
}

function isProjectWorkItemConflictError(error) {
    const code = String(error?.code || '').toLowerCase();
    const message = String(error?.message || '').toLowerCase();
    return code === 'conflict' || message.includes('đã được cập nhật trên thiết bị khác');
}

async function reloadProjectWorkItemAfterConflict(target, { renderDrawer = true } = {}) {
    const loadHistory = window.dLegalCloudStore?.loadWorkItemHistory;
    if (!target || typeof loadHistory !== 'function' || target.record.isLegacyFallback) return null;
    try {
        const history = await loadHistory(target.record.id);
        const latest = history?.workItem;
        if (!latest?.id) return null;
        getProjectWorkItemMap(target.project.id).set(String(latest.id), { ...latest, isLegacyFallback: false });
        const drawerTargetsItem = projectWorkflowState.drawer.open
            && projectWorkflowState.drawer.projectId === String(target.project.id)
            && projectWorkflowState.drawer.stepId === target.stepId
            && projectWorkflowState.drawer.itemIndex === target.itemIndex;
        if (drawerTargetsItem) {
            projectWorkflowState.drawer.history = {
                workItem: latest,
                revisions: Array.isArray(history?.revisions) ? history.revisions : [],
                documents: Array.isArray(history?.documents) ? history.documents : [],
                events: Array.isArray(history?.events) ? history.events : []
            };
        }
        refreshProjectWorkflowView(String(target.project.id));
        if (drawerTargetsItem && renderDrawer) renderProjectWorkItemDrawer();
        return latest;
    } catch (reloadError) {
        console.warn('Không thể tải lại đầu việc sau xung đột.', reloadError);
        return null;
    }
}

function closeProjectWorkItemAssigneeDialog() {
    document.querySelector('.pwi-assignee-dialog-backdrop')?.remove();
}

function renderWorkItemSelectionList(project, stepId, activeItemIndex) {
    const items = getStepDocuments(project, Number(stepId));
    if (!items || !items.length) return '<p class="pwi-assignee-empty">Không có đầu việc trong thủ tục này.</p>';
    return items.map((item, index) => {
        if (isProjectWorkItemInherited(item)) return '';
        const isChecked = Number(index) === Number(activeItemIndex);
        return `
            <label class="pwi-assignee-item-option">
                <input type="checkbox" name="workItemIndex" value="${index}" ${isChecked ? 'checked' : ''}>
                <span>
                    <strong>${escapeHtml(item.text)}</strong>
                    <small>Đầu việc ${index + 1}</small>
                </span>
            </label>
        `;
    }).join('');
}

function selectAllWorkItemsInAssigneeDialog(button) {
    const picker = button?.closest?.('.pwi-assignee-dialog');
    picker?.querySelectorAll?.('input[name="workItemIndex"]').forEach(input => {
        input.checked = true;
    });
}

function clearWorkItemsInAssigneeDialog(button) {
    const picker = button?.closest?.('.pwi-assignee-dialog');
    picker?.querySelectorAll?.('input[name="workItemIndex"]').forEach(input => {
        input.checked = false;
    });
}

function selectAllProjectWorkItemAssigneeSelection(button) {
    const picker = button?.closest?.('.pwi-assignee-dialog');
    picker?.querySelectorAll?.('input[name="assigneeUid"]').forEach(input => {
        const option = input.closest('.pwi-assignee-option');
        if (!option || !option.hidden) {
            input.checked = true;
        }
    });
}

function clearProjectWorkItemAssigneeSelection(button) {
    const picker = button?.closest?.('.pwi-assignee-dialog');
    picker?.querySelectorAll?.('input[name="assigneeUid"]').forEach(input => {
        input.checked = false;
    });
}

async function openProjectWorkItemAssigneeDialog(projectId, stepId, itemIndex) {
    if (!canManageProjectWorkItems()) return;
    if (!projectWorkflowState.membersLoaded) {
        await ensureProjectAssignableMembers();
    }
    const target = getProjectWorkItemTarget(projectId, stepId, itemIndex);
    if (!target || isProjectWorkItemInherited(target.item)) return;
    closeProjectWorkItemAssigneeDialog();
    const backdrop = document.createElement('div');
    backdrop.className = 'pwi-assignee-dialog-backdrop';
    backdrop.setAttribute('role', 'presentation');
    backdrop.innerHTML = `
        <section class="pwi-assignee-dialog pwi-assignee-dialog--multi-item" role="dialog" aria-modal="true"
                 aria-labelledby="pwiAssigneeDialogTitle" onclick="event.stopPropagation();">
            <header>
                <div>
                    <small>Phân công đầu việc</small>
                    <h3 id="pwiAssigneeDialogTitle">Chọn người phụ trách</h3>
                </div>
                <button type="button" class="pwi-assignee-dialog-close" aria-label="Đóng"
                        onclick="closeProjectWorkItemAssigneeDialog()">
                    <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
            </header>
            <div class="pwi-assignee-dialog-body">
                <div class="pwi-assignee-col-members">
                    <div class="pwi-assignee-col-header">
                        <strong>Người phụ trách</strong>
                        <div class="pwi-assignee-selection-actions">
                            <button type="button" class="pwi-assignee-select-all" onclick="selectAllProjectWorkItemAssigneeSelection(this)">Chọn tất cả</button>
                            <button type="button" class="pwi-assignee-clear" onclick="clearProjectWorkItemAssigneeSelection(this)">Bỏ chọn tất cả</button>
                        </div>
                    </div>
                    <input class="pwi-assignee-search" type="search" autocomplete="off"
                           placeholder="Tìm tên người phụ trách…" aria-label="Tìm tên người phụ trách"
                           oninput="filterProjectWorkItemAssigneeOptions(this)">
                    <div class="pwi-assignee-options">${renderProjectWorkItemAssigneeOptions(target.record)}</div>
                    <p class="pwi-assignee-empty" hidden>Không tìm thấy người phụ trách phù hợp.</p>
                </div>
                <div class="pwi-assignee-col-items">
                    <div class="pwi-assignee-col-header">
                        <strong>Đầu việc áp dụng</strong>
                        <div class="pwi-assignee-selection-actions">
                            <button type="button" class="pwi-assignee-select-all" onclick="selectAllWorkItemsInAssigneeDialog(this)">Chọn tất cả</button>
                            <button type="button" class="pwi-assignee-clear" onclick="clearWorkItemsInAssigneeDialog(this)">Bỏ chọn tất cả</button>
                        </div>
                    </div>
                    <div class="pwi-assignee-item-list">${renderWorkItemSelectionList(target.project, stepId, itemIndex)}</div>
                </div>
            </div>
            <footer>
                <div class="pwi-assignee-dialog-note">
                    <i class="fa-solid fa-user-group" aria-hidden="true"></i>
                    <span>Có thể chọn nhiều người. Mỗi người được chọn đều có thể xem trong “Công việc của tôi” và cập nhật đầu việc.</span>
                </div>
                <div class="pwi-assignee-footer-buttons">
                    <button type="button" class="pwi-assignee-cancel" onclick="closeProjectWorkItemAssigneeDialog()">Hủy</button>
                    <button type="button" class="pwi-assignee-save"
                            onclick="assignBatchProjectWorkItems(${getInlineJavaScriptLiteral(projectId)}, ${stepId}, this.closest('.pwi-assignee-dialog'))">
                        Lưu phân công
                    </button>
                </div>
            </footer>
        </section>
    `;
    backdrop.addEventListener('click', closeProjectWorkItemAssigneeDialog);
    document.body.appendChild(backdrop);
    backdrop.querySelector('.pwi-assignee-search')?.focus();
}

async function assignBatchProjectWorkItems(projectId, stepId, pickerElement) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền giao đầu việc.', 'error');
        refreshProjectWorkflowView(String(projectId));
        return { ok: false, reason: 'forbidden', message: 'Bạn không có quyền giao đầu việc.' };
    }
    const selectedItemInputs = [...(pickerElement?.querySelectorAll?.('input[name="workItemIndex"]:checked') || [])];
    if (!selectedItemInputs.length) {
        showProjectWorkflowToast('Vui lòng chọn ít nhất một đầu việc để phân công.', 'warning');
        return;
    }

    if (typeof window.dLegalCloudStore?.assignWorkItems === 'function') {
        return assignBatchProjectWorkItemsBulk(projectId, stepId, pickerElement, selectedItemInputs);
    }

    const saveButton = pickerElement?.querySelector?.('.pwi-assignee-save');
    const cancelButton = pickerElement?.querySelector?.('.pwi-assignee-cancel');
    const saveLabel = saveButton?.textContent;
    if (saveButton) saveButton.disabled = true;
    if (cancelButton) cancelButton.disabled = true;
    if (saveButton) {
        saveButton.setAttribute?.('aria-busy', 'true');
        saveButton.textContent = 'Đang lưu…';
    }
    pickerElement?.setAttribute?.('aria-busy', 'true');

    try {
        const failures = [];
        for (const input of selectedItemInputs) {
            const itemIndex = Number(input.value);
            const result = await assignProjectWorkItem(projectId, stepId, itemIndex, pickerElement, {
                closeDialogOnSuccess: false,
                showErrorToast: false,
                refreshOnError: false
            });
            if (!result?.ok) failures.push(result);
        }
        if (failures.length) {
            const allFailed = failures.length === selectedItemInputs.length;
            const firstMessage = failures.find(result => result?.message)?.message;
            showProjectWorkflowToast(
                allFailed
                    ? firstMessage || 'Không thể lưu phân công. Vui lòng thử lại.'
                    : 'Đã lưu một phần; còn ' + failures.length + ' đầu việc chưa cập nhật. Vui lòng thử lại.',
                allFailed ? 'error' : 'warning'
            );
            refreshProjectWorkflowView(String(projectId));
            return { ok: false, failures };
        }
        showProjectWorkflowToast('Đã lưu phân công thành công.', 'success');
        closeProjectWorkItemAssigneeDialog();
        refreshProjectWorkflowView(String(projectId));
        return { ok: true };
    } catch (err) {
        console.error('Lỗi khi phân công đầu việc:', err);
        showProjectWorkflowToast(err?.message || 'Có lỗi xảy ra khi phân công đầu việc.', 'error');
        return { ok: false, error: err, message: err?.message || 'Có lỗi xảy ra khi phân công đầu việc.' };
    } finally {
        if (saveButton) {
            saveButton.disabled = false;
            saveButton.removeAttribute?.('aria-busy');
            if (saveLabel !== undefined) saveButton.textContent = saveLabel;
        }
        if (cancelButton) cancelButton.disabled = false;
        pickerElement?.removeAttribute?.('aria-busy');
    }
}

function clearProjectWorkItemAssigneeSelection(button) {
    const picker = button?.closest?.('.pwi-assignee-dialog');
    picker?.querySelectorAll?.('input[name="assigneeUid"]').forEach(input => {
        input.checked = false;
    });
}

async function assignProjectWorkItem(
    projectId,
    stepId,
    itemIndex,
    pickerElement,
    { closeDialogOnSuccess = true, showErrorToast = true, refreshOnError = true } = {}
) {
    if (!canManageProjectWorkItems()) {
        showProjectWorkflowToast('Bạn không có quyền giao đầu việc.', 'error');
        refreshProjectWorkflowView(String(projectId));
        return;
    }
    const target = getProjectWorkItemTarget(projectId, stepId, itemIndex);
    if (!target) {
        refreshProjectWorkflowView(String(projectId));
        return { ok: false, reason: 'invalid-target', message: 'Đầu việc không hợp lệ để phân công.' };
    }
    if (isProjectWorkItemInherited(target.item)) {
        if (showErrorToast) showProjectWorkflowToast('Đầu việc liên kết được đồng bộ tự động; không cần phân công riêng.', 'info');
        if (closeDialogOnSuccess) closeProjectWorkItemAssigneeDialog();
        return { ok: true, skipped: true, reason: 'linked-item', record: target.record };
    }
    const selectedInputs = [...(pickerElement?.querySelectorAll?.('input[name="assigneeUid"]:checked') || [])];
    const selectedMembers = selectedInputs.map(input => ({
        uid: String(input.value || '').trim(),
        displayName: String(input.dataset.name || '').trim()
    })).filter(member => member.uid && member.displayName);
    const assigneeUids = [...new Set(selectedMembers.map(member => member.uid))];
    const assigneeNames = assigneeUids.map(uid =>
        selectedMembers.find(member => member.uid === uid)?.displayName || 'Người phụ trách'
    );
    const previousAssigneeUids = getProjectWorkItemAssigneeUids(target.record);
    const previousAssigneeLabel = getProjectWorkItemAssigneeLabel(target.record);
    if (JSON.stringify(assigneeUids) === JSON.stringify(previousAssigneeUids)) {
        if (closeDialogOnSuccess) closeProjectWorkItemAssigneeDialog();
        return { ok: true, skipped: true, record: target.record };
    }

    if (target.record.isLegacyFallback && target.record.status === PROJECT_WORK_ITEM_STATUS.COMPLETED) {
        showProjectWorkflowToast(
            'Đầu việc cũ đã hoàn thành phải được migration trước khi giao người phụ trách để giữ nguyên lịch sử.',
            'warning'
        );
        return { ok: false, reason: 'legacy-completed', message: 'Đầu việc cũ đã hoàn thành phải được migration trước khi phân công.' };
    }

    const assignmentTargetsOpenDrawer = projectWorkflowState.drawer.open
        && projectWorkflowState.drawer.projectId === String(projectId)
        && projectWorkflowState.drawer.stepId === Number(stepId)
        && projectWorkflowState.drawer.itemIndex === Number(itemIndex);
    if (assignmentTargetsOpenDrawer && projectWorkflowState.drawer.busy) {
        showProjectWorkflowToast('Đầu việc đang được cập nhật. Vui lòng chờ thao tác hiện tại hoàn tất.', 'warning');
        return { ok: false, reason: 'busy', message: 'Đầu việc đang được cập nhật.' };
    }
    const discardsOpenDraft = assignmentTargetsOpenDrawer && projectWorkflowState.drawer.draftDirty;
    if (discardsOpenDraft
        && !window.confirm('Bạn có thay đổi chưa lưu. Giao lại đầu việc và bỏ các thay đổi này?')) {
        return { ok: false, reason: 'cancelled', message: 'Người dùng đã hủy phân công.' };
    }
    const assign = window.dLegalCloudStore?.assignWorkItem;
    if (typeof assign !== 'function') {
        showProjectWorkflowToast('Chức năng giao đầu việc chưa sẵn sàng.', 'error');
        refreshProjectWorkflowView(String(projectId));
        return { ok: false, reason: 'unavailable', message: 'Chức năng giao đầu việc chưa sẵn sàng.' };
    }

    const saveButton = pickerElement?.querySelector?.('.pwi-assignee-save');
    const saveWasDisabled = Boolean(saveButton?.disabled);
    let ownsDrawerLock = false;
    if (assignmentTargetsOpenDrawer) {
        setProjectWorkItemAssignmentBusy(true);
        ownsDrawerLock = true;
    }
    if (saveButton) saveButton.disabled = true;
    try {
        const payload = {
            projectId: String(target.project.id),
            stepId: target.stepId,
            itemKey: getProjectWorkItemScopedKey(
                target.item.key,
                getStepActiveIteration(target.project, target.stepId)
            ),
            title: target.item.text,
            assigneeUid: assigneeUids[0] || '',
            assigneeName: assigneeNames[0] || '',
            assignees: Object.fromEntries(assigneeUids.map((uid, index) => [uid, assigneeNames[index]])),
            assigneeUids,
            assigneeNames
        };
        if (target.record.legacyAssigneeLabel) payload.legacyAssigneeLabel = target.record.legacyAssigneeLabel;
        if (target.record.isLegacyFallback) {
            payload.legacyComment = target.record.legacyComment || '';
        }
        if (!target.record.isLegacyFallback && Number.isInteger(target.record.stateRevision)) {
            payload.expectedStateRevision = target.record.stateRevision;
        }
        const result = await assign(payload);
        const record = {
            ...target.record,
            itemKey: payload.itemKey,
            assigneeUid: assigneeUids[0] || '',
            assigneeName: assigneeNames[0] || '',
            assignees: Object.fromEntries(assigneeUids.map((uid, index) => [uid, assigneeNames[index]])),
            assigneeUids,
            assigneeNames,
            status: target.record.status,
            stateRevision: Number.isInteger(result?.stateRevision) ? result.stateRevision : target.record.stateRevision,
            isLegacyFallback: false
        };
        getProjectWorkItemMap(target.project.id).set(record.id, record);
        if (closeDialogOnSuccess) {
            const successMessage = assigneeUids.length
                ? previousAssigneeUids.length
                    ? `Đã cập nhật ${assigneeUids.length} người phụ trách.`
                    : `Đã giao đầu việc cho ${assigneeUids.length} người phụ trách.`
                : 'Đã bỏ phân công đầu việc.';
            showProjectWorkflowToast(successMessage, 'success');
            closeProjectWorkItemAssigneeDialog();
            refreshProjectWorkflowView(String(target.project.id));
        }
        if (discardsOpenDraft) projectWorkflowState.drawer.draftDirty = false;
        if (ownsDrawerLock) {
            setProjectWorkItemAssignmentBusy(false);
            ownsDrawerLock = false;
        }
        const drawerStillTargetsAssignment = projectWorkflowState.drawer.open
            && projectWorkflowState.drawer.projectId === String(target.project.id)
            && projectWorkflowState.drawer.stepId === target.stepId
            && projectWorkflowState.drawer.itemIndex === target.itemIndex;
        if (drawerStillTargetsAssignment) {
            await loadProjectWorkItemDrawerHistory(true);
        }
        return { ok: true, record };
    } catch (error) {
        let latest = null;
        if (isProjectWorkItemConflictError(error)) {
            latest = await reloadProjectWorkItemAfterConflict(target);
        } else {
            await refreshProjectAssignmentAccessAfterError(error);
        }
        const message = isProjectWorkItemConflictError(error)
            ? `Đầu việc vừa thay đổi ở nơi khác${latest ? `; hiện đang giao cho ${getProjectWorkItemAssigneeLabel(latest)}` : ''}. Vui lòng kiểm tra và chọn lại.`
            : error?.message || 'Không thể giao đầu việc.';
        if (showErrorToast) {
            showProjectWorkflowToast(message, isProjectWorkItemConflictError(error) ? 'warning' : 'error');
        }
        if (refreshOnError) refreshProjectWorkflowView(String(projectId));
        return {
            ok: false,
            reason: isProjectWorkItemConflictError(error) ? 'conflict' : 'write-error',
            error,
            message
        };
    } finally {
        if (ownsDrawerLock) setProjectWorkItemAssignmentBusy(false);
        if (saveButton?.isConnected) saveButton.disabled = saveWasDisabled;
    }
}

async function ensureProjectDetailsHydrated(projectId) {
    const hydration = window.DLegalProjectWorkflowHydration;
    if (typeof hydration?.ensure !== 'function') return { status: 'disabled' };
    return hydration.ensure(projectId, {
        getProject: id => getProjectById(id),
        replaceProject: (id, merged) => {
            const index = projects.findIndex(project => String(project?.id) === String(id));
            if (index >= 0) projects[index] = merged;
        },
        onSettled: (id, result) => {
            if (String(currentActiveProjectId) !== String(id)) return;
            if (!document.getElementById('trackerProjectDetailView')?.classList.contains('active')) return;
            const workItemSyncStatus = projectWorkflowState.projectStatus.get(String(id))?.status;
            if (result?.status === 'ready'
                && workItemSyncStatus === 'loading'
                && projectWorkflowState.subscriptionPending) return;
            selectProject(id, { syncHistory: false, skipProjectDetailsHydration: true });
            if (result?.status === 'error') {
                console.warn('Không thể tải chi tiết dự án schema v2.', result.error);
            }
        },
    });
}

function renderProjectDetailsHydrationPending(project, detailView) {
    if (!detailView) return;
    detailView.innerHTML = `
                <div class="project-detail-unified-panel">
                    ${renderProjectDetailToolbar(project)}
                    <div class="project-detail-hydration-state" role="status" aria-busy="true">
                        <i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i>
                        <div>
                            <strong>Đang đồng bộ dữ liệu quy trình…</strong>
                            <span>Đang tải trạng thái, người phụ trách và hồ sơ mới nhất.</span>
                        </div>
                    </div>
                </div>
                ${renderProjectRenderings(project)}
                <div id="projectDetailInformationPanel"></div>
            `;
    hydrateProjectRenderings(detailView);
    mountProjectDetailInformationPanel(project, detailView.querySelector('#projectDetailInformationPanel'));
}

function selectProject(projId, options = {}) {
    if (typeof canAccessProjectWorkspace !== 'function' || !canAccessProjectWorkspace()) return;
    const previousProjectId = currentActiveProjectId;
    const proj = getProjectById(projId);
    if (!proj) return;
    if (window.DLegalProjectCreateFastPath?.isPending?.(proj.id)) {
        showProjectWorkflowToast('Dự án đang được lưu. Vui lòng chờ hệ thống xác nhận trước khi mở chi tiết.', 'info');
        return false;
    }
    const requestedStepId = Number(options?.stepId);
    const navigationStepId = Number.isInteger(requestedStepId)
        ? requestedStepId
        : Number(currentActiveStepId);
    if (!confirmProjectScheduleDraftBeforeNavigation(proj.id, navigationStepId)) return false;
    const projectScope = isProjectArchived(proj) ? 'completed' : 'portfolio';
    const currentScope = typeof trackerDashboardScope === 'undefined' ? 'portfolio' : trackerDashboardScope;
    const effectiveScope = (currentScope === 'mine' || options?.preserveScope === true)
        ? 'mine'
        : projectScope;
    if (effectiveScope !== 'mine' && typeof trackerDashboardScope !== 'undefined') {
        trackerDashboardScope = projectScope;
        localStorage.setItem('tracker_dashboard_scope', trackerDashboardScope);
    }
    currentActiveProjectId = proj.id;
    projectWorkflowState.activeProjectId = String(proj.id);
    const hasRequestedStep = Number.isInteger(requestedStepId)
        && getTrackerSteps(proj).some(step => step.id === requestedStepId);
    if (hasRequestedStep) {
        currentActiveStepId = requestedStepId;
    } else if (String(previousProjectId) !== String(proj.id) || !currentActiveStepId) {
        currentActiveStepId = getDerivedProjectActiveStepId(proj);
    }

    const syncHistory = options?.syncHistory !== false;
    if (syncHistory) {
        window.DLegalUiState?.replaceUiState?.({
            tab: 'tracker',
            scope: effectiveScope,
            project: getProjectSlug(proj),
            step: currentActiveStepId ? String(currentActiveStepId) : ''
        });
    }

    const dashboard = document.getElementById('trackerDashboardView');
    const detailView = document.getElementById('trackerProjectDetailView');
    dashboard?.classList.add('hidden');
    detailView?.classList.add('active');

    const createPanel = document.getElementById('trackerCreatePanel');
    if (createPanel) createPanel.hidden = true;
    document.getElementById('trackerDashboardLink')?.classList.remove('active');
    const group = document.getElementById('trackerDashboardGroup');
    if (group) group.classList.add('expanded');
    renderTrackerProjectsSubNav();

    const hydration = window.DLegalProjectWorkflowHydration;
    const hydrationState = hydration?.getState?.(proj.id);
    const workItemsSubscriptionAvailable = typeof window.dLegalCloudStore?.subscribeProjectWorkItems === 'function';
    const workItemsSyncStatus = projectWorkflowState.projectStatus.get(String(proj.id))?.status || 'idle';
    const shouldWaitForWorkItems = options?.skipProjectDetailsHydration !== true
        && workItemsSubscriptionAvailable
        && !['ready', 'error', 'legacy'].includes(workItemsSyncStatus);
    const shouldWaitForProjectDetails = options?.skipProjectDetailsHydration !== true
        && hydration?.isEnabled?.() === true
        && hydrationState?.status !== 'ready'
        && hydrationState?.status !== 'error';
    if (shouldWaitForProjectDetails || shouldWaitForWorkItems) {
        // Start the realtime work-item listener in parallel while the split
        // project detail is loading.  The first visible roadmap is then built
        // from the same current snapshot instead of briefly showing stale
        // deadline/status values from the lightweight project index.
        ensureProjectWorkItemsSubscription(proj.id, { scope: 'project' });
        renderProjectDetailsHydrationPending(proj, detailView);
        ensureProjectDetailsHydrated(proj.id).catch(() => {});
        return true;
    }

    const planningProj = getPlanningView(proj);
    const status = getTrackerProjectStatus(proj);
    detailView.innerHTML = `
                <!-- Unified Details Card -->
                <div class="project-detail-unified-panel">
                    ${renderProjectDetailToolbar(proj)}

                    <!-- Compliance Roadmap Section -->
                    <div class="project-detail-roadmap-wrap">
                        <div class="compliance-roadmap compliance-roadmap--flush">
                            ${renderComplianceRoadmap(planningProj, status)}
                        </div>
                    </div>
                </div>
                ${renderProjectRenderings(proj)}
                <div id="projectDetailInformationPanel"></div>
            `;
    hydrateProjectRenderings(detailView);
    mountProjectDetailInformationPanel(proj, detailView.querySelector('#projectDetailInformationPanel'));
    ensureProjectWorkItemsSubscription(proj.id, { scope: 'project' });
    if (canManageProjectWorkItems()) ensureProjectAssignableMembers();
    if (canManageProjectSchedule(proj.id)) {
        window.dLegalCloudStore?.getDefaultScheduleTemplate?.().catch(() => {});
        window.dLegalCloudStore?.listDefaultScheduleTemplateRevisions?.().catch(() => {});
    }
    if (options?.skipProjectDetailsHydration !== true) {
        ensureProjectDetailsHydrated(proj.id).catch(() => {});
    }
    return true;
}

function getProjectReportStatusLabel(project) {
    const projection = getDerivedProjectWorkflowProjection(project);
    if (projection.progress >= 100) return 'Hoàn thành';
    const status = getTrackerProjectStatus(project);
    if (status === 'overdue') return 'Quá hạn';
    if (status === 'warning') return 'Sắp đến hạn';
    return projection.completedItems > 0 ? 'Đang thực hiện' : 'Chưa bắt đầu';
}

function getProjectReportLocales() {
    const selectedLocale = window.DLegalI18n?.getLocale?.() || 'vi';
    return {
        primary: 'vi',
        secondary: selectedLocale === 'vi' ? 'en' : selectedLocale,
    };
}

function getProjectReportText(locale, key, fallback, params = {}) {
    return window.DLegalI18n?.tForLocale?.(locale, key, params, fallback) || fallback;
}

function getProjectReportStaticTranslation(value, targetLocale = 'en') {
    const source = String(value || '').trim();
    if (!source) return '';
    return window.DLegalI18n?.translateTextForLocale?.(source, targetLocale)
        || window.DLegalI18n?.translateText?.(source)
        || source;
}

function renderProjectReportBilingualValue(vietnamese, secondary, secondaryLocale, className = 'report-bilingual-label') {
    return `<span class="${className}"><span class="report-bilingual-label__vi" lang="vi">${escapeHtml(vietnamese)}</span><span class="report-bilingual-label__secondary" lang="${escapeHtml(secondaryLocale)}">${escapeHtml(secondary)}</span></span>`;
}

function renderProjectReportBilingualText(vietnameseText, className = 'report-bilingual-block') {
    const vi = String(vietnameseText || '').trim();
    if (!vi) return '';
    const locales = getProjectReportLocales();
    const secondaryText = getProjectReportStaticTranslation(vi, locales.secondary);
    if (!secondaryText || secondaryText === vi) {
        return `<span class="${className}"><strong class="report-bilingual-main">${escapeHtml(vi)}</strong></span>`;
    }
    return `<span class="${className}"><strong class="report-bilingual-main" lang="vi">${escapeHtml(vi)}</strong><small class="report-bilingual-sub" lang="${escapeHtml(locales.secondary)}">${escapeHtml(secondaryText)}</small></span>`;
}

function renderProjectReportLabel(key, fallback, params = {}, className = 'report-bilingual-label') {
    const locales = getProjectReportLocales();
    return renderProjectReportBilingualValue(
        getProjectReportText(locales.primary, key, fallback, params),
        getProjectReportText(locales.secondary, key, fallback, params),
        locales.secondary,
        className
    );
}

function renderProjectReportStatus(value) {
    const reportStatusKeys = {
        'Hoàn thành': 'report.status.completed',
        'Quá hạn': 'report.status.overdue',
        'Sắp đến hạn': 'report.status.warning',
        'Đang thực hiện': 'report.status.inProgress',
        'Chưa bắt đầu': 'report.status.notStarted',
        'Đang bị trễ': 'report.status.delayed',
        'Cần chỉnh sửa': 'report.status.revisionRequired',
        'Chờ xử lý': 'report.status.pending',
        'Đã check-in': 'report.status.checkedIn',
        'Không áp dụng': 'report.status.notApplicable',
        'Đã quá hạn': 'report.status.pastDue',
        'Đến hạn hôm nay': 'report.status.dueToday',
    };
    const normalizedValue = String(value || '').trim();
    const key = reportStatusKeys[normalizedValue];
    if (key) return renderProjectReportLabel(key, normalizedValue);
    const relativeStatus = normalizedValue.match(/^(Trễ|Xong trễ|Xong sớm) (\d+) ngày$/);
    if (relativeStatus) {
        const relativeKeys = {
            'Trễ': 'report.status.daysLate',
            'Xong trễ': 'report.status.finishedLate',
            'Xong sớm': 'report.status.finishedEarly',
        };
        return renderProjectReportLabel(relativeKeys[relativeStatus[1]], normalizedValue, { days: relativeStatus[2] });
    }
    return escapeHtml(value);
}

function normalizeReportLocationName(str) {
    return String(str || '')
        .toLowerCase()
        .replace(/^(khu công nghiệp|kcn|khu công nghệ cao|kcnc|tỉnh|thành phố|tp\.?)\s+/gi, '')
        .trim();
}

function formatProjectReportAddress(project) {
    if (!project) return '';
    const rawAddress = String(project.address || '').trim();
    const ip = String(project.industrialPark || '').trim();
    const prov = String(project.province || (typeof getProjectProvince === 'function' ? getProjectProvince(project) : '') || '').trim();

    if (!rawAddress) {
        return [ip, prov].filter(Boolean).join(', ');
    }

    const normAddr = rawAddress.toLowerCase();
    const parts = [rawAddress];

    if (ip) {
        const normIp = normalizeReportLocationName(ip);
        if (normIp && !normAddr.includes(normIp) && !normAddr.includes(ip.toLowerCase())) {
            parts.push(ip);
        }
    }

    if (prov) {
        const normProv = normalizeReportLocationName(prov);
        if (normProv && !normAddr.includes(normProv) && !normAddr.includes(prov.toLowerCase())) {
            parts.push(prov);
        }
    }

    return parts.join(', ');
}

function formatProjectReportMonth(date) {
    return `${date.getMonth() + 1}/${date.getFullYear()}`;
}

function getProjectReportGanttModel(project, projectStatus = getTrackerProjectStatus(project)) {
    const toDayNumber = date => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
    const diffDays = (start, end) => Math.round(toDayNumber(end) - toDayNumber(start));

    function getStartOfWeek(date) {
        const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
        const day = d.getDay();
        const diff = day === 0 ? -6 : 1 - day; // Monday as start of week
        d.setDate(d.getDate() + diff);
        return d;
    }

    function getEndOfWeek(date) {
        const start = getStartOfWeek(date);
        const end = new Date(start);
        end.setDate(start.getDate() + 6);
        return end;
    }

    const stepRows = getTrackerSteps(project).map(step => {
        const state = getComplianceStepViewState(project, step, projectStatus);
        return {
            step,
            state,
            startDate: parseDateInput(state.startDate),
            deadline: parseDateInput(state.deadline)
        };
    });
    const validDates = stepRows.flatMap(row => [row.startDate, row.deadline]).filter(Boolean);
    if (!validDates.length) return { empty: true, months: [], weeks: [], rows: [] };

    const firstDate = new Date(Math.min(...validDates.map(date => date.getTime())));
    const lastDate = new Date(Math.max(...validDates.map(date => date.getTime())));
    const rangeStart = getStartOfWeek(firstDate);
    const rangeEnd = getEndOfWeek(lastDate);
    const totalDays = Math.max(7, diffDays(rangeStart, rangeEnd) + 1);
    const toPercent = value => Math.max(0, Math.min(100, value));

    const totalWeeks = Math.max(1, Math.round(totalDays / 7));
    const weeks = [];
    for (let w = 0; w < totalWeeks; w++) {
        const weekStart = new Date(rangeStart.getTime() + w * 7 * 86400000);
        const weekEnd = new Date(weekStart.getTime() + 6 * 86400000);
        const left = toPercent((w * 7 / totalDays) * 100);
        const width = toPercent((7 / totalDays) * 100);
        const dayMonth = `${String(weekStart.getDate()).padStart(2, '0')}/${String(weekStart.getMonth() + 1).padStart(2, '0')}`;
        const endDayMonth = `${String(weekEnd.getDate()).padStart(2, '0')}/${String(weekEnd.getMonth() + 1).padStart(2, '0')}`;
        weeks.push({
            weekIndex: w + 1,
            date: weekStart,
            endDate: weekEnd,
            dayMonth,
            endDayMonth,
            left,
            width
        });
    }

    const months = [];
    let currentMonthDate = null;
    let currentMonthStartDay = 0;
    for (let d = 0; d < totalDays; d++) {
        const curDate = new Date(rangeStart.getTime() + d * 86400000);
        const mKey = `${curDate.getFullYear()}-${curDate.getMonth()}`;
        if (currentMonthDate === null || `${currentMonthDate.getFullYear()}-${currentMonthDate.getMonth()}` !== mKey) {
            if (currentMonthDate !== null) {
                const daysInSpan = d - currentMonthStartDay;
                months.push({
                    date: currentMonthDate,
                    left: toPercent((currentMonthStartDay / totalDays) * 100),
                    width: toPercent((daysInSpan / totalDays) * 100)
                });
            }
            currentMonthDate = curDate;
            currentMonthStartDay = d;
        }
    }
    if (currentMonthDate !== null) {
        const daysInSpan = totalDays - currentMonthStartDay;
        months.push({
            date: currentMonthDate,
            left: toPercent((currentMonthStartDay / totalDays) * 100),
            width: toPercent((daysInSpan / totalDays) * 100)
        });
    }

    const rows = stepRows.map((row, index) => {
        if (!row.startDate || !row.deadline) {
            return { ...row, index, hasSchedule: false, left: 0, width: 0 };
        }
        const normalizedStart = row.startDate < rangeStart ? rangeStart : row.startDate;
        const normalizedEnd = row.deadline > rangeEnd ? rangeEnd : row.deadline;
        const left = toPercent((diffDays(rangeStart, normalizedStart) / totalDays) * 100);
        const width = toPercent(((Math.max(0, diffDays(normalizedStart, normalizedEnd)) + 1) / totalDays) * 100);
        return { ...row, index, hasSchedule: true, left, width: Math.max(width, 0.8) };
    });

    return { empty: false, rangeStart, rangeEnd, totalDays, totalWeeks, months, weeks, rows };
}

function buildProjectReportGanttHtml(project, projectStatus = getTrackerProjectStatus(project)) {
    const model = getProjectReportGanttModel(project, projectStatus);
    if (model.empty) {
        return `<div class="report-gantt-empty">${renderProjectReportLabel('report.gantt.empty', 'Chưa có kế hoạch thời gian để hiển thị Gantt chart.')}</div>`;
    }
    const monthBands = model.months.map(month => `
        <span style="left:${month.left.toFixed(4)}%;width:${month.width.toFixed(4)}%;">${escapeHtml(formatProjectReportMonth(month.date))}</span>
    `).join('');
    const weekBands = model.weeks.map(week => `
        <span style="left:${week.left.toFixed(4)}%;width:${week.width.toFixed(4)}%;" title="${escapeHtml(week.dayMonth)} – ${escapeHtml(week.endDayMonth)}">
            <strong class="report-gantt-week-title">W${week.weekIndex}</strong>
            <small class="report-gantt-weeks-sub">${escapeHtml(week.dayMonth)}</small>
        </span>
    `).join('');
    const weekGrid = model.weeks.map(week => `
        <i style="left:${week.left.toFixed(4)}%;width:${week.width.toFixed(4)}%;" aria-hidden="true"></i>
    `).join('');
    const rows = model.rows.map(row => {
        const stepTitleVi = getTrackerStepTitle(row.step);
        const stepTitleEn = getProjectReportStaticTranslation(stepTitleVi, getProjectReportLocales().secondary);
        return `
        <div class="report-gantt-row">
            <div class="report-gantt-step-cell">
                <strong>${row.step.id}</strong>
            </div>
            <div class="report-gantt-proc-cell">
                <strong title="${escapeHtml(stepTitleVi)}">${escapeHtml(stepTitleVi)}</strong>
                ${stepTitleEn && stepTitleEn !== stepTitleVi ? `<small class="report-gantt-proc-sub">${escapeHtml(stepTitleEn)}</small>` : ''}
                <small class="report-gantt-dates">${escapeHtml(formatProjectWorkflowDate(row.state.startDate, '—'))} – ${escapeHtml(formatProjectWorkflowDate(row.state.deadline, '—'))}</small>
            </div>
            <div class="report-gantt-timeline-cell">
                <div class="report-gantt-grid" aria-hidden="true">${weekGrid}</div>
                ${row.hasSchedule ? `
                    <div class="report-gantt-bar report-gantt-bar--${escapeHtml(row.state.statusTone)}"
                         style="left:${row.left.toFixed(4)}%;width:${row.width.toFixed(4)}%;--gantt-progress:${row.state.progress}%;">
                        <span></span><strong>${row.state.progress}%</strong>
                    </div>
                ` : `<span class="report-gantt-unscheduled">${renderProjectReportLabel('report.unscheduled', 'Chưa đặt lịch')}</span>`}
            </div>
        </div>
    `}).join('');
    return `
        <div class="report-gantt" role="img" aria-label="${escapeHtml(getProjectReportText('vi', 'report.gantt.aria', 'Gantt chart tiến độ các thủ tục'))} / ${escapeHtml(getProjectReportText(getProjectReportLocales().secondary, 'report.gantt.aria', 'Gantt chart tiến độ các thủ tục'))}">
            <div class="report-gantt-head">
                <span class="report-gantt-head-step">${renderProjectReportLabel('report.table.no', 'STT')}</span>
                <span class="report-gantt-head-proc">${renderProjectReportLabel('report.gantt.procedureCol', 'Thủ tục')}</span>
                <div class="report-gantt-timeline-head">
                    <div class="report-gantt-months">${monthBands}</div>
                    <div class="report-gantt-weeks">${weekBands}</div>
                </div>
            </div>
            <div class="report-gantt-body">
                ${rows}
            </div>
        </div>
    `;
}

function buildProjectReportHtml(project) {
    if (!project) return '';
    const projection = getDerivedProjectWorkflowProjection(project);
    const projectStatus = getTrackerProjectStatus(project);
    const generatedAt = new Intl.DateTimeFormat('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'Asia/Ho_Chi_Minh'
    }).format(new Date());
    const sourceUrl = String(window.location?.href || '').split(/[?#]/)[0];
    const projectCode = String(project.code || `DA-${project.id || ''}`).trim() || 'Chưa cập nhật';
    const activeStep = STEPS_DATA.find(step => step.id === projection.activeStep);
    const reportLocales = getProjectReportLocales();
    const reportTitle = `${getProjectReportText('vi', 'report.title', 'Báo cáo dự án {projectCode}', { projectCode })} | ${getProjectReportText(reportLocales.secondary, 'report.title', 'Báo cáo dự án {projectCode}', { projectCode })}`;
    const investorLogoUrl = getProjectLogoUrl(project);
    const procedureRows = getTrackerSteps(project).map(step => {
        const state = getComplianceStepViewState(project, step, projectStatus);
        const completedCount = state.items.filter((item, itemIndex) => isItemCompleted(project, step.id, itemIndex, item)).length;
        return `
            <tr>
                <td class="cell-center">${step.id}</td>
                <td>${renderProjectReportBilingualText(getTrackerStepTitle(step))}</td>
                <td class="cell-center">${completedCount}/${state.items.length}</td>
                <td class="cell-center"><strong>${state.progress}%</strong></td>
                <td>${renderProjectReportStatus(state.badgeText)}</td>
                <td class="cell-center">${state.assignment.assigned}/${state.assignment.total}</td>
                <td class="cell-center">${escapeHtml(formatProjectWorkflowDate(state.startDate, '—'))}</td>
                <td class="cell-center">${escapeHtml(formatProjectWorkflowDate(state.deadline, '—'))}</td>
            </tr>
        `;
    }).join('');
    const workItemRows = [];
    getTrackerSteps(project).forEach(step => {
        const stepItems = getStepDocuments(project, step.id);
        stepItems.forEach((item, itemIndex) => {
            const record = getProjectWorkItemRecord(project, step.id, itemIndex, item);
            const deadlineMeta = getProjectWorkItemDeadlineMeta(project, step.id, item, record, false);
            const revision = getProjectWorkItemRevisionTableLabel(getProjectWorkItemRevisionCycle(record));
            const status = getProjectWorkItemStatusMeta(record.status);
            const screenStepCell = itemIndex === 0 ? `
                    <td class="work-step-cell work-step-cell--screen" rowspan="${stepItems.length}">
                        <span class="step-reference">${renderProjectReportLabel('report.gantt.step', 'Bước {step}', { step: step.id })}</span>
                        ${renderProjectReportBilingualText(getTrackerStepTitle(step))}
                    </td>
            ` : '';
            const printStepCell = `
                    <td class="work-step-cell work-step-cell--print">
                        <span class="step-reference">${renderProjectReportLabel('report.gantt.step', 'Bước {step}', { step: step.id })}</span>
                    </td>
            `;
            const assigneeLabel = getProjectWorkItemAssigneeLabel(record);
            const assigneeHtml = (assigneeLabel === 'Chưa phân công' || !assigneeLabel)
                ? renderProjectReportBilingualText('Chưa phân công')
                : escapeHtml(assigneeLabel);

            workItemRows.push(`
                <tr>
                    <td class="cell-center">${workItemRows.length + 1}</td>
                    ${screenStepCell}
                    ${printStepCell}
                    <td class="work-item-cell">
                        ${renderProjectReportBilingualText(item.text)}
                        ${record.legacyComment ? `<small class="report-comment">${escapeHtml(record.legacyComment)}</small>` : ''}
                    </td>
                    <td class="work-assignee-cell">${assigneeHtml}</td>
                    <td class="work-status-cell">${renderProjectReportStatus(status.label)}</td>
                    <td class="work-revision-cell cell-center">${escapeHtml(revision)}</td>
                    <td class="work-deadline-cell">
                        <strong>${escapeHtml(deadlineMeta.dateLabel)}</strong>
                        <small>${renderProjectReportStatus(deadlineMeta.statusLabel)}</small>
                    </td>
                </tr>
            `);
        });
    });
    const projectLocationText = formatProjectReportAddress(project);
    const infoRows = [
        ['report.projectName', 'Tên dự án', project.name || renderProjectReportLabel('report.notUpdated', 'Chưa cập nhật'), Boolean(project.name)],
        ['report.investor', 'Chủ đầu tư', getProjectOwner(project), true],
        ['report.projectAddress', 'Địa chỉ dự án', projectLocationText || renderProjectReportLabel('report.notUpdated', 'Chưa cập nhật'), Boolean(projectLocationText)],
        ['report.scale', 'Quy mô', project.scaleDescription || renderProjectReportLabel('report.notUpdated', 'Chưa cập nhật'), Boolean(project.scaleDescription)]
    ].map(([key, label, value, escapeValue]) => `
        <div class="info-item">
            ${renderProjectReportLabel(key, label)}
            <strong>${escapeValue ? escapeHtml(value) : value}</strong>
        </div>
    `).join('');

    return `<!doctype html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escapeHtml(reportTitle)}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        :root { color-scheme: light; --blue:#286cff; --ink:#10233f; --muted:#60738e; --line:#d8e2ef; --soft:#f3f7fc; --green:#16845b; --red:#d83434; --amber:#b96c00; --font-ui:Inter,"Segoe UI",Arial,sans-serif; --font-size-label:10px; --font-size-xs:11px; --font-size-sm:12px; --font-size-base:14px; --font-size-md:16px; --font-size-lg:20px; --font-size-xl:24px; --font-weight-regular:400; --font-weight-medium:500; --font-weight-semibold:600; --font-weight-bold:700; --line-height-tight:1.2; --line-height-heading:1.3; --line-height-body:1.5; --tracking-label:.06em; --radius-card:16px; --radius-control:8px; }
        * { box-sizing:border-box; }
        body { margin:0; color:var(--ink); background:#eaf0f7; font-family:var(--font-ui); font-size:var(--font-size-sm); line-height:var(--line-height-body); }
        .report-toolbar { position:sticky; top:0; z-index:10; display:flex; justify-content:space-between; align-items:center; gap:16px; padding:10px max(18px, calc((100vw - 1180px)/2)); color:#fff; background:#10233f; box-shadow:0 4px 16px rgba(16,35,63,.18); }
        .report-toolbar strong { font-size:var(--font-size-base); }
        .report-toolbar button { min-height:36px; padding:0 16px; border:0; border-radius:var(--radius-control); color:#fff; background:var(--blue); font-family:inherit; font-size:var(--font-size-sm); font-weight:var(--font-weight-bold); cursor:pointer; }
        .report-shell { width:min(1180px, calc(100% - 32px)); margin:20px auto 36px; padding:28px; background:#fff; border-radius:var(--radius-card); box-shadow:0 10px 35px rgba(33,55,84,.12); }
        .report-header { display:grid; grid-template-columns:minmax(0,1fr) minmax(160px,220px); align-items:start; gap:16px; padding-bottom:18px; border-bottom:3px solid var(--blue); }
        .report-kicker { display:block; margin-bottom:5px; color:var(--blue); font-size:var(--font-size-label); font-weight:var(--font-weight-bold); letter-spacing:var(--tracking-label); text-transform:uppercase; }
        h1 { margin:0; font-size:var(--font-size-xl); line-height:var(--line-height-tight); }
        .report-project-code { display:inline; margin-right:8px; color:var(--blue); font-size:var(--font-size-lg); font-weight:var(--font-weight-bold); white-space:nowrap; }
        .report-investor-logo-wrap { display:flex; align-items:center; justify-content:flex-end; min-height:68px; }
        .report-investor-logo { display:block; max-width:100%; max-height:68px; object-fit:contain; object-position:right top; }
        .info-item > span, .metric > span { display:block; color:var(--muted); font-size:var(--font-size-label); font-weight:var(--font-weight-bold); letter-spacing:var(--tracking-label); text-transform:uppercase; }
        .report-bilingual-label { display:inline-grid; gap:1px; line-height:1.16; letter-spacing:normal; text-transform:none; }
        .report-bilingual-label__vi, .report-bilingual-label__secondary { display:block; }
        .report-bilingual-label__secondary { color:var(--muted); font-size:var(--font-size-label); font-weight:var(--font-weight-regular); }
        .report-bilingual-block { display:block; line-height:1.25; }
        .report-bilingual-main { display:block; color:var(--ink); font-weight:var(--font-weight-semibold); }
        .report-bilingual-sub { display:block; color:var(--muted); font-size:var(--font-size-xs); font-weight:var(--font-weight-regular); margin-top:2px; }
        .report-comment { display:block; color:var(--muted); font-size:var(--font-size-xs); margin-top:2px; font-style:italic; }
        .report-meta { margin:7px 0 0; color:var(--muted); }
        .metrics { display:grid; grid-template-columns:repeat(4, minmax(0,1fr)); gap:8px; margin:16px 0; }
        .metric { min-height:68px; padding:12px; border:1px solid var(--line); border-radius:var(--radius-control); background:var(--soft); }
        .metric strong { display:block; margin-top:4px; font-size:var(--font-size-lg); line-height:var(--line-height-tight); }
        .metric.status--on-track strong { color:var(--green); }
        .metric.status--warning strong { color:var(--amber); }
        .metric.status--overdue strong { color:var(--red); }
        .info-grid { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:1px; overflow:hidden; margin-bottom:18px; border:1px solid var(--line); border-radius:var(--radius-control); background:var(--line); }
        .info-item { min-height:62px; padding:10px 12px; background:#fff; }
        .info-item strong { display:block; margin-top:4px; font-size:var(--font-size-xs); }
        .report-section { margin-top:18px; }
        .report-section h2 { margin:0; padding:0 0 8px; border-bottom:1px solid var(--line); font-size:var(--font-size-md); }
        .report-section-note { margin:5px 0 10px; color:var(--muted); font-size:var(--font-size-label); }
        table { width:100%; border-collapse:collapse; table-layout:fixed; }
        th, td { padding:7px 8px; border:1px solid var(--line); vertical-align:top; overflow-wrap:anywhere; }
        thead th { color:#304764; background:#edf4fb; font-size:var(--font-size-label); font-weight:var(--font-weight-bold); letter-spacing:var(--tracking-label); text-align:left; text-transform:uppercase; }
        tbody tr:nth-child(even) td { background:#f9fbfd; }
        td small { display:block; margin-top:2px; color:var(--muted); font-size:var(--font-size-label); }
        .cell-center { text-align:center; }
        .work-step-cell { vertical-align:middle; background:#f3f7fc; }
        .work-step-cell--print { display:none; }
        .step-reference { display:block; margin-bottom:2px; color:var(--blue); font-size:var(--font-size-label); font-weight:var(--font-weight-bold); text-transform:uppercase; }
        .procedure-table th:nth-child(1) { width:42px; }
        .procedure-table th:nth-child(3), .procedure-table th:nth-child(4) { width:72px; text-align:center; }
        .procedure-table th:nth-child(5) { width:105px; }
        .procedure-table th:nth-child(6) { width:72px; text-align:center; }
        .procedure-table th:nth-child(7), .procedure-table th:nth-child(8) { width:92px; text-align:center; }
        .work-table th:nth-child(1) { width:38px; text-align:center; }
        .work-table th:nth-child(2) { width:175px; }
        .work-table th:nth-child(4) { width:120px; }
        .work-table th:nth-child(5) { width:112px; }
        .work-table th:nth-child(6) { width:78px; text-align:center; }
        .work-table th:nth-child(7) { width:94px; }
        .report-gantt { overflow:hidden; border:1px solid var(--line); border-radius:var(--radius-control); background:#fff; }
        .report-gantt-head, .report-gantt-row { display:grid; grid-template-columns:30px 230px minmax(0,1fr); }
        .report-gantt-head { min-height:56px; color:#304764; background:#edf4fb; font-size:var(--font-size-label); font-weight:var(--font-weight-bold); letter-spacing:var(--tracking-label); text-transform:uppercase; border-bottom:1px solid var(--line); }
        .report-gantt-head-step { display:flex; align-items:center; justify-content:center; padding:2px; text-align:center; border-right:1px solid var(--line); font-size:var(--font-size-label); }
        .report-gantt-head-proc { display:flex; align-items:center; padding:4px 10px; border-right:1px solid var(--line); }
        .report-gantt-timeline-head { display:flex; flex-direction:column; min-width:0; }
        .report-gantt-months { position:relative; height:28px; border-bottom:1px solid var(--line); background:#edf4fb; }
        .report-gantt-months > span { position:absolute; inset-block:0; display:flex; align-items:center; justify-content:center; border-right:1px solid var(--line); font-size:var(--font-size-label); font-weight:var(--font-weight-bold); color:#1e3a5f; padding:0 4px; }
        .report-gantt-month-label { display:inline-flex; align-items:center; justify-content:center; gap:4px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .report-gantt-month-vi { font-size:var(--font-size-label); font-weight:var(--font-weight-bold); color:#1e3a5f; }
        .report-gantt-month-secondary { font-size:var(--font-size-label); color:var(--muted); font-weight:var(--font-weight-regular); }
        .report-gantt-weeks { position:relative; height:28px; background:#f6f9fc; }
        .report-gantt-weeks > span { position:absolute; inset-block:0; display:flex; flex-direction:column; align-items:center; justify-content:center; border-right:1px solid var(--line); line-height:1.1; padding:2px 0; }
        .report-gantt-week-title { font-size:var(--font-size-label); font-weight:var(--font-weight-bold); color:#10233f; }
        .report-gantt-weeks-sub { font-size:var(--font-size-label); color:var(--muted); font-weight:var(--font-weight-regular); margin-top:1px; }
        .report-gantt-body { position:relative; }
        .report-gantt-row { min-height:38px; border-bottom:1px solid var(--line); }
        .report-gantt-row:last-child { border-bottom:0; }
        .report-gantt-step-cell { display:flex; align-items:center; justify-content:center; padding:2px; border-right:1px solid var(--line); color:var(--blue); font-size:var(--font-size-sm); font-weight:var(--font-weight-bold); background:#f9fbfd; text-align:center; }
        .report-gantt-proc-cell { display:flex; flex-direction:column; justify-content:center; gap:2px; padding:4px 10px; border-right:1px solid var(--line); overflow:hidden; }
        .report-gantt-proc-cell strong { font-size:var(--font-size-xs); line-height:var(--line-height-tight); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .report-gantt-proc-sub { display:block; color:var(--muted); font-size:var(--font-size-label); font-weight:var(--font-weight-regular); line-height:1.15; margin-top:1px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
        .report-gantt-dates { display:block; color:var(--muted); font-size:var(--font-size-label); margin-top:1px; }
        .report-gantt-timeline-cell { position:relative; min-height:38px; background:#fff; }
        .report-gantt-grid { position:absolute; inset:0; pointer-events:none; }
        .report-gantt-grid i { position:absolute; inset-block:0; border-right:1px solid var(--line); opacity:0.6; }
        .report-gantt-bar { position:absolute; top:50%; height:18px; overflow:hidden; border-radius:4px; background:#dce8fb; transform:translateY(-50%); z-index:3; box-shadow:0 1px 3px rgba(16,35,63,.08); }
        .report-gantt-bar > span { position:absolute; inset-block:0; left:0; width:var(--gantt-progress); background:var(--blue); }
        .report-gantt-bar > strong { position:absolute; inset:0; display:flex; align-items:center; justify-content:center; color:#10233f; font-size:var(--font-size-label); font-weight:var(--font-weight-bold); }
        .report-gantt-bar--green { background:#d9eee6; }
        .report-gantt-bar--green > span { background:var(--green); }
        .report-gantt-bar--red { background:#f8dede; }
        .report-gantt-bar--red > span { background:var(--red); }
        .report-gantt-bar--orange { background:#f8e8d1; }
        .report-gantt-bar--orange > span { background:var(--amber); }
        .report-gantt-bar--pale > span { background:#9aabc0; }
        .report-gantt-unscheduled { position:absolute; top:50%; left:10px; color:var(--muted); font-size:var(--font-size-label); transform:translateY(-50%); }
        .report-gantt-empty { padding:22px; border:1px dashed var(--line); border-radius:var(--radius-control); color:var(--muted); background:var(--soft); text-align:center; }
        @media (max-width:760px) {
            .report-shell { width:100%; margin:0; padding:16px; border-radius:0; }
            .report-header { grid-template-columns:1fr; }
            .report-investor-logo-wrap { justify-content:flex-start; }
            .report-investor-logo { object-position:left top; }
            .metrics, .info-grid { grid-template-columns:repeat(2,minmax(0,1fr)); }
            .report-section { overflow-x:auto; }
            table, .report-gantt { min-width:860px; }
        }
        @page { size:A4 landscape; margin:10mm; }
        @media print {
            body { background:#fff; font-size:var(--font-size-label); -webkit-print-color-adjust:exact; print-color-adjust:exact; }
            .report-toolbar { display:none; }
            .report-shell { width:auto; margin:0; padding:0; border-radius:0; box-shadow:none; }
            .report-header { display:flex; flex-wrap:nowrap; align-items:flex-start; gap:10px; padding-bottom:8px; }
            .report-header > div { min-width:0; flex:1 1 auto; }
            .report-investor-logo-wrap { flex:0 0 72px; min-height:48px; align-items:flex-start; justify-content:flex-end; }
            .report-investor-logo { max-width:72px; max-height:48px; object-position:right top; }
            .report-kicker { margin-bottom:2px; }
            h1 { font-size:var(--font-size-lg); }
            .report-meta { margin-top:2px; }
            .metrics, .info-grid { grid-template-columns:repeat(4,minmax(0,1fr)); }
            .metrics { gap:6px; margin:8px 0; }
            .metric { min-height:48px; padding:6px 8px; }
            .metric strong { margin-top:2px; font-size:var(--font-size-md); }
            .info-grid { margin-bottom:10px; }
            .info-item { min-height:40px; padding:5px 7px; }
            .info-item strong { margin-top:2px; }
            .report-section { margin-top:12px; overflow:visible; break-inside:auto; }
            .report-section h2 { font-size:var(--font-size-sm); }
            table, .report-gantt { min-width:0; }
            thead { display:table-header-group; }
            tr { break-inside:avoid; }
            th, td { padding:4px 5px; }
            .work-step-cell--screen { display:none; }
            .work-step-cell--print { display:table-cell; white-space:nowrap; }
            .work-step-cell--print .step-reference { margin:0; }
            .report-bilingual-sub { font-size:var(--font-size-label); }
            .report-gantt-head, .report-gantt-row { grid-template-columns:24px 185px minmax(0,1fr); }
            .report-gantt-head { min-height:46px; }
            .report-gantt-months { height:24px; }
            .report-gantt-weeks { height:22px; }
            .report-gantt-row { min-height:28px; }
            .report-gantt-step-cell, .report-gantt-proc-cell, .report-gantt-timeline-cell { min-height:28px; }
            .report-gantt-proc-sub { font-size:var(--font-size-label); }
            .report-gantt-dates { font-size:var(--font-size-label); }
            .report-gantt-bar { height:14px; }
            .report-gantt-bar > strong { font-size:var(--font-size-label); }
        }
    </style>
</head>
<body>
    <div class="report-toolbar">
        <strong>${renderProjectReportLabel('report.ready', 'Báo cáo đã sẵn sàng để in hoặc lưu thành PDF')}</strong>
        <button type="button" onclick="window.print()">${renderProjectReportLabel('report.print', 'In / Lưu PDF')}</button>
    </div>
    <main class="report-shell">
        <header class="report-header">
            <div>
                <span class="report-kicker">${renderProjectReportLabel('report.kicker', 'Báo cáo tiến độ pháp lý dự án')}</span>
                <h1><span class="report-project-code">${escapeHtml(projectCode)}</span>${escapeHtml(project.name || getProjectReportText('vi', 'report.unnamedProject', 'Dự án chưa đặt tên'))}</h1>
                <p class="report-meta">${renderProjectReportLabel('report.generatedAt', 'Thời điểm xuất')}: ${escapeHtml(generatedAt)}</p>
            </div>
            ${investorLogoUrl ? `
                <aside class="report-investor-logo-wrap" aria-label="${escapeHtml(getProjectReportText('vi', 'report.logoInvestor', 'Logo Chủ đầu tư'))} / ${escapeHtml(getProjectReportText(reportLocales.secondary, 'report.logoInvestor', 'Logo Chủ đầu tư'))}">
                    <img class="report-investor-logo" src="${escapeHtml(investorLogoUrl)}" alt="${escapeHtml(getProjectReportText('vi', 'report.logoInvestor', 'Logo Chủ đầu tư'))} / ${escapeHtml(getProjectReportText(reportLocales.secondary, 'report.logoInvestor', 'Logo Chủ đầu tư'))}">
                </aside>
            ` : ''}
        </header>
        <section class="metrics" aria-label="${escapeHtml(getProjectReportText('vi', 'report.progressSummary', 'Tóm tắt tiến độ'))} / ${escapeHtml(getProjectReportText(reportLocales.secondary, 'report.progressSummary', 'Tóm tắt tiến độ'))}">
            <div class="metric">${renderProjectReportLabel('report.overallProgress', 'Tiến độ tổng thể')}<strong>${projection.progress}%</strong></div>
            <div class="metric">${renderProjectReportLabel('report.completedWorkItems', 'Đầu việc hoàn thành')}<strong>${projection.completedItems}/${projection.totalItems}</strong></div>
            <div class="metric">${renderProjectReportLabel('report.completedProcedures', 'Thủ tục hoàn thành')}<strong>${projection.completedSteps.length}/${getTrackerSteps(project).length}</strong></div>
            <div class="metric status--${escapeHtml(projectStatus)}">${renderProjectReportLabel('report.projectStatus', 'Trạng thái dự án')}<strong>${renderProjectReportStatus(getProjectReportStatusLabel(project))}</strong></div>
        </section>
        <section class="info-grid" aria-label="${escapeHtml(getProjectReportText('vi', 'report.projectInformation', 'Thông tin dự án'))} / ${escapeHtml(getProjectReportText(reportLocales.secondary, 'report.projectInformation', 'Thông tin dự án'))}">${infoRows}</section>
        <section class="report-section">
            <h2>${renderProjectReportLabel('report.section.procedures', '1. Tổng hợp các bước thủ tục')}</h2>
            <p class="report-section-note">${renderProjectReportLabel('report.note.procedures', 'Tiến độ và lịch thủ tục tại thời điểm xuất báo cáo.')}</p>
            <table class="procedure-table">
                <thead><tr><th>${renderProjectReportLabel('report.table.no', 'STT')}</th><th>${renderProjectReportLabel('report.table.procedureStep', 'Bước thủ tục')}</th><th>${renderProjectReportLabel('report.table.completed', 'Hoàn thành')}</th><th>${renderProjectReportLabel('report.table.progress', 'Tiến độ')}</th><th>${renderProjectReportLabel('report.table.status', 'Trạng thái')}</th><th>${renderProjectReportLabel('report.table.assigned', 'Đã giao')}</th><th>${renderProjectReportLabel('report.table.start', 'Bắt đầu')}</th><th>${renderProjectReportLabel('report.table.deadline', 'Deadline')}</th></tr></thead>
                <tbody>${procedureRows}</tbody>
            </table>
        </section>
        <section class="report-section">
            <h2>${renderProjectReportLabel('report.section.gantt', '2. Tiến độ tổng quan theo thủ tục (Gantt chart)')}</h2>
            <p class="report-section-note">${renderProjectReportLabel('report.note.gantt', 'Thời gian kế hoạch và tỷ lệ hoàn thành của từng thủ tục.')}</p>
            ${buildProjectReportGanttHtml(project, projectStatus)}
        </section>
        <section class="report-section">
            <h2>${renderProjectReportLabel('report.section.workItems', '3. Chi tiết đầu việc')}</h2>
            <p class="report-section-note">${renderProjectReportLabel('report.note.workItems', 'Danh sách đầu việc, người phụ trách, revision và deadline hiện hành.')}</p>
            <table class="work-table">
                <thead><tr><th>${renderProjectReportLabel('report.table.no', 'STT')}</th><th>${renderProjectReportLabel('report.table.procedureStep', 'Bước thủ tục')}</th><th>${renderProjectReportLabel('report.table.workItem', 'Đầu việc')}</th><th>${renderProjectReportLabel('report.table.assignee', 'Người phụ trách')}</th><th>${renderProjectReportLabel('report.table.status', 'Trạng thái')}</th><th>${renderProjectReportLabel('report.table.revision', 'Revision')}</th><th>${renderProjectReportLabel('report.table.deadline', 'Deadline')}</th></tr></thead>
                <tbody>${workItemRows.join('')}</tbody>
            </table>
        </section>
    </main>
</body>
</html>`;
}

async function exportProjectReport(projId) {
    if (typeof canAccessProjectWorkspace === 'function' && !canAccessProjectWorkspace()) return;
    const project = projects.find(candidate => String(candidate.id) === String(projId));
    if (!project) {
        showProjectWorkflowToast('Không tìm thấy dự án để xuất báo cáo.', 'error');
        return;
    }
    const reportWindow = window.open('', '_blank');
    if (!reportWindow) {
        showProjectWorkflowToast('Trình duyệt đang chặn cửa sổ báo cáo. Vui lòng cho phép pop-up và thử lại.', 'warning');
        return;
    }
    try {
        reportWindow.opener = null;
        const reportProject = { ...project };
        if (!getProjectLogoUrl(reportProject)) {
            const logoPath = getProjectMediaStoragePath(reportProject.logo)
                || getProjectMediaStoragePath(reportProject.logoUrl)
                || getProjectMediaStoragePath(reportProject.logo_url);
            const getMediaUrl = window.dLegalCloudStore?.getProjectRenderingUrl;
            if (logoPath && typeof getMediaUrl === 'function') {
                try {
                    const resolvedLogoUrl = await getMediaUrl(logoPath);
                    if (resolvedLogoUrl) reportProject.logo = { url: resolvedLogoUrl };
                } catch (error) {
                    console.warn('Không thể tải logo dự án khi xuất báo cáo.', error);
                }
            }
        }
        reportWindow.document.open();
        reportWindow.document.write(buildProjectReportHtml(reportProject));
        reportWindow.document.close();
        reportWindow.focus();
    } catch (error) {
        reportWindow.close();
        console.error('Không thể tạo báo cáo dự án.', error);
        showProjectWorkflowToast('Không thể tạo báo cáo dự án. Vui lòng thử lại.', 'error');
    }
}

function ensureProjectWorkItemDrawer() {
    let drawer = document.getElementById('projectWorkItemDrawer');
    if (drawer) return drawer;

    drawer = document.createElement('div');
    drawer.id = 'projectWorkItemDrawer';
    drawer.className = 'pwi-drawer-backdrop';
    drawer.hidden = true;
    drawer.setAttribute('aria-hidden', 'true');
    drawer.innerHTML = `
        <section class="pwi-drawer" role="dialog" aria-modal="true" aria-labelledby="projectWorkItemDrawerTitle" tabindex="-1">
            <header class="pwi-drawer-header">
                <div class="pwi-drawer-heading">
                    <h2 id="projectWorkItemDrawerTitle">Chi tiết đầu việc</h2>
                    <span id="projectWorkItemDrawerSubtitle" class="pwi-drawer-subtitle"></span>
                </div>
                <button type="button" class="pwi-icon-button" data-pwi-close aria-label="Đóng chi tiết đầu việc">
                    <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                </button>
            </header>
            <div class="pwi-drawer-toolbar">
                <nav id="projectWorkItemTabs" class="pwi-tabs" role="tablist" aria-label="Nội dung đầu việc"></nav>
                <div id="projectWorkItemDrawerState" class="pwi-drawer-state" aria-live="polite"></div>
            </div>
            <div id="projectWorkItemDrawerContent" class="pwi-drawer-content"></div>
        </section>
    `;

    drawer.querySelector('[data-pwi-close]')?.addEventListener('click', closeProjectWorkItemDrawer);
    drawer.addEventListener('click', event => {
        if (event.target === drawer && !projectWorkflowState.drawer.busy) closeProjectWorkItemDrawer();
    });
    drawer.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !projectWorkflowState.drawer.busy) {
            event.preventDefault();
            closeProjectWorkItemDrawer();
            return;
        }
        if (event.key === 'Tab') trapProjectWorkItemDrawerFocus(event, drawer);
    });
    const markDraftDirty = event => {
        if (event.target?.closest?.('.pwi-form')) projectWorkflowState.drawer.draftDirty = true;
    };
    drawer.addEventListener('input', markDraftDirty);
    drawer.addEventListener('change', markDraftDirty);
    document.body.appendChild(drawer);
    return drawer;
}

function trapProjectWorkItemDrawerFocus(event, drawer) {
    const focusable = Array.from(drawer.querySelectorAll(
        'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(element => !element.hidden && element.getClientRects().length > 0);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
    }
}

function getOpenProjectWorkItemTarget() {
    const drawerState = projectWorkflowState.drawer;
    if (!drawerState.open) return null;
    return getProjectWorkItemTarget(drawerState.projectId, drawerState.stepId, drawerState.itemIndex);
}

async function openProjectWorkItemDrawer(projectId, stepId, itemIndex, options = {}) {
    const target = getProjectWorkItemTarget(projectId, stepId, itemIndex);
    if (!target) return;
    const requestedTab = PROJECT_WORK_ITEM_TABS.some(tab => tab.id === options.tab)
        ? options.tab
        : 'overview';
    const requestedDocumentView = options.documentView === 'result' ? 'result' : 'input';

    const syncHistory = options?.syncHistory !== false;
    if (syncHistory) {
        const projectSlug = getProjectSlug(target.project) || String(projectId);
        window.DLegalUiState?.replaceUiState?.({
            tab: 'tracker',
            project: projectSlug,
            step: String(stepId),
            item: String(itemIndex),
            drawerTab: requestedTab
        });
    }

    const drawer = ensureProjectWorkItemDrawer();
    projectWorkflowState.drawer = {
        open: true,
        projectId: String(projectId),
        stepId: Number(stepId),
        itemIndex: Number(itemIndex),
        tab: requestedTab,
        documentView: requestedDocumentView,
        focusDocumentId: String(options.focusDocumentId || ''),
        focusRevisionId: String(options.focusRevisionId || ''),
        openResultForm: options.openResultForm === true,
        openQuickCheckIn: options.openQuickCheckIn === true,
        loading: true,
        busy: false,
        draftDirty: false,
        closeAfterBusy: false,
        notice: null,
        history: null,
        returnFocus: document.activeElement
    };
    projectWorkflowState.organizationsRefreshPending = false;
    drawer.removeAttribute('inert');
    drawer.hidden = false;
    drawer.setAttribute('aria-hidden', 'false');
    const dialog = drawer.querySelector('.pwi-drawer');
    dialog?.removeAttribute('aria-hidden');
    dialog?.setAttribute('aria-modal', 'true');
    document.body.classList.add('pwi-drawer-open');
    renderProjectWorkItemDrawer();
    drawer.querySelector('[data-pwi-close]')?.focus({ preventScroll: true });
    window.dLegalOrganizationDirectory?.ensureLoaded?.().catch?.(() => {});
    await loadProjectWorkItemDrawerHistory();
}

function openProjectWorkItemResult(projectId, stepId, itemIndex, documentId) {
    return openProjectWorkItemDrawer(projectId, stepId, itemIndex, {
        tab: 'documents',
        documentView: 'result',
        focusDocumentId: String(documentId || '')
    });
}

function openProjectWorkItemResultCapture(projectId, stepId, itemIndex) {
    return openProjectWorkItemDrawer(projectId, stepId, itemIndex, {
        tab: 'documents',
        documentView: 'result',
        openResultForm: true
    });
}

function openProjectWorkItemQuickCheckIn(projectId, stepId, itemIndex) {
    return openProjectWorkItemDrawer(projectId, stepId, itemIndex, {
        tab: 'revisions',
        openQuickCheckIn: true
    });
}

function closeProjectWorkItemDrawer(options = {}) {
    const state = projectWorkflowState.drawer;
    const force = options?.force === true;
    if (state.busy && !force) return;
    if (!force && state.draftDirty && !window.confirm('Bạn có thay đổi chưa lưu. Đóng đầu việc và bỏ các thay đổi này?')) return false;
    const drawer = document.getElementById('projectWorkItemDrawer');
    if (drawer) {
        drawer.hidden = true;
        drawer.setAttribute('aria-hidden', 'true');
        drawer.removeAttribute('inert');
        const dialog = drawer.querySelector('.pwi-drawer');
        dialog?.removeAttribute('aria-hidden');
        dialog?.setAttribute('aria-modal', 'true');
    }
    document.body.classList.remove('pwi-drawer-open');
    const returnFocus = state.returnFocus;
    projectWorkflowState.drawer.open = false;
    projectWorkflowState.drawer.history = null;
    projectWorkflowState.drawer.notice = null;
    projectWorkflowState.drawer.draftDirty = false;
    if (options?.restoreFocus !== false && returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });

    const syncHistory = options?.syncHistory !== false;
    if (syncHistory) {
        const activeProj = getProjectById(currentActiveProjectId);
        const projectSlug = getProjectSlug(activeProj) || currentActiveProjectId || '';
        window.DLegalUiState?.replaceUiState?.({
            tab: 'tracker',
            project: projectSlug,
            step: currentActiveStepId ? String(currentActiveStepId) : '',
            item: '',
            drawerTab: ''
        });
    }

    return true;
}

function enrichProjectWorkItemWithLinkedLegacyResult(workItem, documents) {
    if (!workItem || getProjectWorkItemCurrentResult(workItem)) return workItem;
    const latestRevisionId = String(workItem.latestRevisionId || '').trim();
    if (workItem.status !== PROJECT_WORK_ITEM_STATUS.COMPLETED || !latestRevisionId) return workItem;
    const linkedResults = (Array.isArray(documents) ? documents : [])
        .filter(documentItem => (
            documentItem?.purpose === 'final_result' &&
            String(documentItem.relatedRevisionId || '').trim() === latestRevisionId
        ))
        .sort((left, right) => {
            const rightTime = normalizeProjectWorkflowTimestamp(right.createdAt)?.getTime() || 0;
            const leftTime = normalizeProjectWorkflowTimestamp(left.createdAt)?.getTime() || 0;
            return rightTime - leftTime;
        });
    const linkedResult = linkedResults[0];
    if (!linkedResult?.id) return workItem;
    return {
        ...workItem,
        latestResultDocumentId: String(linkedResult.id),
        latestResultRevisionId: latestRevisionId,
        latestResultSubject: String(linkedResult.subject || 'Kết quả cuối cùng'),
        latestResultAt: linkedResult.createdAt || workItem.updatedAt,
        latestResultBy: String(linkedResult.createdBy || '')
    };
}

async function loadProjectWorkItemDrawerHistory(preserveNotice = false) {
    const target = getOpenProjectWorkItemTarget();
    if (!target) return;
    const state = projectWorkflowState.drawer;
    const loadHistory = window.dLegalCloudStore?.loadWorkItemHistory;
    state.loading = true;
    if (!preserveNotice) state.notice = null;
    renderProjectWorkItemDrawer();

    if (typeof loadHistory !== 'function' || target.record.isLegacyFallback) {
        state.history = { workItem: target.record, revisions: [], documents: [], events: [] };
        state.loading = false;
        renderProjectWorkItemDrawer();
        return;
    }

    try {
        const history = await loadHistory(target.record.id);
        if (!state.open || state.projectId !== String(target.project.id) || state.stepId !== target.stepId || state.itemIndex !== target.itemIndex) return;
        const revisions = Array.isArray(history?.revisions) ? history.revisions : [];
        const documents = Array.isArray(history?.documents) ? history.documents : [];
        const workItem = enrichProjectWorkItemWithLinkedLegacyResult(
            history?.workItem || target.record,
            documents
        );
        state.history = {
            workItem,
            revisions,
            documents,
            events: Array.isArray(history?.events) ? history.events : []
        };
        if (workItem?.id) {
            getProjectWorkItemMap(target.project.id).set(String(workItem.id), { ...workItem, isLegacyFallback: false });
        }
    } catch (error) {
        state.history = { workItem: target.record, revisions: [], documents: [], events: [] };
        state.notice = { type: 'error', text: error?.message || 'Không thể tải lịch sử đầu việc.' };
    } finally {
        state.loading = false;
        renderProjectWorkItemDrawer();
        refreshProjectWorkflowView(String(target.project.id));
    }
}

function setProjectWorkItemDrawerTab(tabId) {
    if (!PROJECT_WORK_ITEM_TABS.some(tab => tab.id === tabId) || projectWorkflowState.drawer.busy) return;
    if (projectWorkflowState.drawer.tab === tabId) return;
    if (projectWorkflowState.drawer.draftDirty
        && !window.confirm('Bạn có thay đổi chưa lưu. Chuyển mục và bỏ các thay đổi này?')) return;
    projectWorkflowState.drawer.tab = tabId;
    projectWorkflowState.drawer.focusRevisionId = '';
    projectWorkflowState.drawer.openResultForm = false;
    projectWorkflowState.drawer.notice = null;
    projectWorkflowState.drawer.draftDirty = false;
    projectWorkflowState.organizationsRefreshPending = false;
    renderProjectWorkItemDrawer();
    window.DLegalUiState?.replaceUiState?.({ drawerTab: tabId });
    document.getElementById(`projectWorkItemTab_${tabId}`)?.focus({ preventScroll: true });
}

function setProjectWorkItemDocumentView(view) {
    const nextView = view === 'result' ? 'result' : 'input';
    const state = projectWorkflowState.drawer;
    if (state.busy || state.documentView === nextView) return;
    if (state.draftDirty
        && !window.confirm('Bạn có thay đổi chưa lưu. Chuyển loại hồ sơ và bỏ các thay đổi này?')) return;
    state.documentView = nextView;
    state.focusDocumentId = '';
    state.focusRevisionId = '';
    state.openResultForm = false;
    state.notice = null;
    state.draftDirty = false;
    renderProjectWorkItemDrawer();
    document.querySelector(`.pwi-document-switch-button[data-document-view="${nextView}"]`)?.focus({ preventScroll: true });
}

function handleProjectWorkItemTabKeydown(event, currentTabId) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const currentIndex = PROJECT_WORK_ITEM_TABS.findIndex(tab => tab.id === currentTabId);
    let nextIndex = currentIndex;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = PROJECT_WORK_ITEM_TABS.length - 1;
    if (event.key === 'ArrowLeft') nextIndex = (currentIndex - 1 + PROJECT_WORK_ITEM_TABS.length) % PROJECT_WORK_ITEM_TABS.length;
    if (event.key === 'ArrowRight') nextIndex = (currentIndex + 1) % PROJECT_WORK_ITEM_TABS.length;
    setProjectWorkItemDrawerTab(PROJECT_WORK_ITEM_TABS[nextIndex].id);
}

function getProjectWorkItemActorLabel(entry) {
    const explicitName = String(entry?.actorName || entry?.createdByName || entry?.byName || '').trim();
    if (explicitName) return explicitName;
    const actorUid = String(entry?.actorUid || entry?.createdBy || entry?.by || '').trim();
    if (actorUid) {
        const member = projectWorkflowState.members.find(candidate => String(candidate.uid) === actorUid);
        if (member?.displayName) return String(member.displayName);
        const access = getProjectWorkflowAccessState();
        if (actorUid === getProjectWorkflowCurrentUserId() && access.user?.displayName) return String(access.user.displayName);
        return actorUid;
    }
    return String(entry?.assigneeName || 'Người dùng nội bộ');
}

function getProjectWorkItemEventLabel(entry) {
    const action = String(entry?.type || entry?.action || entry?.eventType || '').toLowerCase();
    const labels = {
        created: 'projectWorkflow.audit.created', assignment: 'projectWorkflow.audit.assignment', assigned: 'projectWorkflow.audit.assigned', reassigned: 'projectWorkflow.audit.reassigned', start: 'projectWorkflow.audit.start',
        checked_in: 'projectWorkflow.audit.checkedIn', checkin: 'projectWorkflow.audit.checkedIn', reopen: 'projectWorkflow.audit.reopen', reopened: 'projectWorkflow.audit.reopen',
        revision_required: 'projectWorkflow.audit.reopen', document: 'projectWorkflow.audit.documentAdded', document_added: 'projectWorkflow.audit.documentAdded', document_created: 'projectWorkflow.audit.documentAdded',
        document_updated: 'projectWorkflow.audit.documentUpdated', result: 'projectWorkflow.audit.result', status_changed: 'projectWorkflow.audit.statusChanged',
        updated: 'projectWorkflow.audit.default', update: 'projectWorkflow.audit.default'
    };
    const fallback = entry?.label || entry?.title || 'Cập nhật đầu việc';
    return labels[action] ? projectWorkflowText(labels[action], fallback) : fallback;
}

function getProjectWorkItemEntryTime(entry) {
    return entry?.createdAt || entry?.at || entry?.timestamp || entry?.updatedAt || entry?.checkedInAt;
}

function getProjectWorkItemDisplayNote(entry) {
    const note = String(entry?.note || entry?.reason || entry?.summary || '');
    if (note === PROJECT_WORK_ITEM_LEGACY_QUICK_CHECK_IN_NOTE) return PROJECT_WORK_ITEM_QUICK_CHECK_IN_NOTE;
    const assigned = note.match(/^Giao cho\s+(.+)\.$/u);
    if (assigned) {
        return projectWorkflowText('projectWorkflow.audit.assignedNote', note, { assignee: assigned[1] });
    }
    const reassigned = note.match(/^Chuyển từ\s+(.+)\s+sang\s+(.+)\.$/u);
    if (reassigned) {
        return projectWorkflowText('projectWorkflow.audit.reassignedNote', note, { before: reassigned[1], after: reassigned[2] });
    }
    const unassigned = note.match(/^Bỏ phân công của\s+(.+)\.$/u);
    if (unassigned) {
        return projectWorkflowText('projectWorkflow.audit.unassignedNote', note, { assignee: unassigned[1] });
    }
    if (note === 'Chưa phân công.') {
        return projectWorkflowText('projectWorkflow.audit.noAssigneeNote', note);
    }
    const legacyMigration = note.match(/^Chuyển đổi dữ liệu đầu việc cũ\.\s*Phụ trách cũ:\s*(.+)\.$/u);
    if (legacyMigration) {
        return projectWorkflowText('projectWorkflow.audit.legacyMigrationNote', note, { assignee: legacyMigration[1] });
    }
    return note;
}

function renderProjectWorkItemAudit(events, limit = 0) {
    const list = limit ? events.slice(0, limit) : events;
    if (!list.length) return `<div class="pwi-empty"><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i><p>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.noActivity', 'Chưa có lịch sử thao tác.'))}</p></div>`;
    return `<ol class="pwi-audit-list">${list.map(entry => `
        <li>
            <span class="pwi-audit-marker" aria-hidden="true"></span>
            <div><strong>${escapeHtml(getProjectWorkItemEventLabel(entry))}</strong>
                <p>${escapeHtml(getProjectWorkItemDisplayNote(entry))}</p>
                <small>${escapeHtml(getProjectWorkItemActorLabel(entry))} · ${escapeHtml(formatProjectWorkflowDateTime(getProjectWorkItemEntryTime(entry)))}</small>
            </div>
        </li>
    `).join('')}</ol>`;
}

function canUpdateProjectWorkItem(record, item) {
    if (!hasProjectWorkItemAssignees(record) || isProjectWorkItemInherited(item) || record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE) return false;
    const project = projects.find(candidate => String(candidate.id) === String(record?.projectId || ''));
    if (isProjectArchived(project)) return false;
    const access = getProjectWorkflowAccessState();
    if (!canCheckInProjectWorkItems(record?.projectId)) return false;
    return hasProjectWorkflowPermission('work_item.check_in_any', record?.projectId) ||
        isProjectWorkItemAssignedTo(record, getProjectWorkflowCurrentUserId());
}

function isProjectWorkItemDelegatedCheckIn(record) {
    const uid = getProjectWorkflowCurrentUserId();
    return Boolean(uid && hasProjectWorkflowPermission('work_item.check_in_any', record?.projectId) &&
        !isProjectWorkItemAssignedTo(record, uid));
}

function projectWorkflowText(key, fallback, params = {}) {
    return window.DLegalI18n?.t?.(key, params, fallback) || fallback;
}

function projectWorkflowStaticText(value) {
    const source = String(value || '');
    return window.DLegalI18n?.translateText?.(source) || source;
}

function getProjectWorkItemCheckInLabel(revision) {
    return projectWorkflowText('workflow.checkInRevision', `Check-in ${revision}`, { revision });
}

function formatProjectWorkflowMonthShort(value) {
    const date = value instanceof Date ? value : parseDateInput(value);
    if (!date) return '---';
    const localized = window.DLegalI18n?.formatDate?.(date, { month: 'short' });
    if (localized) return String(localized).replace(/\.$/, '').toUpperCase();
    return `THG ${date.getMonth() + 1}`;
}

function renderProjectWorkItemDelegatedCheckInNotice() {
    return `<div class="pwi-inline-notice pwi-inline-notice--warning"><strong>${escapeHtml(projectWorkflowText('workflow.delegated.title', 'Check-in thay:'))}</strong><span>${escapeHtml(projectWorkflowText('workflow.delegated.message', 'Người phụ trách vẫn được giữ nguyên; lịch sử sẽ ghi nhận chính xác bạn là người thực hiện.'))}</span></div>`;
}

function canPromptProjectWorkItemResult(record, item) {
    return getProjectWorkItemCompletionRequirement(item, record) === 'final_result'
        && !getProjectWorkItemCurrentResult(record)
        && [PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record?.status);
}

function renderProjectWorkItemDrawer() {
    const drawer = ensureProjectWorkItemDrawer();
    const target = getOpenProjectWorkItemTarget();
    if (!target) {
        if (projectWorkflowState.drawer.open) closeProjectWorkItemDrawer();
        return;
    }

    const state = projectWorkflowState.drawer;
    const history = state.history || { workItem: target.record, revisions: [], documents: [], events: [] };
    const record = history.workItem || target.record;
    const step = STEPS_DATA.find(candidate => candidate.id === target.stepId);
    const statusMeta = getProjectWorkItemDisplayStatus(record, target.item);
    const revisionCycle = getProjectWorkItemRevisionCycle(record);
    const title = drawer.querySelector('#projectWorkItemDrawerTitle');
    const subtitle = drawer.querySelector('#projectWorkItemDrawerSubtitle');
    if (title) title.textContent = target.item.text;
    if (subtitle) subtitle.textContent = projectWorkflowText(
        'projectWorkflow.drawer.step',
        `Bước ${target.stepId}: ${getTrackerStepTitle(step || { id: target.stepId, title: '' })}`,
        { step: target.stepId, title: getTrackerStepTitle(step || { id: target.stepId, title: '' }) }
    );

    const stateHolder = drawer.querySelector('#projectWorkItemDrawerState');
    if (stateHolder) {
        stateHolder.innerHTML = state.notice
            ? `<div class="pwi-inline-notice pwi-inline-notice--${escapeHtml(state.notice.type || 'info')}" role="${state.notice.type === 'error' ? 'alert' : 'status'}">${escapeHtml(state.notice.text)}</div>`
            : `<span class="pwi-status-badge pwi-status-badge--${statusMeta.tone}">${escapeHtml(statusMeta.result ? 'Có kết quả' : statusMeta.label)}</span><span class="pwi-revision-badge" title="${escapeHtml(revisionCycle.label)}">${escapeHtml(getProjectWorkItemRevisionTableLabel(revisionCycle))}</span><span>${escapeHtml(getProjectWorkItemAssigneeLabel(record))}</span>`;
    }

    const tabsHolder = drawer.querySelector('#projectWorkItemTabs');
    if (tabsHolder) {
        tabsHolder.innerHTML = PROJECT_WORK_ITEM_TABS.map(tab => `
            <button type="button" id="projectWorkItemTab_${tab.id}" class="pwi-tab ${state.tab === tab.id ? 'is-active' : ''}"
                    role="tab" aria-selected="${state.tab === tab.id}" aria-controls="projectWorkItemPanel"
                    aria-label="${escapeHtml(tab.label)}"
                    tabindex="${state.tab === tab.id ? '0' : '-1'}"
                    onclick="setProjectWorkItemDrawerTab('${tab.id}')"
                    onkeydown="handleProjectWorkItemTabKeydown(event, '${tab.id}')">
                <i class="fa-solid ${tab.icon}" aria-hidden="true"></i><span>${escapeHtml(tab.label)}</span>
            </button>
        `).join('');
    }

    const content = drawer.querySelector('#projectWorkItemDrawerContent');
    if (!content) return;
    if (state.loading) {
        content.innerHTML = '<div class="pwi-loading" role="status"><i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>Đang tải lịch sử đầu việc...</span></div>';
        return;
    }

    let panelHtml = '';
    if (state.tab === 'overview') panelHtml = renderProjectWorkItemOverview(target, record, history);
    if (state.tab === 'documents') panelHtml = renderProjectWorkItemDocuments(target, record, history, state.documentView);
    if (state.tab === 'revisions') panelHtml = renderProjectWorkItemRevisions(target, record, history);
    if (state.tab === 'correspondence') panelHtml = renderProjectWorkItemDocuments(target, record, history, 'correspondence');
    content.innerHTML = `<section id="projectWorkItemPanel" class="pwi-tab-panel" role="tabpanel" aria-labelledby="projectWorkItemTab_${escapeHtml(state.tab)}">${panelHtml}</section>`;
    if (state.tab === 'revisions' && state.openQuickCheckIn) {
        window.requestAnimationFrame(() => {
            state.openQuickCheckIn = false;
            const confirmation = content.querySelector('.pwi-quick-confirm');
            if (!confirmation) return;
            const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
            confirmation.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
            confirmation.querySelector('[data-pwi-quick-confirm]')?.focus({ preventScroll: true });
        });
    }
    if (state.focusDocumentId) {
        const focusDocumentId = String(state.focusDocumentId);
        window.requestAnimationFrame(() => {
            const card = Array.from(content.querySelectorAll('[data-pwi-document-id]'))
                .find(candidate => candidate.dataset.pwiDocumentId === focusDocumentId);
            if (!card) return;
            card.classList.add('is-targeted');
            const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
            card.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
            card.focus({ preventScroll: true });
        });
    }
    if (state.focusRevisionId) {
        const focusRevisionId = String(state.focusRevisionId);
        window.requestAnimationFrame(() => {
            const card = Array.from(content.querySelectorAll('[data-pwi-revision-id]'))
                .find(candidate => candidate.dataset.pwiRevisionId === focusRevisionId);
            if (!card) return;
            card.classList.add('is-targeted');
            const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
            card.scrollIntoView({ block: 'center', behavior: reducedMotion ? 'auto' : 'smooth' });
            card.focus({ preventScroll: true });
        });
    }
    if (state.tab === 'documents' && state.documentView === 'result' && state.openResultForm) {
        window.requestAnimationFrame(() => {
            const form = content.querySelector('.pwi-result-form');
            const disclosure = form?.closest('.pwi-disclosure');
            const subject = form?.querySelector('[name="subject"]');
            if (!form || !disclosure || !subject) return;
            disclosure.open = true;
            const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true;
            disclosure.scrollIntoView({ block: 'start', behavior: reducedMotion ? 'auto' : 'smooth' });
            subject.focus({ preventScroll: true });
        });
    }
}

function renderProjectWorkItemReferencePanel(target, comment) {
    const references = [
        [projectWorkflowText('projectWorkflow.templateRefLabel', 'Biểu mẫu'), target.item.templateRef],
        [projectWorkflowText('projectWorkflow.legalBasis', 'Căn cứ'), target.item.legalRef],
        [projectWorkflowText('projectWorkflow.noteLabel', 'Ghi chú'), target.item.note]
    ].filter(([, value]) => value);
    const templateActions = renderChecklistTemplateActions(target.stepId, target.itemIndex, target.item);
    if (!references.length && !templateActions && !comment?.text) return '';

    return `
        <section class="pwi-reference-panel">
            <div class="pwi-reference-heading">
                <span>${escapeHtml(projectWorkflowText('projectWorkflow.referenceRecords', 'Hồ sơ tham chiếu'))}</span>
                <h3>${escapeHtml(projectWorkflowText('projectWorkflow.basisAndTemplates', 'Căn cứ & biểu mẫu'))}</h3>
            </div>
            ${references.length ? `<dl class="pwi-reference-list">${references.map(([label, value]) => `
                <div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>
            `).join('')}</dl>` : ''}
            ${templateActions}
            ${comment?.text ? `<p class="pwi-reference-note"><i class="fa-regular fa-note-sticky" aria-hidden="true"></i><span><strong>Comment đầu việc${comment.done ? ' · Đã xử lý' : ''}:</strong> ${escapeHtml(comment.text)}</span></p>` : ''}
        </section>
    `;
}

function renderProjectWorkItemScheduleSummary(target, record) {
    const meta = getProjectWorkItemDeadlineMeta(target.project, target.stepId, target.item, record, true);
    const schedule = meta.target;
    const canEditSchedule = canManageProjectSchedule(target.project.id)
        && !isProjectWorkItemInherited(target.item)
        && record.status !== PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE
        && !isProjectWorkItemCompletionConfirmed(record, target.item);
    const isEditingSchedule = canEditSchedule
        && Boolean(target.project.schedule?.draft?.adjustingSteps?.[target.stepId]);
    const planningProject = getPlanningView(target.project);
    const procedureStartDate = String(planningProject.startDates?.[target.stepId] || '');
    const procedureDeadlineDate = String(planningProject.deadlines?.[target.stepId] || '');
    const minimumDeadlineDate = [procedureStartDate, schedule.plannedStartDate]
        .filter(Boolean)
        .sort()
        .at(-1) || '';
    const dateTitle = procedureStartDate && procedureDeadlineDate
        ? `Khung thủ tục: ${formatProjectWorkflowDate(procedureStartDate)} đến ${formatProjectWorkflowDate(procedureDeadlineDate)}`
        : '';
    return `
        <section class="pwi-schedule-summary pwi-schedule-summary--${escapeHtml(meta.tone)}" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.drawer.workItemPlan', 'Kế hoạch đầu việc'))}">
            <dl class="${isEditingSchedule ? 'is-editing' : ''}">
                <div><dt>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.workItemDuration', 'Thời lượng đầu việc'))}</dt><dd>${schedule.plannedDurationWorkingDays ? `${schedule.plannedDurationWorkingDays} ${escapeHtml(projectWorkflowText('projectWorkflow.day', 'ngày'))}` : escapeHtml(projectWorkflowText('schedule.notScheduled', 'Chưa đặt'))}</dd></div>
                <div><dt>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.workItemStart', 'Bắt đầu đầu việc'))}</dt><dd>${escapeHtml(formatProjectWorkflowDate(schedule.plannedStartDate, projectWorkflowText('schedule.notScheduled', 'Chưa đặt')))}</dd></div>
                <div class="${meta.conflict ? 'has-conflict' : ''}">
                    <dt>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.workItemDeadline', 'Deadline đầu việc'))}</dt>
                    <dd>
                        <span class="pwi-date-picker ${isEditingSchedule ? 'is-editing' : ''}">
                            <input type="text"
                                   class="pwi-date-display-input"
                                   inputmode="numeric"
                                   placeholder="dd/mm/yyyy"
                                   autocomplete="off"
                                   value="${escapeHtml(formatVietnamDate(schedule.plannedDeadlineDate))}"
                                   ${isEditingSchedule ? '' : 'readonly'}
                                   aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.drawer.workItemDeadline', 'Deadline đầu việc'))}"
                                   title="${escapeHtml(dateTitle)}"
                                   onchange="handlePwiDisplayDateChange(this, ${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId}, ${target.itemIndex});"
                                   ${isEditingSchedule ? '' : `onclick="editProjectWorkItemScheduleFromDrawer(${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId}, ${target.itemIndex});"`}>
                            <input type="date"
                                   class="pwi-date-native-input pwi-deadline-date-input"
                                   tabindex="-1"
                                   aria-hidden="true"
                                   value="${escapeHtml(schedule.plannedDeadlineDate)}"
                                   ${minimumDeadlineDate ? `min="${escapeHtml(minimumDeadlineDate)}"` : ''}
                                   ${procedureDeadlineDate ? `max="${escapeHtml(procedureDeadlineDate)}"` : ''}
                                   ${isEditingSchedule ? '' : 'disabled'}
                                   onchange="handlePwiNativeDateChange(this, ${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId}, ${target.itemIndex});">
                            <button type="button"
                                    class="pwi-date-picker-btn"
                                    aria-label="Chọn ngày deadline"
                                    onclick="${isEditingSchedule ? 'triggerPwiNativePicker(this);' : `editProjectWorkItemScheduleFromDrawer(${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId}, ${target.itemIndex});`}">
                                <i class="fa-regular fa-calendar" aria-hidden="true"></i>
                            </button>
                        </span>
                    </dd>
                </div>
            </dl>
            <div class="pwi-schedule-heading-actions">
                ${canEditSchedule ? (isEditingSchedule ? `
                    <button type="button" class="pwi-schedule-save-btn pwi-schedule-inline-editor" onclick="saveStepScheduleDraft(${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId})">
                        <i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Lưu
                    </button>
                    <button type="button" class="pwi-schedule-edit-link" onclick="cancelStepScheduleAdjustment(${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId})">
                        <i class="fa-solid fa-xmark" aria-hidden="true"></i> Hủy
                    </button>
                ` : `
                    <button type="button" class="pwi-schedule-edit-link" onclick="editProjectWorkItemScheduleFromDrawer(${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId}, ${target.itemIndex})">
                        <i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.drawer.editPlan', 'Sửa lịch'))}
                    </button>
                `) : ''}
                <span class="pwi-schedule-state">${escapeHtml(meta.statusLabel)}</span>
            </div>
        </section>
    `;
}

function renderProjectWorkItemOverview(target, record, history) {
    const revisionCycle = getProjectWorkItemRevisionCycle(record);
    const comment = getChecklistComment(target.project, target.stepId, target.itemIndex);
    const legacyWarning = record.isLegacyFallback || record.schemaVersion === 0
        ? `<div class="pwi-inline-notice pwi-inline-notice--warning"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.legacyData', 'Dữ liệu lịch sử'))}</strong><span>${record.legacyAssigneeLabel ? escapeHtml(projectWorkflowText('projectWorkflow.drawer.legacyAssignee', `Tên phụ trách cũ “${record.legacyAssigneeLabel}” chưa được ánh xạ sang tài khoản.`, { assignee: record.legacyAssigneeLabel })) : escapeHtml(projectWorkflowText('projectWorkflow.drawer.legacyNoRecord', 'Đầu việc này chưa có bản ghi nghiệp vụ mới.'))}</span></div>`
        : '';
    const inheritedStepId = getProjectWorkItemInheritedStepId(target.item);
    const autoNotice = inheritedStepId
        ? `<div class="pwi-inline-notice"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.linkedWorkItem', 'Đầu việc liên kết'))}</strong><span>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.linkedWorkItemDescription', `Trạng thái được đồng bộ từ Bước ${inheritedStepId}; không giao việc hoặc check-in trùng ở đây.`))}</span></div>`
        : '';
    const currentResult = getProjectWorkItemCurrentResult(record);
    const completionAssessment = currentResult
        ? projectWorkflowText('projectWorkflow.drawer.assessmentConfirmed', `Đã xác nhận bằng kết quả ${getProjectWorkItemRevisionTableLabel(revisionCycle)}`, { revision: getProjectWorkItemRevisionTableLabel(revisionCycle) })
        : inheritedStepId && record.status === PROJECT_WORK_ITEM_STATUS.COMPLETED
            ? `Đã hoàn thành từ Bước ${inheritedStepId}`
            : revisionCycle.isLegacyComplete
                ? projectWorkflowText('projectWorkflow.drawer.assessmentLegacyComplete', 'Hoàn thành dữ liệu cũ')
                : record.status === PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT
                    ? projectWorkflowText('projectWorkflow.drawer.assessmentAwaitingResult', 'Đã check-in · Chờ kết quả')
                    : record.status === PROJECT_WORK_ITEM_STATUS.COMPLETED
                    ? getProjectWorkItemCompletionRequirement(target.item, record) === 'final_result'
                        ? projectWorkflowText('projectWorkflow.drawer.assessmentAwaitingResult', 'Đã check-in · Chờ kết quả')
                        : projectWorkflowText('projectWorkflow.drawer.assessmentCompletedAfterCheckin', 'Hoàn thành sau check-in')
                    : projectWorkflowText('projectWorkflow.drawer.notCompleted', 'Chưa hoàn thành');

    return `
        <dl class="pwi-overview-meta">
            <div><dt>${escapeHtml(projectWorkflowText('projectWorkflow.currentRevision', 'Revision hiện hành'))}</dt><dd>${escapeHtml(getProjectWorkItemRevisionTableLabel(revisionCycle))}</dd></div>
            <div><dt>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.workItemAssessment', 'Đánh giá đầu việc'))}</dt><dd>${escapeHtml(completionAssessment)}</dd></div>
            <div><dt>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.lastUpdated', 'Cập nhật gần nhất'))}</dt><dd>${escapeHtml(formatProjectWorkflowDateTime(record.updatedAt || record.completedAt || record.reopenedAt))}</dd></div>
        </dl>
        ${renderProjectWorkItemScheduleSummary(target, record)}
        ${legacyWarning}
        ${autoNotice}
        ${isProjectWorkItemDelegatedCheckIn(record) ? renderProjectWorkItemDelegatedCheckInNotice() : ''}
        ${[PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED, PROJECT_WORK_ITEM_STATUS.IN_PROGRESS].includes(record.status) && record.reopenReason ? `<div class="pwi-inline-notice pwi-inline-notice--warning"><strong>Lý do cần chỉnh sửa</strong><span>${escapeHtml(record.reopenReason)}</span></div>` : ''}
        ${renderProjectWorkItemReferencePanel(target, comment)}
        <details class="pwi-disclosure" open>
            <summary>
                <span><small>Audit log</small><strong>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.activityHistory', 'Lịch sử thao tác'))}</strong></span>
                <span class="pwi-disclosure-count">${escapeHtml(projectWorkflowText('projectWorkflow.eventCount', `${history.events.length} sự kiện`, { count: history.events.length }))} <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></span>
            </summary>
            <div class="pwi-disclosure-body">${renderProjectWorkItemAudit(history.events)}</div>
        </details>
    `;
}

function getProjectWorkItemCheckInSharePointLabels(index) {
    const rowNo = Math.max(1, Number(index) || 1);
    const label = projectWorkflowText('projectWorkflow.checkin.sharePointLinks', 'Liên kết SharePoint');
    const inputLabel = rowNo === 1
        ? label
        : projectWorkflowText('projectWorkflow.checkin.sharePointLinkNumber', `Liên kết SharePoint ${rowNo}`, { number: rowNo });
    return {
        label,
        inputLabel,
        removeLabel: projectWorkflowText('projectWorkflow.checkin.removeSharePointLink', `Xóa Liên kết SharePoint ${rowNo}`, { number: rowNo })
    };
}

function renderProjectWorkItemCheckInSharePointRow(index) {
    const { inputLabel, removeLabel } = getProjectWorkItemCheckInSharePointLabels(index);
    return `<div class="pwi-checkin-sharepoint-row">
        <input name="sharePointUrls" type="url" inputmode="url" maxlength="2048" autocomplete="url" placeholder="https://ten-cong-ty.sharepoint.com/…" aria-label="${escapeHtml(inputLabel)}">
        <button type="button" class="pwi-icon-button pwi-checkin-add-link" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.addSharePointLink', 'Thêm liên kết'))}" onclick="addProjectWorkItemCheckInSharePointLink(this)"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>
        <button type="button" class="pwi-icon-button pwi-checkin-remove-link" aria-label="${escapeHtml(removeLabel)}" onclick="removeProjectWorkItemCheckInSharePointLink(this)"><i class="fa-solid fa-trash-can" aria-hidden="true"></i></button>
    </div>`;
}

function refreshProjectWorkItemCheckInSharePointRows(list) {
    const rows = Array.from(list?.querySelectorAll?.('.pwi-checkin-sharepoint-row') || []);
    rows.forEach((row, index) => {
        const { inputLabel, removeLabel } = getProjectWorkItemCheckInSharePointLabels(index + 1);
        const input = row.querySelector?.('[name="sharePointUrls"]');
        const removeButton = row.querySelector?.('.pwi-checkin-remove-link');
        input?.setAttribute?.('aria-label', inputLabel);
        removeButton?.setAttribute?.('aria-label', removeLabel);
    });
}

function applyProjectWorkItemCheckInNoteTemplate(button) {
    const textarea = button?.closest?.('form')?.elements?.note;
    const template = String(button?.dataset?.noteTemplate || '').trim();
    if (!textarea || !template) return;
    textarea.value = template;
    const createFormEvent = type => typeof window.Event === 'function'
        ? new window.Event(type, { bubbles: true })
        : { type };
    textarea.dispatchEvent?.(createFormEvent('input'));
    textarea.dispatchEvent?.(createFormEvent('change'));
    textarea.focus?.();
}

async function assignBatchProjectWorkItemsBulk(projectId, stepId, pickerElement, selectedItemInputs) {
    const saveButton = pickerElement?.querySelector?.('.pwi-assignee-save');
    const cancelButton = pickerElement?.querySelector?.('.pwi-assignee-cancel');
    const saveWasDisabled = Boolean(saveButton?.disabled);
    const cancelWasDisabled = Boolean(cancelButton?.disabled);
    const saveLabel = saveButton?.textContent;
    if (saveButton) saveButton.disabled = true;
    if (cancelButton) cancelButton.disabled = true;
    if (saveButton) {
        saveButton.setAttribute?.('aria-busy', 'true');
        saveButton.textContent = 'Đang lưu…';
    }
    pickerElement?.setAttribute?.('aria-busy', 'true');

    let ownsDrawerLock = false;
    try {
        const selectedInputs = [...(pickerElement?.querySelectorAll?.('input[name="assigneeUid"]:checked') || [])];
        const selectedMembers = selectedInputs.map(input => ({
            uid: String(input.value || '').trim(),
            displayName: String(input.dataset.name || '').trim()
        })).filter(member => member.uid && member.displayName);
        const assigneeUids = [...new Set(selectedMembers.map(member => member.uid))];
        const assigneeNames = assigneeUids.map(uid =>
            selectedMembers.find(member => member.uid === uid)?.displayName || 'Người phụ trách'
        );
        const payloads = [];
        const targets = [];
        let skippedLinkedCount = 0;
        for (const input of selectedItemInputs) {
            const itemIndex = Number(input.value);
            const target = getProjectWorkItemTarget(projectId, stepId, itemIndex);
            if (!target) {
                throw new Error('Đầu việc không hợp lệ để phân công.');
            }
            if (isProjectWorkItemInherited(target.item)) {
                skippedLinkedCount += 1;
                continue;
            }
            const previousAssigneeUids = getProjectWorkItemAssigneeUids(target.record);
            if (JSON.stringify(assigneeUids) === JSON.stringify(previousAssigneeUids)) continue;
            if (target.record.isLegacyFallback && target.record.status === PROJECT_WORK_ITEM_STATUS.COMPLETED) {
                throw new Error('Đầu việc cũ đã hoàn thành phải được migration trước khi giao người phụ trách.');
            }
            const assignmentTargetsOpenDrawer = projectWorkflowState.drawer.open
                && projectWorkflowState.drawer.projectId === String(projectId)
                && projectWorkflowState.drawer.stepId === Number(stepId)
                && projectWorkflowState.drawer.itemIndex === itemIndex;
            if (assignmentTargetsOpenDrawer && projectWorkflowState.drawer.busy) {
                throw new Error('Đầu việc đang được cập nhật. Vui lòng chờ thao tác hiện tại hoàn tất.');
            }
            if (assignmentTargetsOpenDrawer && projectWorkflowState.drawer.draftDirty
                && !window.confirm('Bạn có thay đổi chưa lưu. Giao lại đầu việc và bỏ các thay đổi này?')) {
                return { ok: false, reason: 'cancelled', message: 'Người dùng đã hủy phân công.' };
            }
            const payload = {
                projectId: String(target.project.id),
                stepId: target.stepId,
                itemKey: getProjectWorkItemScopedKey(
                    target.item.key,
                    getStepActiveIteration(target.project, target.stepId)
                ),
                title: target.item.text,
                assigneeUids,
                assigneeNames,
                assigneeUid: assigneeUids[0] || '',
                assigneeName: assigneeNames[0] || ''
            };
            if (target.record.legacyAssigneeLabel) payload.legacyAssigneeLabel = target.record.legacyAssigneeLabel;
            if (target.record.isLegacyFallback) payload.legacyComment = target.record.legacyComment || '';
            if (!target.record.isLegacyFallback && Number.isInteger(target.record.stateRevision)) {
                payload.expectedStateRevision = target.record.stateRevision;
            }
            payloads.push(payload);
            targets.push({ target, payload, assignmentTargetsOpenDrawer });
        }

        if (!payloads.length) {
            closeProjectWorkItemAssigneeDialog();
            showProjectWorkflowToast(
                skippedLinkedCount
                    ? 'Đầu việc liên kết được đồng bộ tự động; không cần phân công riêng.'
                    : 'Phân công không có thay đổi.',
                'info'
            );
            return { ok: true, skipped: true, skippedLinkedCount };
        }
        if (payloads.length > 80) {
            throw new Error('Mỗi lần chỉ được lưu tối đa 80 đầu việc để bảo đảm transaction không vượt giới hạn dữ liệu.');
        }

        if (targets.some(entry => entry.assignmentTargetsOpenDrawer)) {
            setProjectWorkItemAssignmentBusy(true);
            ownsDrawerLock = true;
        }
        const result = await window.dLegalCloudStore.assignWorkItems(payloads);
        const resultItems = Array.isArray(result?.items) ? result.items : [];
        const resultById = new Map(resultItems.map(item => [String(item.workItemId || ''), item]));
        targets.forEach(({ target, payload }) => {
            const targetId = String(target.record.id || getProjectWorkItemId(target.project.id, target.stepId, payload.itemKey));
            const saved = resultById.get(targetId);
            if (!saved) throw new Error('Dịch vụ phân công trả về dữ liệu không đầy đủ.');
            const record = {
                ...target.record,
                itemKey: payload.itemKey,
                assigneeUid: payload.assigneeUid,
                assigneeName: payload.assigneeName,
                assignees: Object.fromEntries(payload.assigneeUids.map((uid, index) => [uid, payload.assigneeNames[index]])),
                assigneeUids: [...payload.assigneeUids],
                assigneeNames: [...payload.assigneeNames],
                stateRevision: Number.isInteger(saved.stateRevision) ? saved.stateRevision : target.record.stateRevision,
                isLegacyFallback: false
            };
            getProjectWorkItemMap(target.project.id).set(record.id, record);
        });
        if (projectWorkflowState.drawer.draftDirty && targets.some(entry => entry.assignmentTargetsOpenDrawer)) {
            projectWorkflowState.drawer.draftDirty = false;
        }
        if (ownsDrawerLock) {
            setProjectWorkItemAssignmentBusy(false);
            ownsDrawerLock = false;
        }
        showProjectWorkflowToast(
            skippedLinkedCount
                ? `Đã lưu phân công cho ${payloads.length} đầu việc; ${skippedLinkedCount} đầu việc liên kết được đồng bộ tự động.`
                : `Đã lưu phân công cho ${payloads.length} đầu việc.`,
            'success'
        );
        closeProjectWorkItemAssigneeDialog();
        refreshProjectWorkflowView(String(projectId));
        return { ok: true, items: resultItems, skippedLinkedCount };
    } catch (error) {
        if (ownsDrawerLock) {
            setProjectWorkItemAssignmentBusy(false);
            ownsDrawerLock = false;
        }
        await refreshProjectAssignmentAccessAfterError(error);
        showProjectWorkflowToast(error?.message || 'Không thể lưu phân công.', 'error');
        return { ok: false, reason: 'write-error', error, message: error?.message || 'Không thể lưu phân công.' };
    } finally {
        if (saveButton?.isConnected) {
            saveButton.disabled = saveWasDisabled;
            saveButton.removeAttribute?.('aria-busy');
            if (saveLabel !== undefined) saveButton.textContent = saveLabel;
        }
        if (cancelButton?.isConnected) cancelButton.disabled = cancelWasDisabled;
        pickerElement?.removeAttribute?.('aria-busy');
    }
}

function applyProjectWorkItemReopenReasonTemplate(button) {
    const textarea = button?.closest?.('form')?.elements?.reason;
    const template = String(button?.dataset?.reasonTemplate || '').trim();
    if (!textarea || !template) return;
    textarea.value = template;
    const createFormEvent = type => typeof window.Event === 'function'
        ? new window.Event(type, { bubbles: true })
        : { type };
    textarea.dispatchEvent?.(createFormEvent('input'));
    textarea.dispatchEvent?.(createFormEvent('change'));
    textarea.focus?.();
}

function finalizeProjectWorkItemCheckInSuccess(target) {
    return window.DLegalProjectWorkItemCheckInUi?.finalizeCheckInSuccess?.({
        target,
        state: projectWorkflowState,
        closeDrawer: closeProjectWorkItemDrawer,
        refreshView: refreshProjectWorkflowView
    });
}

function addProjectWorkItemCheckInSharePointLink(button) {
    const group = button?.closest?.('.pwi-checkin-sharepoint-group');
    const list = group?.querySelector?.('.pwi-checkin-sharepoint-list');
    if (!list) return;
    const count = list.querySelectorAll('.pwi-checkin-sharepoint-row').length;
    if (count >= 10) {
        showProjectWorkflowToast('Mỗi revision chỉ được thêm tối đa 10 Link SharePoint.', 'warning');
        return;
    }
    list.insertAdjacentHTML('beforeend', renderProjectWorkItemCheckInSharePointRow(count + 1));
    refreshProjectWorkItemCheckInSharePointRows(list);
    list.querySelector('.pwi-checkin-sharepoint-row:last-child input')?.focus();
}

function removeProjectWorkItemCheckInSharePointLink(button) {
    const row = button?.closest?.('.pwi-checkin-sharepoint-row');
    const list = row?.parentElement;
    if (!row || !list) return;
    if (list.querySelectorAll('.pwi-checkin-sharepoint-row').length === 1) {
        const input = row.querySelector('input');
        if (input) input.value = '';
        input?.focus();
        return;
    }
    row.remove();
    refreshProjectWorkItemCheckInSharePointRows(list);
    list.querySelector('input')?.focus();
}

window.applyProjectWorkItemCheckInNoteTemplate = applyProjectWorkItemCheckInNoteTemplate;
window.applyProjectWorkItemReopenReasonTemplate = applyProjectWorkItemReopenReasonTemplate;
window.addProjectWorkItemCheckInSharePointLink = addProjectWorkItemCheckInSharePointLink;
window.removeProjectWorkItemCheckInSharePointLink = removeProjectWorkItemCheckInSharePointLink;

function renderProjectWorkItemActionForms(target, record) {
    if (isProjectWorkItemInherited(target.item) || record.status === PROJECT_WORK_ITEM_STATUS.NOT_APPLICABLE) return '';
    if (!hasProjectWorkItemAssignees(record)) {
        return canManageProjectWorkItems()
            ? `<div class="pwi-inline-notice pwi-inline-notice--warning"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.cannotUpdate', 'Chưa thể cập nhật'))}</strong><span>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.assignBeforeUpdate', 'Hãy giao đầu việc cho ít nhất một thành viên trước khi check-in hoặc tải hồ sơ.'))}</span></div>`
            : `<div class="pwi-inline-notice"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.unassigned', 'Chưa phân công'))}</strong><span>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.assignerMustChoose', 'Người có quyền giao việc cần chọn người phụ trách trước khi đầu việc được cập nhật.'))}</span></div>`;
    }
    if (!canUpdateProjectWorkItem(record, target.item)) {
        return `<div class="pwi-inline-notice"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.viewOnly', 'Quyền chỉ xem'))}</strong><span>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.viewOnlyDescription', 'Chỉ những người được giao hoặc người quản trị mới có thể cập nhật đầu việc này.'))}</span></div>`;
    }

    const revisionCycle = getProjectWorkItemRevisionCycle(record);
    const delegatedCheckIn = isProjectWorkItemDelegatedCheckIn(record);
    const revisionLabel = `R${revisionCycle.revisionNo || getProjectWorkItemLatestRevisionNo(record) + 1}`;
    const checkInLabel = getProjectWorkItemCheckInLabel(revisionLabel);
    const canCheckIn = ![PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record.status);
    const canReopen = [PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record.status);
    const canQuickComplete = [PROJECT_WORK_ITEM_STATUS.NOT_STARTED, PROJECT_WORK_ITEM_STATUS.IN_PROGRESS].includes(record.status)
        && !String(record.reopenReason || '').trim();
    const requiresFullCheckIn = record.status === PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED
        || (record.status === PROJECT_WORK_ITEM_STATUS.IN_PROGRESS && Boolean(String(record.reopenReason || '').trim()));
    const quickConfirmId = `pwiQuickConfirm_${String(record.id || 'workItem').replace(/[^A-Za-z0-9_-]/g, '_')}`;
    const quickDescriptionId = `${quickConfirmId}_description`;
    const openQuickCheckIn = projectWorkflowState.drawer.open === true
        && projectWorkflowState.drawer.openQuickCheckIn === true;
    const canRecordResult = canPromptProjectWorkItemResult(record, target.item);
    const noteTemplates = [
        projectWorkflowText('projectWorkflow.checkin.noteTemplateCompleted', 'Đã hoàn thiện nội dung theo yêu cầu.'),
        projectWorkflowText('projectWorkflow.checkin.noteTemplateSupplemented', 'Đã bổ sung hồ sơ, tài liệu còn thiếu.'),
        projectWorkflowText('projectWorkflow.checkin.noteTemplateFeedback', 'Đã cập nhật theo ý kiến phản hồi.'),
        projectWorkflowText('projectWorkflow.checkin.noteTemplateSubmitted', 'Đã gửi hồ sơ và đang chờ kết quả.')
    ];
    const reopenReasonTemplates = window.DLegalProjectWorkItemCheckInUi?.getReopenReasonTemplates?.(projectWorkflowText) || [];
    return `
        ${delegatedCheckIn ? renderProjectWorkItemDelegatedCheckInNotice() : ''}
        ${canCheckIn ? `<details class="pwi-current-revision pwi-current-revision--${escapeHtml(revisionCycle.tone)}" open>
            <summary class="pwi-current-revision-main">
                <div class="pwi-current-revision-heading">
                    <span class="pwi-current-revision-kicker">${escapeHtml(projectWorkflowText('projectWorkflow.checkin.currentRevision', 'Revision hiện hành'))}</span>
                    <h3>${escapeHtml(revisionCycle.label)}</h3>
                    ${requiresFullCheckIn ? `<p>${escapeHtml(projectWorkflowText('projectWorkflow.drawer.revisionIntroRequired', 'Revision này phát sinh từ yêu cầu chỉnh sửa; cần ghi rõ nội dung cập nhật khi check-in.'))}</p>` : ''}
                </div>
                <span class="pwi-current-revision-toggle" aria-hidden="true"><i class="fa-solid fa-chevron-down" aria-hidden="true"></i></span>
            </summary>
            ${canQuickComplete ? `<div id="${escapeHtml(quickConfirmId)}" class="pwi-quick-confirm" role="status" aria-live="polite" ${openQuickCheckIn ? '' : 'hidden'}>
                <p id="${escapeHtml(quickDescriptionId)}"><strong>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.quickNoChanges', 'Không có nội dung hoặc file thay đổi?'))}</strong><span>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.quickNoChangesDescription', `Hệ thống vẫn tạo ${revisionLabel} và ghi đầy đủ người thực hiện, thời gian trong audit log.`, { revision: revisionLabel }))}</span></p>
                <div>
                    <button type="button" class="pwi-button pwi-button--ghost" onclick="toggleProjectWorkItemQuickCheckIn(this)">${escapeHtml(projectWorkflowText('projectWorkflow.cancel', 'Hủy'))}</button>
                    <button type="button" class="pwi-button pwi-button--primary" data-pwi-quick-confirm aria-describedby="${escapeHtml(quickDescriptionId)}" onclick="confirmProjectWorkItemQuickCheckIn(this)"><i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('workflow.confirmCheckIn', `Xác nhận check-in ${revisionLabel}`, { revision: revisionLabel }))}</button>
                </div>
            </div>` : ''}
            <div class="pwi-revision-form">
                    <form class="pwi-form" onsubmit="submitProjectWorkItemCheckIn(event)">
                        <label class="pwi-field"><span>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.updateDetails', 'Nội dung cập nhật'))} <em>*</em></span><textarea name="note" required maxlength="2000" rows="3" placeholder="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.notePlaceholder', `Mô tả nội dung đã cập nhật trong ${revisionLabel}`, { revision: revisionLabel }))}"></textarea></label>
                        <div class="pwi-checkin-note-templates" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.quickNoteTemplates', 'Câu mẫu nội dung cập nhật'))}">
                            <div>${noteTemplates.map(template => `<button type="button" class="pwi-checkin-note-template" data-note-template="${escapeHtml(template)}" onclick="applyProjectWorkItemCheckInNoteTemplate(this)"><span>${escapeHtml(template)}</span></button>`).join('')}</div>
                        </div>
                        <div class="pwi-field pwi-checkin-sharepoint-group" role="group" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.sharePointLinks', 'Liên kết SharePoint'))}">
                            <span class="pwi-checkin-sharepoint-title">${escapeHtml(projectWorkflowText('projectWorkflow.checkin.sharePointLinks', 'Liên kết SharePoint'))}</span>
                            <div class="pwi-checkin-sharepoint-list">
                                ${renderProjectWorkItemCheckInSharePointRow(1)}
                            </div>
                        </div>
                        <p class="pwi-checkin-file-limits"><span><strong>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.sharePointRecommendation', 'Khuyến cáo: Ưu tiên dùng Link SharePoint, đặc biệt với hồ sơ lớn hoặc nhiều tài liệu.'))}</strong> ${escapeHtml(projectWorkflowText('projectWorkflow.checkin.fileLimits', 'Tải lên tối đa 10 tệp, 50 MB/tệp.'))}</span></p>
                        <div class="pwi-checkin-controls-row">
                            <label class="pwi-field pwi-checkin-date-field">
                                <span>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.actualCompletionDate', 'Ngày hoàn thành thực tế'))}</span>
                                <div class="pwi-checkin-date-picker">
                                    <input name="actualCompletionDateDisplay" type="text" inputmode="numeric" class="pwi-checkin-date-input" placeholder="dd/mm/yyyy" autocomplete="off" value="${escapeHtml(formatVietnamDate(getLocalToday()))}" onchange="syncProjectWorkItemCompletionDate(this)">
                                    <input name="actualCompletionDate" type="date" class="pwi-checkin-date-native-picker" value="${formatDateInputValue(getLocalToday())}" tabindex="-1" aria-hidden="true" onchange="syncProjectWorkItemCompletionDate(this)">
                                    <button type="button" class="pwi-checkin-date-picker-btn" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.checkin.chooseActualCompletionDate', 'Chọn ngày hoàn thành thực tế'))}" onclick="openProjectWorkItemCompletionDatePicker(this)"><i class="fa-regular fa-calendar" aria-hidden="true"></i></button>
                                </div>
                            </label>
                            <label class="pwi-field pwi-checkin-file-field">
                                <span>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.completionFile', 'File hoàn thành (nếu có)'))}</span>
                                <span class="tracker-file-input-control">
                                    <input name="files" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.dwg,.dxf,.zip" onchange="syncProjectImageFileInputLabel(this)">
                                    <span class="tracker-file-input-surface" aria-hidden="true">
                                        <span class="tracker-file-input-button">${escapeHtml(projectWorkflowText('file.choose', 'Chọn tệp'))}</span>
                                        <span class="tracker-file-input-name">${escapeHtml(projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'))}</span>
                                    </span>
                                </span>
                            </label>
                            <button type="submit" class="pwi-button pwi-button--primary pwi-checkin-submit">
                                <i class="fa-solid fa-cloud-arrow-up" aria-hidden="true"></i> ${escapeHtml(checkInLabel)}
                            </button>
                        </div>
                    </form>
            </div>
        </details>` : ''}
        ${canRecordResult ? `<div class="pwi-result-next-step">
            <span><strong>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.resultCheckedIn', 'Revision đã check-in'))}</strong><small>${escapeHtml(projectWorkflowText('projectWorkflow.checkin.resultCheckedInDescription', 'Gắn kết quả hiện hành để xác nhận đầu việc hoàn thành.'))}</small></span>
            <button type="button" class="pwi-button pwi-button--primary" onclick="openProjectWorkItemResultCapture(${getInlineJavaScriptLiteral(target.project.id)}, ${target.stepId}, ${target.itemIndex})"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.checkin.recordResult', `Ghi nhận kết quả ${revisionLabel}`, { revision: revisionLabel }))}</button>
        </div>` : ''}
        ${canReopen ? `<details class="pwi-disclosure pwi-disclosure--form pwi-reopen-disclosure"><summary><span><small>${escapeHtml(projectWorkflowText('projectWorkflow.reopen.feedback', 'Phản hồi chỉnh sửa'))}</small><strong>${escapeHtml(projectWorkflowText('projectWorkflow.reopen.title', 'Mở lại đầu việc'))}</strong></span><span class="pwi-disclosure-count">${escapeHtml(projectWorkflowText('projectWorkflow.reopen.nextRevision', 'Tạo revision tiếp theo'))} <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></span></summary><div class="pwi-disclosure-body">
            <form class="pwi-form" onsubmit="submitProjectWorkItemReopen(event)">
                <label class="pwi-field"><span>${escapeHtml(projectWorkflowText('projectWorkflow.reopen.reason', 'Lý do yêu cầu sửa'))} <em>*</em></span><textarea name="reason" required maxlength="2000" rows="3" placeholder="${escapeHtml(projectWorkflowText('projectWorkflow.reopen.placeholder', 'Ví dụ: Cơ quan chuyên môn yêu cầu cập nhật bản vẽ...'))}"></textarea></label>
                <div class="pwi-reopen-reason-templates" aria-label="${escapeHtml(projectWorkflowText('projectWorkflow.reopen.reasonTemplates', 'Lý do mẫu'))}">
                    <div>${reopenReasonTemplates.map(template => `<button type="button" class="pwi-reopen-reason-template" data-reason-template="${escapeHtml(template)}" onclick="applyProjectWorkItemReopenReasonTemplate(this)"><span>${escapeHtml(template)}</span></button>`).join('')}</div>
                </div>
                <button type="submit" class="pwi-button pwi-button--warning"><i class="fa-solid fa-rotate" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.reopen.request', 'Yêu cầu chỉnh sửa'))}</button>
            </form></div></details>` : ''}
    `;
}

function formatProjectWorkItemFileSize(size) {
    const bytes = Number(size || 0);
    if (!Number.isFinite(bytes) || bytes <= 0) return '';
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(bytes < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

function renderProjectWorkItemFiles(files, context = {}) {
    if (!Array.isArray(files) || !files.length) return '<span class="pwi-no-files">Không có file đính kèm</span>';
    return `<ul class="pwi-file-list">${files.map(file => `
        <li><span class="pwi-file-icon" aria-hidden="true"><i class="fa-regular fa-file" aria-hidden="true"></i></span><span><strong>${escapeHtml(file.name || 'Tệp đính kèm')}</strong><small>${escapeHtml(formatProjectWorkItemFileSize(file.size))}</small></span>
            <button type="button" class="pwi-icon-button" title="Tải file" aria-label="Tải ${escapeHtml(file.name || 'tệp đính kèm')}" data-work-item-id="${escapeHtml(context.workItemId || '')}" data-record-type="${escapeHtml(context.recordType || '')}" data-record-id="${escapeHtml(context.recordId || '')}" data-file-id="${escapeHtml(file.id || '')}" data-file-name="${escapeHtml(file.name || '')}" onclick="downloadProjectWorkItemFile(this)"><i class="fa-solid fa-download" aria-hidden="true"></i></button></li>
    `).join('')}</ul>`;
}

function normalizeProjectWorkItemSharePointUrl(value) {
    const raw = String(value || '').trim();
    if (!raw) return '';
    if (raw.length > 2048 || /[\u0000-\u001F\u007F]/.test(raw)) {
        throw new Error('Link SharePoint không hợp lệ.');
    }
    let parsed;
    try {
        parsed = new URL(raw);
    } catch {
        throw new Error('Link SharePoint không hợp lệ.');
    }
    const hostname = parsed.hostname.toLowerCase().replace(/\.$/, '');
    if (
        parsed.protocol !== 'https:' ||
        parsed.username ||
        parsed.password ||
        (parsed.port && parsed.port !== '443') ||
        !hostname.endsWith('.sharepoint.com') ||
        hostname === 'sharepoint.com'
    ) {
        throw new Error('Chỉ chấp nhận link HTTPS thuộc SharePoint.');
    }
    return parsed.href;
}

function getProjectWorkItemCheckInSharePointUrls(form) {
    const fields = Array.from(form?.querySelectorAll?.('[name="sharePointUrls"]') || []);
    const rawValues = fields.map(field => String(field?.value || '').trim()).filter(Boolean);
    if (rawValues.length > 10) throw new Error('Mỗi revision chỉ được thêm tối đa 10 Link SharePoint.');
    return [...new Set(rawValues.map(normalizeProjectWorkItemSharePointUrl))];
}

function renderProjectWorkItemSharePointLink(value) {
    let normalizedUrl = '';
    try {
        normalizedUrl = normalizeProjectWorkItemSharePointUrl(value);
    } catch {
        return '';
    }
    if (!normalizedUrl) return '';
    const hostname = new URL(normalizedUrl).hostname;
    return `<a class="pwi-sharepoint-link" href="${escapeHtml(normalizedUrl)}" target="_blank" rel="noopener noreferrer external" referrerpolicy="no-referrer">
        <i class="fa-brands fa-microsoft" aria-hidden="true"></i>
        <span><strong>Mở trên SharePoint</strong><small>${escapeHtml(hostname)}</small></span>
        <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i>
    </a>`;
}

function renderProjectWorkItemRevisionTiming(target, record, revision) {
    const revisionHistoryUi = window.DLegalProjectWorkItemRevisionHistory;
    if (typeof revisionHistoryUi?.renderRevisionCompletionTiming !== 'function') return '';
    const deadlineMeta = getProjectWorkItemDeadlineMeta(target.project, target.stepId, target.item, record, false);
    const deadlineDate = revision.plannedDeadlineDate || deadlineMeta.target?.plannedDeadlineDate || '';
    return revisionHistoryUi.renderRevisionCompletionTiming(
        { ...revision, plannedDeadlineDate: deadlineDate },
        {
            getWorkingDayDelta: (fromDate, toDate) => getWorkingDayDelta(target.project, fromDate, toDate),
            formatDate: value => formatProjectWorkflowDate(value),
            translate: projectWorkflowText,
            escapeHtml
        }
    );
}

function renderProjectWorkItemRevisions(target, record, history) {
    const revisions = history.revisions || [];
    const cards = revisions.length ? `<div class="pwi-card-list">${revisions.map(revision => `
        <article class="pwi-record-card pwi-revision-card" data-pwi-revision-id="${escapeHtml(revision.id || '')}" tabindex="-1">
            <div class="pwi-record-card-heading"><div><span class="pwi-revision-label">R${Number(revision.revisionNo || 0) || '?'}</span><h3>${escapeHtml(revision.mode === 'quick_no_change' ? PROJECT_WORK_ITEM_QUICK_CHECK_IN_NOTE : revision.note || 'Check-in phiên bản')}</h3></div><time>${escapeHtml(formatProjectWorkflowDateTime(revision.checkedInAt || revision.createdAt))}</time></div>
            ${revision.mode === 'quick_no_change' ? '<span class="pwi-status-badge pwi-status-badge--info pwi-quick-revision-badge">Check-in nhanh · Không kèm file</span>' : ''}
            <p class="pwi-record-meta">${escapeHtml(getProjectWorkItemActorLabel(revision))}</p>
            ${renderProjectWorkItemRevisionTiming(target, record, revision)}
            ${(() => {
                const links = Array.isArray(revision.sharePointUrls)
                    ? revision.sharePointUrls
                    : (revision.sharePointUrl ? [revision.sharePointUrl] : []);
                return links.length
                    ? `<div class="pwi-sharepoint-link-list">${links.map(renderProjectWorkItemSharePointLink).join('')}</div>`
                    : '';
            })()}
            ${renderProjectWorkItemFiles(revision.files, {
                workItemId: record.id,
                recordType: 'revision',
                recordId: revision.id
            })}
        </article>
    `).join('')}</div>` : '<div class="pwi-empty"><i class="fa-solid fa-code-branch" aria-hidden="true"></i><p>Đầu việc chưa có revision check-in.</p></div>';
    return `${renderProjectWorkItemActionForms(target, record)}<section class="pwi-section"><div class="pwi-section-heading"><div><span>Lịch sử bất biến</span><h3>Các phiên bản đã check-in</h3></div><small>${revisions.length} revision</small></div>${cards}</section>`;
}

function getProjectWorkItemDocumentPurposeMeta(purpose) {
    const values = {
        input: { label: 'Đầu vào', tone: 'info' },
        final_result: { label: 'Kết quả', tone: 'success' },
        other: { label: 'Khác', tone: 'neutral' }
    };
    return values[purpose] || values.other;
}

function getProjectWorkItemDocumentDirectionMeta(direction) {
    const values = {
        none: { label: 'Không phải công văn', tone: 'muted' },
        incoming: { label: 'Văn bản đến', tone: 'warning' },
        outgoing: { label: 'Văn bản đi', tone: 'info' }
    };
    return values[direction] || values.none;
}

function getProjectWorkItemDocumentClassification(mode, requestedPurpose, requestedDirection) {
    const correspondencePurposes = ['input', 'other'];
    const allowedDirections = ['none', 'incoming', 'outgoing'];
    const normalizedMode = String(mode || '');
    const normalizedPurpose = String(requestedPurpose || 'other');
    const normalizedDirection = String(requestedDirection || 'none');
    const purpose = normalizedMode === 'input'
        ? 'input'
        : normalizedMode === 'result'
            ? 'final_result'
        : normalizedMode === 'correspondence' && correspondencePurposes.includes(normalizedPurpose)
                ? normalizedPurpose
                : '';
    const direction = normalizedMode === 'correspondence'
        ? (['incoming', 'outgoing'].includes(normalizedDirection) ? normalizedDirection : '')
        : normalizedMode === 'result'
            ? 'incoming'
            : normalizedMode === 'input' && allowedDirections.includes(normalizedDirection)
            ? normalizedDirection
            : '';
    return purpose && direction ? { purpose, direction } : null;
}

function getProjectOrganizationsForPicker() {
    const directory = window.dLegalOrganizationDirectory;
    if (!directory || typeof directory.getOrganizations !== 'function') return [];
    try {
        return (directory.getOrganizations({ includeArchived: false }) || [])
            .filter(organization => organization?.id)
            .map(organization => ({
                id: String(organization.id),
                name: String(organization.name || organization.organizationName || organization.legalName || organization.shortName || 'Tổ chức'),
                type: getProjectWorkItemOrganizationTypeLabel(organization.type || organization.category)
            }))
            .sort((left, right) => left.name.localeCompare(right.name, 'vi'));
    } catch (error) {
        console.warn('Không thể đọc danh bạ tổ chức cho đầu việc.', error);
        return [];
    }
}

function getProjectWorkItemOrganizationTypeLabel(type) {
    const labels = {
        government: 'Cơ quan chính quyền',
        review_consultant: 'Tư vấn thẩm tra',
        design_consultant: 'Tư vấn thiết kế',
        geological_survey_consultant: 'Khảo sát địa chất',
        environment_irc_erc_consultant: 'Tư vấn môi trường/IRC/ERC',
        pccc_consultant: 'Tư vấn PCCC'
    };
    const normalizedType = String(type || '').trim();
    return labels[normalizedType] || normalizedType;
}

function refreshProjectWorkItemOrganizationPickers(organizationRows) {
    const organizations = (Array.isArray(organizationRows) ? organizationRows : getProjectOrganizationsForPicker())
        .filter(organization => organization?.id && organization.status !== 'archived' && organization.archived !== true)
        .map(organization => ({
            id: String(organization.id),
            name: String(organization.name || organization.organizationName || organization.legalName || organization.shortName || 'Tổ chức'),
            type: getProjectWorkItemOrganizationTypeLabel(organization.type || organization.category)
        }))
        .sort((left, right) => left.name.localeCompare(right.name, 'vi'));
    document.querySelectorAll('#projectWorkItemDrawer select[name="counterpartyOrganizationId"]').forEach(select => {
        const currentValue = String(select.value || '');
        const freeName = String(select.form?.elements?.counterpartyName?.value || '').trim();
        const placeholder = document.createElement('option');
        placeholder.value = '';
        placeholder.textContent = 'Chọn từ danh bạ';
        const options = organizations.map(organization => {
            const option = document.createElement('option');
            option.value = organization.id;
            option.dataset.orgName = organization.name;
            option.textContent = `${organization.name}${organization.type ? ` · ${organization.type}` : ''}`;
            return option;
        });
        select.replaceChildren(placeholder, ...options);
        const matchedValue = organizations.some(organization => organization.id === currentValue)
            ? currentValue
            : organizations.find(organization => freeName && organization.name.localeCompare(freeName, 'vi', { sensitivity: 'base' }) === 0)?.id || '';
        select.value = matchedValue;
    });
}

function getProjectWorkItemCurrentRevision(record, history) {
    const latestRevisionId = String(record?.latestRevisionId || '').trim();
    const latestRevisionNo = Number(record?.latestRevision || 0);
    if (!latestRevisionId || !Number.isInteger(latestRevisionNo) || latestRevisionNo < 1) return null;
    return (history?.revisions || []).find(revision => (
        String(revision?.id || '') === latestRevisionId &&
        Number(revision?.revisionNo || 0) === latestRevisionNo
    )) || null;
}

function getProjectWorkItemResultUploadEligibility(record, history) {
    if (!String(record?.latestRevisionId || '').trim() || Number(record?.latestRevision || 0) < 1) {
        return { eligible: false, reason: 'missing_revision', revision: null };
    }
    const revision = getProjectWorkItemCurrentRevision(record, history);
    if (!revision) return { eligible: false, reason: 'revision_mismatch', revision: null };
    if (getProjectWorkItemCurrentResult(record)) {
        return { eligible: false, reason: 'already_confirmed', revision };
    }
    if (![PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record?.status)) {
        return { eligible: false, reason: 'not_checked_in', revision };
    }
    return { eligible: true, reason: '', revision };
}

function renderProjectWorkItemOrganizationOptions(organizations) {
    return organizations.map(organization => `<option value="${escapeHtml(organization.id)}" data-org-name="${escapeHtml(organization.name)}">${escapeHtml(organization.name)}${organization.type ? ` · ${escapeHtml(organization.type)}` : ''}</option>`).join('');
}

function renderProjectWorkItemCounterpartyField(organizationOptions, mode) {
    const labelId = `pwiCounterpartyLabel_${String(mode || 'document').replace(/[^A-Za-z0-9_-]/g, '_')}`;
    return `<div class="pwi-field" role="group" aria-labelledby="${labelId}"><span id="${labelId}">Cơ quan/đối tác</span><span class="pwi-input-with-action">
        <select name="counterpartyOrganizationId" onchange="syncProjectWorkItemCounterparty(this)" aria-labelledby="${labelId}">
            <option value="">Chọn từ danh bạ</option>${organizationOptions}
        </select>
        <button type="button" class="pwi-icon-button" onclick="openProjectWorkItemOrganizationCreate(this.form)" title="Thêm mới vào danh bạ" aria-label="Thêm mới cơ quan hoặc đối tác vào danh bạ"><i class="fa-solid fa-plus" aria-hidden="true"></i></button>
    </span></div>`;
}

function renderProjectWorkItemDocumentForm(target, record, history, mode) {
    if (!canUpdateProjectWorkItem(record, target.item)) return '';
    const defaults = mode === 'input'
        ? { purpose: 'input', direction: 'none' }
        : { purpose: 'other', direction: 'incoming' };
    const organizations = getProjectOrganizationsForPicker();
    const organizationOptions = renderProjectWorkItemOrganizationOptions(organizations);
    const counterpartyField = renderProjectWorkItemCounterpartyField(organizationOptions, mode);
    const revisions = history.revisions || [];
    const documents = history.documents || [];

    if (mode === 'result') {
        const eligibility = getProjectWorkItemResultUploadEligibility(record, history);
        if (!eligibility.eligible) return '';
        const revisionId = String(eligibility.revision.id);
        const revisionLabel = `R${Number(eligibility.revision.revisionNo)}`;
        return `
            <form class="pwi-form pwi-result-form" onsubmit="submitProjectWorkItemDocument(event)">
                <input type="hidden" name="purpose" value="final_result">
                <input type="hidden" name="direction" value="incoming">
                <input type="hidden" name="relatedRevisionId" value="${escapeHtml(revisionId)}">
                <div class="pwi-result-revision-context" role="status">
                    <i class="fa-solid fa-link" aria-hidden="true"></i>
                    <span><strong>${escapeHtml(projectWorkflowText('projectWorkflow.document.confirmResultForRevision', `Kết quả sẽ xác nhận ${revisionLabel}`, { revision: revisionLabel }))}</strong><small>${escapeHtml(projectWorkflowText('projectWorkflow.document.confirmResultDescription', 'Chỉ liên kết với revision hiện hành đã check-in.'))}</small></span>
                </div>
                <div class="pwi-form-grid">
                    <label class="pwi-field pwi-field--wide"><span>Tiêu đề / trích yếu kết quả <em>*</em></span><input name="subject" required maxlength="300" placeholder="Ví dụ: Quyết định phê duyệt Quy hoạch 1/500"></label>
                    <label class="pwi-field pwi-field--wide">
                        <span>File kết quả</span>
                        <span class="tracker-file-input-control">
                            <input name="files" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.dwg,.dxf,.zip" onchange="syncProjectImageFileInputLabel(this)">
                            <span class="tracker-file-input-surface" aria-hidden="true">
                                <span class="tracker-file-input-button">${escapeHtml(projectWorkflowText('file.chooseMultiple', 'Chọn các tệp'))}</span>
                                <span class="tracker-file-input-name">${escapeHtml(projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'))}</span>
                            </span>
                        </span>
                        <small>Chọn file, nhập Link SharePoint bên dưới hoặc dùng cả hai. Tối đa 10 file, 50 MB mỗi file.</small>
                    </label>
                    <label class="pwi-field pwi-field--wide"><span>Link SharePoint</span><input name="sharePointUrl" type="url" inputmode="url" maxlength="2048" autocomplete="url" placeholder="https://ten-cong-ty.sharepoint.com/…"><small>Chỉ chấp nhận link HTTPS thuộc SharePoint.</small></label>
                </div>
                <details class="pwi-result-optional">
                    <summary><span>Thông tin văn bản</span><small>Không bắt buộc</small></summary>
                    <div class="pwi-form-grid">
                        <label class="pwi-field"><span>Số, ký hiệu</span><input name="number" maxlength="120" placeholder="Ví dụ: 123/QĐ-UBND"></label>
                        ${counterpartyField}
                        <label class="pwi-field"><span>Ngày nhận</span><input name="receivedDate" type="date"></label>
                        <label class="pwi-field"><span>Ngày ban hành</span><input name="issueDate" type="date"></label>
                        <label class="pwi-field pwi-field--wide"><span>Phản hồi văn bản</span><select name="repliesToDocumentId"><option value="">Không liên kết</option>${documents.filter(documentItem => documentItem.direction !== 'none').map(documentItem => `<option value="${escapeHtml(documentItem.id || '')}">${escapeHtml(documentItem.number || documentItem.subject || 'Văn bản')}</option>`).join('')}</select></label>
                        <label class="pwi-field pwi-field--wide"><span>Ghi chú</span><textarea name="note" maxlength="2000" rows="3" placeholder="Thông tin theo dõi nội bộ"></textarea></label>
                    </div>
                </details>
                <button type="submit" class="pwi-button pwi-button--primary"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.document.confirmResult', `Xác nhận kết quả ${revisionLabel}`, { revision: revisionLabel }))}</button>
            </form>
        `;
    }

    const purposeField = mode === 'correspondence'
        ? `<label class="pwi-field pwi-field--wide"><span>Mục đích hồ sơ <em>*</em></span><select name="purpose" required>
                <option value="other" selected>Khác</option>
                <option value="input">Đầu vào</option>
            </select></label>`
        : `<input type="hidden" name="purpose" value="${defaults.purpose}">`;
    const directionField = `<label class="pwi-field"><span>Loại luân chuyển <em>*</em></span><select name="direction" required onchange="updateProjectWorkItemDocumentDirection(this.form)">
        ${mode === 'correspondence' ? '' : '<option value="none" selected>Không phải công văn</option>'}
        <option value="incoming" ${mode === 'correspondence' ? 'selected' : ''}>Văn bản đến</option>
        <option value="outgoing">Văn bản đi</option>
    </select></label>`;
    const canReopen = [PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record.status);

    return `
        <form class="pwi-form" onsubmit="submitProjectWorkItemDocument(event)">
            <div class="pwi-form-grid">
                    ${purposeField}
                    ${directionField}
                    <label class="pwi-field"><span>Tiêu đề / trích yếu <em>*</em></span><input name="subject" required maxlength="300" placeholder="Ví dụ: Ý kiến góp ý hồ sơ Quy hoạch 1/500"></label>
                    <label class="pwi-field"><span>Số, ký hiệu văn bản</span><input name="number" maxlength="120" placeholder="Ví dụ: 123/CV-SXD"></label>
                    ${counterpartyField}
                    <label class="pwi-field"><span>Ngày nhận</span><input name="receivedDate" type="date"></label>
                    <label class="pwi-field"><span>Ngày ban hành</span><input name="issueDate" type="date"></label>
                    <label class="pwi-field"><span>Phản hồi văn bản</span><select name="repliesToDocumentId"><option value="">Không liên kết</option>${documents.filter(documentItem => documentItem.direction !== 'none').map(documentItem => `<option value="${escapeHtml(documentItem.id || '')}">${escapeHtml(documentItem.number || documentItem.subject || 'Văn bản')}</option>`).join('')}</select></label>
                    <label class="pwi-field"><span>Liên quan revision</span><select name="relatedRevisionId"><option value="">Không liên kết</option>${revisions.map(revision => `<option value="${escapeHtml(revision.id || '')}">R${Number(revision.revisionNo || 0) || '?'}</option>`).join('')}</select></label>
                    <label class="pwi-field pwi-field--wide"><span>Ghi chú</span><textarea name="note" maxlength="2000" rows="3" placeholder="Thông tin theo dõi nội bộ"></textarea></label>
                    <label class="pwi-field pwi-field--wide">
                        <span>File đính kèm</span>
                        <span class="tracker-file-input-control">
                            <input name="files" type="file" multiple accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.txt,.dwg,.dxf,.zip" onchange="syncProjectImageFileInputLabel(this)">
                            <span class="tracker-file-input-surface" aria-hidden="true">
                                <span class="tracker-file-input-button">${escapeHtml(projectWorkflowText('file.chooseMultiple', 'Chọn các tệp'))}</span>
                                <span class="tracker-file-input-name">${escapeHtml(projectWorkflowText('file.noneChosen', 'Chưa chọn tệp'))}</span>
                            </span>
                        </span>
                        <small>Chọn file, nhập Link SharePoint bên dưới hoặc dùng cả hai. Tối đa 10 file, 50 MB mỗi file.</small>
                    </label>
                    <label class="pwi-field pwi-field--wide"><span>Link SharePoint</span><input name="sharePointUrl" type="url" inputmode="url" maxlength="2048" autocomplete="url" placeholder="https://ten-cong-ty.sharepoint.com/…"><small>Chỉ chấp nhận link HTTPS thuộc SharePoint.</small></label>
            </div>
            <label class="pwi-check-option pwi-reopen-option" data-reopen-allowed="true" ${defaults.direction === 'incoming' && canReopen ? '' : 'hidden'}><input type="checkbox" name="reopenForRevision" ${canReopen ? '' : 'disabled'}><span>Văn bản này yêu cầu chỉnh sửa và mở lại đầu việc</span></label>
            <button type="submit" class="pwi-button pwi-button--primary"><i class="fa-solid fa-floppy-disk" aria-hidden="true"></i> Lưu tài liệu</button>
        </form>
    `;
}

function renderProjectWorkItemDocumentCard(documentItem, history, record) {
    const purpose = getProjectWorkItemDocumentPurposeMeta(documentItem.purpose);
    const direction = getProjectWorkItemDocumentDirectionMeta(documentItem.direction);
    const dateOnly = documentItem.receivedDate || documentItem.issueDate;
    const displayDate = dateOnly
        ? formatProjectWorkflowDate(dateOnly)
        : formatProjectWorkflowDateTime(documentItem.createdAt);
    const repliedDocument = (history?.documents || []).find(candidate => (
        String(candidate.id || '') === String(documentItem.repliesToDocumentId || '')
    ));
    const relatedRevision = (history?.revisions || []).find(candidate => (
        String(candidate.id || '') === String(documentItem.relatedRevisionId || '')
    ));
    const repliedDocumentLabel = repliedDocument
        ? [repliedDocument.number, repliedDocument.subject].filter(Boolean).join(' · ')
        : documentItem.repliesToDocumentId;
    const relatedRevisionLabel = relatedRevision
        ? `R${Number(relatedRevision.revisionNo || 0) || '?'}`
        : documentItem.relatedRevisionId;
    const documentId = String(documentItem.id || '');
    const currentResult = getProjectWorkItemCurrentResult(record);
    const isFinalResult = documentItem.purpose === 'final_result';
    const isCurrentResult = isFinalResult
        && currentResult?.documentId === documentId
        && currentResult?.revisionId === String(documentItem.relatedRevisionId || '');
    const resultStateBadge = isFinalResult
        ? isCurrentResult
            ? `<span class="pwi-status-badge pwi-status-badge--success">${escapeHtml(projectWorkflowText('projectWorkflow.document.resultCurrent', `Kết quả hiện hành · ${relatedRevisionLabel || 'Revision hiện hành'}`, { revision: relatedRevisionLabel || projectWorkflowText('projectWorkflow.currentRevision', 'Revision hiện hành') }))}</span>`
            : `<span class="pwi-status-badge pwi-status-badge--muted">${escapeHtml(projectWorkflowText('projectWorkflow.document.history', 'Lịch sử'))}</span>`
        : '';
    const sharePointLink = renderProjectWorkItemSharePointLink(documentItem.sharePointUrl);
    const titleId = `pwiDocumentTitle_${(documentId || 'document').replace(/[^A-Za-z0-9_-]/g, '_')}`;
    const isTargeted = String(projectWorkflowState.drawer.focusDocumentId || '') === String(documentItem.id || '');
    return `
        <article class="pwi-record-card pwi-document-card${isTargeted ? ' is-targeted' : ''}" data-pwi-document-id="${escapeHtml(documentItem.id || '')}" aria-labelledby="${escapeHtml(titleId)}" tabindex="-1">
            <div class="pwi-record-card-heading"><div>
                <span class="pwi-document-number">${escapeHtml(documentItem.number || projectWorkflowText('projectWorkflow.document.noNumber', 'Không số'))}</span>
                <h3 id="${escapeHtml(titleId)}">${escapeHtml(documentItem.subject || projectWorkflowText('projectWorkflow.document.fallbackTitle', 'Tài liệu đầu việc'))}</h3>
            </div><time>${escapeHtml(displayDate)}</time></div>
            <div class="pwi-axis-badges"><span class="pwi-status-badge pwi-status-badge--${purpose.tone}">${escapeHtml(purpose.label)}</span><span class="pwi-status-badge pwi-status-badge--${direction.tone}">${escapeHtml(direction.label)}</span>${resultStateBadge}</div>
            ${documentItem.counterpartyName ? `<p class="pwi-record-meta"><i class="fa-regular fa-building" aria-hidden="true"></i> ${escapeHtml(documentItem.counterpartyName)}</p>` : ''}
            ${documentItem.repliesToDocumentId ? `<p class="pwi-record-meta"><i class="fa-solid fa-reply" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.document.replyTo', `Phản hồi: ${repliedDocumentLabel || 'Văn bản đã liên kết'}`, { document: repliedDocumentLabel || projectWorkflowText('projectWorkflow.document.linkedCorrespondence', 'Văn bản đã liên kết') }))}</p>` : ''}
            ${documentItem.relatedRevisionId ? `<p class="pwi-record-meta"><i class="fa-solid fa-code-branch" aria-hidden="true"></i> ${escapeHtml(projectWorkflowText('projectWorkflow.document.relatedTo', `Liên quan: ${relatedRevisionLabel || 'Revision đã liên kết'}`, { revision: relatedRevisionLabel || projectWorkflowText('projectWorkflow.document.linkedRevision', 'Revision đã liên kết') }))}</p>` : ''}
            ${documentItem.note ? `<p class="pwi-record-note">${escapeHtml(documentItem.note)}</p>` : ''}
            ${sharePointLink}
            ${Array.isArray(documentItem.files) && documentItem.files.length ? renderProjectWorkItemFiles(documentItem.files, {
                workItemId: record.id,
                recordType: 'document',
                recordId: documentItem.id
            }) : (sharePointLink ? '' : '<span class="pwi-no-files">Không có file hoặc Link SharePoint</span>')}
        </article>
    `;
}

function renderProjectWorkItemDocuments(target, record, history, mode) {
    const documents = history.documents || [];
    const filtered = documents.filter(documentItem => {
        if (mode === 'input') return documentItem.purpose === 'input';
        if (mode === 'result') return documentItem.purpose === 'final_result';
        return documentItem.direction === 'incoming' || documentItem.direction === 'outgoing';
    });
    const heading = mode === 'input' ? 'Hồ sơ đầu vào' : mode === 'result' ? 'Kết quả cuối cùng' : 'Văn bản đến và đi';
    const empty = mode === 'input' ? 'Chưa có hồ sơ đầu vào.' : mode === 'result' ? 'Chưa có kết quả cuối cùng.' : 'Chưa có văn bản đến hoặc đi.';
    const form = renderProjectWorkItemDocumentForm(target, record, history, mode);
    const compactEmpty = mode === 'result' && Boolean(form);
    const list = filtered.length
        ? `<div class="pwi-card-list">${filtered.map(documentItem => renderProjectWorkItemDocumentCard(documentItem, history, record)).join('')}</div>`
        : `<div class="pwi-empty${compactEmpty ? ' pwi-empty--compact' : ''}"><i class="fa-regular fa-folder-open" aria-hidden="true"></i><p>${escapeHtml(empty)}</p></div>`;
    const resultEligibility = mode === 'result'
        ? getProjectWorkItemResultUploadEligibility(record, history)
        : null;
    const resultRevisionLabel = resultEligibility?.revision
        ? ` R${Number(resultEligibility.revision.revisionNo)}`
        : '';
    const formTitle = mode === 'input'
        ? projectWorkflowText('projectWorkflow.document.addInput', 'Thêm hồ sơ đầu vào')
        : mode === 'result'
            ? projectWorkflowText('projectWorkflow.document.formResult', `Ghi nhận kết quả${resultRevisionLabel}`, { revision: resultRevisionLabel })
            : projectWorkflowText('projectWorkflow.document.recordCorrespondence', 'Ghi nhận văn bản đến/đi');
    const documentSwitch = ['input', 'result'].includes(mode) ? `
        <div class="pwi-document-switch" role="group" aria-label="Loại hồ sơ">
            <button type="button" class="pwi-document-switch-button ${mode === 'input' ? 'is-active' : ''}" data-document-view="input" aria-pressed="${mode === 'input'}" onclick="setProjectWorkItemDocumentView('input')"><i class="fa-solid fa-inbox" aria-hidden="true"></i> Đầu vào</button>
            <button type="button" class="pwi-document-switch-button ${mode === 'result' ? 'is-active' : ''}" data-document-view="result" aria-pressed="${mode === 'result'}" onclick="setProjectWorkItemDocumentView('result')"><i class="fa-solid fa-circle-check" aria-hidden="true"></i> Kết quả</button>
        </div>
    ` : '';
    const hasUnlinkedLegacyResult = mode === 'result' && documents.some(documentItem => (
        documentItem?.purpose === 'final_result' && !String(documentItem.relatedRevisionId || '').trim()
    ));
    const prerequisiteMessages = {
        missing_revision: ['Chưa có revision', 'Hãy check-in phiên bản trước khi tải kết quả.'],
        revision_mismatch: ['Chưa xác minh được revision', 'Revision hiện hành không khớp lịch sử. Hãy tải lại đầu việc trước khi tiếp tục.'],
        not_checked_in: ['Revision chưa check-in', 'Hoàn tất check-in revision hiện hành rồi quay lại mục Kết quả.'],
        already_confirmed: ['Kết quả đã xác nhận', 'Revision hiện hành đã có kết quả. Đầu việc được đánh giá hoàn thành.', 'success']
    };
    const prerequisiteMessage = resultEligibility && !resultEligibility.eligible
        ? prerequisiteMessages[resultEligibility.reason]
        : null;
    const resultPrerequisite = mode === 'result' && canUpdateProjectWorkItem(record, target.item)
        ? [
            prerequisiteMessage
                ? `<div class="pwi-inline-notice pwi-inline-notice--${escapeHtml(prerequisiteMessage[2] || 'warning')}"><strong>${escapeHtml(prerequisiteMessage[0])}</strong><span>${escapeHtml(prerequisiteMessage[1])}</span></div>`
                : '',
            hasUnlinkedLegacyResult
                ? '<div class="pwi-inline-notice pwi-inline-notice--warning"><strong>Kết quả cũ chưa xác nhận</strong><span>Tài liệu cũ chưa gắn revision nên không được tự động tính hoàn thành. Hãy tải kết quả hiện hành để tạo liên kết có audit.</span></div>'
                : ''
        ].join('')
        : '';
    return `
        ${documentSwitch}
        ${resultPrerequisite}
        ${form ? `<details class="pwi-disclosure pwi-disclosure--form" open>
            <summary>
                <span><small>Cập nhật hồ sơ</small><strong>${escapeHtml(formTitle)}</strong></span>
                <span class="pwi-disclosure-count">Biểu mẫu đang mở <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></span>
            </summary>
            <div class="pwi-disclosure-body">${form}</div>
        </details>` : ''}
        <section class="pwi-section"><div class="pwi-section-heading"><div><span>${escapeHtml(projectWorkflowText('projectWorkflow.document.savedRecords', 'Hồ sơ đã lưu'))}</span><h3>${escapeHtml(heading)}</h3></div><small>${escapeHtml(projectWorkflowText('projectWorkflow.document.itemCount', `${filtered.length} mục`, { count: filtered.length }))}</small></div>${list}</section>
    `;
}

function syncProjectWorkItemCounterparty(selectElement) {
    const form = selectElement?.form;
    const nameInput = form?.elements?.counterpartyName;
    const selected = selectElement?.selectedOptions?.[0];
    if (nameInput && selected?.value) nameInput.value = selected.dataset.orgName || selected.textContent.split(' · ')[0].trim();
}

function openProjectWorkItemOrganizationCreate(form) {
    const openCreate = window.dLegalOrganizationDirectory?.openCreate;
    if (typeof openCreate !== 'function') {
        showProjectWorkflowToast('Danh bạ tổ chức chưa sẵn sàng.', 'warning');
        return;
    }
    const select = form?.elements?.counterpartyOrganizationId;
    const opened = openCreate({
        name: String(form?.elements?.counterpartyName?.value || '').trim(),
        onSaved: organization => {
            const organizationId = String(organization?.id || '').trim();
            if (!select || !organizationId || !select.isConnected) return;
            let option = Array.from(select.options).find(item => item.value === organizationId);
            if (!option) {
                option = document.createElement('option');
                option.value = organizationId;
                option.dataset.orgName = String(organization?.name || 'Tổ chức mới');
                option.textContent = String(organization?.name || 'Tổ chức mới');
                select.appendChild(option);
            }
            select.value = organizationId;
            syncProjectWorkItemCounterparty(select);
            projectWorkflowState.drawer.draftDirty = true;
        }
    });
    if (opened === false) {
        showProjectWorkflowToast('Không thể mở biểu mẫu thêm mới. Danh bạ đang bận hoặc bạn không có quyền cập nhật.', 'warning');
    }
}

function updateProjectWorkItemDocumentDirection(form) {
    const direction = String(form?.elements?.direction?.value || 'none');
    const option = form?.querySelector('.pwi-reopen-option');
    if (!option) return;
    if (option.dataset.reopenAllowed !== 'true') {
        option.hidden = true;
        if (form.elements.reopenForRevision) form.elements.reopenForRevision.checked = false;
        return;
    }
    option.hidden = direction !== 'incoming';
    if (direction !== 'incoming' && form.elements.reopenForRevision) form.elements.reopenForRevision.checked = false;
}

function validateProjectWorkItemFiles(fileList, maximum = 10, maximumTotalBytes = Number.POSITIVE_INFINITY) {
    const files = Array.from(fileList || []);
    if (files.length > maximum) throw new Error(`Mỗi lần cập nhật chỉ được tải tối đa ${maximum} file.`);
    for (const file of files) {
        const extension = String(file.name || '').split('.').pop().toLowerCase();
        if (!file.size || file.size > PROJECT_WORK_ITEM_FILE_RULES.maxBytes) {
            throw new Error(`File “${file.name}” phải có dung lượng lớn hơn 0 và không quá 50 MB.`);
        }
        if (!PROJECT_WORK_ITEM_FILE_RULES.extensions.has(extension)) {
            throw new Error(`File “${file.name}” không thuộc định dạng được hỗ trợ.`);
        }
    }
    const totalBytes = files.reduce((total, file) => total + Number(file.size || 0), 0);
    if (totalBytes > maximumTotalBytes) {
        throw new Error('Tổng dung lượng tệp của mỗi revision không được vượt quá 100 MB.');
    }
    return files;
}

function setProjectWorkItemFormBusy(form, isBusy, label = '') {
    projectWorkflowState.drawer.busy = isBusy;
    Array.from(form?.elements || []).forEach(element => {
        if (isBusy) {
            element.dataset.pwiWasDisabled = element.disabled ? 'true' : 'false';
            element.disabled = true;
        } else {
            element.disabled = element.dataset.pwiWasDisabled === 'true';
            delete element.dataset.pwiWasDisabled;
        }
    });
    const button = form?.querySelector('button[type="submit"]');
    if (!button) return;
    if (isBusy) {
        button.dataset.pwiOriginalHtml = button.innerHTML;
        button.innerHTML = `<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i> ${escapeHtml(label || 'Đang lưu...')}`;
    } else if (button.dataset.pwiOriginalHtml) {
        button.innerHTML = button.dataset.pwiOriginalHtml;
        delete button.dataset.pwiOriginalHtml;
    }
    if (!isBusy && projectWorkflowState.drawer.closeAfterBusy) {
        projectWorkflowState.drawer.closeAfterBusy = false;
        projectWorkflowState.drawer.draftDirty = false;
        closeProjectWorkItemDrawer({ force: true, restoreFocus: false });
    }
}

function announceProjectWorkItemDrawerNotice(type, message) {
    const normalizedType = ['success', 'error', 'warning'].includes(type) ? type : 'info';
    const text = String(message || '');
    projectWorkflowState.drawer.notice = { type: normalizedType, text };
    const holder = document.getElementById('projectWorkItemDrawerState');
    if (!holder) return;
    const notice = document.createElement('div');
    notice.className = `pwi-inline-notice pwi-inline-notice--${normalizedType}`;
    notice.setAttribute('role', normalizedType === 'error' ? 'alert' : 'status');
    notice.textContent = text;
    holder.replaceChildren(notice);
}

function focusProjectWorkItemFormAfterError(form) {
    window.requestAnimationFrame(() => {
        const field = form?.querySelector('textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), button:not([disabled])');
        field?.focus({ preventScroll: false });
    });
}

async function uploadProjectWorkItemFiles(target, recordType, files, preferredRecordId = '') {
    const upload = window.dLegalCloudStore?.uploadWorkItemFile;
    let recordId = String(preferredRecordId || '').trim();
    if (!files.length) return { files: [], recordId };
    if (typeof upload !== 'function') throw new Error('Chức năng tải file đầu việc chưa sẵn sàng.');
    const descriptors = [];
    try {
        for (const file of files) {
            const descriptor = await upload({
                projectId: String(target.project.id),
                workItemId: target.record.id,
                recordType,
                ...(recordId ? { recordId } : {}),
                file
            });
            if (!descriptor?.storagePath) throw new Error(`Không nhận được xác nhận tải file “${file.name}”.`);
            recordId = recordId || String(descriptor.recordId || '');
            descriptors.push(descriptor);
        }
    } catch (error) {
        await discardProjectWorkItemDraftFiles(descriptors);
        throw error;
    }
    return { files: descriptors, recordId };
}

function makeProjectWorkItemDocumentId() {
    const randomPart = window.crypto?.randomUUID?.().replace(/-/g, '')
        || `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
    return `doc_${randomPart}`;
}

async function discardProjectWorkItemDraftFiles(files) {
    const draftFiles = (Array.isArray(files) ? files : []).filter(file => file?.storagePath);
    if (!draftFiles.length) return { ok: true, deletedPaths: [], missingPaths: [], rejected: [] };
    const discard = window.dLegalCloudStore?.discardWorkItemDraftFiles;
    if (typeof discard !== 'function') {
        console.warn('Chức năng dọn file nháp chưa sẵn sàng.', draftFiles.map(file => file.storagePath));
        return { ok: false, deletedPaths: [], missingPaths: [], rejected: draftFiles.map(file => file.storagePath) };
    }
    try {
        return await discard(draftFiles);
    } catch (cleanupError) {
        console.warn('Không thể dọn file nháp đầu việc.', cleanupError);
        return { ok: false, deletedPaths: [], missingPaths: [], rejected: draftFiles.map(file => file.storagePath) };
    }
}

function getExpectedProjectWorkItemStateRevision(record) {
    return !record?.isLegacyFallback && Number.isInteger(record?.stateRevision)
        ? record.stateRevision
        : undefined;
}

function updateCachedProjectWorkItem(target, values) {
    const current = getProjectWorkItemMap(target.project.id).get(target.record.id) || target.record;
    const next = { ...current, ...values, id: target.record.id, isLegacyFallback: false };
    getProjectWorkItemMap(target.project.id).set(next.id, next);
    return next;
}

function toggleProjectWorkItemQuickCheckIn(button) {
    const panel = button?.closest?.('.pwi-current-revision');
    const confirmation = panel?.querySelector('.pwi-quick-confirm');
    const trigger = panel?.querySelector('[aria-expanded]');
    if (!confirmation || projectWorkflowState.drawer.busy) return;
    const willOpen = confirmation.hidden;
    confirmation.hidden = !willOpen;
    if (trigger) {
        trigger.setAttribute('aria-expanded', String(willOpen));
        trigger.hidden = willOpen;
    }
    if (willOpen) confirmation.querySelector('.pwi-button--primary')?.focus({ preventScroll: false });
    else trigger?.focus({ preventScroll: true });
}

async function confirmProjectWorkItemQuickCheckIn(button) {
    const target = getOpenProjectWorkItemTarget();
    if (!target || projectWorkflowState.drawer.busy) return;
    const record = projectWorkflowState.drawer.history?.workItem || target.record;
    if (projectWorkflowState.drawer.draftDirty
        && !window.confirm('Bạn đang có nội dung hoặc file chưa check-in. Check-in nhanh và bỏ các thay đổi đang nhập?')) {
        return;
    }
    const quickAllowed = [PROJECT_WORK_ITEM_STATUS.NOT_STARTED, PROJECT_WORK_ITEM_STATUS.IN_PROGRESS].includes(record.status)
        && !String(record.reopenReason || '').trim();
    if (!canUpdateProjectWorkItem(record, target.item) || !quickAllowed) {
        showProjectWorkflowToast('Revision này cần check-in đầy đủ kèm nội dung cập nhật.', 'warning');
        return;
    }
    const checkIn = window.dLegalCloudStore?.checkInWorkItem;
    if (typeof checkIn !== 'function') {
        showProjectWorkflowToast('Chức năng check-in nhanh chưa sẵn sàng.', 'error');
        return;
    }

    setProjectWorkItemAssignmentBusy(true);
    let succeeded = false;
    try {
        const expectedStateRevision = getExpectedProjectWorkItemStateRevision(record);
        const result = await checkIn({
            workItemId: record.id,
            mode: 'quick_no_change',
            note: PROJECT_WORK_ITEM_QUICK_CHECK_IN_NOTE,
            files: [],
            actualCompletionDate: formatDateInputValue(getLocalToday()),
            ...(expectedStateRevision === undefined ? {} : { expectedStateRevision })
        });
        const revisionNo = Number(result?.revision?.revisionNo || getProjectWorkItemLatestRevisionNo(record) + 1);
        const nextStatus = result?.status || (
            getProjectWorkItemCompletionRequirement(target.item, record) === 'final_result'
                ? PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT
                : PROJECT_WORK_ITEM_STATUS.COMPLETED
        );
        updateCachedProjectWorkItem(target, {
            status: nextStatus,
            latestRevision: revisionNo,
            latestRevisionId: result?.revision?.id || '',
            actualCompletionDate: result?.actualCompletionDate || '',
            stateRevision: Number.isInteger(result?.stateRevision) ? result.stateRevision : record.stateRevision
        });
        projectWorkflowState.drawer.notice = {
            type: 'success',
            text: nextStatus === PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT
                ? `Đã check-in nhanh R${revisionNo}; đầu việc đang chờ kết quả.`
                : `Đã check-in nhanh R${revisionNo}; revision và audit log đã được lưu.`
        };
        showProjectWorkflowToast(`Đã check-in nhanh R${revisionNo}.`, 'success');
        succeeded = true;
    } catch (error) {
        const conflicted = isProjectWorkItemConflictError(error);
        const latest = conflicted ? await reloadProjectWorkItemAfterConflict(target) : null;
        const message = conflicted
            ? `Đầu việc vừa thay đổi ở nơi khác${latest ? `; trạng thái hiện tại là ${getProjectWorkItemRevisionCycle(latest).label}` : ''}. Vui lòng kiểm tra lại.`
            : error?.message || 'Không thể check-in nhanh đầu việc.';
        announceProjectWorkItemDrawerNotice(conflicted ? 'warning' : 'error', message);
        showProjectWorkflowToast(message, conflicted ? 'warning' : 'error');
    } finally {
        setProjectWorkItemAssignmentBusy(false);
        if (succeeded) {
            finalizeProjectWorkItemCheckInSuccess(target);
        } else {
            button?.focus?.({ preventScroll: true });
        }
    }
}

function syncProjectWorkItemCompletionDate(input) {
    const picker = input?.closest?.('.pwi-checkin-date-picker');
    if (!picker) return false;
    const displayInput = picker.querySelector('[name="actualCompletionDateDisplay"]');
    const nativeInput = picker.querySelector('[name="actualCompletionDate"]');
    if (!displayInput || !nativeInput) return false;

    const rawValue = input === nativeInput ? nativeInput.value : displayInput.value;
    const date = parseDateInput(rawValue);
    if (!date) {
        if (input !== nativeInput) {
            displayInput.setCustomValidity('Vui lòng nhập ngày theo định dạng dd/mm/yyyy.');
            displayInput.reportValidity();
        }
        return false;
    }

    displayInput.setCustomValidity('');
    displayInput.value = formatVietnamDate(date);
    nativeInput.value = formatDateInputValue(date);
    return true;
}

function openProjectWorkItemCompletionDatePicker(button) {
    const nativeInput = button?.closest?.('.pwi-checkin-date-picker')
        ?.querySelector('[name="actualCompletionDate"]');
    if (!nativeInput) return;
    nativeInput.focus({ preventScroll: true });
    if (typeof nativeInput.showPicker === 'function') nativeInput.showPicker();
    else nativeInput.click();
}

window.syncProjectWorkItemCompletionDate = syncProjectWorkItemCompletionDate;
window.openProjectWorkItemCompletionDatePicker = openProjectWorkItemCompletionDatePicker;

function getProjectWorkItemActualCompletionDate(form) {
    const displayInput = form?.elements?.actualCompletionDateDisplay;
    const nativeInput = form?.elements?.actualCompletionDate;
    const rawValue = String(displayInput?.value ?? nativeInput?.value ?? '').trim();
    if (!rawValue) return formatDateInputValue(getLocalToday());

    const date = parseDateInput(rawValue);
    if (date) {
        displayInput?.setCustomValidity?.('');
        return formatDateInputValue(date);
    }

    const message = 'Vui lòng nhập ngày hoàn thành thực tế theo định dạng dd/mm/yyyy.';
    displayInput?.setCustomValidity?.(message);
    displayInput?.reportValidity?.();
    displayInput?.focus?.();
    throw new Error(message);
}

async function submitProjectWorkItemCheckIn(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const target = getOpenProjectWorkItemTarget();
    if (!target) return;
    const record = projectWorkflowState.drawer.history?.workItem || target.record;
    if (!canUpdateProjectWorkItem(record, target.item)
        || [PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record.status)) {
        showProjectWorkflowToast('Bạn không có quyền check-in đầu việc này hoặc đầu việc cần được mở lại trước.', 'error');
        return;
    }
    const note = String(form.elements.note?.value || '').trim();
    if (!note) {
        form.elements.note?.focus();
        return;
    }
    let actualCompletionDate;
    try {
        actualCompletionDate = getProjectWorkItemActualCompletionDate(form);
    } catch (error) {
        showProjectWorkflowToast(error.message, 'error');
        return;
    }
    let files;
    try {
        files = validateProjectWorkItemFiles(
            form.elements.files?.files,
            PROJECT_WORK_ITEM_FILE_RULES.maxFiles,
            PROJECT_WORK_ITEM_FILE_RULES.maxTotalBytes
        );
    } catch (error) {
        showProjectWorkflowToast(error.message, 'error');
        return;
    }
    let sharePointUrls;
    try {
        sharePointUrls = getProjectWorkItemCheckInSharePointUrls(form);
    } catch (error) {
        showProjectWorkflowToast(error.message, 'error');
        form.querySelector?.('[name="sharePointUrls"]:invalid')?.focus?.();
        return;
    }
    const checkIn = window.dLegalCloudStore?.checkInWorkItem;
    if (typeof checkIn !== 'function') {
        showProjectWorkflowToast('Chức năng check-in chưa sẵn sàng.', 'error');
        return;
    }

    setProjectWorkItemFormBusy(form, true, files.length ? 'Đang tải file...' : 'Đang check-in...');
    let succeeded = false;
    let uploadResult = { files: [], recordId: '' };
    try {
        uploadResult = await uploadProjectWorkItemFiles({ ...target, record }, 'revision', files);
        const deadlineMeta = getProjectWorkItemDeadlineMeta(target.project, target.stepId, target.item, record, false);
        const baselineDate = deadlineMeta.baselineEndDate || deadlineMeta.deadline || '';
        const adjustedDate = deadlineMeta.deadline || '';

        let delayVsBaselineDays = 0;
        if (baselineDate && actualCompletionDate) {
            const act = new Date(actualCompletionDate).getTime();
            const base = new Date(baselineDate).getTime();
            delayVsBaselineDays = Math.round((act - base) / (1000 * 60 * 60 * 24));
        }

        let delayVsAdjustedDays = 0;
        if (adjustedDate && actualCompletionDate) {
            const act = new Date(actualCompletionDate).getTime();
            const adj = new Date(adjustedDate).getTime();
            delayVsAdjustedDays = Math.round((act - adj) / (1000 * 60 * 60 * 24));
        }

        const expectedStateRevision = getExpectedProjectWorkItemStateRevision(record);
        const result = await checkIn({
            workItemId: record.id,
            ...(uploadResult.recordId ? { revisionId: uploadResult.recordId } : {}),
            mode: 'standard',
            note,
            files: uploadResult.files,
            sharePointUrls,
            actualCompletionDate,
            delayVsBaselineDays,
            delayVsAdjustedDays,
            ...(expectedStateRevision === undefined ? {} : { expectedStateRevision })
        });
        const revisionNo = Number(result?.revision?.revisionNo || getProjectWorkItemLatestRevisionNo(record) + 1);
        const nextStatus = result?.status || (
            getProjectWorkItemCompletionRequirement(target.item, record) === 'final_result'
                ? PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT
                : PROJECT_WORK_ITEM_STATUS.COMPLETED
        );
        updateCachedProjectWorkItem(target, {
            status: nextStatus,
            latestRevision: revisionNo,
            latestRevisionId: result?.revision?.id || uploadResult.recordId || '',
            actualCompletionDate: result?.actualCompletionDate || actualCompletionDate,
            stateRevision: Number.isInteger(result?.stateRevision) ? result.stateRevision : record.stateRevision
        });
        projectWorkflowState.drawer.notice = {
            type: 'success',
            text: nextStatus === PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT
                ? `Đã check-in R${revisionNo}; đầu việc đang chờ kết quả.`
                : `Đã check-in R${revisionNo}.`
        };
        showProjectWorkflowToast(projectWorkflowState.drawer.notice.text, 'success');
        succeeded = true;
    } catch (error) {
        await discardProjectWorkItemDraftFiles(uploadResult.files);
        const conflicted = isProjectWorkItemConflictError(error);
        const latest = conflicted
            ? await reloadProjectWorkItemAfterConflict(target, { renderDrawer: false })
            : null;
        const message = conflicted
            ? `Đầu việc vừa thay đổi ở nơi khác${latest ? `; trạng thái hiện tại là ${getProjectWorkItemRevisionCycle(latest).label}` : ''}. Nội dung đang nhập vẫn được giữ để bạn kiểm tra và gửi lại.`
            : error?.message || 'Không thể check-in đầu việc.';
        announceProjectWorkItemDrawerNotice(conflicted ? 'warning' : 'error', message);
        showProjectWorkflowToast(message, conflicted ? 'warning' : 'error');
    } finally {
        setProjectWorkItemFormBusy(form, false);
        if (succeeded) {
            finalizeProjectWorkItemCheckInSuccess(target);
        } else {
            projectWorkflowState.drawer.draftDirty = true;
            focusProjectWorkItemFormAfterError(form);
        }
    }
}

async function submitProjectWorkItemReopen(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const target = getOpenProjectWorkItemTarget();
    if (!target) return;
    const record = projectWorkflowState.drawer.history?.workItem || target.record;
    if (![PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record.status)) {
        showProjectWorkflowToast('Chỉ đầu việc đã check-in mới có thể được mở lại.', 'error');
        return;
    }
    const reason = String(form.elements.reason?.value || '').trim();
    if (!reason) {
        form.elements.reason?.focus();
        return;
    }
    const reopen = window.dLegalCloudStore?.reopenWorkItem;
    if (typeof reopen !== 'function' || !canUpdateProjectWorkItem(record, target.item)) {
        showProjectWorkflowToast('Bạn không có quyền mở lại đầu việc này.', 'error');
        return;
    }
    setProjectWorkItemFormBusy(form, true, 'Đang mở lại...');
    let succeeded = false;
    try {
        const expectedStateRevision = getExpectedProjectWorkItemStateRevision(record);
        const result = await reopen({
            workItemId: record.id,
            reason,
            ...(expectedStateRevision === undefined ? {} : { expectedStateRevision })
        });
        updateCachedProjectWorkItem(target, {
            status: PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED,
            reopenReason: reason,
            actualCompletionDate: '',
            stateRevision: Number.isInteger(result?.stateRevision) ? result.stateRevision : record.stateRevision
        });
        projectWorkflowState.drawer.notice = { type: 'success', text: 'Đã mở lại đầu việc để cập nhật revision mới.' };
        showProjectWorkflowToast(projectWorkflowState.drawer.notice.text, 'success');
        succeeded = true;
    } catch (error) {
        const conflicted = isProjectWorkItemConflictError(error);
        const latest = conflicted
            ? await reloadProjectWorkItemAfterConflict(target, { renderDrawer: false })
            : null;
        const message = conflicted
            ? `Đầu việc vừa thay đổi ở nơi khác${latest ? `; trạng thái hiện tại là ${getProjectWorkItemRevisionCycle(latest).label}` : ''}. Lý do đang nhập vẫn được giữ để bạn kiểm tra và gửi lại.`
            : error?.message || 'Không thể mở lại đầu việc.';
        announceProjectWorkItemDrawerNotice(conflicted ? 'warning' : 'error', message);
        showProjectWorkflowToast(message, conflicted ? 'warning' : 'error');
    } finally {
        setProjectWorkItemFormBusy(form, false);
        if (succeeded) {
            projectWorkflowState.drawer.draftDirty = false;
            await loadProjectWorkItemDrawerHistory(true);
        } else {
            projectWorkflowState.drawer.draftDirty = true;
            focusProjectWorkItemFormAfterError(form);
        }
    }
}

async function submitProjectWorkItemDocument(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const target = getOpenProjectWorkItemTarget();
    if (!target) return;
    const record = projectWorkflowState.drawer.history?.workItem || target.record;
    if (!canUpdateProjectWorkItem(record, target.item)) {
        showProjectWorkflowToast('Bạn không có quyền cập nhật hồ sơ của đầu việc này.', 'error');
        return;
    }
    const data = new FormData(form);
    const subject = String(data.get('subject') || '').trim();
    if (!subject) {
        form.elements.subject?.focus();
        return;
    }
    const drawerTab = String(projectWorkflowState.drawer.tab || '');
    const documentMode = drawerTab === 'documents'
        ? String(projectWorkflowState.drawer.documentView || 'input')
        : drawerTab;
    const classification = getProjectWorkItemDocumentClassification(
        documentMode,
        data.get('purpose'),
        data.get('direction')
    );
    if (!classification) {
        showProjectWorkflowToast('Phân loại hồ sơ không hợp lệ.', 'error');
        return;
    }
    const { purpose, direction } = classification;
    const relatedRevisionId = String(data.get('relatedRevisionId') || '').trim();
    if (purpose === 'final_result') {
        const eligibility = getProjectWorkItemResultUploadEligibility(
            record,
            projectWorkflowState.drawer.history || { revisions: [] }
        );
        if (!eligibility.eligible || relatedRevisionId !== String(eligibility.revision?.id || '')) {
            showProjectWorkflowToast('Revision hiện hành chưa sẵn sàng để xác nhận kết quả. Hãy tải lại đầu việc.', 'warning');
            return;
        }
    }
    let files;
    try {
        files = validateProjectWorkItemFiles(form.elements.files?.files);
    } catch (error) {
        showProjectWorkflowToast(error.message, 'error');
        form.elements.files?.focus();
        return;
    }
    let sharePointUrl = '';
    try {
        sharePointUrl = normalizeProjectWorkItemSharePointUrl(data.get('sharePointUrl'));
    } catch (error) {
        showProjectWorkflowToast(error.message, 'error');
        form.elements.sharePointUrl?.focus();
        return;
    }
    if (!files.length && !sharePointUrl) {
        showProjectWorkflowToast('Hãy chọn ít nhất một file hoặc nhập Link SharePoint.', 'warning');
        form.elements.sharePointUrl?.focus();
        return;
    }
    const saveDocument = window.dLegalCloudStore?.saveWorkItemDocument;
    if (typeof saveDocument !== 'function') {
        showProjectWorkflowToast('Chức năng lưu tài liệu chưa sẵn sàng.', 'error');
        return;
    }
    setProjectWorkItemFormBusy(form, true, files.length ? 'Đang tải file...' : 'Đang lưu...');
    let succeeded = false;
    const documentId = makeProjectWorkItemDocumentId();
    let uploadResult = { files: [], recordId: documentId };
    try {
        uploadResult = await uploadProjectWorkItemFiles({ ...target, record }, 'document', files, documentId);
        const documentPayload = {
            id: uploadResult.recordId || documentId,
            purpose,
            direction,
            subject,
            files: uploadResult.files,
            ...(sharePointUrl ? { sharePointUrl } : {})
        };
        ['number', 'issueDate', 'receivedDate', 'counterpartyOrganizationId', 'counterpartyName', 'repliesToDocumentId', 'relatedRevisionId', 'note'].forEach(field => {
            const value = String(data.get(field) || '').trim();
            if (value) documentPayload[field] = value;
        });
        const expectedStateRevision = getExpectedProjectWorkItemStateRevision(record);
        const shouldReopen = [PROJECT_WORK_ITEM_STATUS.AWAITING_RESULT, PROJECT_WORK_ITEM_STATUS.COMPLETED].includes(record.status)
            && direction === 'incoming'
            && data.get('reopenForRevision') === 'on';
        const result = await saveDocument({
            workItemId: record.id,
            document: documentPayload,
            reopenForRevision: shouldReopen,
            ...(expectedStateRevision === undefined ? {} : { expectedStateRevision })
        });
        const nextStatus = shouldReopen
            ? PROJECT_WORK_ITEM_STATUS.REVISION_REQUIRED
            : result?.status || record.status;
        updateCachedProjectWorkItem(target, {
            status: nextStatus,
            ...(result?.resultSummary ? {
                latestResultDocumentId: result.resultSummary.documentId,
                latestResultRevisionId: result.resultSummary.revisionId,
                latestResultSubject: result.resultSummary.subject,
                latestResultAt: result.resultSummary.at,
                latestResultBy: result.resultSummary.by
            } : {}),
            stateRevision: Number.isInteger(result?.stateRevision) ? result.stateRevision : record.stateRevision
        });
        projectWorkflowState.drawer.focusDocumentId = result?.resultSummary?.documentId || '';
        projectWorkflowState.drawer.notice = {
            type: 'success',
            text: result?.resultSummary
                ? 'Đã liên kết kết quả với revision hiện hành và xác nhận hoàn thành.'
                : 'Đã lưu tài liệu và cập nhật audit log.'
        };
        showProjectWorkflowToast(projectWorkflowState.drawer.notice.text, 'success');
        succeeded = true;
    } catch (error) {
        await discardProjectWorkItemDraftFiles(uploadResult.files);
        const message = error?.message || 'Không thể lưu tài liệu.';
        announceProjectWorkItemDrawerNotice('error', message);
        showProjectWorkflowToast(message, 'error');
    } finally {
        setProjectWorkItemFormBusy(form, false);
        if (succeeded) {
            projectWorkflowState.drawer.draftDirty = false;
            await loadProjectWorkItemDrawerHistory(true);
        } else {
            projectWorkflowState.drawer.draftDirty = true;
            focusProjectWorkItemFormAfterError(form);
        }
    }
}

async function downloadProjectWorkItemFile(button) {
    const input = {
        workItemId: String(button?.dataset?.workItemId || ''),
        recordType: String(button?.dataset?.recordType || ''),
        recordId: String(button?.dataset?.recordId || ''),
        fileId: String(button?.dataset?.fileId || '')
    };
    if (Object.values(input).some(value => !value)) {
        showProjectWorkflowToast('Không đủ thông tin để tải file.', 'error');
        return;
    }
    const getUrl = window.dLegalCloudStore?.getWorkItemFileUrl;
    if (typeof getUrl !== 'function') {
        showProjectWorkflowToast('Chức năng tải file chưa sẵn sàng.', 'error');
        return;
    }
    button.disabled = true;
    try {
        const url = await getUrl(input);
        if (!url) throw new Error('Không tạo được liên kết tải file.');
        const anchor = document.createElement('a');
        anchor.href = String(url);
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.download = String(button.dataset.fileName || '');
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
    } catch (error) {
        showProjectWorkflowToast(error?.message || 'Không thể tải file.', 'error');
    } finally {
        if (button?.isConnected) button.disabled = false;
    }
}

function syncDeletedProjectsAccessUI(access = getProjectWorkflowAccessState()) {
    const deletedProjectsButton = document.getElementById('trackerDeletedProjectsButton');
    const canManageDeletedProjects = access.canAdmin === true
        && ['owner', 'admin'].includes(String(access.role || ''));
    if (deletedProjectsButton) deletedProjectsButton.hidden = !canManageDeletedProjects;
    if (!canManageDeletedProjects) {
        closeDeletedProjectsModal();
        purgeDeletedProjectsViewState();
    }
}

window.addEventListener('dlegal:project-access', event => {
    const access = event.detail || {};
    syncDeletedProjectsAccessUI(access);
    if (!access.canRead) {
        stopProjectWorkItemsSubscription();
        stopProjectWorkItemScheduleSubscription();
        const isAccessRevoked = access.phase === 'signed-out' || access.phase === 'forbidden' || (access.phase === 'ready' && !access.canRead);
        if (isAccessRevoked) {
            window.DLegalProjectWorkflowHydration?.clear?.();
            workspaceDeadlineNotificationsSubscription = null;
            stopWorkspaceDeadlineNotifications?.();
            stopWorkspaceDeadlineNotifications = null;
            workspaceDeadlineNotifications = [];
            workspaceDeadlineNotificationIds = new Set();
            workspaceDeadlineNotificationsInitialized = false;
            closeProjectDeleteConfirm();
            projectWorkflowState.itemsByProject.clear();
            if (typeof window.DLegalWorkItemCache?.clear === 'function') {
                window.DLegalWorkItemCache.clear();
            }
            projectWorkflowState.resultPortfoliosByProject.clear();
            projectWorkflowState.projectStatus.clear();
            projectWorkflowState.activeProjectId = '';
            if (projectWorkflowState.drawer.open) {
                const drawer = document.getElementById('projectWorkItemDrawer');
                if (drawer) {
                    drawer.hidden = true;
                    drawer.setAttribute('aria-hidden', 'true');
                    drawer.setAttribute('inert', '');
                    const dialog = drawer.querySelector('.pwi-drawer');
                    dialog?.setAttribute('aria-hidden', 'true');
                    dialog?.setAttribute('aria-modal', 'false');
                }
                document.body.classList.remove('pwi-drawer-open');
                projectWorkflowState.drawer.history = null;
                projectWorkflowState.drawer.notice = null;
                projectWorkflowState.drawer.draftDirty = false;
                if (projectWorkflowState.drawer.busy) projectWorkflowState.drawer.closeAfterBusy = true;
                else {
                    projectWorkflowState.drawer.draftDirty = false;
                    closeProjectWorkItemDrawer({ force: true, restoreFocus: false });
                }
            }
            projectWorkflowState.members = [];
            projectWorkflowState.membersLoaded = false;
            projectWorkflowState.membersLoadedAt = 0;
        }
        return;
    }
    if (access.canRead) ensureWorkspaceDeadlineNotificationsSubscription();
    if (!access.canAdmin) {
        closeDeletedProjectsModal();
        purgeDeletedProjectsViewState();
        closeProjectDeleteConfirm();
        projectWorkflowState.membersRequestToken += 1;
        projectWorkflowState.members = [];
        projectWorkflowState.membersLoading = false;
        projectWorkflowState.membersLoaded = false;
        projectWorkflowState.membersLoadedAt = 0;
        projectWorkflowState.membersError = '';
    }
    const initialProjectId = currentActiveProjectId || projects[0]?.id || '';
    if (initialProjectId) ensureProjectWorkItemsSubscription(initialProjectId);
    if (access.canAdmin) ensureProjectAssignableMembers();
});

window.addEventListener('dlegal:desktop-notifications-changed', () => {
    if (!document.getElementById('notificationPanel')?.hidden) renderNotificationPanel();
});

window.addEventListener('dlegal:desktop-notification-click', event => {
    const detail = event.detail || {};
    if (detail.projectId) openNotificationProject(detail.projectId, detail.notificationId || '');
});

window.addEventListener('beforeunload', event => {
    const hasScheduleDraft = projects.some(hasAnyUnsavedProjectWorkItemScheduleDraft);
    if (!projectWorkflowState.drawer.draftDirty && !hasScheduleDraft) return;
    event.preventDefault();
    event.returnValue = '';
});

window.addEventListener('dlegal:organizations-updated', event => {
    const drawer = document.getElementById('projectWorkItemDrawer');
    const hasActiveForm = drawer?.contains(document.activeElement) && document.activeElement?.closest?.('.pwi-form');
    refreshProjectWorkItemOrganizationPickers(event.detail?.organizations);
    if (isProjectOrganizationDrawerOpen() || hasActiveForm || projectWorkflowState.drawer.draftDirty) {
        projectWorkflowState.organizationsRefreshPending = false;
        return;
    }
    if (projectWorkflowState.drawer.open && !projectWorkflowState.drawer.busy) {
        projectWorkflowState.organizationsRefreshPending = false;
        renderProjectWorkItemDrawer();
    }
});

syncDeletedProjectsAccessUI();

// Toggle state of a project step
// Update start date of step
function updateStepStartDate(projId, stepId, dateVal) {
    if (!requireProjectScheduleManageAccess(projId)) return;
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
        markScheduleDraft(proj, 'deadlines', stepId, formatDateInputValue(addProjectWorkingDays(proj, parsedDate, duration)));
    } else {
        const finish = parseDateInput(planningProj.deadlines?.[stepId]);
        if (parsedDate && finish) markScheduleDraft(proj, 'stepDurations', stepId, Math.max(1, countProjectWorkingDaysInclusive(proj, parsedDate, finish)));
    }
    selectProject(projId);
}

function updateStepDuration(projId, stepId, daysVal) {
    if (!requireProjectScheduleManageAccess(projId)) return;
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
        markScheduleDraft(proj, 'deadlines', stepId, formatDateInputValue(addProjectWorkingDays(proj, start, duration)));
    }
    selectProject(projId);
}

// Update deadline date of step
function updateStepDeadline(projId, stepId, dateVal) {
    if (!requireProjectScheduleManageAccess(projId)) return;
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
        alert('Deadline thủ tục phải sau hoặc bằng ngày bắt đầu.');
        renderTracker();
        selectProject(projId);
        return;
    }

    markScheduleDraft(proj, 'deadlines', stepId, parsedDate ? formatDateInputValue(parsedDate) : '');
    if (parsedDate && startDate) markScheduleDraft(proj, 'stepDurations', stepId, Math.max(1, countProjectWorkingDaysInclusive(proj, startDate, parsedDate)));
    selectProject(projId);
}

function generateProjectCode() {
    const usedCodes = new Set(projects.map(project => String(project.code || '').trim().toUpperCase()).filter(Boolean));
    const usedSequences = [...usedCodes].map(code => /^DA-(\d+)$/.exec(code)?.[1]).filter(Boolean).map(Number);
    let counter = usedSequences.length ? Math.max(...usedSequences) + 1 : 1;
    let code = `DA-${String(counter).padStart(4, '0')}`;
    while (usedCodes.has(code.toUpperCase())) {
        counter += 1;
        code = `DA-${String(counter).padStart(4, '0')}`;
    }
    return code;
}

function generateUniqueProjectId() {
    const usedIds = new Set(projects.map(project => String(project.id)));
    let candidate = Date.now();
    while (usedIds.has(String(candidate))) candidate += 1;
    return candidate;
}

function setCreateProjectButtonBusyState(button, isBusy, isCompletedProject = false) {
    if (!button) return;
    const originalKey = 'createProjectOriginalHtml';
    if (isBusy) {
        if (button.dataset && !Object.prototype.hasOwnProperty.call(button.dataset, originalKey)) {
            button.dataset[originalKey] = button.innerHTML;
        }
        button.disabled = true;
        button.setAttribute?.('aria-busy', 'true');
        const label = isCompletedProject
            ? trackerLifecycleText('project.completed.createPending', 'Đang thêm dự án…')
            : trackerLifecycleText('project.active.createPending', 'Đang tạo dự án…');
        button.innerHTML = `<i class="fa-solid fa-spinner fa-spin" aria-hidden="true"></i><span>${escapeHtml(label)}</span>`;
        return;
    }
    button.disabled = false;
    button.removeAttribute?.('aria-busy');
    if (button.dataset && Object.prototype.hasOwnProperty.call(button.dataset, originalKey)) {
        button.innerHTML = button.dataset[originalKey];
        delete button.dataset[originalKey];
    }
}

// Create new project
async function createNewProject() {
    if (!requireProjectCreateAccess()) return;
    const isCreatingCompletedProject = typeof trackerDashboardScope !== 'undefined'
        && trackerDashboardScope === 'completed';
    if (isCreatingCompletedProject && !canDeleteTrackedProject()) {
        showProjectWorkflowToast('Bạn không có quyền thêm dự án trực tiếp vào danh sách đã thực hiện.', 'warning');
        return;
    }
    const codeInput = document.getElementById('newProjCode');
    const inputCode = codeInput?.value.trim() || '';
    const shortName = document.getElementById('newProjShortName')?.value.trim() || '';
    const name = document.getElementById('newProjName').value.trim();
    const investor = document.getElementById('newProjInvestor')?.value.trim() || '';
    const address = document.getElementById('newProjAddress')?.value.trim() || '';
    const industrialPark = document.getElementById('newProjIndustrialPark')?.value.trim() || '';
    const industrialZoneId = String(document.getElementById('newProjIndustrialPark')?.dataset.industrialZoneId || '').trim();
    const scaleDescription = document.getElementById('newProjScaleDescription')?.value.trim() || '';
    const constructionGroup = 'industrial';
    // New projects are created inside an industrial park by default. The
    // location selector is intentionally not exposed in the create form.
    const locationType = 'kcn';
    const planningRoute = 'auto';
    // GPXD applicability is derived centrally from project scale and
    // construction level; the former manual selector is intentionally gone.
    const permitAssessment = 'auto';
    // New projects use the approved upper-planning route by default. The
    // selector is hidden so this remains an explicit, stable default.
    const hasApprovedUpperPlan = 'yes';
    const singleInvestor = document.getElementById('newProjSingleInvestor')?.value || 'yes';
    const province = document.getElementById('newProjProvince')?.value || '';
    const scale = document.getElementById('newProjScale').value;
    const constructionLevel = document.getElementById('newProjConstructionLevel')?.value || 'cap-ii';
    const logoInput = document.getElementById('newProjLogo');
    const logoFile = logoInput?.files?.[0] || null;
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
    if (logoFile && (!['image/png', 'image/jpeg'].includes(logoFile.type) || logoFile.size <= 0 || logoFile.size > 10 * 1024 * 1024)) {
        alert("Logo dự án phải là PNG/JPEG và không vượt quá 10 MB.");
        return;
    }
    if (renderingFiles.some(file => !['image/png', 'image/jpeg'].includes(file.type) || file.size <= 0 || file.size > 10 * 1024 * 1024)) {
        alert("Ảnh phối cảnh phải là PNG/JPEG và không vượt quá 10 MB mỗi ảnh.");
        return;
    }

    const newId = generateUniqueProjectId();
    const newCode = inputCode || generateProjectCode();
    const isDuplicateCode = projects.some(project => String(project.code || '').trim().toUpperCase() === newCode.toUpperCase());
    if (isDuplicateCode) {
        alert("Mã dự án đã tồn tại. Vui lòng nhập mã khác!");
        return;
    }

    const requirementsApi = window.DLegalProjectRequirements;
    const workflowRequirements = requirementsApi?.deriveProjectRequirements?.({
        scaleDescription,
        constructionGroup,
        planningRoute,
        permitAssessment,
        hasApprovedUpperPlan,
        singleInvestor,
        locationType,
        location: locationType,
        industrialPark,
        industrialZoneId,
        constructionLevel,
        isPermitExempt: permitAssessment === 'exempt_confirmed'
    });
    if (!workflowRequirements) {
        alert('Bộ suy luận thủ tục chưa sẵn sàng. Vui lòng tải lại trang và thử lại.');
        return;
    }

    let keepCreateButtonBusy = false;
    try {
        const createButton = document.getElementById('trackerCreateProjectButton');
        if (createButton?.disabled) return;
        setCreateProjectButtonBusyState(createButton, true, isCreatingCompletedProject);

        let scheduleSetup;
        try {
            if (isCreatingCompletedProject) {
                const createCompletedProjectSetup = window.DLegalProjectCreationModes?.createCompletedProjectSetup;
                if (typeof createCompletedProjectSetup !== 'function') {
                    throw new Error('Chế độ tạo dự án đã thực hiện chưa sẵn sàng. Vui lòng tải lại trang.');
                }
                scheduleSetup = createCompletedProjectSetup(workflowRequirements);
            } else {
                const template = projectCreationScheduleState.template
                    || await ensureProjectCreationScheduleTemplate();
                if (!template) {
                    alert(projectCreationScheduleState.error || 'Không thể tải mẫu tiến độ chuẩn. Vui lòng thử lại.');
                    return;
                }
                scheduleSetup = buildProjectCreationScheduleSetup({
                    mode: PROJECT_CREATION_SCHEDULE_MODE.TEMPLATE,
                    template: buildProjectCreationTemplateForRequirements(template, workflowRequirements),
                    anchorDate: formatDateInputValue(getLocalToday()),
                    appliedAt: new Date().toISOString()
                });
            }
        } catch (error) {
            alert(error?.message || 'Không thể tạo lịch dự án từ mẫu đã chọn.');
            return;
        }

    const newProj = {
        id: newId,
        code: newCode,
        shortName: shortName,
        name: name,
        investor: investor,
        address: address,
        industrialPark: industrialPark,
        ...(industrialZoneId ? { industrialZoneId } : {}),
        scaleDescription: scaleDescription,
        province: province,
        location: workflowRequirements.input.locationType || locationType,
        locationType: workflowRequirements.input.locationType || locationType,
        scale: scale,
        constructionLevel: constructionLevel,
        landAreaHa: workflowRequirements.input.landAreaHa,
        constructionGroup: workflowRequirements.input.constructionGroup,
        planningRoute: workflowRequirements.input.planningRoute,
        permitAssessment: workflowRequirements.input.permitAssessment,
        isPermitExempt: workflowRequirements.input.isPermitExempt === true,
        hasApprovedUpperPlan: workflowRequirements.input.hasApprovedUpperPlan,
        singleInvestor: workflowRequirements.input.singleInvestor,
        workflowRequirementProfile: workflowRequirements,
        workflowStepOverrides: workflowRequirements.workflowStepOverrides,
        activeStep: scheduleSetup.workflowStepIds[0] || 1,
        startDate: scheduleSetup.startDates[String(scheduleSetup.workflowStepIds[0] || '')] || '',
        wastewater: 'direct',
        air: 'small',
        completedSteps: [],
        workflowStepIds: scheduleSetup.workflowStepIds,
        customWorkflowSteps: scheduleSetup.customWorkflowSteps,
        workflowWorkItems: scheduleSetup.workflowWorkItems,
        roadmapRevision: scheduleSetup.roadmapRevision,
        startDates: scheduleSetup.startDates,
        deadlines: scheduleSetup.deadlines,
        stepDurations: scheduleSetup.stepDurations,
        stepAssignees: {},
        itemComments: {},
        schedule: scheduleSetup.schedule,
        logo: null,
        renderings: []
    };

    const newProjectIndex = projects.length;
    projects.push(newProj);
    saveProjectsState();

    // Firebase Storage only accepts files that belong to an active project marker.
    // Persisting first creates that marker atomically with the project record.
    const flushProjectChanges = window.flushDLegalProjectChanges;
    if (typeof flushProjectChanges !== 'function') {
        projects.splice(newProjectIndex, 1);
        alert('Dịch vụ đồng bộ dự án chưa sẵn sàng. Vui lòng thử lại.');
        return;
    }

    const fastPath = window.DLegalProjectCreateFastPath;
    const shouldUseFastPath = !isCreatingCompletedProject
        && typeof fastPath?.begin === 'function';
    const previousActiveProjectId = currentActiveProjectId;
    const previousDashboardScope = typeof trackerDashboardScope === 'undefined'
        ? 'portfolio'
        : trackerDashboardScope;
    const persistCreatedProject = async () => {
        const initialSave = await flushProjectChanges();
        if (!initialSave?.ok) {
            throw initialSave?.error || new Error(
                'Không thể tạo dự án vì dữ liệu chưa đồng bộ được. Vui lòng thử lại.'
            );
        }
        ensureWorkspaceDeadlineNotificationsSubscription();

        await submitIndustrialZoneSuggestionIfNeeded({ industrialPark, province, industrialZoneId });

        let projectMediaSaveFailed = false;
        if (logoFile || renderingFiles.length) {
            try {
                const [logo, renderings] = await Promise.all([
                    logoFile ? window.dLegalCloudStore.uploadProjectLogo(newProj, logoFile) : Promise.resolve(null),
                    renderingFiles.length
                        ? Promise.all(renderingFiles.map(file => window.dLegalCloudStore.uploadProjectRendering(newProj, file)))
                        : Promise.resolve([])
                ]);
                const persistedProject = applyUploadedProjectImages(newId, { logo, renderings });
                if (!persistedProject) throw new Error('Không tìm thấy dự án để lưu logo hoặc ảnh phối cảnh.');
                saveProjectsState();
                const mediaSave = await flushProjectChanges();
                if (!mediaSave?.ok) {
                    throw new Error(
                        mediaSave?.error?.message ||
                        'Không thể lưu thông tin logo hoặc ảnh phối cảnh vào dự án.'
                    );
                }
            } catch (error) {
                console.warn('Project media could not be saved after project creation.', error);
                projectMediaSaveFailed = true;
                if (!shouldUseFastPath && !isCreatingCompletedProject) {
                    showProjectWorkflowToast(
                        'Đã tạo dự án. Nếu có nhu cầu thay đổi, vui lòng bổ sung lại trong phần Chỉnh sửa dự án.',
                        'success'
                    );
                }
            }
        }
        return { ok: true, project: newProj, projectMediaSaveFailed };
    };

    let projectMediaSaveFailed = false;
    if (shouldUseFastPath) {
        keepCreateButtonBusy = true;
        const operation = fastPath.begin({
            project: newProj,
            projects,
            render: renderTracker,
            persist: persistCreatedProject,
            onCommitted: (result) => {
                fastPath.resetForm?.(document);
                setCreateProjectButtonBusyState(
                    document.getElementById('trackerCreateProjectButton'),
                    false,
                    isCreatingCompletedProject
                );
                // Do not steal focus or replace a project the user opened while the
                // background write was running.
                const currentDashboardScope = typeof trackerDashboardScope === 'undefined'
                    ? 'portfolio'
                    : trackerDashboardScope;
                if (
                    (typeof currentTab === 'undefined' || currentTab === 'tracker')
                    && currentDashboardScope === previousDashboardScope
                    && String(currentActiveProjectId || '') === String(previousActiveProjectId || '')
                ) {
                    selectProject(newId);
                }
                if (result?.projectMediaSaveFailed) {
                    showProjectWorkflowToast(
                        'Đã tạo dự án. Nếu có nhu cầu thay đổi, vui lòng bổ sung lại trong phần Chỉnh sửa dự án.',
                        'success'
                    );
                }
            },
            onFailed: (error) => {
                setCreateProjectButtonBusyState(
                    document.getElementById('trackerCreateProjectButton'),
                    false,
                    isCreatingCompletedProject
                );
                showProjectWorkflowToast(
                    error?.message || 'Không thể tạo dự án. Vui lòng thử lại.',
                    'error'
                );
            }
        });
        if (operation) return;
        keepCreateButtonBusy = false;
    } else {
        try {
            const persistence = await persistCreatedProject();
            projectMediaSaveFailed = Boolean(persistence?.projectMediaSaveFailed);
        } catch (error) {
            // Preserve the pre-fast-path behaviour for deployments that do not
            // have the helper yet (and for the completed-project flow): a failed
            // initial write must not leave an optimistic row behind.
            const optimisticIndex = projects.findIndex(project => project === newProj);
            if (optimisticIndex >= 0) projects.splice(optimisticIndex, 1);
            alert(error?.message || 'Không thể tạo dự án vì dữ liệu chưa đồng bộ được. Vui lòng thử lại.');
            return;
        }
    }

    // Reset input
    if (codeInput) codeInput.value = '';
    if (document.getElementById('newProjShortName')) document.getElementById('newProjShortName').value = '';
    document.getElementById('newProjName').value = '';
    document.getElementById('newProjInvestor').value = '';
    document.getElementById('newProjAddress').value = '';
    document.getElementById('newProjIndustrialPark').value = '';
    delete document.getElementById('newProjIndustrialPark').dataset.industrialZoneId;
    delete document.getElementById('newProjIndustrialPark').dataset.industrialZoneName;
    document.getElementById('newProjScaleDescription').value = '';
    if (logoInput) logoInput.value = '';
    if (renderingInput) renderingInput.value = '';
    const provinceSelect = document.getElementById('newProjProvince');
    if (provinceSelect) provinceSelect.value = '';
    const constructionLevelSelect = document.getElementById('newProjConstructionLevel');
    if (constructionLevelSelect) constructionLevelSelect.value = 'cap-ii';
    if (isCreatingCompletedProject) {
        const archived = await updateProjectArchive(newId, true, {
            reason: trackerLifecycleText(
                'project.completed.createReason',
                'Tạo trực tiếp trong danh sách dự án đã thực hiện.'
            ),
            successToastMessage: projectMediaSaveFailed
                ? 'Đã tạo dự án. Nếu có nhu cầu thay đổi, vui lòng bổ sung lại trong phần Chỉnh sửa dự án.'
                : ''
        });
        if (!archived) {
            trackerDashboardScope = 'portfolio';
            localStorage.setItem('tracker_dashboard_scope', trackerDashboardScope);
            renderTracker();
            selectProject(newId);
        }
        closeCompletedProjectCreateDrawer({ restoreFocus: false });
        return;
    }
    renderTracker();
    selectProject(newId);
    } finally {
        if (!keepCreateButtonBusy) {
            setCreateProjectButtonBusyState(document.getElementById('trackerCreateProjectButton'), false, isCreatingCompletedProject);
        }
    }
}

// Xóa dự án
async function deleteProject(projId) {
    if (!canDeleteTrackedProject(projId)) {
        throw new Error('Bạn không có quyền xóa dự án.');
    }
    const project = projects.find(item => String(item.id) === String(projId));
    if (!project) throw new Error('Không tìm thấy dự án cần xóa.');
    const deleteWithHistory = window.dLegalCloudStore?.deleteProjectWithHistory;
    if (typeof deleteWithHistory !== 'function') {
        throw new Error('Dịch vụ xóa dự án có lưu lịch sử chưa sẵn sàng.');
    }

    const result = await deleteWithHistory({
        projectId: String(project.id),
        expectedRevision: projectsCloudRevision
    });
    if (!result?.ok) {
        throw new Error(result?.error?.message || result?.message || 'Backend chưa xác nhận xóa dự án.');
    }

    projects = projects.filter(item => String(item.id) !== String(project.id));
    if (Number.isInteger(result.revision)) projectsCloudRevision = result.revision;
    lastProjectsCloudFingerprint = getProjectsFingerprint();
    projectWorkflowState.itemsByProject.delete(String(project.id));
    projectWorkflowState.projectStatus.delete(String(project.id));
    projectWorkflowState.pendingRefreshProjectIds.delete(String(project.id));
    if (projectWorkflowState.drawer.projectId === String(project.id)) {
        projectWorkflowState.drawer.draftDirty = false;
        closeProjectWorkItemDrawer({ force: true, restoreFocus: false });
    }
    currentActiveProjectId = projects[0]?.id || null;
    currentActiveStepId = null;
    showProjectDashboard();
    showProjectWorkflowToast(`Đã xóa dự án ${project.name} và lưu metadata lịch sử.`, 'success');
    return true;
}

function toggleChecklistItem(projId, stepId, itemIndex) {
    showProjectWorkflowToast('Không thể tick hoàn thành trực tiếp. Người phụ trách cần mở đầu việc và thực hiện check-in.', 'warning');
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
                            <strong id="commentModalTitle">Comment đầu việc</strong>
                            <span id="commentModalSubtitle">Ghi chú xử lý nội bộ</span>
                        </div>
                        <button type="button" class="comment-modal-close" onclick="closeChecklistCommentModal()" aria-label="Đóng popup comment">
                            <i class="fa-solid fa-xmark" aria-hidden="true"></i>
                        </button>
                    </div>
                    <div class="comment-modal-body">
                        <label for="checklistCommentInput">Nội dung comment</label>
                        <textarea id="checklistCommentInput" rows="4" placeholder="Ví dụ: Đã gửi công văn lấy ý kiến, đợi phản hồi"></textarea>
                        <p>Comment sẽ hiển thị thành một dòng gọn ngay dưới đầu việc và có thể đánh dấu đã xử lý.</p>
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
    const proj = getProjectById(projId);
    if (!proj) return;
    const items = getStepDocuments(proj, Number(stepId));
    const item = items[Number(itemIndex)];
    if (!item) return;

    const iterationId = getStepActiveIteration(proj, Number(stepId));
    activeCommentTarget = { projId: proj.id, stepId: Number(stepId), itemIndex: Number(itemIndex), iterationId };
    const comment = getChecklistComment(proj, Number(stepId), Number(itemIndex), iterationId);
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

function cloneChecklistComment(comment) {
    return comment?.text
        ? { text: String(comment.text), done: comment.done === true }
        : null;
}

function setChecklistCommentValue(project, stepId, itemIndex, comment, iterationId = null) {
    const stateKey = getStepIterationStateKey(project, stepId, iterationId);
    const comments = ensureIterationScopedProjectValue(
        project,
        'itemComments',
        stepId,
        iterationId,
        {}
    );
    const stableIndex = getProjectWorkItemStableIndex(project, stepId, itemIndex, iterationId);
    if (comment) {
        comments[stableIndex] = cloneChecklistComment(comment);
        return;
    }
    delete comments[stableIndex];
    if (Object.keys(comments).length === 0) {
        delete project.itemComments[stateKey];
    }
}

function refreshChecklistCommentView(projId) {
    renderTracker();
    selectProject(projId);
}

async function persistChecklistCommentChange(
    project,
    stepId,
    itemIndex,
    previousComment,
    nextComment,
    successMessage,
    iterationId = null
) {
    const saveComment = window.dLegalProjectSync?.saveComment;
    if (typeof saveComment !== 'function') {
        setChecklistCommentValue(project, stepId, itemIndex, previousComment, iterationId);
        refreshChecklistCommentView(project.id);
        showProjectWorkflowToast('Chức năng lưu Comment chưa sẵn sàng.', 'error');
        return false;
    }

    const result = iterationId
        ? await saveComment(project.id, stepId, itemIndex, nextComment, iterationId)
        : await saveComment(project.id, stepId, itemIndex, nextComment);
    if (!result?.ok) {
        setChecklistCommentValue(project, stepId, itemIndex, previousComment, iterationId);
        refreshChecklistCommentView(project.id);
        showProjectWorkflowToast(
            result?.error?.message || 'Không thể lưu Comment. Thay đổi đã được hoàn tác.',
            result?.reason === 'busy' ? 'warning' : 'error'
        );
        return false;
    }
    showProjectWorkflowToast(successMessage, 'success');
    return true;
}

async function saveChecklistCommentFromModal() {
    if (!activeCommentTarget) return;

    const { projId, stepId, itemIndex, iterationId } = activeCommentTarget;
    if (!requireProjectEditAccess(projId)) return;
    const proj = getProjectById(projId);
    const input = document.getElementById('checklistCommentInput');
    if (!proj || !input) return;

    const normalized = input.value.trim();
    const existing = cloneChecklistComment(getChecklistComment(proj, stepId, itemIndex, iterationId));
    const nextComment = normalized
        ? { text: normalized, done: existing?.done || false }
        : null;

    setChecklistCommentValue(proj, stepId, itemIndex, nextComment, iterationId);
    refreshChecklistCommentView(projId);
    const saved = await persistChecklistCommentChange(
        proj,
        stepId,
        itemIndex,
        existing,
        nextComment,
        nextComment ? 'Đã lưu Comment.' : 'Đã xóa Comment.',
        iterationId
    );
    if (saved) closeChecklistCommentModal();
}

async function toggleChecklistCommentDone(projId, stepId, itemIndex) {
    if (!requireProjectEditAccess(projId)) return;
    const proj = getProjectById(projId);
    if (!proj) return;
    const iterationId = getStepActiveIteration(proj, stepId);

    const comment = cloneChecklistComment(getChecklistComment(proj, stepId, itemIndex, iterationId));
    if (!comment?.text) return;
    const nextComment = {
        text: comment.text,
        done: !comment.done
    };

    setChecklistCommentValue(proj, stepId, itemIndex, nextComment, iterationId);
    refreshChecklistCommentView(projId);
    await persistChecklistCommentChange(
        proj,
        stepId,
        itemIndex,
        comment,
        nextComment,
        nextComment.done ? 'Đã đánh dấu Comment được xử lý.' : 'Đã mở lại Comment.',
        iterationId
    );
}

async function deleteChecklistComment(projId, stepId, itemIndex) {
    if (!requireProjectEditAccess(projId)) return;
    const proj = getProjectById(projId);
    if (!proj) return;
    const iterationId = getStepActiveIteration(proj, stepId);

    const previousComment = cloneChecklistComment(getChecklistComment(proj, stepId, itemIndex, iterationId));
    if (!previousComment) return;
    setChecklistCommentValue(proj, stepId, itemIndex, null, iterationId);
    refreshChecklistCommentView(projId);
    await persistChecklistCommentChange(
        proj,
        stepId,
        itemIndex,
        previousComment,
        null,
        'Đã xóa Comment.',
        iterationId
    );
}

async function updateAppraisalType(projId, type) {
    if (!requireProjectEditAccess(projId)) return;
    const proj = projects.find(p => p.id === projId);
    if (!proj) return;

    const previousType = proj.appraisalType;
    proj.appraisalType = type;
    renderTracker();
    selectProject(projId);

    const flushProjectChanges = window.flushDLegalProjectChanges;
    if (typeof flushProjectChanges !== 'function') {
        proj.appraisalType = previousType;
        renderTracker();
        selectProject(projId);
        showProjectWorkflowToast('Chức năng lưu hình thức thẩm định chưa sẵn sàng.', 'error');
        return;
    }
    let result;
    try {
        result = await flushProjectChanges(getProjectSyncOptions(proj));
    } catch (error) {
        result = { ok: false, error };
    }
    if (result?.ok) {
        showProjectWorkflowToast('Đã cập nhật hình thức thẩm định.', 'success');
        return;
    }
    proj.appraisalType = previousType;
    renderTracker();
    selectProject(projId);
    showProjectWorkflowToast(result?.error?.message || 'Không thể cập nhật hình thức thẩm định.', 'error');
}

function getProjectWorkflowDeepLinkTarget(project, uiState) {
    const rawStep = String(uiState?.step || '').trim();
    const requestedStepId = rawStep ? Number(rawStep) : null;
    const availableStepIds = new Set(getTrackerSteps(project).map(step => Number(step.id)));
    const hasValidStep = !rawStep
        || (Number.isInteger(requestedStepId) && availableStepIds.has(requestedStepId));
    const stepId = hasValidStep && Number.isInteger(requestedStepId)
        ? requestedStepId
        : getProjectWorkflowFallbackStepId(project, currentActiveStepId);
    const rawItem = uiState?.item === null || uiState?.item === undefined
        ? ''
        : String(uiState.item).trim();
    const requestedItemIndex = rawItem ? Number(rawItem) : null;
    const target = rawItem && hasValidStep && Number.isInteger(requestedItemIndex)
        ? getProjectWorkItemTarget(project.id, stepId, requestedItemIndex)
        : null;
    return {
        rawStep,
        rawItem,
        requestedStepId,
        requestedItemIndex,
        hasValidStep,
        stepId,
        hasValidItem: !rawItem || Boolean(target),
        target
    };
}

function restoreTrackerStateFromUrl(requestedState = null) {
    if (typeof canAccessProjectWorkspace !== 'function' || !canAccessProjectWorkspace()) return false;
    const uiState = requestedState || window.DLegalUiState?.readUiState?.() || {};
    if (uiState.tab !== 'tracker') return false;

    if (['portfolio', 'completed', 'mine'].includes(uiState.scope)) {
        if (typeof trackerDashboardScope !== 'undefined') {
            trackerDashboardScope = uiState.scope;
        }
    }

    if (uiState.project) {
        const proj = getProjectById(uiState.project);
        if (proj) {
            const deepLinkTarget = getProjectWorkflowDeepLinkTarget(proj, uiState);
            const selectedStepId = deepLinkTarget.stepId || null;
            const selected = selectProject(proj.id, { stepId: selectedStepId, syncHistory: false });
            if (selected === false) return false;

            if (!deepLinkTarget.hasValidStep) {
                closeProjectWorkItemDrawer({ force: true, syncHistory: false });
                window.DLegalUiState?.replaceUiState?.({
                    tab: 'tracker',
                    scope: typeof trackerDashboardScope !== 'undefined' ? trackerDashboardScope : 'portfolio',
                    project: getProjectSlug(proj),
                    step: selectedStepId ? String(selectedStepId) : '',
                    item: '',
                    drawerTab: ''
                });
                showProjectWorkflowToast('Thủ tục trong liên kết không còn tồn tại. Đã mở dự án ở bước gần nhất.', 'warning');
                return true;
            }

            if (!deepLinkTarget.hasValidItem) {
                closeProjectWorkItemDrawer({ force: true, syncHistory: false });
                window.DLegalUiState?.replaceUiState?.({
                    tab: 'tracker',
                    scope: typeof trackerDashboardScope !== 'undefined' ? trackerDashboardScope : 'portfolio',
                    project: getProjectSlug(proj),
                    step: selectedStepId ? String(selectedStepId) : '',
                    item: '',
                    drawerTab: ''
                });
                showProjectWorkflowToast('Đầu việc trong liên kết không còn tồn tại. Đã mở thủ tục.', 'warning');
                return true;
            }

            if (deepLinkTarget.target) {
                openProjectWorkItemDrawer(proj.id, selectedStepId, deepLinkTarget.requestedItemIndex, {
                    tab: uiState.drawerTab || 'overview',
                    syncHistory: false
                });
            } else {
                closeProjectWorkItemDrawer({ force: true, syncHistory: false });
            }
            return true;
        }
        // Chỉ dọn deep link sau khi quyền và danh sách dự án đã sẵn sàng.
        // Workspace hợp lệ nhưng rỗng vẫn phải quay về Dashboard thay vì treo.
        if (!Array.isArray(projects) || getProjectWorkflowAccessState().phase !== 'ready') {
            return false;
        }
        window.DLegalUiState?.replaceUiState?.({
            tab: 'tracker',
            scope: typeof trackerDashboardScope !== 'undefined' ? trackerDashboardScope : 'portfolio',
            project: '',
            step: '',
            item: '',
            drawerTab: ''
        });
        showProjectWorkflowToast('Dự án trong liên kết không còn tồn tại. Đã quay về Tổng quan dự án.', 'warning');
    }

    closeProjectWorkItemDrawer({ force: true, syncHistory: false });
    showProjectDashboard({ syncHistory: false });
    return false;
}

window.restoreTrackerStateFromUrl = restoreTrackerStateFromUrl;

if (typeof renderTracker === 'function' && Array.isArray(projects) && projects.length > 0) {
    try {
        const initialUi = window.DLegalUiState?.readUiState?.();
        if (initialUi?.project && typeof restoreTrackerStateFromUrl === 'function') {
            restoreTrackerStateFromUrl(initialUi);
        } else {
            renderTracker();
        }
    } catch (_) {}
}
