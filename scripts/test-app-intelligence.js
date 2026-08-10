const assert = require('node:assert/strict');
const {
    APP_DATA_STATUS,
    classifyQuestion,
    createAnswer,
    fitSnapshotToByteBudget,
    getUtf8ByteLength,
    normalizeSnapshot,
    normalizeText
} = require('../assets/js/app-intelligence.js');

const snapshotFixture = {
    schemaVersion: 1,
    generatedAt: '2026-07-28T10:15:00.000Z',
    projectRevision: 42,
    activeProjectId: 'project-d2503',
    userDisplayName: 'Trần Văn Chương',
    projects: [
        {
            id: 'project-d2503',
            code: 'D2503',
            name: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            province: 'Quảng Ngãi',
            investor: 'Công ty CP Alpha',
            scale: '12 ha, 2 nhà xưởng',
            projectGroup: 'Dự án Nhóm B',
            constructionLevel: 'Cấp công trình II',
            industrialPark: 'KCN VSIP Quảng Ngãi',
            status: 'overdue',
            progress: 40,
            activeStepId: 2,
            activeStepTitle: 'Quy hoạch dự án 1/500',
            activeDeadline: '2026-07-20',
            daysToDeadline: -8,
            assignmentGap: true,
            lowProgress: false,
            unstarted: false,
            enabledStepCount: 2,
            completedStepCount: 1,
            procedureTotal: 10,
            procedureDone: 4,
            steps: [
                {
                    id: 1,
                    title: 'Giấy tờ pháp lý của Chủ đầu tư',
                    status: 'completed',
                    progress: 100,
                    startDate: '2026-06-01',
                    deadline: '2026-06-30',
                    duration: 22,
                    daysToDeadline: -28,
                    done: 3,
                    total: 3,
                    assigned: 3
                },
                {
                    id: 2,
                    title: 'Quy hoạch dự án 1/500',
                    status: 'overdue',
                    progress: 40,
                    startDate: '2026-07-09',
                    deadline: '2026-07-20',
                    duration: 23,
                    daysToDeadline: -8,
                    done: 4,
                    total: 10,
                    assigned: 6
                }
            ]
        },
        {
            id: 'project-d2504',
            code: 'D2504',
            name: 'Nhà máy sản xuất linh kiện Relats Việt Nam – Giai đoạn 2',
            province: 'Đà Nẵng',
            investor: 'Relats Việt Nam',
            scale: '18 ha',
            industrialPark: 'KCN Hòa Khánh',
            status: 'warning',
            progress: 22,
            activeStepId: 3,
            activeStepTitle: 'Đấu nối hạ tầng',
            activeDeadline: '2026-07-30',
            daysToDeadline: 2,
            assignmentGap: false,
            lowProgress: true,
            unstarted: false,
            enabledStepCount: 3,
            completedStepCount: 1,
            procedureTotal: 12,
            procedureDone: 3,
            steps: [
                {
                    id: 3,
                    title: 'Đấu nối hạ tầng',
                    status: 'in_progress',
                    progress: 30,
                    deadline: '2026-07-30',
                    daysToDeadline: 2,
                    done: 2,
                    total: 6,
                    assigned: 6
                }
            ]
        },
        {
            id: 'project-d2507',
            code: 'D2507',
            name: 'Nhà máy linh kiện hàng không KP Vina – Giai đoạn 2',
            province: 'Đà Nẵng',
            investor: 'KP Vina',
            scale: '6 ha',
            industrialPark: 'Khu công nghệ cao Đà Nẵng',
            status: 'on-track',
            progress: 0,
            activeStepId: 1,
            activeStepTitle: 'Giấy tờ pháp lý của Chủ đầu tư',
            activeDeadline: '2026-08-31',
            daysToDeadline: 34,
            assignmentGap: true,
            lowProgress: true,
            unstarted: true,
            enabledStepCount: 5,
            completedStepCount: 0,
            procedureTotal: 8,
            procedureDone: 0,
            steps: [
                {
                    id: 1,
                    title: 'Giấy tờ pháp lý của Chủ đầu tư',
                    status: 'not_started',
                    progress: 0,
                    deadline: '2026-08-31',
                    daysToDeadline: 34,
                    done: 0,
                    total: 3,
                    assigned: 0
                }
            ]
        },
        {
            id: 'project-d2410',
            code: 'D2410',
            name: 'Nhà máy sản xuất sợi và vải Mahang Dung Quất',
            province: 'Quảng Ngãi',
            investor: 'Mahang',
            scale: '25 ha',
            industrialPark: 'KKT Dung Quất',
            status: 'completed',
            progress: 100,
            activeStepId: 8,
            activeStepTitle: 'Giấy phép xây dựng và Thông báo khởi công',
            activeDeadline: '2026-06-15',
            daysToDeadline: -43,
            assignmentGap: false,
            lowProgress: false,
            unstarted: false,
            enabledStepCount: 8,
            completedStepCount: 8,
            procedureTotal: 14,
            procedureDone: 14,
            steps: [
                {
                    id: 8,
                    title: 'Giấy phép xây dựng và Thông báo khởi công',
                    status: 'completed',
                    progress: 100,
                    deadline: '2026-06-15',
                    daysToDeadline: -43,
                    done: 14,
                    total: 14,
                    assigned: 14
                }
            ]
        }
    ],
    workItems: [
        {
            projectId: 'project-d2503',
            projectCode: 'D2503',
            projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            stepId: 2,
            stepTitle: 'Quy hoạch dự án 1/500',
            itemIndex: 1,
            title: 'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
            status: 'in_progress',
            statusLabel: 'Đang thực hiện',
            assigneeName: 'Trần Văn Chương',
            deadline: '2026-07-25',
            daysToDeadline: -3,
            overdue: true,
            completed: false,
            hasCheckedIn: false,
            revisionLabel: 'R1',
            commentText: 'Đang hoàn thiện bản vẽ theo góp ý của tư vấn.',
            commentDone: false
        },
        {
            projectId: 'project-d2503',
            projectCode: 'D2503',
            projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            stepId: 2,
            stepTitle: 'Quy hoạch dự án 1/500',
            itemIndex: 2,
            title: 'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
            status: 'awaiting_result',
            statusLabel: 'Chờ kết quả',
            assigneeName: 'Nguyễn Bình Phương',
            deadline: '2026-08-02',
            daysToDeadline: 5,
            overdue: false,
            completed: false,
            hasCheckedIn: true,
            hasFinalResult: true,
            finalResultSubject: 'Quyết định phê duyệt Quy hoạch 1/500',
            revisionLabel: 'R2',
            currentRevisionLabel: 'R2',
            checkInCount: 2,
            commentText: 'Đã nộp hồ sơ, đang chờ cơ quan chuyên môn phản hồi.',
            commentDone: true
        },
        {
            projectId: 'project-d2503',
            projectCode: 'D2503',
            projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            stepId: 2,
            stepTitle: 'Quy hoạch dự án 1/500',
            itemIndex: 3,
            title: 'Thuyết minh Quy hoạch chi tiết xây dựng',
            status: 'revision_required',
            statusLabel: 'Cần chỉnh sửa',
            assigneeName: 'Nguyễn Lê Linh Giang',
            deadline: '2026-08-04',
            daysToDeadline: 7,
            overdue: false,
            completed: false,
            hasCheckedIn: true,
            revisionLabel: 'R3'
        },
        {
            projectId: 'project-d2503',
            projectCode: 'D2503',
            projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            stepId: 2,
            stepTitle: 'Quy hoạch dự án 1/500',
            itemIndex: 4,
            title: 'Công văn lấy ý kiến cộng đồng dân cư',
            status: 'in_progress',
            statusLabel: 'Đang thực hiện',
            assigneeName: '',
            deadline: '2026-08-05',
            daysToDeadline: 8,
            overdue: false,
            completed: false,
            hasCheckedIn: false,
            revisionLabel: ''
        },
        {
            projectId: 'project-d2503',
            projectCode: 'D2503',
            projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            stepId: 1,
            stepTitle: 'Giấy tờ pháp lý của Chủ đầu tư',
            itemIndex: 1,
            title: 'IRC (Chấp thuận chủ trương đầu tư)',
            status: 'completed',
            statusLabel: 'Hoàn thành',
            assigneeName: 'Trần Văn Chương',
            deadline: '2026-06-30',
            daysToDeadline: -28,
            overdue: false,
            completed: true,
            hasCheckedIn: true,
            revisionLabel: 'R4'
        },
        {
            projectId: 'project-d2504',
            projectCode: 'D2504',
            projectName: 'Nhà máy sản xuất linh kiện Relats Việt Nam – Giai đoạn 2',
            stepId: 3,
            stepTitle: 'Đấu nối hạ tầng',
            itemIndex: 1,
            title: 'Văn bản chấp thuận đấu nối giao thông',
            status: 'in_progress',
            statusLabel: 'Đang thực hiện',
            assigneeName: '',
            deadline: '2026-07-30',
            daysToDeadline: 2,
            overdue: false,
            completed: false,
            hasCheckedIn: false,
            revisionLabel: ''
        },
        {
            projectId: 'project-d2507',
            projectCode: 'D2507',
            projectName: 'Nhà máy linh kiện hàng không KP Vina – Giai đoạn 2',
            stepId: 1,
            stepTitle: 'Giấy tờ pháp lý của Chủ đầu tư',
            itemIndex: 1,
            title: 'ERC (Giấy chứng nhận đăng ký doanh nghiệp)',
            status: 'not_started',
            statusLabel: 'Chưa bắt đầu',
            assigneeName: '',
            deadline: '2026-08-31',
            daysToDeadline: 34,
            overdue: false,
            completed: false,
            hasCheckedIn: false,
            revisionLabel: ''
        }
    ],
    myWork: [
        {
            projectId: 'project-d2503',
            projectCode: 'D2503',
            projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            stepId: 2,
            stepTitle: 'Quy hoạch dự án 1/500',
            itemIndex: 1,
            title: 'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
            status: 'in_progress',
            statusLabel: 'Đang thực hiện',
            assigneeName: 'Trần Văn Chương',
            deadline: '2026-07-25',
            daysToDeadline: -3,
            overdue: true,
            completed: false,
            hasCheckedIn: false,
            revisionLabel: 'R1'
        },
        {
            projectId: 'project-d2503',
            projectCode: 'D2503',
            projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
            stepId: 1,
            stepTitle: 'Giấy tờ pháp lý của Chủ đầu tư',
            itemIndex: 1,
            title: 'IRC (Chấp thuận chủ trương đầu tư)',
            status: 'completed',
            statusLabel: 'Hoàn thành',
            assigneeName: 'Trần Văn Chương',
            deadline: '2026-06-30',
            daysToDeadline: -28,
            overdue: false,
            completed: true,
            hasCheckedIn: true,
            revisionLabel: 'R4'
        },
        {
            projectId: 'project-d2504',
            projectCode: 'D2504',
            projectName: 'Nhà máy sản xuất linh kiện Relats Việt Nam – Giai đoạn 2',
            stepId: 3,
            stepTitle: 'Đấu nối hạ tầng',
            itemIndex: 2,
            title: 'Biên bản nghiệm thu đấu nối',
            status: 'awaiting_result',
            statusLabel: 'Chờ kết quả',
            assigneeName: 'Trần Văn Chương',
            deadline: '2026-07-31',
            daysToDeadline: 3,
            overdue: false,
            completed: false,
            hasCheckedIn: true,
            revisionLabel: 'R1'
        }
    ],
    organizations: [
        {
            id: 'org-government-quang-ngai',
            name: 'Sở Xây dựng Quảng Ngãi',
            type: 'Cơ quan chính quyền',
            province: 'Quảng Ngãi',
            capabilityProfile: '',
            projectIds: ['project-d2503']
        },
        {
            id: 'org-design-alpha',
            name: 'Công ty Tư vấn Thiết kế Alpha',
            type: 'Tư vấn thiết kế',
            province: 'Đà Nẵng',
            address: '123 Nguyễn Văn Linh, quận Hải Châu, Đà Nẵng',
            certificateCode: 'HĐXD-ALPHA-2026',
            capabilityProfile: 'Thiết kế nhà máy công nghiệp',
            attachmentCount: 3,
            attachmentNames: [
                'Hồ sơ năng lực Alpha 2026.pdf',
                'Portfolio nhà máy công nghiệp.pdf',
                'Chứng chỉ năng lực xây dựng.pdf'
            ],
            contacts: [
                {
                    name: 'Nguyễn Văn An',
                    title: 'Giám đốc dự án',
                    phone: '0905123456',
                    email: 'an@alpha.example',
                    isPrimary: true
                },
                {
                    name: 'Trần Thị Bình',
                    title: 'Điều phối hồ sơ',
                    phone: '0905987654',
                    email: 'binh@alpha.example',
                    isPrimary: false
                }
            ],
            projectIds: ['project-d2503', 'project-d2504']
        },
        {
            id: 'org-review-beta',
            name: 'Công ty Tư vấn Thẩm tra Beta',
            type: 'Tư vấn thẩm tra',
            province: 'Hà Nội',
            capabilityProfile: 'Thẩm tra thiết kế xây dựng',
            projectIds: ['project-d2507']
        },
        {
            id: 'org-environment-green',
            name: 'Công ty Môi trường Xanh',
            type: 'Tư vấn môi trường/ IRC/ ERC',
            province: 'Đà Nẵng',
            capabilityProfile: 'Môi trường, IRC và ERC',
            projectIds: ['project-d2504']
        }
    ]
};

const classifierCases = [
    ['Tổng quan các dự án hiện nay', 'projects_summary'],
    ['Tổng quan tình hình danh mục dự án', 'projects_summary'],
    ['Danh sach cac du an', 'projects_summary'],
    ['Hệ thống có bao nhiêu dự án?', 'projects_count'],
    ['Co may du an dang duoc theo doi?', 'projects_count'],
    ['Có bao nhiêu dự án ở Quảng Ngãi?', 'projects_count'],
    ['Dự án nào đang bị trễ?', 'projects_overdue'],
    ['Du an nao dang bi tre?', 'projects_overdue'],
    ['D2503 có bị trễ không?', 'projects_overdue'],
    ['Dự án Freetex có bị trễ không?', 'projects_overdue'],
    ['Các dự án sắp đến hạn là dự án nào?', 'projects_due_soon'],
    ['Du an nao gan den han?', 'projects_due_soon'],
    ['D2504 sắp đến hạn phải không?', 'projects_due_soon'],
    ['Dự án nào đến hạn trong 40 ngày?', 'projects_due_soon'],
    ['Dự án nào đến hạn trong vòng 40 ngày?', 'projects_due_soon'],
    ['Dự án nào thiếu người phụ trách?', 'projects_assignment_gap'],
    ['Du an nao thieu nguoi phu trach?', 'projects_assignment_gap'],
    ['Dự án nào có tiến độ dưới 25%?', 'projects_low_progress'],
    ['Du an nao tien do thap?', 'projects_low_progress'],
    ['Dự án nào chưa khởi động?', 'projects_unstarted'],
    ['Du an nao chua bat dau?', 'projects_unstarted'],
    ['Dự án nào đã hoàn thành?', 'projects_completed'],
    ['Du an nao dung tien do?', 'projects_on_track'],
    ['Dự án nào đang có điểm nghẽn?', 'projects_bottlenecks'],
    ['Tôi đang tham gia dự án nào?', 'my_projects'],
    ['Dự án của tôi đang quá hạn?', 'my_projects_overdue'],
    ['Dự án của tôi sắp đến hạn?', 'my_projects_due_soon'],
    ['Dự án nào tôi phụ trách bị trễ?', 'my_projects_overdue'],
    ['Dự án Nguyễn Bình Phương đang phụ trách', 'projects_by_assignee'],
    ['Dự án nào Nguyễn Bình Phương tham gia?', 'projects_by_assignee'],
    ['Nguyễn Bình Phương tham gia dự án gì?', 'projects_by_assignee'],
    ['Nguyễn Bình Phương có mặt trong dự án nào?', 'projects_by_assignee'],
    ['Tổng số đầu việc trong hệ thống là bao nhiêu?', 'procedures_count'],
    ['Tổng cộng có bao nhiêu bước đã hoàn thành?', 'completed_steps_count'],
    ['Chủ đầu tư D2503 là ai?', 'project_detail'],
    ['Quy mo du an D2503 la gi?', 'project_detail'],
    ['D2503 nằm ở khu công nghiệp nào?', 'project_detail'],
    ['Du an D2503 o tinh nao?', 'project_detail'],
    ['D2503 đang ở bước nào?', 'project_detail'],
    ['Bước 1 của D2503 đã hoàn thành chưa?', 'project_detail'],
    ['Bước 2 D2503 có bao nhiêu hồ sơ hoàn thành?', 'project_detail'],
    ['Bước 2 D2503 bắt đầu ngày nào?', 'project_detail'],
    ['Ngày khởi động Bước 2 dự án D2503?', 'project_detail'],
    ['Ngày bắt đầu thủ tục Quy hoạch của D2503?', 'project_detail'],
    ['Bước 2 D2503 mất bao nhiêu ngày?', 'project_detail'],
    ['Bước 2 D2503 có bao nhiêu đầu việc?', 'project_detail'],
    ['Bước quy hoạch D2503 có mấy hồ sơ?', 'project_detail'],
    ['Thủ tục quy hoạch D2503 tổng cộng mấy hồ sơ?', 'project_detail'],
    ['Deadline bước 1 của D2503 là ngày nào?', 'project_detail'],
    ['Deadline dự án D2503 là ngày nào?', 'project_detail'],
    ['Các bước của dự án D2503', 'project_detail'],
    ['D2503 có bao nhiêu bước thủ tục?', 'project_detail'],
    ['Tiến độ dự án Freetex hiện tại?', 'project_detail'],
    ['Dự án này đang ở bước nào?', 'project_detail'],
    ['Dự án nào ở Quảng Ngãi?', 'projects_summary'],
    ['Đầu việc nào đang quá hạn?', 'work_items_overdue'],
    ['Nhiem vu nao dang bi tre?', 'work_items_overdue'],
    ['Đầu việc nào sắp đến hạn?', 'work_items_due_soon'],
    ['Đầu việc nào đến hạn trong 40 ngày?', 'work_items_due_soon'],
    ['Đầu việc nào đến hạn trong vòng 40 ngày?', 'work_items_due_soon'],
    ['Đầu việc nào chưa giao?', 'work_items_unassigned'],
    ['Hồ sơ nào chưa được giao người phụ trách?', 'work_items_unassigned'],
    ['Nhiem vu nao chua phan cong?', 'work_items_unassigned'],
    ['Những nhiệm vụ chưa được phân công là gì?', 'work_items_unassigned'],
    ['Các hồ sơ chưa gán người phụ trách', 'work_items_unassigned'],
    ['Đầu việc nào đang chờ kết quả?', 'work_items_awaiting_result'],
    ['Dau viec dang cho ket qua', 'work_items_awaiting_result'],
    ['Đầu việc nào cần sửa?', 'work_items_revision_required'],
    ['Nhiem vu nao yeu cau sua doi?', 'work_items_revision_required'],
    ['Đầu việc nào đã check-in?', 'work_items_checked_in'],
    ['Đầu việc nào chưa check-in?', 'work_items_not_checked_in'],
    ['Dau viec da checkin revision', 'work_items_checked_in'],
    ['Tờ trình quy hoạch đã check-in chưa?', 'work_items_status'],
    ['Hồ sơ bản vẽ quy hoạch đã check-in chưa?', 'work_items_status'],
    ['Tờ trình quy hoạch chưa check-in ở revision nào?', 'work_items_status'],
    ['Đầu việc nào đã hoàn thành?', 'work_items_completed'],
    ['Dau viec nao dang lam?', 'work_items_in_progress'],
    ['Đầu việc nào chưa bắt đầu?', 'work_items_not_started'],
    ['D2503 có bao nhiêu đầu việc chưa xong?', 'work_items_open'],
    ['Đầu việc của Nguyễn Bình Phương', 'work_items'],
    ['Nguyễn Bình Phương đang làm gì?', 'work_items'],
    ['Đỗ Ha đang làm đầu việc gì?', 'work_items'],
    ['Công việc Nguyễn Lê Linh Giang là gì?', 'work_items'],
    ['Ai đang làm Tờ trình quy hoạch?', 'work_items_status'],
    ['Đầu việc của Đỗ Ha', 'work_items'],
    ['Đầu việc Bước 2 của D2503', 'work_items'],
    ['Comment của đầu việc Tờ trình quy hoạch', 'work_items_comments'],
    ['Comment đầu việc nào chưa xử lý?', 'work_items_comments'],
    ['Tờ trình quy hoạch có kết quả cuối cùng chưa?', 'work_items_results'],
    ['Văn bản đến/đi của Tờ trình quy hoạch', 'work_items_correspondence'],
    ['Hồ sơ IRC đã hoàn thành chưa?', 'work_items_status'],
    ['Đầu việc của dự án D2504', 'work_items'],
    ['Công việc của tôi', 'my_work'],
    ['Nhung nhiem vu toi duoc giao', 'my_work'],
    ['Công việc của tôi đang quá hạn', 'my_work_overdue'],
    ['Cong viec cua toi sap den han', 'my_work_due_soon'],
    ['Công việc của tôi cần sửa', 'my_work_revision_required'],
    ['Cong viec cua toi da check in', 'my_work_checked_in'],
    ['Công việc của tôi đang chờ kết quả', 'my_work_awaiting_result'],
    ['Tôi có nhiệm vụ nào chờ kết quả?', 'my_work_awaiting_result'],
    ['Việc của tôi hiện đang chờ kết quả', 'my_work_awaiting_result'],
    ['Việc tôi đang chờ kết quả', 'my_work_awaiting_result'],
    ['Tôi đang chờ kết quả gì?', 'my_work_awaiting_result'],
    ['Việc của tôi phải sửa', 'my_work_revision_required'],
    ['Tôi có đầu việc nào đã check-in rồi?', 'my_work_checked_in'],
    ['Tôi có dự án nào đã hoàn thành?', 'my_projects_completed'],
    ['Công việc của tôi phải làm trong 7 ngày tới', 'my_work_due_soon'],
    ['Công việc của tôi chưa check-in', 'my_work_not_checked_in'],
    ['Công việc của tôi đã hoàn thành', 'my_work_completed'],
    ['Cong viec cua toi dang mo', 'my_work_open'],
    ['Công việc của tôi chưa bắt đầu', 'my_work_not_started'],
    ['Danh sách đối tác', 'organizations'],
    ['Co quan chinh quyen nao dang hop tac?', 'organizations'],
    ['Tư vấn thẩm tra đang có trong hệ thống', 'organizations'],
    ['Tu van thiet ke cua du an D2503', 'organizations'],
    ['Tư vấn môi trường/ IRC/ ERC của dự án D2504', 'organizations'],
    ['Hồ sơ năng lực Công ty Tư vấn Thiết kế Alpha', 'organizations'],
    ['Thông tin liên hệ Công ty Tư vấn Thiết kế Alpha', 'organizations'],
    ['Công ty Alpha đang hợp tác với dự án nào?', 'organizations'],
    ['Email Công ty Alpha', 'organizations'],
    ['Email của Alpha là gì?', 'organizations'],
    ['Địa chỉ Sở Xây dựng Quảng Ngãi?', 'organizations'],
    ['Các file portfolio của Alpha', 'organizations'],
    ['SĐT Công ty Alpha', 'organizations'],
    ['Những ai liên hệ Công ty Alpha?', 'organizations'],
    ['Đối tác nào tham gia D2503?', 'organizations'],
    ['Đối tác Công ty Tư vấn Thiết kế Alpha đang ở dự án nào?', 'organizations'],
    ['Đối tác nào tại Đà Nẵng?', 'organizations'],
    ['Đối tác loại IRC nào?', 'organizations'],
    ['Địa chỉ Công ty Tư vấn Thiết kế Alpha', 'organizations'],
    ['Tên tệp hồ sơ năng lực Công ty Tư vấn Thiết kế Alpha', 'organizations'],
    ['Dự án nào ở Huế?', 'projects_summary'],
    ['Đầu việc nào không áp dụng?', 'work_items_not_applicable'],
    ['Đầu việc nào liên kết từ bước?', 'work_items_linked'],
    ['Revision hiện hành của Tờ trình quy hoạch là gì?', 'work_items_status'],
    ['Tờ trình quy hoạch đã check-in bao nhiêu lần?', 'work_items_status'],
    ['Tờ trình quy hoạch đã check-in mấy lần?', 'work_items_status'],
    ['Hồ sơ bản vẽ chưa check-in đang ở revision nào?', 'work_items_status'],
    ['Thủ tục Đấu nối hạ tầng D2504 dài bao lâu?', 'project_detail'],
    ['Trong D2503, quy hoạch đã xong mấy hồ sơ?', 'project_detail'],
    ['Giấy tờ pháp lý D2503 tiến độ bao nhiêu?', 'project_detail'],
    ['Thuyết minh quy hoạch có cần sửa không?', 'work_items_status'],
    ['Công văn lấy ý kiến đã được phân công chưa?', 'work_items_status'],
    ['IRC đã hoàn thành chưa?', 'work_items_status'],
    ['ERC có quá hạn không?', 'work_items_status'],
    ['Quyết định phê duyệt của Tờ trình D2503 đã có chưa?', 'work_items_results'],
    ['Đấu nối hạ tầng của D2504 thực hiện trong mấy ngày?', 'project_detail'],
    ['Tờ trình quy hoạch do ai thực hiện?', 'work_items_status'],
    ['Tôi còn việc nào đang đợi kết quả?', 'my_work_awaiting_result'],
    ['Việc của tôi đang cần chỉnh sửa', 'my_work_revision_required'],
    ['Nhiệm vụ tôi đã check in gồm những gì?', 'my_work_checked_in'],
    ['Sở Xây dựng Quảng Ngãi nằm ở đâu?', 'organizations'],
    ['Công văn lấy ý kiến đã giao cho ai?', 'work_items_status'],
    ['ERC đang quá hạn phải không?', 'work_items_status'],
    ['Hồ sơ bản vẽ đã check-in rồi phải không?', 'work_items_status'],
    ['Đối tác Alpha chỉ làm D2503 đúng không?', 'organizations'],
    ['Hồ sơ năng lực Alpha cần những gì?', 'organizations'],
    ['Cho tôi danh sách dự án đã xong.', 'projects_completed'],
    ['Dự án nào sắp hết hạn?', 'projects_due_soon'],
    ['Dự án nào chưa có hồ sơ?', 'projects_unstarted'],
    ['D2504 bước đấu nối hiện có bao nhiêu hồ sơ đã xong?', 'project_detail'],
    ['Bước pháp lý D2507 có ai được giao chưa?', 'project_detail'],
    ['Đầu việc cần chỉnh lại gồm gì?', 'work_items_revision_required'],
    ['Đầu việc đang chờ phản hồi', 'work_items_awaiting_result'],
    ['Việc nào của tôi chưa nộp?', 'my_work_not_checked_in'],
    ['Dự án tôi tham gia sắp hết hạn', 'my_projects_due_soon'],
    ['Việc của tôi đã hoàn tất', 'my_work_completed'],
    ['Phương đang tham gia dự án nào?', 'projects_by_assignee'],
    ['Dự án của Nguyễn Lê Linh Giang?', 'projects_by_assignee'],
    ['Hồ sơ nào chưa nộp revision?', 'work_items_not_checked_in'],
    ['Thuyết minh quy hoạch đang ở bản R mấy?', 'work_items_status'],
    ['Kết quả cuối của tờ trình quy hoạch D2503 có chưa?', 'work_items_results'],
    ['Dự án D2503 có đủ điều kiện khởi công không?', 'project_readiness_hybrid'],
    ['D2503 có đủ điều kiện khởi công không?', 'project_readiness_hybrid'],
    ['Dự án nào đã sẵn sàng khởi công?', 'projects_readiness_hybrid'],
    ['Theo tiến độ, dự án D2503 đã sẵn sàng khởi công chưa?', 'project_readiness'],
    ['Trên DLegal, dự án nào đã sẵn sàng khởi công?', 'projects_readiness'],
    ['Dự án nào đã hoàn tất bước Thông báo khởi công trên DLegal?', 'projects_step_status'],
    ['Dự án nào trễ hạn bước Môi trường?', 'projects_step_status'],
    ['Dự án nào đã hoàn thành bước 8?', 'projects_step_status'],
    ['Dự án nào đang thực hiện bước 3?', 'projects_step_status'],
    ['Dự án nào chưa bắt đầu bước 1?', 'projects_step_status'],
    ['Dự án nào quá hạn bước 2?', 'projects_step_status'],
    ['Dự án nào đã hoàn thành bước số 8?', 'projects_step_status'],
    ['Dự án nào đã hoàn thành bước thứ 8?', 'projects_step_status'],
    ['Dự án nào trễ hạn thủ tục 2?', 'projects_step_status']
];

const nonApplicationCases = [
    'Dự án <10 ha thì làm quy hoạch gì?',
    'Theo quy định pháp luật, thẩm quyền phê duyệt dự án thuộc cơ quan nào?',
    'Hồ sơ quy hoạch 1/500 gồm những gì?',
    'Gửi tôi mẫu tờ trình quy hoạch tổng mặt bằng',
    'Mẫu tờ trình của dự án D2503',
    'Nghị định nào quy định về giấy phép xây dựng?',
    'Tư vấn thiết kế cần chứng chỉ hoặc điều kiện gì?',
    'Hồ sơ năng lực của tổ chức tư vấn thiết kế cần những gì?',
    'Danh sách đối tác nào cần chứng chỉ năng lực theo pháp luật?',
    'Đối tác trong hệ thống có cần giấy phép xây dựng theo luật không?',
    'Cơ quan chính quyền nào có thẩm quyền phê duyệt quy hoạch 1/500?',
    'Đối tác trong hệ thống có cần giấy phép xây dựng không?',
    'Danh sách đối tác nào cần chứng chỉ năng lực?',
    'Tư vấn thiết kế trong danh bạ có đủ điều kiện năng lực không?',
    'Tư vấn môi trường trong hệ thống phải có giấy phép nào?',
    'Đơn vị tư vấn IRC đang hợp tác D2503 có cần chứng chỉ gì?',
    'Hồ sơ năng lực Công ty Alpha cần có gì?',
    'Đối tác nào đủ điều kiện thực hiện PCCC?',
    'Dự án D2503 có đủ điều kiện khởi công về mặt pháp lý không?',
    'Dự án D2503 có thể thi công xây dựng hạng mục nào?',
    'Dự án D2503 đủ điều kiện khởi công theo quy định hiện hành?',
    'Dự án D2503 khởi công hợp pháp chưa?',
    'Dự án D2503 đủ điều kiện khởi công theo hồ sơ pháp lý hiện có?',
    'Dự án nào đã hoàn thành bước 8 theo quy định pháp luật?',
    'Dự án nào phải làm quy hoạch 1/500?',
    'Dự án nào thuộc đối tượng lập báo cáo đánh giá tác động môi trường?',
    'Dự án nào được miễn giấy phép xây dựng?',
    'Dự án nào phải thẩm duyệt PCCC?',
    'Bước nào cần cơ quan nhà nước phê duyệt?',
    'Thủ tục nào bắt buộc cho dự án cải tạo?',
    'Dự án nào cần làm PCCC?',
    'Dự án nào cần lập quy hoạch 1/500?',
    'D2503 cần cơ quan nào phê duyệt?',
    'Thời hạn giải quyết thủ tục quy hoạch là bao lâu?',
    'Đối tác Alpha có đủ năng lực không?',
    'Khi nào dự án D2503 hết hạn giấy phép?',
    'Quyết định phê duyệt D2503 có hiệu lực bao lâu?'
];

let answerAssertionCount = 0;

function expectIncludes(answer, expected, label) {
    const values = Array.isArray(expected) ? expected : [expected];
    for (const value of values) {
        assert.equal(
            answer.includes(value),
            true,
            `${label}: câu trả lời thiếu "${value}".\nCâu trả lời thực tế:\n${answer}`
        );
        answerAssertionCount += 1;
    }
}

function expectExcludes(answer, unexpected, label) {
    const values = Array.isArray(unexpected) ? unexpected : [unexpected];
    for (const value of values) {
        assert.equal(
            answer.includes(value),
            false,
            `${label}: câu trả lời không được chứa "${value}".\nCâu trả lời thực tế:\n${answer}`
        );
        answerAssertionCount += 1;
    }
}

function askWithSnapshot(question, snapshot = snapshotFixture) {
    const result = createAnswer(question, snapshot);
    assert.equal(result.matched, true, `Router phải nhận diện câu hỏi dữ liệu ứng dụng: ${question}`);
    assert.equal(result.sourceStatus, APP_DATA_STATUS, `Sai sourceStatus cho câu hỏi: ${question}`);
    assert.equal(result.dataRevision, snapshot.projectRevision, `Sai project revision cho câu hỏi: ${question}`);
    assert.equal(result.generatedAt, snapshot.generatedAt, `Sai thời điểm snapshot cho câu hỏi: ${question}`);
    assert.match(result.answer, /^Theo dữ liệu đang hiển thị trong DLegal:/);
    return result;
}

function ask(question) {
    return askWithSnapshot(question, snapshotFixture);
}

function testClassifier() {
    const mismatches = [];
    for (const [question, intent] of classifierCases) {
        const actual = classifyQuestion(question);
        if (actual !== intent) {
            mismatches.push(`"${question}": cần "${intent}", nhận "${actual || '(không nhận diện)'}"`);
        }
    }

    for (const question of nonApplicationCases) {
        const actual = classifyQuestion(question);
        if (actual !== '') {
            mismatches.push(`"${question}": không được router dữ liệu ứng dụng bắt, nhưng nhận "${actual}"`);
        }
    }

    if (mismatches.length) {
        assert.fail(`Phân loại sai ${mismatches.length} câu hỏi:\n- ${mismatches.join('\n- ')}`);
    }
}

function testNormalization() {
    assert.equal(normalizeText('Dự án nào đang bị trễ?'), 'du an nao dang bi tre');
    const normalized = normalizeSnapshot(snapshotFixture);
    assert.equal(normalized.projects.length, 4);
    assert.equal(normalized.workItems.length, 7);
    assert.equal(normalized.myWork.length, 3);
    assert.equal(normalized.organizations.length, 4);
    assert.equal(normalized.projects[0].name, 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2');
    assert.equal(normalized.organizations[0].name, 'Sở Xây dựng Quảng Ngãi');
    assert.equal(normalized.organizations[1].certificateCode, 'HĐXD-ALPHA-2026');
}

function testProjectPortfolioAnswers() {
    const summary = ask('Tổng quan các dự án hiện nay');
    expectIncludes(summary.answer, [
        'Hệ thống đang theo dõi 4 dự án',
        '1 dự án trễ hạn',
        '1 dự án sắp đến hạn',
        '2 dự án còn lại đúng tiến độ hoặc đã hoàn thành',
        'D2503',
        'D2504',
        'D2507',
        'D2410'
    ], 'Tổng quan dự án');

    const count = ask('Co may du an dang duoc theo doi?');
    expectIncludes(count.answer, 'Hệ thống hiện có 4 dự án', 'Đếm dự án');

    const procedureCount = ask('Tổng số đầu việc trong hệ thống là bao nhiêu?');
    expectIncludes(procedureCount.answer, [
        '44 đầu việc/hồ sơ',
        '18 bước thủ tục',
        '4 dự án'
    ], 'Đếm đầu việc và bước thủ tục');

    const myProjects = ask('Tôi đang tham gia dự án nào?');
    expectIncludes(myProjects.answer, [
        'Bạn đang tham gia 2 dự án qua 3 đầu việc được giao',
        'D2503',
        'D2504'
    ], 'Dự án tôi tham gia');
    expectExcludes(myProjects.answer, ['D2507', 'D2410'], 'Dự án tôi tham gia');

    const provinceCount = ask('Có bao nhiêu dự án ở Quảng Ngãi?');
    expectIncludes(provinceCount.answer, 'Hệ thống hiện có 2 dự án', 'Đếm dự án theo tỉnh/thành');

    const overdue = ask('Dự án nào đang bị trễ?');
    expectIncludes(overdue.answer, [
        'Hiện có 1 dự án đang bị trễ',
        'D2503',
        '20/07/2026',
        'trễ 8 ngày'
    ], 'Dự án quá hạn');
    expectExcludes(overdue.answer, ['D2504', 'D2507', 'D2410'], 'Dự án quá hạn');

    const namedOverdue = ask('D2503 có bị trễ không?');
    expectIncludes(namedOverdue.answer, [
        'Hiện có 1 dự án đang bị trễ',
        'D2503'
    ], 'Dự án cụ thể quá hạn');
    expectExcludes(namedOverdue.answer, ['D2504', 'D2507', 'D2410'], 'Dự án cụ thể quá hạn');

    const dueSoon = ask('Du an nao gan den han?');
    expectIncludes(dueSoon.answer, [
        'Hiện có 1 dự án sắp đến hạn trong 7 ngày',
        'D2504',
        '30/07/2026',
        'còn 2 ngày'
    ], 'Dự án sắp đến hạn');
    expectExcludes(dueSoon.answer, ['D2503', 'D2507'], 'Dự án sắp đến hạn');

    const namedDueSoon = ask('D2504 sắp đến hạn phải không?');
    expectIncludes(namedDueSoon.answer, [
        'Hiện có 1 dự án sắp đến hạn trong 7 ngày',
        'D2504'
    ], 'Dự án cụ thể sắp đến hạn');
    expectExcludes(namedDueSoon.answer, ['D2503', 'D2507', 'D2410'], 'Dự án cụ thể sắp đến hạn');

    const dueWithinFortyDays = ask('Dự án nào đến hạn trong 40 ngày?');
    expectIncludes(dueWithinFortyDays.answer, [
        'Hiện có 2 dự án sắp đến hạn trong 40 ngày',
        'D2504',
        'D2507'
    ], 'Dự án đến hạn theo khoảng ngày');
    expectExcludes(dueWithinFortyDays.answer, ['D2503', 'D2410'], 'Dự án đến hạn theo khoảng ngày');

    const province = ask('Dự án nào ở Quảng Ngãi?');
    expectIncludes(province.answer, [
        'Hệ thống đang theo dõi 2 dự án',
        'D2503',
        'D2410'
    ], 'Dự án theo tỉnh/thành');
    expectExcludes(province.answer, ['D2504', 'D2507'], 'Dự án theo tỉnh/thành');

    const shortProvince = ask('Dự án nào ở Đà Nẵng?');
    expectIncludes(shortProvince.answer, [
        'Hệ thống đang theo dõi 2 dự án',
        'D2504',
        'D2507'
    ], 'Dự án theo tỉnh/thành có tên ngắn');
    expectExcludes(shortProvince.answer, ['D2503', 'D2410'], 'Dự án theo tỉnh/thành có tên ngắn');

    const assignmentGap = ask('Dự án nào thiếu người phụ trách?');
    expectIncludes(assignmentGap.answer, [
        'Hiện có 2 dự án còn đầu việc chưa có người phụ trách',
        'D2503',
        'D2507'
    ], 'Dự án thiếu người phụ trách');
    expectExcludes(assignmentGap.answer, ['D2504', 'D2410'], 'Dự án thiếu người phụ trách');

    const lowProgress = ask('Du an nao tien do thap?');
    expectIncludes(lowProgress.answer, [
        'Hiện có 2 dự án có tiến độ dưới 25%',
        'D2504',
        'D2507'
    ], 'Dự án tiến độ thấp');
    expectExcludes(lowProgress.answer, ['D2503', 'D2410'], 'Dự án tiến độ thấp');

    const unstarted = ask('Dự án nào chưa khởi động?');
    expectIncludes(unstarted.answer, [
        'Hiện có 1 dự án chưa khởi động hồ sơ',
        'D2507'
    ], 'Dự án chưa khởi động');
    expectExcludes(unstarted.answer, ['D2503', 'D2504', 'D2410'], 'Dự án chưa khởi động');

    const completed = ask('Dự án nào đã hoàn thành?');
    expectIncludes(completed.answer, [
        'Hiện có 1 dự án đã hoàn thành toàn bộ lộ trình áp dụng',
        'D2410',
        'tiến độ 100%'
    ], 'Dự án đã hoàn thành');
    expectExcludes(completed.answer, ['D2503', 'D2504', 'D2507'], 'Dự án đã hoàn thành');

    const onTrack = ask('Du an nao dung tien do?');
    expectIncludes(onTrack.answer, [
        'Hiện có 1 dự án đang đúng tiến độ',
        'D2507'
    ], 'Dự án đúng tiến độ');
    expectExcludes(onTrack.answer, ['D2503', 'D2504', 'D2410'], 'Dự án đúng tiến độ');

    const bottlenecks = ask('Dự án nào đang có điểm nghẽn?');
    expectIncludes(bottlenecks.answer, [
        'Hiện có 3 dự án có điểm cần ưu tiên xử lý',
        'D2503',
        'trễ deadline bước hiện hành',
        'D2504',
        'tiến độ dưới 25%',
        'D2507',
        'chưa khởi động hồ sơ'
    ], 'Điểm nghẽn dự án');
    expectExcludes(bottlenecks.answer, 'D2410', 'Điểm nghẽn dự án');
}

function testProjectDetailAnswers() {
    expectIncludes(
        ask('Chủ đầu tư D2503 là ai?').answer,
        'D2503: Chủ đầu tư là Công ty CP Alpha.',
        'Chủ đầu tư dự án'
    );
    expectIncludes(
        ask('Quy mo du an D2503 la gi?').answer,
        'D2503: Quy mô dự án là 12 ha, 2 nhà xưởng.',
        'Quy mô dự án'
    );
    expectIncludes(
        ask('D2503 nằm ở khu công nghiệp nào?').answer,
        'D2503: Khu công nghiệp/CCN là KCN VSIP Quảng Ngãi.',
        'Khu công nghiệp'
    );
    expectIncludes(
        ask('Du an D2503 o tinh nao?').answer,
        'D2503: Địa điểm là Quảng Ngãi.',
        'Tỉnh/thành dự án'
    );

    const status = ask('Tình trạng, tiến độ và deadline của D2503');
    expectIncludes(status.answer, [
        'D2503 — Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
        'Trạng thái: Quá hạn; tiến độ 40%',
        'Bước hiện tại: Bước 2 — Quy hoạch dự án 1/500',
        '20/07/2026 (trễ 8 ngày)',
        'Hồ sơ hoàn thành: 4/10'
    ], 'Chi tiết dự án');

    const steps = ask('Các bước của dự án D2503');
    expectIncludes(steps.answer, [
        'D2503 áp dụng 2 bước',
        'Bước 1: Giấy tờ pháp lý của Chủ đầu tư — Hoàn thành, 100%',
        'Bước 2: Quy hoạch dự án 1/500 — Quá hạn, 40%'
    ], 'Danh sách bước dự án');

    expectIncludes(
        ask('D2503 có bao nhiêu bước thủ tục?').answer,
        'D2503 hiện áp dụng 2 bước thủ tục.',
        'Số bước thủ tục của dự án'
    );

    expectIncludes(
        ask('Bước 1 của D2503 đã hoàn thành chưa?').answer,
        'D2503 · Bước 1 — Giấy tờ pháp lý của Chủ đầu tư: Hoàn thành, tiến độ 100%, hoàn thành 3/3 đầu việc.',
        'Trạng thái bước cụ thể'
    );

    expectIncludes(
        ask('Deadline bước 1 của D2503 là ngày nào?').answer,
        [
            'D2503 · Bước 1 — Giấy tờ pháp lý của Chủ đầu tư',
            'deadline 30/06/2026'
        ],
        'Deadline bước cụ thể'
    );
    expectExcludes(
        ask('Deadline bước 1 của D2503 là ngày nào?').answer,
        '20/07/2026',
        'Deadline bước cụ thể'
    );

    const projectByName = ask('Tiến độ dự án Freetex hiện tại?');
    expectIncludes(projectByName.answer, [
        'D2503 — Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
        'tiến độ 40%'
    ], 'Tìm dự án theo tên');

    const activeProject = ask('Dự án này đang ở bước nào?');
    expectIncludes(activeProject.answer, [
        'D2503 áp dụng 2 bước',
        'Bước 2: Quy hoạch dự án 1/500'
    ], 'Dự án đang mở');

    const unknownProject = ask('Dự án D9999 đang ở bước nào?');
    expectIncludes(
        unknownProject.answer,
        'Tôi chưa xác định được dự án cần xem',
        'Mã dự án không tồn tại'
    );
    expectExcludes(
        unknownProject.answer,
        'D2503 — Nhà máy gia công',
        'Mã dự án không tồn tại'
    );

    const multipleProjects = ask('Tình trạng D2503/D2504');
    expectIncludes(multipleProjects.answer, [
        'D2503 — Nhà máy gia công',
        'D2504 — Nhà máy sản xuất linh kiện Relats'
    ], 'Nhiều mã dự án trong một câu hỏi');

    const customCodeSnapshot = structuredClone(snapshotFixture);
    customCodeSnapshot.projects[0].id = 'project-da-0001';
    customCodeSnapshot.projects[0].code = 'DA-0001';
    customCodeSnapshot.activeProjectId = 'project-da-0001';
    customCodeSnapshot.workItems = [];
    customCodeSnapshot.myWork = [];
    const customCode = createAnswer('Tiến độ dự án DA-0001 hiện tại?', customCodeSnapshot);
    assert.equal(customCode.matched, true);
    expectIncludes(customCode.answer, [
        'DA-0001 — Nhà máy gia công',
        'tiến độ 40%'
    ], 'Mã dự án có dấu gạch nối');

    const readiness = ask('Dự án D2503 có đủ điều kiện khởi công không?');
    expectIncludes(readiness.answer, [
        'Câu hỏi có cả phần tiến độ và phần pháp lý',
        'phần pháp lý chưa được kết luận',
        'D2503: Dữ liệu tiến độ chưa đủ để xác nhận sẵn sàng khởi công',
        'Tiến độ dự án: 40%',
        'đã hoàn thành 1/2 bước',
        'Bước 2 — Quy hoạch dự án 1/500',
        'không tự kết luận dự án đủ điều kiện khởi công theo pháp luật'
    ], 'Đánh giá trạng thái sẵn sàng khởi công');

    const shortCodeReadiness = ask('D2503 có đủ điều kiện khởi công không?');
    assert.equal(shortCodeReadiness.intent, 'project_readiness_hybrid');
    expectIncludes(shortCodeReadiness.answer, [
        'D2503: Dữ liệu tiến độ chưa đủ để xác nhận sẵn sàng khởi công',
        'phần pháp lý chưa được kết luận'
    ], 'Đánh giá khởi công khi chỉ nêu mã dự án');

    const completedCommencementStep = ask('Dự án nào đã hoàn tất bước Thông báo khởi công trên DLegal?');
    assert.equal(completedCommencementStep.intent, 'projects_step_status');
    expectIncludes(completedCommencementStep.answer, [
        'Có 1 dự án đã hoàn thành bước “Giấy phép xây dựng và Thông báo khởi công”',
        'D2410',
        'Hoàn thành, tiến độ 100%'
    ], 'Lọc dự án theo trạng thái một bước thủ tục');
    expectExcludes(
        completedCommencementStep.answer,
        'đã hoàn thành toàn bộ lộ trình áp dụng',
        'Không được hiểu trạng thái một bước thành trạng thái toàn dự án'
    );

    const overduePlanningStep = ask('Dự án nào trễ hạn bước Quy hoạch?');
    assert.equal(overduePlanningStep.intent, 'projects_step_status');
    expectIncludes(overduePlanningStep.answer, [
        'Có 1 dự án đang quá hạn bước “Quy hoạch dự án 1/500”',
        'D2503',
        'Quá hạn, tiến độ 40%'
    ], 'Lọc dự án theo bước đang trễ hạn');

    const completedStepEight = ask('Dự án nào đã hoàn thành bước 8?');
    assert.equal(completedStepEight.intent, 'projects_step_status');
    expectIncludes(completedStepEight.answer, [
        'Có 1 dự án đã hoàn thành bước “Giấy phép xây dựng và Thông báo khởi công”',
        'D2410',
        'Hoàn thành, tiến độ 100%'
    ], 'Lọc dự án theo số bước');

    const activeStepThree = ask('Dự án nào đang thực hiện bước 3?');
    assert.equal(activeStepThree.intent, 'projects_step_status');
    expectIncludes(activeStepThree.answer, [
        'Có 1 dự án đang thực hiện bước “Đấu nối hạ tầng”',
        'D2504',
        'Đang thực hiện, tiến độ 30%'
    ], 'Lọc dự án theo bước số đang thực hiện');

    const unstartedStepOne = ask('Dự án nào chưa bắt đầu bước 1?');
    assert.equal(unstartedStepOne.intent, 'projects_step_status');
    expectIncludes(unstartedStepOne.answer, [
        'Có 1 dự án chưa bắt đầu bước “Giấy tờ pháp lý của Chủ đầu tư”',
        'D2507',
        'Chưa bắt đầu, tiến độ 0%'
    ], 'Lọc dự án theo bước số chưa bắt đầu');

    const overdueStepTwo = ask('Dự án nào quá hạn bước 2?');
    assert.equal(overdueStepTwo.intent, 'projects_step_status');
    expectIncludes(overdueStepTwo.answer, [
        'Có 1 dự án đang quá hạn bước “Quy hoạch dự án 1/500”',
        'D2503',
        'Quá hạn, tiến độ 40%'
    ], 'Lọc dự án theo bước số quá hạn');

    for (const question of [
        'Dự án nào đã hoàn thành bước số 8?',
        'Dự án nào đã hoàn thành bước thứ 8?'
    ]) {
        const aliasedStepEight = ask(question);
        assert.equal(aliasedStepEight.intent, 'projects_step_status');
        expectIncludes(aliasedStepEight.answer, [
            'Có 1 dự án đã hoàn thành bước “Giấy phép xây dựng và Thông báo khởi công”',
            'D2410'
        ], `Lọc dự án theo cách gọi ${question}`);
    }

    const overdueProcedureTwo = ask('Dự án nào trễ hạn thủ tục 2?');
    assert.equal(overdueProcedureTwo.intent, 'projects_step_status');
    expectIncludes(overdueProcedureTwo.answer, [
        'Có 1 dự án đang quá hạn bước “Quy hoạch dự án 1/500”',
        'D2503'
    ], 'Lọc dự án theo số thủ tục');

    const namedOrdinalStep = ask('Tiến độ D2503 ở bước thứ 2?');
    assert.equal(namedOrdinalStep.intent, 'project_detail');
    expectIncludes(namedOrdinalStep.answer, [
        'D2503 · Bước 2 — Quy hoạch dự án 1/500',
        'Quá hạn, tiến độ 40%'
    ], 'Tra cứu chi tiết dự án theo bước thứ N');

    const readyProjects = ask('Dự án nào đã sẵn sàng khởi công?');
    expectIncludes(readyProjects.answer, [
        'Câu hỏi này có cả phần tiến độ và phần pháp lý',
        'có 1 dự án đã hoàn tất bước Giấy phép xây dựng và Thông báo khởi công trên DLegal',
        'D2410',
        'tiến độ các bước 100%',
        'không phải kết luận pháp lý'
    ], 'Danh sách dự án sẵn sàng theo dữ liệu vận hành');

    const splitConstructionSnapshot = structuredClone(snapshotFixture);
    splitConstructionSnapshot.projects = [{
        id: 'project-split',
        code: 'D9999',
        name: 'Dự án tách bước khởi công',
        status: 'on-track',
        progress: 50,
        activeStepId: 8,
        activeStepTitle: 'Thông báo khởi công',
        enabledStepCount: 2,
        completedStepCount: 1,
        steps: [{
            id: 7,
            title: 'Giấy phép xây dựng',
            status: 'completed',
            progress: 100,
            done: 1,
            total: 1
        }, {
            id: 8,
            title: 'Thông báo khởi công',
            status: 'in_progress',
            progress: 0,
            done: 0,
            total: 1
        }]
    }];
    splitConstructionSnapshot.activeProjectId = 'project-split';
    const splitConstruction = createAnswer(
        'Theo tiến độ, dự án D9999 đã sẵn sàng khởi công chưa?',
        splitConstructionSnapshot
    );
    expectIncludes(splitConstruction.answer, [
        'Dữ liệu tiến độ chưa đủ để xác nhận sẵn sàng khởi công',
        'Bước 7 — Giấy phép xây dựng: Hoàn thành, 100%',
        'Bước 8 — Thông báo khởi công: Đang thực hiện, 0%'
    ], 'Workflow tách riêng giấy phép và thông báo khởi công');
    expectExcludes(
        splitConstruction.answer,
        'Đã hoàn tất bước Giấy phép xây dựng và Thông báo khởi công trên DLegal',
        'Không được kết luận sẵn sàng khi bước thông báo khởi công còn mở'
    );

    const truncatedReadinessSnapshot = structuredClone(snapshotFixture);
    truncatedReadinessSnapshot.projectsTruncated = true;
    truncatedReadinessSnapshot.projectTotalAvailable = 11;
    const truncatedReadyProjects = createAnswer('Dự án nào đã sẵn sàng khởi công?', truncatedReadinessSnapshot);
    expectIncludes(truncatedReadyProjects.answer, [
        'Đã tải 4/11 dự án hoặc một phần bước thủ tục',
        'kết quả trên có thể chưa đầy đủ'
    ], 'Cảnh báo snapshot readiness bị cắt');
}

function testWorkItemAnswers() {
    const overdue = ask('Đầu việc nào đang quá hạn?');
    expectIncludes(overdue.answer, [
        'Hiện có 1 đầu việc đang quá hạn',
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
        'Trần Văn Chương',
        'trễ 3 ngày',
        'R1'
    ], 'Đầu việc quá hạn');
    expectExcludes(overdue.answer, 'Tờ trình thẩm định/phê duyệt', 'Đầu việc quá hạn');

    const unassigned = ask('Nhiem vu nao chua phan cong?');
    expectIncludes(unassigned.answer, [
        'Hiện có 3 đầu việc chưa được phân công',
        'Công văn lấy ý kiến cộng đồng dân cư',
        'Văn bản chấp thuận đấu nối giao thông',
        'ERC (Giấy chứng nhận đăng ký doanh nghiệp)',
        'chưa phân công'
    ], 'Đầu việc chưa phân công');

    const dueSoon = ask('Đầu việc nào sắp đến hạn?');
    expectIncludes(dueSoon.answer, [
        'Hiện có 3 đầu việc sắp đến hạn trong 7 ngày',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'Thuyết minh Quy hoạch chi tiết xây dựng',
        'Văn bản chấp thuận đấu nối giao thông'
    ], 'Đầu việc sắp đến hạn');

    const dueWithinFortyDays = ask('Đầu việc nào đến hạn trong 40 ngày?');
    expectIncludes(dueWithinFortyDays.answer, [
        'Hiện có 5 đầu việc sắp đến hạn trong 40 ngày',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
    ], 'Đầu việc đến hạn theo khoảng ngày');
    expectExcludes(dueSoon.answer, [
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
        'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
    ], 'Đầu việc sắp đến hạn');

    const awaitingResult = ask('Đầu việc nào đang chờ kết quả?');
    expectIncludes(awaitingResult.answer, [
        'Hiện có 1 đầu việc đang chờ kết quả',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'Nguyễn Bình Phương',
        'R2'
    ], 'Đầu việc chờ kết quả');
    expectExcludes(awaitingResult.answer, 'Thuyết minh Quy hoạch', 'Đầu việc chờ kết quả');

    const revisionRequired = ask('Nhiem vu nao yeu cau sua doi?');
    expectIncludes(revisionRequired.answer, [
        'Hiện có 1 đầu việc cần chỉnh sửa',
        'Thuyết minh Quy hoạch chi tiết xây dựng',
        'Nguyễn Lê Linh Giang',
        'R3'
    ], 'Đầu việc cần chỉnh sửa');

    const checkedIn = ask('Đầu việc nào đã check-in?');
    expectIncludes(checkedIn.answer, [
        'đầu việc đã phát sinh check-in/revision',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'Thuyết minh Quy hoạch chi tiết xây dựng',
        'IRC (Chấp thuận chủ trương đầu tư)'
    ], 'Đầu việc đã check-in');
    expectExcludes(
        checkedIn.answer,
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
        'Revision dự kiến không phải đã check-in'
    );

    const notCheckedIn = ask('Đầu việc nào chưa check-in?');
    expectIncludes(notCheckedIn.answer, [
        'Hiện có 4 đầu việc chưa check-in',
        'Hồ sơ bản vẽ Quy hoạch chi tiết',
        'Công văn lấy ý kiến',
        'Văn bản chấp thuận đấu nối',
        'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
    ], 'Đầu việc chưa check-in');
    expectExcludes(notCheckedIn.answer, [
        'Tờ trình thẩm định/phê duyệt',
        'Thuyết minh Quy hoạch chi tiết',
        'IRC (Chấp thuận chủ trương đầu tư)'
    ], 'Đầu việc chưa check-in');

    const checkedInSubmission = ask('Tờ trình quy hoạch đã check-in chưa?');
    expectIncludes(checkedInSubmission.answer, [
        'Tìm thấy 1 đầu việc khớp với nội dung cần kiểm tra',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'Trạng thái check-in: đã check-in 2 lần',
        'revision hiện hành R2'
    ], 'Tờ trình đã check-in');
    expectExcludes(checkedInSubmission.answer, [
        'Thuyết minh Quy hoạch chi tiết xây dựng',
        'IRC (Chấp thuận chủ trương đầu tư)'
    ], 'Tờ trình đã check-in');

    const projectWork = ask('Đầu việc của dự án D2504');
    expectIncludes(projectWork.answer, [
        'Tìm thấy 1 đầu việc phù hợp',
        'D2504',
        'Văn bản chấp thuận đấu nối giao thông'
    ], 'Đầu việc theo dự án');
    expectExcludes(projectWork.answer, ['D2503', 'Hồ sơ bản vẽ Quy hoạch'], 'Đầu việc theo dự án');

    const completed = ask('Đầu việc nào đã hoàn thành?');
    expectIncludes(completed.answer, [
        'Hiện có 1 đầu việc đã hoàn thành',
        'IRC (Chấp thuận chủ trương đầu tư)'
    ], 'Đầu việc hoàn thành');
    expectExcludes(completed.answer, 'Tờ trình thẩm định/phê duyệt', 'Đầu việc hoàn thành');

    const inProgress = ask('Dau viec nao dang lam?');
    expectIncludes(inProgress.answer, [
        'Hiện có 3 đầu việc đang thực hiện',
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
        'Công văn lấy ý kiến cộng đồng dân cư',
        'Văn bản chấp thuận đấu nối giao thông'
    ], 'Đầu việc đang thực hiện');

    const notStarted = ask('Đầu việc nào chưa bắt đầu?');
    expectIncludes(notStarted.answer, [
        'Hiện có 1 đầu việc chưa bắt đầu',
        'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
    ], 'Đầu việc chưa bắt đầu');

    const openByProject = ask('D2503 có bao nhiêu đầu việc chưa xong?');
    expectIncludes(openByProject.answer, [
        'Hiện có 4 đầu việc chưa hoàn thành',
        'Hồ sơ bản vẽ Quy hoạch chi tiết',
        'Tờ trình thẩm định/phê duyệt',
        'Thuyết minh Quy hoạch',
        'Công văn lấy ý kiến'
    ], 'Đầu việc chưa xong theo dự án');
    expectExcludes(openByProject.answer, [
        'IRC (Chấp thuận chủ trương đầu tư)',
        'D2504'
    ], 'Đầu việc chưa xong theo dự án');

    const byAssignee = ask('Đầu việc của Nguyễn Bình Phương');
    expectIncludes(byAssignee.answer, [
        'Tìm thấy 1 đầu việc phù hợp',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'Nguyễn Bình Phương'
    ], 'Đầu việc theo người phụ trách');
    expectExcludes(byAssignee.answer, [
        'Hồ sơ bản vẽ Quy hoạch chi tiết',
        'Thuyết minh Quy hoạch chi tiết'
    ], 'Đầu việc theo người phụ trách');

    const comments = ask('Comment của đầu việc Tờ trình quy hoạch');
    expectIncludes(comments.answer, [
        'Tìm thấy 1 đầu việc có comment/ghi chú',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'Đã nộp hồ sơ, đang chờ cơ quan chuyên môn phản hồi.',
        '(đã xử lý)'
    ], 'Comment đầu việc');
    expectExcludes(comments.answer, 'Hồ sơ bản vẽ Quy hoạch chi tiết', 'Comment đầu việc');

    const finalResult = ask('Tờ trình quy hoạch có kết quả cuối cùng chưa?');
    expectIncludes(finalResult.answer, [
        'Tìm thấy 1 đầu việc phù hợp để kiểm tra kết quả cuối cùng',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'Kết quả cuối cùng: Quyết định phê duyệt Quy hoạch 1/500'
    ], 'Kết quả cuối cùng của đầu việc');
    expectExcludes(finalResult.answer, 'Thuyết minh Quy hoạch chi tiết', 'Kết quả cuối cùng của đầu việc');

    const correspondence = ask('Văn bản đến/đi của Tờ trình quy hoạch');
    expectIncludes(correspondence.answer, [
        'Tìm thấy 1 đầu việc phù hợp để kiểm tra văn bản đến/đi',
        'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
        'chọn tab “Văn bản”'
    ], 'Văn bản đến/đi của đầu việc');
    expectExcludes(correspondence.answer, 'Thuyết minh Quy hoạch chi tiết', 'Văn bản đến/đi của đầu việc');

    const completedIrc = ask('Hồ sơ IRC đã hoàn thành chưa?');
    expectIncludes(completedIrc.answer, [
        'Tìm thấy 1 đầu việc khớp với nội dung cần kiểm tra',
        'IRC (Chấp thuận chủ trương đầu tư)',
        'Đánh giá hoàn thành: đã hoàn thành'
    ], 'Hồ sơ IRC hoàn thành');
    expectExcludes(completedIrc.answer, 'Sở Xây dựng Quảng Ngãi', 'Hồ sơ IRC hoàn thành');

    const myWork = ask('Nhung nhiem vu toi duoc giao');
    expectIncludes(myWork.answer, [
        'Bạn đang được giao 3 đầu việc',
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
        'IRC (Chấp thuận chủ trương đầu tư)',
        'Biên bản nghiệm thu đấu nối'
    ], 'Công việc của tôi');

    const myOverdue = ask('Công việc của tôi đang quá hạn');
    expectIncludes(myOverdue.answer, [
        'Bạn có 1 đầu việc đang quá hạn',
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500'
    ], 'Công việc của tôi quá hạn');

    const myDueSoon = ask('Cong viec cua toi sap den han');
    expectIncludes(myDueSoon.answer, [
        'Bạn có 1 đầu việc sắp đến hạn trong 7 ngày',
        'Biên bản nghiệm thu đấu nối'
    ], 'Công việc của tôi sắp đến hạn');

    const myCheckedIn = ask('Cong viec cua toi da check in');
    expectIncludes(myCheckedIn.answer, [
        'Bạn có 2 đầu việc đã phát sinh check-in/revision',
        'IRC (Chấp thuận chủ trương đầu tư)',
        'Biên bản nghiệm thu đấu nối'
    ], 'Công việc của tôi đã check-in');
    expectExcludes(
        myCheckedIn.answer,
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
        'Công việc có revision dự kiến không phải đã check-in'
    );

    const myAwaitingResult = ask('Công việc của tôi đang chờ kết quả');
    expectIncludes(myAwaitingResult.answer, [
        'Bạn có 1 đầu việc đang chờ kết quả',
        'Biên bản nghiệm thu đấu nối'
    ], 'Công việc của tôi đang chờ kết quả');
    expectExcludes(myAwaitingResult.answer, 'IRC (Chấp thuận chủ trương đầu tư)', 'Công việc của tôi đang chờ kết quả');

    const myNotCheckedIn = ask('Công việc của tôi chưa check-in');
    expectIncludes(myNotCheckedIn.answer, [
        'Bạn có 1 đầu việc chưa check-in',
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500'
    ], 'Công việc của tôi chưa check-in');
    expectExcludes(myNotCheckedIn.answer, [
        'IRC (Chấp thuận chủ trương đầu tư)',
        'Biên bản nghiệm thu đấu nối'
    ], 'Công việc của tôi chưa check-in');

    const myCompleted = ask('Công việc của tôi đã hoàn thành');
    expectIncludes(myCompleted.answer, [
        'Bạn có 1 đầu việc đã hoàn thành',
        'IRC (Chấp thuận chủ trương đầu tư)'
    ], 'Công việc của tôi đã hoàn thành');

    const myOpen = ask('Cong viec cua toi dang mo');
    expectIncludes(myOpen.answer, [
        'Bạn có 2 đầu việc đang mở',
        'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
        'Biên bản nghiệm thu đấu nối'
    ], 'Công việc của tôi đang mở');

    const myNeedsRevision = ask('Công việc của tôi cần sửa');
    expectIncludes(myNeedsRevision.answer, [
        'Bạn có 0 đầu việc cần chỉnh sửa',
        'Không có đầu việc phù hợp'
    ], 'Công việc của tôi cần sửa');
}

function testOrganizationAnswers() {
    const all = ask('Danh sách đối tác');
    expectIncludes(all.answer, [
        'Tìm thấy 4 tổ chức/đối tác phù hợp',
        'Sở Xây dựng Quảng Ngãi',
        'Công ty Tư vấn Thiết kế Alpha',
        'Công ty Tư vấn Thẩm tra Beta',
        'Công ty Môi trường Xanh'
    ], 'Danh sách tổ chức');

    const government = ask('Co quan chinh quyen nao dang hop tac?');
    expectIncludes(government.answer, [
        'Tìm thấy 1 tổ chức/đối tác phù hợp',
        'Sở Xây dựng Quảng Ngãi',
        'Cơ quan chính quyền'
    ], 'Cơ quan chính quyền');
    expectExcludes(government.answer, 'Công ty Tư vấn Thiết kế Alpha', 'Cơ quan chính quyền');

    const designByProject = ask('Tu van thiet ke cua du an D2503');
    expectIncludes(designByProject.answer, [
        'Tìm thấy 1 tổ chức/đối tác phù hợp',
        'Công ty Tư vấn Thiết kế Alpha',
        'đang liên kết: D2503, D2504'
    ], 'Tư vấn thiết kế theo dự án');
    expectExcludes(designByProject.answer, 'Công ty Tư vấn Thẩm tra Beta', 'Tư vấn thiết kế theo dự án');

    const environmentByProject = ask('Tư vấn môi trường/ IRC/ ERC của dự án D2504');
    expectIncludes(environmentByProject.answer, [
        'Tìm thấy 1 tổ chức/đối tác phù hợp',
        'Công ty Môi trường Xanh',
        'Tư vấn môi trường/ IRC/ ERC',
        'đang liên kết: D2504'
    ], 'Tư vấn môi trường theo dự án');

    const capability = ask('Hồ sơ năng lực Công ty Tư vấn Thiết kế Alpha');
    expectIncludes(capability.answer, [
        'Tìm thấy 1 tổ chức/đối tác phù hợp',
        'Công ty Tư vấn Thiết kế Alpha',
        'hồ sơ năng lực: Thiết kế nhà máy công nghiệp',
        '3 tệp đính kèm'
    ], 'Hồ sơ năng lực tổ chức');
    expectExcludes(capability.answer, 'Công ty Tư vấn Thẩm tra Beta', 'Hồ sơ năng lực tổ chức');

    const contact = ask('Thông tin liên hệ Công ty Tư vấn Thiết kế Alpha');
    expectIncludes(contact.answer, [
        'Tìm thấy 1 tổ chức/đối tác phù hợp',
        'Nguyễn Văn An (Giám đốc dự án)',
        '0905123456',
        'an@alpha.example'
    ], 'Liên hệ tổ chức');
}

function testExtendedOperationalGaps() {
    const gapCases = [];
    const register = (name, test) => gapCases.push({ name, test });
    const createSpecialWorkItemSnapshot = () => {
        const specialSnapshot = structuredClone(snapshotFixture);
        specialSnapshot.workItems.push(
            {
                projectId: 'project-d2503',
                projectCode: 'D2503',
                projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
                stepId: 2,
                stepTitle: 'Quy hoạch dự án 1/500',
                itemIndex: 20,
                title: 'Báo cáo khảo sát địa chất',
                status: 'not_applicable',
                statusLabel: 'Không áp dụng',
                assigneeName: '',
                deadline: '',
                daysToDeadline: null,
                overdue: false,
                completed: false,
                hasCheckedIn: false,
                revisionLabel: ''
            },
            {
                projectId: 'project-d2503',
                projectCode: 'D2503',
                projectName: 'Nhà máy gia công, sản xuất sợi thun Freetex – Giai đoạn 2',
                stepId: 2,
                stepTitle: 'Quy hoạch dự án 1/500',
                itemIndex: 21,
                title: 'Hồ sơ pháp lý Chủ đầu tư',
                status: 'completed',
                statusLabel: 'Hoàn thành',
                assigneeName: '',
                deadline: '2026-06-30',
                daysToDeadline: -28,
                overdue: false,
                completed: true,
                hasCheckedIn: true,
                revisionLabel: 'Liên kết',
                linkedFromStepId: 1,
                linkedFromStepTitle: 'Giấy tờ pháp lý của Chủ đầu tư'
            }
        );
        return specialSnapshot;
    };

    register('Lọc đầu việc theo Bước 2 và D2503', () => {
        const result = ask('Đầu việc Bước 2 của D2503');
        expectIncludes(result.answer, [
            'Tìm thấy 4 đầu việc phù hợp',
            'Hồ sơ bản vẽ Quy hoạch chi tiết',
            'Tờ trình thẩm định/phê duyệt',
            'Thuyết minh Quy hoạch',
            'Công văn lấy ý kiến'
        ], 'Lọc Bước 2 D2503');
        expectExcludes(result.answer, 'IRC (Chấp thuận chủ trương đầu tư)', 'Lọc Bước 2 D2503');
    });

    register('Đếm hồ sơ hoàn thành của Bước 2 D2503', () => {
        const result = ask('Bước 2 D2503 có bao nhiêu hồ sơ hoàn thành?');
        expectIncludes(result.answer, [
            'D2503 · Bước 2 — Quy hoạch dự án 1/500',
            'hoàn thành 4/10 đầu việc'
        ], 'Hồ sơ hoàn thành Bước 2');
    });

    register('Lọc người phụ trách có tên ngắn Đỗ Ha', () => {
        const assigneeSnapshot = structuredClone(snapshotFixture);
        const item = assigneeSnapshot.workItems.find(candidate => candidate.projectCode === 'D2507');
        item.assigneeName = 'Đỗ Ha';
        const result = askWithSnapshot('Đầu việc của Đỗ Ha', assigneeSnapshot);
        expectIncludes(result.answer, [
            'Tìm thấy 1 đầu việc phù hợp',
            'ERC (Giấy chứng nhận đăng ký doanh nghiệp)',
            'Đỗ Ha'
        ], 'Đầu việc của Đỗ Ha');
        expectExcludes(result.answer, 'Nguyễn Bình Phương', 'Đầu việc của Đỗ Ha');
    });

    register('Đối tác Alpha và các dự án đang hợp tác', () => {
        const result = ask('Đối tác Công ty Tư vấn Thiết kế Alpha đang ở dự án nào?');
        expectIncludes(result.answer, [
            'Tìm thấy 1 tổ chức/đối tác phù hợp',
            'Công ty Tư vấn Thiết kế Alpha',
            'đang liên kết: D2503, D2504'
        ], 'Dự án của đối tác Alpha');
        expectExcludes(result.answer, 'Sở Xây dựng Quảng Ngãi', 'Dự án của đối tác Alpha');
    });

    register('Lọc đối tác theo Đà Nẵng', () => {
        const result = ask('Đối tác nào tại Đà Nẵng?');
        expectIncludes(result.answer, [
            'Tìm thấy 2 tổ chức/đối tác phù hợp',
            'Công ty Tư vấn Thiết kế Alpha',
            'Công ty Môi trường Xanh'
        ], 'Đối tác tại Đà Nẵng');
        expectExcludes(result.answer, [
            'Sở Xây dựng Quảng Ngãi',
            'Công ty Tư vấn Thẩm tra Beta'
        ], 'Đối tác tại Đà Nẵng');
    });

    register('Lọc đối tác theo IRC', () => {
        const result = ask('Đối tác loại IRC nào?');
        expectIncludes(result.answer, [
            'Tìm thấy 1 tổ chức/đối tác phù hợp',
            'Công ty Môi trường Xanh',
            'Tư vấn môi trường/ IRC/ ERC'
        ], 'Đối tác IRC');
        expectExcludes(result.answer, 'Công ty Tư vấn Thiết kế Alpha', 'Đối tác IRC');
    });

    register('Địa chỉ tổ chức', () => {
        const address = ask('Địa chỉ Công ty Tư vấn Thiết kế Alpha');
        expectIncludes(address.answer, [
            'Công ty Tư vấn Thiết kế Alpha',
            '123 Nguyễn Văn Linh, quận Hải Châu, Đà Nẵng'
        ], 'Địa chỉ đối tác');
    });

    register('Tên tệp hồ sơ năng lực', () => {
        const attachments = ask('Tên tệp hồ sơ năng lực Công ty Tư vấn Thiết kế Alpha');
        expectIncludes(attachments.answer, [
            'Hồ sơ năng lực Alpha 2026.pdf',
            'Portfolio nhà máy công nghiệp.pdf',
            'Chứng chỉ năng lực xây dựng.pdf'
        ], 'Tên tệp hồ sơ năng lực');
    });

    register('Comment chưa xử lý', () => {
        const result = ask('Comment đầu việc nào chưa xử lý?');
        expectIncludes(result.answer, [
            'Tìm thấy 1 đầu việc có comment/ghi chú',
            'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500',
            '(đang mở)'
        ], 'Comment chưa xử lý');
        expectExcludes(result.answer, [
            'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
            '(đã xử lý)'
        ], 'Comment chưa xử lý');
    });

    register('Tổng số bước đã hoàn thành', () => {
        const result = ask('Tổng cộng có bao nhiêu bước đã hoàn thành?');
        expectIncludes(result.answer, 'Hệ thống hiện có 10 bước thủ tục đã hoàn thành', 'Tổng bước hoàn thành');
    });

    register('Công việc của tôi chưa bắt đầu', () => {
        const personalSnapshot = structuredClone(snapshotFixture);
        personalSnapshot.myWork.push({
            ...personalSnapshot.workItems.find(candidate => candidate.projectCode === 'D2507'),
            assigneeName: 'Trần Văn Chương',
            isMine: true
        });
        const result = askWithSnapshot('Công việc của tôi chưa bắt đầu', personalSnapshot);
        expectIncludes(result.answer, [
            'Bạn có 1 đầu việc chưa bắt đầu',
            'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
        ], 'Công việc của tôi chưa bắt đầu');
        expectExcludes(result.answer, 'Hồ sơ bản vẽ Quy hoạch chi tiết', 'Công việc của tôi chưa bắt đầu');
    });

    register('Dự án của tôi quá hạn', () => {
        const overdue = ask('Dự án của tôi đang quá hạn?');
        expectIncludes(overdue.answer, [
            'Bạn có 1 dự án đang quá hạn',
            'D2503'
        ], 'Dự án của tôi quá hạn');
        expectExcludes(overdue.answer, 'D2504', 'Dự án của tôi quá hạn');
    });

    register('Dự án của tôi sắp đến hạn', () => {
        const dueSoon = ask('Dự án của tôi sắp đến hạn?');
        expectIncludes(dueSoon.answer, [
            'Bạn có 1 dự án sắp đến hạn trong 7 ngày',
            'D2504'
        ], 'Dự án của tôi sắp đến hạn');
        expectExcludes(dueSoon.answer, 'D2503', 'Dự án của tôi sắp đến hạn');
    });

    register('Revision hiện hành', () => {
        const currentRevision = ask('Revision hiện hành của Tờ trình quy hoạch là gì?');
        expectIncludes(currentRevision.answer, [
            'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
            'R2'
        ], 'Revision hiện hành');
    });

    register('Số lần check-in', () => {
        const checkInCount = ask('Tờ trình quy hoạch đã check-in bao nhiêu lần?');
        expectIncludes(checkInCount.answer, [
            'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
            'đã check-in 2 lần',
            'revision hiện hành R2'
        ], 'Số lần check-in');
    });

    register('Khoảng hạn trong vòng 40 ngày', () => {
        const projects = ask('Dự án nào đến hạn trong vòng 40 ngày?');
        expectIncludes(projects.answer, [
            'Hiện có 2 dự án sắp đến hạn trong 40 ngày',
            'D2504',
            'D2507'
        ], 'Dự án trong vòng 40 ngày');
        expectExcludes(projects.answer, 'D2503', 'Dự án trong vòng 40 ngày');

        const workItems = ask('Đầu việc nào đến hạn trong vòng 40 ngày?');
        expectIncludes(workItems.answer, [
            'Hiện có 5 đầu việc sắp đến hạn trong 40 ngày',
            'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
        ], 'Đầu việc trong vòng 40 ngày');
    });

    register('Lọc dự án theo Huế', () => {
        const hueSnapshot = structuredClone(snapshotFixture);
        hueSnapshot.projects.push({
            id: 'project-d2308',
            code: 'D2308',
            name: 'Nhà máy gia công Thạch Anh Chân Mây – Giai đoạn 2',
            province: 'Huế',
            investor: 'Công ty Thạch Anh',
            scale: '9 ha',
            industrialPark: 'KKT Chân Mây – Lăng Cô',
            status: 'on-track',
            progress: 2,
            activeStepId: 1,
            activeStepTitle: 'Giấy tờ pháp lý của Chủ đầu tư',
            activeDeadline: '2026-09-15',
            daysToDeadline: 49,
            assignmentGap: false,
            lowProgress: false,
            unstarted: false,
            enabledStepCount: 4,
            completedStepCount: 0,
            procedureTotal: 6,
            procedureDone: 0,
            steps: []
        });
        const result = askWithSnapshot('Dự án nào ở Huế?', hueSnapshot);
        expectIncludes(result.answer, [
            'Hệ thống đang theo dõi 1 dự án',
            'D2308',
            'Nhà máy gia công Thạch Anh Chân Mây'
        ], 'Dự án tại Huế');
        expectExcludes(result.answer, ['D2503', 'D2504', 'D2507', 'D2410'], 'Dự án tại Huế');
    });

    register('Đầu việc không áp dụng', () => {
        const specialSnapshot = createSpecialWorkItemSnapshot();
        const notApplicable = askWithSnapshot('Đầu việc nào không áp dụng?', specialSnapshot);
        expectIncludes(notApplicable.answer, [
            'Hiện có 1 đầu việc không áp dụng',
            'Báo cáo khảo sát địa chất',
            'Không áp dụng'
        ], 'Đầu việc không áp dụng');
        expectExcludes(notApplicable.answer, 'Hồ sơ pháp lý Chủ đầu tư', 'Đầu việc không áp dụng');
    });

    register('Đầu việc liên kết từ bước', () => {
        const specialSnapshot = createSpecialWorkItemSnapshot();
        const linked = askWithSnapshot('Đầu việc nào liên kết từ bước?', specialSnapshot);
        expectIncludes(linked.answer, [
            'Hiện có 1 đầu việc liên kết từ bước khác',
            'Hồ sơ pháp lý Chủ đầu tư',
            'Liên kết từ Bước 1 — Giấy tờ pháp lý của Chủ đầu tư'
        ], 'Đầu việc liên kết từ bước');
        expectExcludes(linked.answer, 'Báo cáo khảo sát địa chất', 'Đầu việc liên kết từ bước');
    });

    register('Tổng quan danh mục không bị hiểu nhầm là tỉnh/thành', () => {
        const result = ask('Tổng quan tình hình danh mục dự án');
        expectIncludes(result.answer, ['Hệ thống đang theo dõi 4 dự án', 'D2503', 'D2504'], 'Tổng quan danh mục dự án');
        expectExcludes(result.answer, 'Tôi chưa xác định được dự án', 'Tổng quan danh mục dự án');
    });

    register('Tìm chính xác dự án theo tên riêng', () => {
        const freetex = ask('Dự án Freetex đang ở giai đoạn nào?');
        expectIncludes(freetex.answer, ['D2503 — Nhà máy gia công, sản xuất sợi thun Freetex', 'Bước hiện tại: Bước 2'], 'Tìm dự án Freetex');
        expectExcludes(freetex.answer, ['D2504', 'D2507'], 'Tìm dự án Freetex');

        const kpVina = ask('Dự án Nhà máy linh kiện hàng không KP Vina đang ở bước nào?');
        expectIncludes(kpVina.answer, ['D2507 áp dụng 5 bước', 'Bước 1: Giấy tờ pháp lý của Chủ đầu tư'], 'Tìm dự án KP Vina');
        expectExcludes(kpVina.answer, ['D2503', 'D2504'], 'Tìm dự án KP Vina');
    });

    register('Tỉnh/thành không có dữ liệu không được trả toàn bộ dự án', () => {
        const result = ask('Dự án nào ở Huế?');
        expectIncludes(result.answer, 'Hệ thống đang theo dõi 0 dự án', 'Tỉnh/thành không có dự án');
        expectExcludes(result.answer, ['D2503', 'D2504', 'D2507', 'D2410'], 'Tỉnh/thành không có dự án');
    });

    register('Ngày bắt đầu, thời lượng và số đầu việc của bước', () => {
        expectIncludes(ask('Bước 2 D2503 bắt đầu ngày nào?').answer, 'ngày bắt đầu 09/07/2026', 'Ngày bắt đầu của bước');
        expectIncludes(ask('Ngày khởi động Bước 2 dự án D2503?').answer, 'ngày bắt đầu 09/07/2026', 'Ngày khởi động của bước');
        expectIncludes(ask('Ngày bắt đầu thủ tục Quy hoạch của D2503?').answer, ['Bước 2 — Quy hoạch dự án 1/500', 'ngày bắt đầu 09/07/2026'], 'Ngày bắt đầu của thủ tục theo tên');
        expectIncludes(ask('Bước 2 D2503 mất bao nhiêu ngày?').answer, 'thời lượng 23 ngày làm việc', 'Thời lượng của bước');
        expectIncludes(
            ask('Bước 2 D2503 có bao nhiêu đầu việc?').answer,
            ['có 10 đầu việc áp dụng', 'đã hoàn thành 4/10 đầu việc', 'đã giao 6/10'],
            'Số đầu việc của bước'
        );
        expectIncludes(
            ask('Bước quy hoạch D2503 có mấy hồ sơ?').answer,
            ['Bước 2 — Quy hoạch dự án 1/500', 'có 10 đầu việc áp dụng', 'đã hoàn thành 4/10 đầu việc'],
            'Số hồ sơ của bước theo tên'
        );
        expectIncludes(
            ask('Thủ tục quy hoạch D2503 tổng cộng mấy hồ sơ?').answer,
            ['Bước 2 — Quy hoạch dự án 1/500', 'có 10 đầu việc áp dụng', 'đã giao 6/10'],
            'Số hồ sơ của thủ tục theo tên'
        );
    });

    register('Cách hỏi chưa được giao người phụ trách', () => {
        const result = ask('Hồ sơ nào chưa được giao người phụ trách?');
        expectIncludes(result.answer, [
            'Hiện có 3 đầu việc chưa được phân công',
            'Công văn lấy ý kiến cộng đồng dân cư',
            'Văn bản chấp thuận đấu nối giao thông',
            'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
        ], 'Hồ sơ chưa được giao');
        expectExcludes(result.answer, 'Tờ trình thẩm định/phê duyệt', 'Hồ sơ chưa được giao');

        const paraphrase = ask('Những nhiệm vụ chưa được phân công là gì?');
        expectIncludes(paraphrase.answer, [
            'Hiện có 3 đầu việc chưa được phân công',
            'Công văn lấy ý kiến cộng đồng dân cư'
        ], 'Nhiệm vụ chưa được phân công');
        expectExcludes(paraphrase.answer, 'Tờ trình thẩm định/phê duyệt', 'Nhiệm vụ chưa được phân công');

        const unassignedAlias = ask('Các hồ sơ chưa gán người phụ trách');
        expectIncludes(unassignedAlias.answer, ['Hiện có 3 đầu việc chưa được phân công', 'Công văn lấy ý kiến cộng đồng dân cư'], 'Hồ sơ chưa gán người phụ trách');
        expectExcludes(unassignedAlias.answer, 'Tờ trình thẩm định/phê duyệt', 'Hồ sơ chưa gán người phụ trách');
    });

    register('Cách hỏi tự nhiên về người phụ trách và dự án tham gia', () => {
        const work = ask('Nguyễn Bình Phương đang làm gì?');
        expectIncludes(work.answer, ['Tìm thấy 1 đầu việc phù hợp', 'Tờ trình thẩm định/phê duyệt đồ án quy hoạch', 'Nguyễn Bình Phương'], 'Người phụ trách đang làm gì');
        expectExcludes(work.answer, 'Trần Văn Chương', 'Người phụ trách đang làm gì');

        const projects = ask('Dự án nào Nguyễn Bình Phương tham gia?');
        expectIncludes(projects.answer, ['Nguyễn Bình Phương đang tham gia 1 dự án', 'D2503'], 'Dự án người phụ trách tham gia');
        expectExcludes(projects.answer, ['D2504', 'D2507'], 'Dự án người phụ trách tham gia');

        const naturalProjects = ask('Nguyễn Bình Phương tham gia dự án gì?');
        expectIncludes(naturalProjects.answer, ['Nguyễn Bình Phương đang tham gia 1 dự án', 'D2503'], 'Dự án người phụ trách tham gia tự nhiên');
        expectExcludes(naturalProjects.answer, ['D2504', 'D2507'], 'Dự án người phụ trách tham gia tự nhiên');

        const presentProjects = ask('Nguyễn Bình Phương có mặt trong dự án nào?');
        expectIncludes(presentProjects.answer, ['Nguyễn Bình Phương đang tham gia 1 dự án', 'D2503'], 'Dự án có người phụ trách');
        expectExcludes(presentProjects.answer, ['D2504', 'D2507'], 'Dự án có người phụ trách');
    });

    register('Cách hỏi tự nhiên về công việc cá nhân', () => {
        const awaiting = ask('Tôi có nhiệm vụ nào chờ kết quả?');
        expectIncludes(awaiting.answer, ['Bạn có 1 đầu việc đang chờ kết quả', 'Biên bản nghiệm thu đấu nối'], 'Nhiệm vụ của tôi chờ kết quả');
        expectExcludes(awaiting.answer, 'Tờ trình thẩm định/phê duyệt', 'Nhiệm vụ của tôi chờ kết quả');

        const naturalAwaiting = ask('Việc của tôi hiện đang chờ kết quả');
        expectIncludes(naturalAwaiting.answer, ['Bạn có 1 đầu việc đang chờ kết quả', 'Biên bản nghiệm thu đấu nối'], 'Việc của tôi chờ kết quả');
        expectExcludes(naturalAwaiting.answer, 'Tờ trình thẩm định/phê duyệt', 'Việc của tôi chờ kết quả');

        const compactAwaiting = ask('Việc tôi đang chờ kết quả');
        expectIncludes(compactAwaiting.answer, ['Bạn có 1 đầu việc đang chờ kết quả', 'Biên bản nghiệm thu đấu nối'], 'Việc tôi chờ kết quả');
        expectExcludes(compactAwaiting.answer, 'Tờ trình thẩm định/phê duyệt', 'Việc tôi chờ kết quả');

        const dueSoon = ask('Công việc của tôi phải làm trong 7 ngày tới');
        expectIncludes(dueSoon.answer, ['Bạn có 1 đầu việc sắp đến hạn trong 7 ngày', 'Biên bản nghiệm thu đấu nối'], 'Công việc của tôi trong 7 ngày');
        expectExcludes(dueSoon.answer, ['Hồ sơ bản vẽ Quy hoạch chi tiết', 'IRC (Chấp thuận chủ trương đầu tư)'], 'Công việc của tôi trong 7 ngày');
    });

    register('Đối tác theo tên, dự án, tệp và toàn bộ liên hệ', () => {
        const projects = ask('Công ty Alpha đang hợp tác với dự án nào?');
        expectIncludes(projects.answer, ['Tìm thấy 1 tổ chức/đối tác phù hợp', 'Công ty Tư vấn Thiết kế Alpha', 'đang liên kết: D2503, D2504'], 'Dự án của Công ty Alpha');
        expectExcludes(projects.answer, 'Chủ đầu tư là Công ty CP Alpha', 'Dự án của Công ty Alpha');

        const byProject = ask('Đối tác nào tham gia D2503?');
        expectIncludes(byProject.answer, ['Tìm thấy 2 tổ chức/đối tác phù hợp', 'Sở Xây dựng Quảng Ngãi', 'Công ty Tư vấn Thiết kế Alpha'], 'Đối tác của D2503');
        expectExcludes(byProject.answer, ['Công ty Tư vấn Thẩm tra Beta', 'Công ty Môi trường Xanh'], 'Đối tác của D2503');

        const files = ask('Tệp đính kèm Công ty Alpha là gì?');
        expectIncludes(files.answer, ['3 tệp đính kèm', 'Hồ sơ năng lực Alpha 2026.pdf', 'Portfolio nhà máy công nghiệp.pdf'], 'Tệp đính kèm tổ chức');

        const contacts = ask('Những ai liên hệ Công ty Alpha?');
        expectIncludes(contacts.answer, [
            'Nguyễn Văn An (Giám đốc dự án)',
            'Trần Thị Bình (Điều phối hồ sơ)',
            '0905987654',
            'binh@alpha.example'
        ], 'Toàn bộ liên hệ tổ chức');

        const email = ask('Email của Alpha là gì?');
        expectIncludes(email.answer, [
            'Tìm thấy 1 tổ chức/đối tác phù hợp',
            'Công ty Tư vấn Thiết kế Alpha',
            'an@alpha.example'
        ], 'Email tổ chức theo tên rút gọn');
        expectExcludes(email.answer, 'Công ty Tư vấn Thẩm tra Beta', 'Email tổ chức theo tên rút gọn');
    });

    register('Revision dự kiến và cách hỏi mấy lần check-in', () => {
        const notCheckedIn = ask('Đầu việc Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500');
        expectIncludes(notCheckedIn.answer, 'R1 dự kiến', 'Revision chưa check-in');

        const checkInCount = ask('Tờ trình quy hoạch đã check-in mấy lần?');
        expectIncludes(checkInCount.answer, ['đã check-in 2 lần', 'revision hiện hành R2'], 'Số lần check-in bằng cách hỏi mấy lần');

        const drawingRevision = ask('Hồ sơ bản vẽ chưa check-in đang ở revision nào?');
        expectIncludes(drawingRevision.answer, ['Tìm thấy 1 đầu việc khớp với nội dung cần kiểm tra', 'Hồ sơ bản vẽ Quy hoạch chi tiết', 'Trạng thái check-in: chưa check-in', 'R1 dự kiến'], 'Revision hồ sơ bản vẽ chưa check-in');
        expectExcludes(drawingRevision.answer, ['Công văn lấy ý kiến cộng đồng dân cư', 'Văn bản chấp thuận đấu nối giao thông'], 'Revision hồ sơ bản vẽ chưa check-in');

        const drawingStatus = ask('Hồ sơ bản vẽ quy hoạch đã check-in chưa?');
        expectIncludes(drawingStatus.answer, ['Tìm thấy 1 đầu việc khớp với nội dung cần kiểm tra', 'Hồ sơ bản vẽ Quy hoạch chi tiết', 'Trạng thái check-in: chưa check-in', 'R1 dự kiến'], 'Trạng thái check-in hồ sơ bản vẽ');
        expectExcludes(drawingStatus.answer, ['Tờ trình thẩm định/phê duyệt', 'Thuyết minh Quy hoạch'], 'Trạng thái check-in hồ sơ bản vẽ');

        const falsePremise = ask('Tờ trình quy hoạch chưa check-in ở revision nào?');
        expectIncludes(falsePremise.answer, ['Tìm thấy 1 đầu việc khớp với nội dung cần kiểm tra', 'Tờ trình thẩm định/phê duyệt', 'Trạng thái check-in: đã check-in 2 lần', 'revision hiện hành R2'], 'Tiền đề sai về check-in tờ trình');
        expectExcludes(falsePremise.answer, ['Hồ sơ bản vẽ Quy hoạch chi tiết', 'Công văn lấy ý kiến'], 'Tiền đề sai về check-in tờ trình');
    });

    register('Biến thể vận hành theo bước, người, trạng thái và danh bạ', () => {
        expectIncludes(
            ask('Thủ tục Đấu nối hạ tầng D2504 dài bao lâu?').answer,
            ['D2504 · Bước 3 — Đấu nối hạ tầng', 'thời lượng chưa được cập nhật'],
            'Thời lượng thủ tục đấu nối'
        );
        expectIncludes(
            ask('Trong D2503, quy hoạch đã xong mấy hồ sơ?').answer,
            ['D2503 · Bước 2 — Quy hoạch dự án 1/500', 'có 10 đầu việc áp dụng', 'đã hoàn thành 4/10 đầu việc'],
            'Hồ sơ đã xong của thủ tục quy hoạch'
        );
        expectIncludes(
            ask('Giấy tờ pháp lý D2503 tiến độ bao nhiêu?').answer,
            ['D2503 · Bước 1 — Giấy tờ pháp lý của Chủ đầu tư', 'Hoàn thành, tiến độ 100%', 'hoàn thành 3/3 đầu việc'],
            'Tiến độ thủ tục giấy tờ pháp lý'
        );

        const missingPerson = ask('Đỗ Ha đang làm đầu việc gì?');
        expectIncludes(missingPerson.answer, 'Tôi chưa tìm thấy người phụ trách khớp với tên đã nhập', 'Người không có trong snapshot');
        expectExcludes(missingPerson.answer, ['Nguyễn Bình Phương', 'Trần Văn Chương'], 'Người không có trong snapshot');

        const namedPerson = ask('Công việc Nguyễn Lê Linh Giang là gì?');
        expectIncludes(namedPerson.answer, ['Tìm thấy 1 đầu việc phù hợp', 'Thuyết minh Quy hoạch chi tiết xây dựng', 'Nguyễn Lê Linh Giang'], 'Công việc theo tên người');
        expectExcludes(namedPerson.answer, 'Nguyễn Bình Phương', 'Công việc theo tên người');

        const submissionAssignee = ask('Ai đang làm Tờ trình quy hoạch?');
        expectIncludes(submissionAssignee.answer, ['Tờ trình thẩm định/phê duyệt đồ án quy hoạch', 'Người phụ trách: Nguyễn Bình Phương'], 'Người phụ trách Tờ trình');
        expectExcludes(submissionAssignee.answer, 'Thuyết minh Quy hoạch chi tiết', 'Người phụ trách Tờ trình');

        expectIncludes(ask('Tôi đang chờ kết quả gì?').answer, ['Bạn có 1 đầu việc đang chờ kết quả', 'Biên bản nghiệm thu đấu nối'], 'Tôi đang chờ kết quả');
        expectIncludes(ask('Việc của tôi phải sửa').answer, 'Bạn có 0 đầu việc cần chỉnh sửa', 'Việc của tôi phải sửa');
        expectIncludes(ask('Tôi có đầu việc nào đã check-in rồi?').answer, ['Bạn có 2 đầu việc đã phát sinh check-in/revision', 'IRC (Chấp thuận chủ trương đầu tư)', 'Biên bản nghiệm thu đấu nối'], 'Đầu việc của tôi đã check-in');
        expectIncludes(ask('Tôi có dự án nào đã hoàn thành?').answer, 'Bạn đang tham gia 0 dự án đã hoàn thành', 'Dự án của tôi đã hoàn thành');

        expectIncludes(ask('Địa chỉ Sở Xây dựng Quảng Ngãi?').answer, ['Tìm thấy 1 tổ chức/đối tác phù hợp', 'Sở Xây dựng Quảng Ngãi', 'địa chỉ: chưa cập nhật'], 'Địa chỉ Sở Xây dựng');
        expectIncludes(ask('Các file portfolio của Alpha').answer, ['Tìm thấy 1 tổ chức/đối tác phù hợp', 'Công ty Tư vấn Thiết kế Alpha', '3 tệp đính kèm', 'Portfolio nhà máy công nghiệp.pdf'], 'File portfolio Alpha');

        expectIncludes(ask('Thuyết minh quy hoạch có cần sửa không?').answer, ['Thuyết minh Quy hoạch chi tiết xây dựng', 'Đánh giá sửa đổi: đang cần chỉnh sửa'], 'Trạng thái sửa Thuyết minh');
        expectIncludes(ask('Công văn lấy ý kiến đã được phân công chưa?').answer, ['Công văn lấy ý kiến cộng đồng dân cư', 'Người phụ trách: chưa được phân công'], 'Phân công Công văn');
        expectIncludes(ask('IRC đã hoàn thành chưa?').answer, ['IRC (Chấp thuận chủ trương đầu tư)', 'Đánh giá hoàn thành: đã hoàn thành'], 'Trạng thái IRC');
        expectIncludes(ask('ERC có quá hạn không?').answer, ['ERC (Giấy chứng nhận đăng ký doanh nghiệp)', 'Đánh giá thời hạn: không quá hạn', 'deadline 31/08/2026'], 'Trạng thái thời hạn ERC');
        expectIncludes(ask('Quyết định phê duyệt của Tờ trình D2503 đã có chưa?').answer, ['Tờ trình thẩm định/phê duyệt đồ án quy hoạch', 'Kết quả cuối cùng: Quyết định phê duyệt Quy hoạch 1/500'], 'Kết quả phê duyệt Tờ trình');

        expectIncludes(ask('Đấu nối hạ tầng của D2504 thực hiện trong mấy ngày?').answer, ['D2504 · Bước 3 — Đấu nối hạ tầng', 'thời lượng chưa được cập nhật'], 'Thời lượng thủ tục bằng cách hỏi trong mấy ngày');
        expectIncludes(ask('Tờ trình quy hoạch do ai thực hiện?').answer, ['Tờ trình thẩm định/phê duyệt đồ án quy hoạch', 'Người phụ trách: Nguyễn Bình Phương'], 'Người thực hiện Tờ trình');
        expectIncludes(ask('Tôi còn việc nào đang đợi kết quả?').answer, ['Bạn có 1 đầu việc đang chờ kết quả', 'Biên bản nghiệm thu đấu nối'], 'Việc cá nhân đang đợi kết quả');
        expectIncludes(ask('Việc của tôi đang cần chỉnh sửa').answer, 'Bạn có 0 đầu việc cần chỉnh sửa', 'Việc cá nhân cần chỉnh sửa');
        expectIncludes(ask('Nhiệm vụ tôi đã check in gồm những gì?').answer, ['Bạn có 2 đầu việc đã phát sinh check-in/revision', 'IRC (Chấp thuận chủ trương đầu tư)', 'Biên bản nghiệm thu đấu nối'], 'Nhiệm vụ cá nhân đã check-in');
        expectIncludes(ask('Sở Xây dựng Quảng Ngãi nằm ở đâu?').answer, ['Tìm thấy 1 tổ chức/đối tác phù hợp', 'Sở Xây dựng Quảng Ngãi', 'địa chỉ: chưa cập nhật'], 'Vị trí Sở Xây dựng');
        expectIncludes(ask('Công văn lấy ý kiến đã giao cho ai?').answer, ['Công văn lấy ý kiến cộng đồng dân cư', 'Người phụ trách: chưa được phân công'], 'Người nhận Công văn');
        expectIncludes(ask('ERC đang quá hạn phải không?').answer, ['ERC (Giấy chứng nhận đăng ký doanh nghiệp)', 'Đánh giá thời hạn: không quá hạn'], 'ERC hỏi quá hạn bằng cách nói tự nhiên');
        expectIncludes(ask('Hồ sơ bản vẽ đã check-in rồi phải không?').answer, ['Hồ sơ bản vẽ Quy hoạch chi tiết', 'Trạng thái check-in: chưa check-in'], 'Hồ sơ bản vẽ hỏi check-in bằng cách nói tự nhiên');

        const alphaOnly = ask('Đối tác Alpha chỉ làm D2503 đúng không?');
        expectIncludes(alphaOnly.answer, ['Tìm thấy 1 tổ chức/đối tác phù hợp', 'Công ty Tư vấn Thiết kế Alpha', 'đang liên kết: D2503, D2504'], 'Đối tác Alpha và tiền đề dự án không đầy đủ');
        expectExcludes(alphaOnly.answer, ['Sở Xây dựng Quảng Ngãi', 'Công ty Tư vấn Thẩm tra Beta'], 'Đối tác Alpha và tiền đề dự án không đầy đủ');

        const alphaCapability = ask('Hồ sơ năng lực Alpha cần những gì?');
        expectIncludes(alphaCapability.answer, ['Tìm thấy 1 tổ chức/đối tác phù hợp', 'Công ty Tư vấn Thiết kế Alpha', 'hồ sơ năng lực: Thiết kế nhà máy công nghiệp', '3 tệp đính kèm'], 'Hồ sơ năng lực Alpha đã lưu');
        expectExcludes(alphaCapability.answer, 'Công ty Tư vấn Thẩm tra Beta', 'Hồ sơ năng lực Alpha đã lưu');
    });

    register('Fuzz cuối: danh sách dự án đã xong', () => {
        const result = ask('Cho tôi danh sách dự án đã xong.');
        expectIncludes(result.answer, [
            'Hiện có 1 dự án đã hoàn thành toàn bộ lộ trình áp dụng',
            'D2410',
            'Nhà máy sản xuất sợi và vải Mahang Dung Quất'
        ], 'Danh sách dự án đã xong');
        expectExcludes(result.answer, ['Bạn có 1 đầu việc', 'IRC (Chấp thuận chủ trương đầu tư)'], 'Danh sách dự án đã xong');
    });

    register('Fuzz cuối: dự án sắp hết hạn', () => {
        const result = ask('Dự án nào sắp hết hạn?');
        expectIncludes(result.answer, [
            'Hiện có 1 dự án sắp đến hạn trong 7 ngày',
            'D2504',
            'còn 2 ngày'
        ], 'Dự án sắp hết hạn');
        expectExcludes(result.answer, ['D2503', 'Tôi chưa xác định được dự án'], 'Dự án sắp hết hạn');
    });

    register('Fuzz cuối: dự án chưa có hồ sơ', () => {
        const result = ask('Dự án nào chưa có hồ sơ?');
        expectIncludes(result.answer, [
            'Hiện có 1 dự án chưa khởi động hồ sơ',
            'D2507',
            'Nhà máy linh kiện hàng không KP Vina'
        ], 'Dự án chưa có hồ sơ');
        expectExcludes(result.answer, ['Tìm thấy 7 đầu việc', 'D2503 · Bước 2'], 'Dự án chưa có hồ sơ');
    });

    register('Fuzz cuối: số hồ sơ đã xong của bước đấu nối', () => {
        const result = ask('D2504 bước đấu nối hiện có bao nhiêu hồ sơ đã xong?');
        expectIncludes(result.answer, [
            'D2504 · Bước 3 — Đấu nối hạ tầng',
            'có 6 đầu việc áp dụng',
            'đã hoàn thành 2/6 đầu việc',
            'đã giao 6/6'
        ], 'Số hồ sơ đã xong của bước đấu nối');
        expectExcludes(result.answer, 'Văn bản chấp thuận đấu nối giao thông', 'Số hồ sơ đã xong của bước đấu nối');
    });

    register('Fuzz cuối: phân công của bước pháp lý', () => {
        const result = ask('Bước pháp lý D2507 có ai được giao chưa?');
        expectIncludes(result.answer, [
            'D2507 · Bước 1 — Giấy tờ pháp lý của Chủ đầu tư',
            'đã giao 0/3'
        ], 'Phân công của bước pháp lý');
        expectExcludes(result.answer, 'Hồ sơ hoàn thành: 0/8', 'Phân công của bước pháp lý');
    });

    register('Fuzz cuối: đầu việc cần chỉnh lại', () => {
        const result = ask('Đầu việc cần chỉnh lại gồm gì?');
        expectIncludes(result.answer, [
            'Hiện có 1 đầu việc cần chỉnh sửa',
            'Thuyết minh Quy hoạch chi tiết xây dựng',
            'Nguyễn Lê Linh Giang'
        ], 'Đầu việc cần chỉnh lại');
        expectExcludes(result.answer, 'Tôi chưa tìm thấy người phụ trách', 'Đầu việc cần chỉnh lại');
    });

    register('Fuzz cuối: đầu việc chờ phản hồi', () => {
        const result = ask('Đầu việc đang chờ phản hồi');
        expectIncludes(result.answer, [
            'Hiện có 1 đầu việc đang chờ kết quả',
            'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
            'Nguyễn Bình Phương'
        ], 'Đầu việc chờ phản hồi');
        expectExcludes(result.answer, ['Tìm thấy 7 đầu việc', 'Hồ sơ bản vẽ Quy hoạch chi tiết'], 'Đầu việc chờ phản hồi');
    });

    register('Fuzz cuối: việc của tôi chưa nộp', () => {
        const result = ask('Việc nào của tôi chưa nộp?');
        expectIncludes(result.answer, [
            'Bạn có 1 đầu việc chưa check-in',
            'Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500'
        ], 'Việc của tôi chưa nộp');
        expectExcludes(result.answer, ['IRC (Chấp thuận chủ trương đầu tư)', 'Biên bản nghiệm thu đấu nối'], 'Việc của tôi chưa nộp');
    });

    register('Fuzz cuối: dự án của tôi sắp hết hạn', () => {
        const result = ask('Dự án tôi tham gia sắp hết hạn');
        expectIncludes(result.answer, [
            'Bạn có 1 dự án sắp đến hạn trong 7 ngày',
            'D2504',
            'còn 2 ngày'
        ], 'Dự án của tôi sắp hết hạn');
        expectExcludes(result.answer, 'D2503', 'Dự án của tôi sắp hết hạn');
    });

    register('Fuzz cuối: việc của tôi đã hoàn tất', () => {
        const result = ask('Việc của tôi đã hoàn tất');
        expectIncludes(result.answer, [
            'Bạn có 1 đầu việc đã hoàn thành',
            'IRC (Chấp thuận chủ trương đầu tư)'
        ], 'Việc của tôi đã hoàn tất');
        expectExcludes(result.answer, ['Hồ sơ bản vẽ Quy hoạch chi tiết', 'Biên bản nghiệm thu đấu nối'], 'Việc của tôi đã hoàn tất');
    });

    register('Fuzz cuối: tên rút gọn người phụ trách', () => {
        const result = ask('Phương đang tham gia dự án nào?');
        expectIncludes(result.answer, [
            'Nguyễn Bình Phương đang tham gia 1 dự án',
            'D2503',
            '1 đầu việc được giao'
        ], 'Tên rút gọn người phụ trách');
        expectExcludes(result.answer, ['Tôi chưa xác định được người phụ trách', 'D2504'], 'Tên rút gọn người phụ trách');
    });

    register('Fuzz cuối: dự án của người phụ trách', () => {
        const result = ask('Dự án của Nguyễn Lê Linh Giang?');
        expectIncludes(result.answer, [
            'Nguyễn Lê Linh Giang đang tham gia 1 dự án',
            'D2503',
            '1 đầu việc được giao'
        ], 'Dự án của người phụ trách');
        expectExcludes(result.answer, ['D2504', 'D2507', 'D2410'], 'Dự án của người phụ trách');
    });

    register('Fuzz cuối: hồ sơ chưa nộp revision', () => {
        const result = ask('Hồ sơ nào chưa nộp revision?');
        expectIncludes(result.answer, [
            'Hiện có 4 đầu việc chưa check-in',
            'Hồ sơ bản vẽ Quy hoạch chi tiết',
            'Công văn lấy ý kiến cộng đồng dân cư',
            'Văn bản chấp thuận đấu nối giao thông',
            'ERC (Giấy chứng nhận đăng ký doanh nghiệp)'
        ], 'Hồ sơ chưa nộp revision');
        expectExcludes(result.answer, ['Tờ trình thẩm định/phê duyệt', 'Thuyết minh Quy hoạch'], 'Hồ sơ chưa nộp revision');
    });

    register('Fuzz cuối: bản R của thuyết minh quy hoạch', () => {
        const result = ask('Thuyết minh quy hoạch đang ở bản R mấy?');
        expectIncludes(result.answer, [
            'Thuyết minh Quy hoạch chi tiết xây dựng',
            'R3'
        ], 'Bản R của thuyết minh quy hoạch');
        expectExcludes(result.answer, ['Tờ trình thẩm định/phê duyệt', 'Hồ sơ bản vẽ Quy hoạch chi tiết'], 'Bản R của thuyết minh quy hoạch');
    });

    register('Fuzz cuối: kết quả cuối của tờ trình', () => {
        const result = ask('Kết quả cuối của tờ trình quy hoạch D2503 có chưa?');
        expectIncludes(result.answer, [
            'Tờ trình thẩm định/phê duyệt đồ án quy hoạch',
            'Kết quả cuối cùng: Quyết định phê duyệt Quy hoạch 1/500'
        ], 'Kết quả cuối của tờ trình');
        expectExcludes(result.answer, ['Hồ sơ bản vẽ Quy hoạch chi tiết', 'Tôi chưa xác định được dự án'], 'Kết quả cuối của tờ trình');
    });

    register('Nhóm dự án và cấp công trình', () => {
        expectIncludes(ask('D2503 thuộc nhóm dự án nào?').answer, 'Nhóm dự án là Dự án Nhóm B', 'Nhóm dự án');
        expectIncludes(ask('D2503 là cấp công trình nào?').answer, 'Cấp công trình là Cấp công trình II', 'Cấp công trình');
    });

    register('Không trả toàn bộ đầu việc khi tên người không tồn tại', () => {
        const result = ask('Đầu việc của Người Không Tồn Tại');
        expectIncludes(result.answer, 'Tôi chưa tìm thấy người phụ trách khớp với tên đã nhập', 'Người phụ trách không tồn tại');
        expectExcludes(result.answer, ['Hồ sơ bản vẽ Quy hoạch', 'Tờ trình thẩm định'], 'Người phụ trách không tồn tại');
    });

    const failures = [];
    for (const gapCase of gapCases) {
        try {
            gapCase.test();
        } catch (error) {
            failures.push(`${gapCase.name}: ${error.message}`);
        }
    }
    if (failures.length) {
        assert.fail(`Còn ${failures.length}/${gapCases.length} gap dữ liệu ứng dụng:\n- ${failures.join('\n- ')}`);
    }
}

function testMissingApplicationData() {
    const loading = createAnswer('Dự án nào đang bị trễ?', {
        syncState: 'loading',
        generatedAt: '2026-07-28T10:15:30.000Z',
        projectRevision: 42,
        projects: snapshotFixture.projects
    });
    assert.equal(loading.matched, true);
    assert.match(loading.answer, /đang đồng bộ/i);

    const syncError = createAnswer('Đầu việc nào đang quá hạn?', {
        syncState: 'error',
        generatedAt: '2026-07-28T10:15:45.000Z',
        projectRevision: 42,
        projects: snapshotFixture.projects,
        workItems: snapshotFixture.workItems
    });
    assert.equal(syncError.matched, true);
    assert.match(syncError.answer, /chưa đồng bộ được/i);

    const result = createAnswer('Dự án nào đang bị trễ?', {
        generatedAt: '2026-07-28T10:16:00.000Z',
        projectRevision: 43,
        projects: []
    });
    assert.equal(result.matched, true);
    assert.equal(result.intent, 'projects_overdue');
    assert.match(result.answer, /Dữ liệu dự án chưa đồng bộ xong/);

    const legalQuestion = createAnswer('Nghị định nào quy định về giấy phép xây dựng?', snapshotFixture);
    assert.deepEqual(legalQuestion, { matched: false, intent: '', answer: '' });
}

function testSnapshotByteBudget() {
    const projects = Array.from({ length: 120 }, (_, index) => ({
        id: `project-${index}`,
        code: `DA-${String(index).padStart(4, '0')}`,
        name: `Nhà máy thử tải ${index} ${'N'.repeat(200)}`,
        province: 'Quảng Ngãi',
        investor: 'I'.repeat(220),
        scale: 'S'.repeat(180),
        industrialPark: 'K'.repeat(180),
        status: 'on-track',
        progress: 25,
        activeStepId: 2,
        activeStepTitle: 'Quy hoạch dự án 1/500',
        activeDeadline: '2026-08-10',
        daysToDeadline: 12,
        enabledStepCount: 8,
        procedureTotal: 80,
        steps: Array.from({ length: 8 }, (_, stepIndex) => ({
            id: stepIndex + 1,
            title: `Bước thử tải ${stepIndex + 1} ${'T'.repeat(160)}`,
            status: 'in_progress',
            progress: 25,
            deadline: '2026-08-10',
            daysToDeadline: 12,
            done: 2,
            total: 10,
            assigned: 5
        }))
    }));
    const workItems = Array.from({ length: 800 }, (_, index) => ({
        projectCode: `DA-${String(index % 120).padStart(4, '0')}`,
        stepId: (index % 8) + 1,
        itemIndex: index,
        title: `Đầu việc thử tải ${index} ${'H'.repeat(280)}`,
        status: 'in_progress',
        assigneeName: 'Nguyễn Văn Phụ Trách',
        deadline: '2026-08-10',
        daysToDeadline: 12,
        commentText: 'C'.repeat(240)
    }));
    const oversized = {
        schemaVersion: 1,
        syncState: 'ready',
        projects,
        workItems,
        organizations: []
    };
    assert(getUtf8ByteLength(oversized) > 512 * 1024, 'Fixture tải lớn chưa vượt giới hạn API.');

    const fitted = fitSnapshotToByteBudget(oversized, 380 * 1024);
    assert(getUtf8ByteLength(fitted) <= 380 * 1024, 'Snapshot chưa được co dưới ngân sách 380 KiB.');
    assert.equal(fitted.projects[0].code, 'DA-0000', 'Không được loại dự án đã được xếp đầu theo truy vấn.');
    assert.equal(
        fitted.projectsTruncated || fitted.workItemsTruncated || fitted.organizationsTruncated,
        true,
        'Snapshot co gọn phải gắn cờ để câu trả lời không tuyên bố dữ liệu đầy đủ.'
    );
}

function run() {
    const suites = [
        ['Chuẩn hóa dữ liệu', testNormalization],
        ['Phân loại câu hỏi', testClassifier],
        ['Danh mục dự án', testProjectPortfolioAnswers],
        ['Chi tiết dự án', testProjectDetailAnswers],
        ['Đầu việc và công việc của tôi', testWorkItemAnswers],
        ['Tổ chức/đối tác', testOrganizationAnswers],
        ['Ma trận gap dữ liệu mở rộng', testExtendedOperationalGaps],
        ['Dữ liệu chưa đồng bộ', testMissingApplicationData],
        ['Giới hạn dung lượng snapshot', testSnapshotByteBudget]
    ];
    const failures = [];
    for (const [name, test] of suites) {
        try {
            test();
        } catch (error) {
            failures.push({ name, error });
        }
    }
    if (failures.length) {
        for (const failure of failures) {
            console.error(`\n[${failure.name}]\n${failure.error.stack || failure.error.message}`);
        }
        throw new Error(`${failures.length}/${suites.length} nhóm kiểm thử app intelligence chưa đạt.`);
    }

    console.log(
        `App intelligence checks passed: ${classifierCases.length} application questions, `
        + `${nonApplicationCases.length} legal/template exclusions, ${answerAssertionCount} answer assertions.`
    );
}

run();
