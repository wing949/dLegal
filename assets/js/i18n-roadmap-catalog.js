(function (root) {
    'use strict';

    const i18n = root.DLegalI18n;
    if (!i18n) return;

    // Static translations for the standard investment roadmap and standard project work items.
    // User-created project, file, comment and audit content deliberately remain untouched.
    i18n.registerTextCatalog('roadmap-content', {
    "B2: Thẩm định nhiệm vụ tại HĐ thẩm định": {
        "vi": "B2: Thẩm định nhiệm vụ tại HĐ thẩm định",
        "en": "B2: Appraisal of tasks at the Appraisal Council",
        "zh-CN": "B2：评估委员会的任务评估"
    },
    "An toàn kết cấu xây dựng và tính đầy đủ của hồ sơ": {
        "vi": "An toàn kết cấu xây dựng và tính đầy đủ của hồ sơ",
        "en": "Construction structure safety and completeness of records",
        "zh-CN": "建筑结构安全及记录的完整性"
    },
    "B1: Lập và lấy ý kiến nhiệm vụ quy hoạch": {
        "vi": "B1: Lập và lấy ý kiến nhiệm vụ quy hoạch",
        "en": "B1: Establish and collect opinions on planning tasks",
        "zh-CN": "B1：建立并收集规划任务的意见"
    },
    "Áp dụng tiêu chuẩn, quy chuẩn kỹ thuật bắt buộc": {
        "vi": "Áp dụng tiêu chuẩn, quy chuẩn kỹ thuật bắt buộc",
        "en": "Apply mandatory standards and technical regulations",
        "zh-CN": "适用强制性标准和技术法规"
    },
    "Áp dụng khi công trình đã được cơ quan chuyên môn xây dựng thẩm định BCNCKT/BCNCKT điều chỉnh và đã phê duyệt dự án": {
        "vi": "Áp dụng khi công trình đã được cơ quan chuyên môn xây dựng thẩm định BCNCKT/BCNCKT điều chỉnh và đã phê duyệt dự án",
        "en": "Applicable when the project has been appraised by a specialized construction agency and has approved the project.",
        "zh-CN": "经专业建设机构评审并批准立项后适用。"
    },
    "B6: Tiếp thu, giải trình ý kiến thẩm định và hoàn thiện hồ sơ quy hoạch": {
        "vi": "B6: Tiếp thu, giải trình ý kiến thẩm định và hoàn thiện hồ sơ quy hoạch",
        "en": "B6: Receive and explain appraisal opinions and complete planning documents",
        "zh-CN": "B6：接收并解释评估意见并完成规划文件"
    },
    "B3: Phê duyệt nhiệm vụ quy hoạch": {
        "vi": "B3: Phê duyệt nhiệm vụ quy hoạch",
        "en": "B3: Approve planning tasks",
        "zh-CN": "B3：批准计划任务"
    },
    "B4: Lập quy hoạch chi tiết hoặc quy hoạch phân khu và lấy ý kiến theo quy định": {
        "vi": "B4: Lập quy hoạch chi tiết hoặc quy hoạch phân khu và lấy ý kiến theo quy định",
        "en": "B4: Prepare detailed planning or zoning planning and collect opinions according to regulations",
        "zh-CN": "B4：按规定编制详细规划或分区规划并收集意见"
    },
    "B7: Quyết định phê duyệt đồ án quy hoạch": {
        "vi": "B7: Quyết định phê duyệt đồ án quy hoạch",
        "en": "B7: Decision to approve the planning project",
        "zh-CN": "B7：批准规划项目的决定"
    },
    "B5: Thẩm định đồ án quy hoạch": {
        "vi": "B5: Thẩm định đồ án quy hoạch",
        "en": "B5: Appraisal of planning project",
        "zh-CN": "B5：规划项目评估"
    },
    "Bàn giao hồ sơ: Nhà thầu bàn giao hoàn công, quy trình vận hành/bảo trì cho CĐT": {
        "vi": "Bàn giao hồ sơ: Nhà thầu bàn giao hoàn công, quy trình vận hành/bảo trì cho CĐT",
        "en": "Handover of documents: The contractor hands over completed construction and operation/maintenance procedures to the Investor",
        "zh-CN": "文件移交：承包商将已完成的施工和运营/维护程序移交给投资者"
    },
    "Bản vẽ thiết kế cơ sở (Kiến trúc + Kết cấu + Hạ tầng + MEP)": {
        "vi": "Bản vẽ thiết kế cơ sở (Kiến trúc + Kết cấu + Hạ tầng + MEP)",
        "en": "Basic design drawings (Architecture + Structure + Infrastructure + MEP)",
        "zh-CN": "基本设计图纸（建筑+结构+基础设施+机电）"
    },
    "Bàn giao đưa công trình vào vận hành": {
        "vi": "Bàn giao đưa công trình vào vận hành",
        "en": "Handing over and putting the project into operation",
        "zh-CN": "项目移交并投入运营"
    },
    "Bản vẽ thiết kế cơ sở đã được thẩm tra": {
        "vi": "Bản vẽ thiết kế cơ sở đã được thẩm tra",
        "en": "The basic design drawings have been verified",
        "zh-CN": "基本设计图纸已验证"
    },
    "Ban quản lý KCN/KKT cấp GPXD cho công trình trong KCN/KKT/KCX/KCNC thuộc phạm vi được giao quản lý": {
        "vi": "Ban quản lý KCN/KKT cấp GPXD cho công trình trong KCN/KKT/KCX/KCNC thuộc phạm vi được giao quản lý",
        "en": "The Industrial Park/EZ Management Board issues construction permits for works in the Industrial Park/EZ/Export Processing Zone/High-tech Zone within the scope of assigned management.",
        "zh-CN": "工业园区/经济特区管理委员会为工业园区/经济特区/出口加工区/高新区指定管理范围内的工程颁发施工许可证。"
    },
    "Bản vẽ thỏa thuận TMB và đấu nối HTKT": {
        "vi": "Bản vẽ thỏa thuận TMB và đấu nối HTKT",
        "en": "Drawing of TMB agreement and technical infrastructure connection",
        "zh-CN": "TMB协议及技术基础设施连接图"
    },
    "Bản vẽ thiết kế xây dựng sau phê duyệt đã được thẩm tra": {
        "vi": "Bản vẽ thiết kế xây dựng sau phê duyệt đã được thẩm tra",
        "en": "Construction design drawings after approval have been verified",
        "zh-CN": "施工图设计图纸经批准后已审核"
    },
    "Báo cáo kết quả kiểm tra công tác nghiệm thu của Cơ quan chuyên môn": {
        "vi": "Báo cáo kết quả kiểm tra công tác nghiệm thu của Cơ quan chuyên môn",
        "en": "Report on the results of acceptance inspection by specialized agencies",
        "zh-CN": "专门机构验收结果报告"
    },
    "Bảo hành: CĐT yêu cầu nhà thầu thực hiện bảo hành, CĐT kiểm tra nghiệm thu": {
        "vi": "Bảo hành: CĐT yêu cầu nhà thầu thực hiện bảo hành, CĐT kiểm tra nghiệm thu",
        "en": "Warranty: The Investor requests the contractor to provide warranty, the Investor checks and accepts",
        "zh-CN": "保修：投资者要求承包商提供保修，投资者检查并接受"
    },
    "Báo cáo kết quả thẩm tra thiết kế cơ sở": {
        "vi": "Báo cáo kết quả thẩm tra thiết kế cơ sở",
        "en": "Report on the results of basic design verification",
        "zh-CN": "基本设计验证结果报告"
    },
    "Báo cáo tổng hợp lấy ý kiến cộng đồng dân cư trong vùng quy hoạch xây dựng hoặc biên bản lấy ý kiến các DN lân cận": {
        "vi": "Báo cáo tổng hợp lấy ý kiến cộng đồng dân cư trong vùng quy hoạch xây dựng hoặc biên bản lấy ý kiến các DN lân cận",
        "en": "Summary report to collect comments from the residential community in the construction planning area or minutes to collect comments from neighboring businesses",
        "zh-CN": "建设规划区内居民小区意见汇总报告或周边商户意见收集纪要"
    },
    "Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án": {
        "vi": "Báo cáo kết quả thẩm tra thiết kế xây dựng sau phê duyệt dự án",
        "en": "Report on the results of construction design verification after project approval",
        "zh-CN": "立项后施工图设计审核结果报告"
    },
    "Báo cáo kết quả thẩm tra thiết kế xây dựng (nếu có)": {
        "vi": "Báo cáo kết quả thẩm tra thiết kế xây dựng (nếu có)",
        "en": "Report on construction design verification results (if any)",
        "zh-CN": "施工设计验证结果报告（如有）"
    },
    "Bắt buộc điều chỉnh khi thay đổi hình thức kiến trúc mặt ngoài của công trình trong khu vực có yêu cầu quản lý kiến trúc": {
        "vi": "Bắt buộc điều chỉnh khi thay đổi hình thức kiến trúc mặt ngoài của công trình trong khu vực có yêu cầu quản lý kiến trúc",
        "en": "Mandatory adjustment when changing the exterior architectural form of a building in an area requiring architectural management",
        "zh-CN": "需要建筑管理的地区改变建筑物外部建筑形式时必须进行调整"
    },
    "Bắt buộc điều chỉnh khi thay đổi vị trí, diện tích xây dựng, số tầng, kết cấu chính": {
        "vi": "Bắt buộc điều chỉnh khi thay đổi vị trí, diện tích xây dựng, số tầng, kết cấu chính",
        "en": "Mandatory adjustment when changing location, construction area, number of floors, main structure",
        "zh-CN": "变更地点、建筑面积、层数、主体结构时强制调整"
    },
    "Bắt buộc điều chỉnh khi thay đổi phân khu chức năng sử dụng chính bên trong công trình": {
        "vi": "Bắt buộc điều chỉnh khi thay đổi phân khu chức năng sử dụng chính bên trong công trình",
        "en": "Mandatory adjustment when changing the main functional area inside the building",
        "zh-CN": "建筑内部主要功能区域变更时强制调整"
    },
    "Bắt buộc thẩm tra thiết kế đối với công trình thuộc khoản 3 Điều 29 Luật Xây dựng 135/2025/QH15; báo cáo theo Mẫu số 11 và bản vẽ thẩm tra đóng dấu theo Mẫu số 14": {
        "vi": "Bắt buộc thẩm tra thiết kế đối với công trình thuộc khoản 3 Điều 29 Luật Xây dựng 135/2025/QH15; báo cáo theo Mẫu số 11 và bản vẽ thẩm tra đóng dấu theo Mẫu số 14",
        "en": "Mandatory design verification for works falling under Clause 3, Article 29 of Construction Law 135/2025/QH15; Report according to Form No. 11 and stamped verification drawing according to Form No. 14",
        "zh-CN": "对第 135/2025/QH15 号《建筑法》第 29 条第 3 款规定的工程进行强制性设计验证；根据表 11 进行报告并根据表 14 盖章验证图"
    },
    "Bảo trì: Thực hiện theo quy trình bảo trì, lưu trữ hồ sơ bảo trì": {
        "vi": "Bảo trì: Thực hiện theo quy trình bảo trì, lưu trữ hồ sơ bảo trì",
        "en": "Maintenance: Follow maintenance procedures and maintain maintenance records",
        "zh-CN": "维护：遵循维护程序并保存维护记录"
    },
    "Bước 1: Lập hồ sơ quy hoạch tổng mặt bằng": {
        "vi": "Bước 1: Lập hồ sơ quy hoạch tổng mặt bằng",
        "en": "Step 1: Prepare a general site planning document",
        "zh-CN": "第 1 步：准备总体场地规划文件"
    },
    "Bước 2: Lấy ý kiến cộng đồng dân cư có liên quan, nếu có": {
        "vi": "Bước 2: Lấy ý kiến cộng đồng dân cư có liên quan, nếu có",
        "en": "Step 2: Get opinions from relevant communities, if any",
        "zh-CN": "第 2 步：获取相关社区的意见（如果有）"
    },
    "Bộ phận tiếp nhận kiểm tra và tiếp nhận hoặc từ chối ngay hồ sơ không đúng thẩm quyền, không thuộc đối tượng/nội dung thẩm định hoặc không hợp lệ; văn bản từ chối phải nêu rõ lý do": {
        "vi": "Bộ phận tiếp nhận kiểm tra và tiếp nhận hoặc từ chối ngay hồ sơ không đúng thẩm quyền, không thuộc đối tượng/nội dung thẩm định hoặc không hợp lệ; văn bản từ chối phải nêu rõ lý do",
        "en": "The receiving department checks and receives or immediately rejects documents that are not within its authority, do not belong to the subject/content of appraisal or are invalid; The written refusal must clearly state the reason",
        "zh-CN": "受理部门检查接收或者立即驳回不属于其权限、不属于鉴定对象/内容或者无效的文件；书面拒绝必须明确说明原因"
    },
    "Bộ Nông nghiệp và Môi trường thẩm định 04 nhóm: điện hạt nhân; dự án do Quốc hội/Thủ tướng quyết định hoặc chấp thuận chủ trương có chuyển mục đích sử dụng khu vực nhạy cảm; dự án sử dụng từ 300 ha đất, đất có mặt nước hoặc từ 60 ha biển (trừ dự án đầu tư công, dự án thủy điện không thuộc thẩm quyền quyết định/chấp thuận của Quốc hội, Thủ tướng); dự án khai thác khoáng sản nhóm I thuộc thẩm quyền cấp phép của Bộ": {
        "vi": "Bộ Nông nghiệp và Môi trường thẩm định 04 nhóm: điện hạt nhân; dự án do Quốc hội/Thủ tướng quyết định hoặc chấp thuận chủ trương có chuyển mục đích sử dụng khu vực nhạy cảm; dự án sử dụng từ 300 ha đất, đất có mặt nước hoặc từ 60 ha biển (trừ dự án đầu tư công, dự án thủy điện không thuộc thẩm quyền quyết định/chấp thuận của Quốc hội, Thủ tướng); dự án khai thác khoáng sản nhóm I thuộc thẩm quyền cấp phép của Bộ",
        "en": "The Ministry of Agriculture and Environment appraises 04 groups: nuclear power; Projects decided or approved by the National Assembly/Prime Minister that change the use purpose of sensitive areas; Projects using from 300 hectares of land, land with water surface or from 60 hectares of sea (except for public investment projects and hydroelectric projects that are not under the decision/approval authority of the National Assembly or the Prime Minister); Group I mineral exploitation projects fall under the licensing authority of the Ministry",
        "zh-CN": "农业环境部评审04组：核电；国会/总理决定或批准的改变敏感区域使用目的的项目；使用300公顷土地、水面土地或60公顷海洋的项目（不属于国会或总理决定/批准权限的公共投资项目和水力发电项目除外）；第一类矿产开发项目属于部委许可范围"
    },
    "Bộ Nông nghiệp và Môi trường cấp GPMT đối với dịch vụ tái chế, xử lý chất thải nguy hại hoạt động từ 02 tỉnh trở lên và hoạt động nhập khẩu phế liệu làm nguyên liệu sản xuất, trừ trường hợp thuộc bí mật nhà nước về quốc phòng, an ninh": {
        "vi": "Bộ Nông nghiệp và Môi trường cấp GPMT đối với dịch vụ tái chế, xử lý chất thải nguy hại hoạt động từ 02 tỉnh trở lên và hoạt động nhập khẩu phế liệu làm nguyên liệu sản xuất, trừ trường hợp thuộc bí mật nhà nước về quốc phòng, an ninh",
        "en": "The Ministry of Agriculture and Environment issues environmental permits for hazardous waste recycling and treatment services operating in 02 or more provinces and activities of importing scrap as raw production materials, except for cases covered by state secrets on national defense and security.",
        "zh-CN": "农业和环境部对在02个及以上省份开展的危险废物回收和处理服务以及进口废料作为生产原料的活动颁发环境许可证，但涉及国防和安全国家秘密的情况除外。"
    },
    "Bước 3: Gửi văn bản kèm hồ sơ đề nghị chấp thuận đến cơ quan có thẩm quyền": {
        "vi": "Bước 3: Gửi văn bản kèm hồ sơ đề nghị chấp thuận đến cơ quan có thẩm quyền",
        "en": "Step 3: Send the document with the application for approval to the competent authority",
        "zh-CN": "第三步：将申请文件连同批准申请一起发送给主管当局"
    },
    "Các lớp dữ liệu phải có mã hồ sơ và mã thông tin quy hoạch": {
        "vi": "Các lớp dữ liệu phải có mã hồ sơ và mã thông tin quy hoạch",
        "en": "Data layers must have record codes and planning information codes",
        "zh-CN": "数据层必须有记录代码和规划信息代码"
    },
    "Bước 4: Cơ quan có thẩm quyền xem xét, chấp thuận bằng văn bản trong không quá 15 ngày; không tổ chức thẩm định, phê duyệt quy hoạch": {
        "vi": "Bước 4: Cơ quan có thẩm quyền xem xét, chấp thuận bằng văn bản trong không quá 15 ngày; không tổ chức thẩm định, phê duyệt quy hoạch",
        "en": "Step 4: Competent authority reviews and approves in writing within no more than 15 days; Do not organize appraisal and approval of planning",
        "zh-CN": "第四步：主管部门在不超过15天内书面审查批准；不组织规划评审"
    },
    "Các công trình còn lại: Tối đa 06 ngày làm việc": {
        "vi": "Các công trình còn lại: Tối đa 06 ngày làm việc",
        "en": "Remaining projects: Maximum 06 working days",
        "zh-CN": "剩余项目：最多 06 个工作日"
    },
    "Các công việc khác thuộc trách nhiệm của Tư vấn độc lập": {
        "vi": "Các công việc khác thuộc trách nhiệm của Tư vấn độc lập",
        "en": "Other tasks are the responsibility of the Independent Consultant",
        "zh-CN": "其他任务由独立顾问负责"
    },
    "Cắt giảm thủ tục đất đai có thời hạn theo NQ 66.19/2026/NQ-CP:": {
        "vi": "Cắt giảm thủ tục đất đai có thời hạn theo NQ 66.19/2026/NQ-CP:",
        "en": "Reducing land procedures for a limited time according to NQ 66.19/2026/NQ-CP:",
        "zh-CN": "根据NQ 66.19/2026/NQ-CP在有限时间内减少土地程序："
    },
    "Căn cứ quy hoạch để lập BCNCKT/BCKTKT được xác định theo từng trường hợp; QH chi tiết hoặc QH tổng mặt bằng áp dụng đối với các dự án còn lại theo điểm i khoản 1 Điều 26": {
        "vi": "Căn cứ quy hoạch để lập BCNCKT/BCKTKT được xác định theo từng trường hợp; QH chi tiết hoặc QH tổng mặt bằng áp dụng đối với các dự án còn lại theo điểm i khoản 1 Điều 26",
        "en": "The planning basis for preparing the feasibility report/F/S is determined on a case-by-case basis; Detailed planning or total area planning applied to the remaining projects according to Point i, Clause 1, Article 26",
        "zh-CN": "编制可行性报告/F/S的规划依据根据具体情况确定；其余项目依第二十六条第一项第一项规定适用详细规划或总面积规划"
    },
    "Cải tạo làm thay đổi kết cấu, công năng, yêu cầu PCCC hoặc nội dung môi trường: Xác định nghĩa vụ điều chỉnh dự án, thiết kế, GPXD và thực hiện thủ tục PCCC, môi trường tương ứng trước khi thi công phần thay đổi": {
        "vi": "Cải tạo làm thay đổi kết cấu, công năng, yêu cầu PCCC hoặc nội dung môi trường: Xác định nghĩa vụ điều chỉnh dự án, thiết kế, GPXD và thực hiện thủ tục PCCC, môi trường tương ứng trước khi thi công phần thay đổi",
        "en": "Renovation that changes structure, function, fire protection requirements or environmental content: Determine the obligation to adjust the project, design, construction permit and implement corresponding fire prevention and environmental procedures before constructing the changed part",
        "zh-CN": "改变结构、功能、消防要求或环境内容的改造：确定变更部分施工前调整项目、设计、施工许可的义务，并实施相应的防火和环保程序"
    },
    "Chấp thuận chủ trương đầu tư: Chỉ thực hiện nếu dự án thuộc trường hợp phải chấp thuận; xác định thẩm quyền theo loại, quy mô và địa điểm dự án": {
        "vi": "Chấp thuận chủ trương đầu tư: Chỉ thực hiện nếu dự án thuộc trường hợp phải chấp thuận; xác định thẩm quyền theo loại, quy mô và địa điểm dự án",
        "en": "Investment policy approval: Only implemented if the project is subject to approval; Determine authority according to project type, scale and location",
        "zh-CN": "投资政策审批：仅在项目须经审批的情况下实施；根据项目类型、规模、地点确定权限"
    },
    "Chiếu sáng sự cố, chỉ dẫn thoát nạn, loa và hướng dẫn thoát nạn": {
        "vi": "Chiếu sáng sự cố, chỉ dẫn thoát nạn, loa và hướng dẫn thoát nạn",
        "en": "Emergency lighting, escape instructions, speakers and escape instructions",
        "zh-CN": "应急照​​明、逃生指示、扬声器和逃生指示"
    },
    "Chủ đầu tư lập hồ sơ hoàn thành công trình sau nghiệm thu (lập riêng theo phân kỳ nếu có)": {
        "vi": "Chủ đầu tư lập hồ sơ hoàn thành công trình sau nghiệm thu (lập riêng theo phân kỳ nếu có)",
        "en": "The investor prepares documents for completing the project after acceptance (separately prepared according to phases, if any).",
        "zh-CN": "投资商验收后准备项目竣工文件（如有的话分阶段单独准备）。"
    },
    "Chủ đầu tư chỉ thẩm định khi được người quyết định đầu tư giao đối với dự án lập thiết kế FEED, thiết kế kỹ thuật trong BCNCKT hoặc thiết kế bản vẽ thi công trong BCKTKT, và chỉ trong phạm vi nội dung tại khoản 7 Điều 31": {
        "vi": "Chủ đầu tư chỉ thẩm định khi được người quyết định đầu tư giao đối với dự án lập thiết kế FEED, thiết kế kỹ thuật trong BCNCKT hoặc thiết kế bản vẽ thi công trong BCKTKT, và chỉ trong phạm vi nội dung tại khoản 7 Điều 31",
        "en": "The investor will only appraise when assigned by the investment decision maker for the project of FEED design, technical design in the feasibility study report or construction drawing design in the feasibility study report, and only within the scope of the content in Clause 7, Article 31.",
        "zh-CN": "投资者仅在投资决策者指定的情况下，对可行性研究报告中的前端工程设计、技术设计或可行性研究报告中的施工图设计项目进行评价，且仅限于第三十一条第七款内容的范围内。"
    },
    "Cấp mới / di dời: Tối đa 10 ngày làm việc": {
        "vi": "Cấp mới / di dời: Tối đa 10 ngày làm việc",
        "en": "New issue/relocation: Maximum 10 working days",
        "zh-CN": "新发行/搬迁：最多 10 个工作日"
    },
    "Chủ đầu tư vẫn phải tổ chức nghiệm thu về PCCC, lập văn bản nghiệm thu theo Mẫu PC18, lưu hồ sơ và chịu trách nhiệm về kết quả": {
        "vi": "Chủ đầu tư vẫn phải tổ chức nghiệm thu về PCCC, lập văn bản nghiệm thu theo Mẫu PC18, lưu hồ sơ và chịu trách nhiệm về kết quả",
        "en": "The investor must still organize the acceptance of fire protection, prepare an acceptance document according to Form PC18, keep the records and be responsible for the results.",
        "zh-CN": "投资者仍须组织消防验收，按照Form PC18准备验收文件，保存记录并对结果负责。"
    },
    "Chủ tịch UBND cấp tỉnh cấp GPMT cho các trường hợp còn lại không thuộc thẩm quyền của Bộ Nông nghiệp và Môi trường, Bộ Quốc phòng hoặc Bộ Công an; dự án liên tỉnh hoặc trên vùng biển chưa xác định trách nhiệm quản lý áp dụng quy tắc tại khoản 2 Mục II": {
        "vi": "Chủ tịch UBND cấp tỉnh cấp GPMT cho các trường hợp còn lại không thuộc thẩm quyền của Bộ Nông nghiệp và Môi trường, Bộ Quốc phòng hoặc Bộ Công an; dự án liên tỉnh hoặc trên vùng biển chưa xác định trách nhiệm quản lý áp dụng quy tắc tại khoản 2 Mục II",
        "en": "The Chairman of the Provincial People's Committee grants MTMT for the remaining cases not under the jurisdiction of the Ministry of Agriculture and Environment, the Ministry of National Defense or the Ministry of Public Security; Inter-provincial projects or on waters with unknown management responsibilities shall apply the rules in Clause 2, Section II",
        "zh-CN": "其余不属于农业环境部、国防部、公安部管辖的案件，由省人民委员会主席给予MTMT；跨省或管理职责不明水域的工程，适用第二节第二款的规定"
    },
    "Chủ đầu tư thẩm định và phê duyệt thiết kế điều chỉnh đối với bước thiết kế triển khai đã được chính chủ đầu tư thẩm định, phê duyệt; các bước thiết kế còn lại được kiểm soát theo hợp đồng và pháp luật liên quan": {
        "vi": "Chủ đầu tư thẩm định và phê duyệt thiết kế điều chỉnh đối với bước thiết kế triển khai đã được chính chủ đầu tư thẩm định, phê duyệt; các bước thiết kế còn lại được kiểm soát theo hợp đồng và pháp luật liên quan",
        "en": "The investor appraises and approves the adjusted design for the implementation design step that has been appraised and approved by the investor; The remaining design steps are controlled according to the contract and relevant laws",
        "zh-CN": "投资方对已经投资方审定的实施设计步骤调整后的设计进行审定；其余设计步骤根据合同和相关法律进行控制"
    },
    "Chủ đầu tư thẩm định, phê duyệt thiết kế điều chỉnh": {
        "vi": "Chủ đầu tư thẩm định, phê duyệt thiết kế điều chỉnh",
        "en": "The investor evaluates and approves the adjusted design",
        "zh-CN": "投资方评估并批准调整后的设计"
    },
    "Chủ đầu tư thẩm định bước thiết kế triển khai ngay trước khi lựa chọn nhà thầu thi công xây dựng, EPC, EC hoặc EP làm cơ sở phê duyệt": {
        "vi": "Chủ đầu tư thẩm định bước thiết kế triển khai ngay trước khi lựa chọn nhà thầu thi công xây dựng, EPC, EC hoặc EP làm cơ sở phê duyệt",
        "en": "The investor evaluates the design implementation step immediately before selecting a construction contractor, EPC, EC or EP as the basis for approval.",
        "zh-CN": "投资者在选择施工承包商、EPC、EC 或 EP 之前立即评估设计实施步骤，作为批准的基础。"
    },
    "Chương II TT 16/2025/TT-BXD, sửa đổi bởi TT 43/2025/TT-BXD": {
        "vi": "Chương II TT 16/2025/TT-BXD, sửa đổi bởi TT 43/2025/TT-BXD",
        "en": "Chapter II Circular 16/2025/TT-BXD, amended by Circular 43/2025/TT-BXD",
        "zh-CN": "第二章 16/2025/TT-BXD号文，经43/2025/TT-BXD号文修改"
    },
    "Chứng chỉ hành nghề chủ trì các bộ môn": {
        "vi": "Chứng chỉ hành nghề chủ trì các bộ môn",
        "en": "Certificate of practice in leading subjects",
        "zh-CN": "主要学科实践证书"
    },
    "Có thiết kế xây dựng đáp ứng yêu cầu theo quy định": {
        "vi": "Có thiết kế xây dựng đáp ứng yêu cầu theo quy định",
        "en": "Have a construction design that meets regulatory requirements",
        "zh-CN": "拥有符合法规要求的建筑设计"
    },
    "Chưa thi công và không làm điều chỉnh dự án: Báo cáo người quyết định đầu tư chấp thuận": {
        "vi": "Chưa thi công và không làm điều chỉnh dự án: Báo cáo người quyết định đầu tư chấp thuận",
        "en": "Not yet constructed and not making project adjustments: Report to the investment decision maker for approval",
        "zh-CN": "尚未建设且未进行项目调整：报投资决策者批准"
    },
    "Công trình có GPXD: Quản lý theo nội dung GPXD đã cấp": {
        "vi": "Công trình có GPXD: Quản lý theo nội dung GPXD đã cấp",
        "en": "Projects with construction permits: Manage according to the content of the issued construction permits",
        "zh-CN": "取得施工许可证的项目：按颁发的施工许可证内容管理"
    },
    "Công trình miễn GPXD: Kiểm tra điều kiện miễn GPXD, sự phù hợp với quy hoạch và thiết kế đã thẩm định": {
        "vi": "Công trình miễn GPXD: Kiểm tra điều kiện miễn GPXD, sự phù hợp với quy hoạch và thiết kế đã thẩm định",
        "en": "Projects exempt from construction permits: Check conditions for exemption from construction permits, compatibility with approved planning and design",
        "zh-CN": "免予施工许可的项目：检查免予施工许可的条件、与批准的规划和设计的兼容性"
    },
    "Chủ tịch UBND cấp tỉnh thẩm định các dự án trên địa bàn không thuộc thẩm quyền của Bộ Nông nghiệp và Môi trường, Bộ Quốc phòng hoặc Bộ Công an; dự án liên tỉnh hoặc trên vùng biển chưa xác định trách nhiệm quản lý thực hiện theo cơ chế phối hợp riêng": {
        "vi": "Chủ tịch UBND cấp tỉnh thẩm định các dự án trên địa bàn không thuộc thẩm quyền của Bộ Nông nghiệp và Môi trường, Bộ Quốc phòng hoặc Bộ Công an; dự án liên tỉnh hoặc trên vùng biển chưa xác định trách nhiệm quản lý thực hiện theo cơ chế phối hợp riêng",
        "en": "The Chairman of the Provincial People's Committee appraises projects in the area that are not under the jurisdiction of the Ministry of Agriculture and Environment, the Ministry of National Defense or the Ministry of Public Security; Inter-provincial projects or in coastal areas for which management responsibilities have not yet been determined shall be implemented according to a separate coordination mechanism",
        "zh-CN": "省人民委员会主席对不属于农业部、环境部、国防部、公安部管辖范围内的项目进行评审；跨省或沿海地区管理职责尚未确定的项目，按照单独协调机制实施"
    },
    "Công trình thuộc dự án đầu tư kinh doanh: thẩm định các nội dung tại điểm b, c, d khoản 1 Điều 30 Luật Xây dựng 135/2025/QH15 và nội dung khác theo yêu cầu của người quyết định đầu tư (nếu có)": {
        "vi": "Công trình thuộc dự án đầu tư kinh doanh: thẩm định các nội dung tại điểm b, c, d khoản 1 Điều 30 Luật Xây dựng 135/2025/QH15 và nội dung khác theo yêu cầu của người quyết định đầu tư (nếu có)",
        "en": "Works belonging to business investment projects: appraise the contents at Points b, c, d, Clause 1, Article 30 of Construction Law 135/2025/QH15 and other contents at the request of the investment decider (if any)",
        "zh-CN": "属于商业投资项目的工程：评估第135/2025/QH15号建筑法第30条第1款b、c、d点的内容以及投资决策者要求的其他内容（如有）"
    },
    "Công trình thuộc dự án đầu tư công: thẩm định theo khoản 1 Điều 30 Luật Xây dựng 135/2025/QH15": {
        "vi": "Công trình thuộc dự án đầu tư công: thẩm định theo khoản 1 Điều 30 Luật Xây dựng 135/2025/QH15",
        "en": "Works belonging to public investment projects: appraisal according to Clause 1, Article 30 of Construction Law 135/2025/QH15",
        "zh-CN": "属于公共投资项目的工程：根据《建筑法》第135/2025/QH15号第30条第1款进行评估"
    },
    "Công trình thuộc dự án PPP: thẩm định theo khoản 1 Điều 30 Luật Xây dựng 135/2025/QH15 và hợp đồng dự án PPP (nếu có)": {
        "vi": "Công trình thuộc dự án PPP: thẩm định theo khoản 1 Điều 30 Luật Xây dựng 135/2025/QH15 và hợp đồng dự án PPP (nếu có)",
        "en": "Works under PPP projects: appraisal according to Clause 1, Article 30 of Construction Law 135/2025/QH15 and PPP project contract (if any)",
        "zh-CN": "PPP项目下的工程：根据《建筑法》第135/2025/QH15号第30条第1款和PPP项目合同（如有）进行评估"
    },
    "Công trình xử lý bụi, khí thải có công suất dưới 5.000 m³/giờ không phải vận hành thử nghiệm": {
        "vi": "Công trình xử lý bụi, khí thải có công suất dưới 5.000 m³/giờ không phải vận hành thử nghiệm",
        "en": "Dust and exhaust treatment works with a capacity of less than 5,000 m³/hour do not require trial operation.",
        "zh-CN": "5000立方米/小时以下的除尘废气处理工程不需要试运行。"
    },
    "Công văn tổ chức lấy ý kiến cộng đồng dân cư hoặc Lấy ý kiến các doanh nghiệp lân cận": {
        "vi": "Công văn tổ chức lấy ý kiến cộng đồng dân cư hoặc Lấy ý kiến các doanh nghiệp lân cận",
        "en": "Official dispatch to collect comments from the community or collect opinions from neighboring businesses",
        "zh-CN": "官方派员收集社区意见或收集周边商户意见"
    },
    "Công trình xử lý nước thải có nước sau xử lý đấu nối vào hệ thống thu gom, xử lý tập trung của KCN/CCN, khu đô thị hoặc khu dân cư tập trung không phải vận hành thử nghiệm": {
        "vi": "Công trình xử lý nước thải có nước sau xử lý đấu nối vào hệ thống thu gom, xử lý tập trung của KCN/CCN, khu đô thị hoặc khu dân cư tập trung không phải vận hành thử nghiệm",
        "en": "Wastewater treatment works with treated water connected to the centralized collection and treatment system of industrial parks/clusters, urban areas or concentrated residential areas are not subject to trial operation.",
        "zh-CN": "工业园区/组团、城镇、集中居住区的污水处理厂，处理后的水接入集中收集处理系统的，不予试运行。"
    },
    "Cơ chế nghiệm thu PCCC tạm thời theo NQ 66.18/2026/NQ-CP:": {
        "vi": "Cơ chế nghiệm thu PCCC tạm thời theo NQ 66.18/2026/NQ-CP:",
        "en": "Temporary fire protection acceptance mechanism according to NQ 66.18/2026/NQ-CP:",
        "zh-CN": "根据NQ 66.18/2026/NQ-CP的临时消防验收机制："
    },
    "Cơ quan chủ trì thẩm định tổng hợp kết quả của cơ quan chuyên môn về xây dựng, kết quả thẩm định của chủ đầu tư và ý kiến cơ quan liên quan để trình người quyết định đầu tư": {
        "vi": "Cơ quan chủ trì thẩm định tổng hợp kết quả của cơ quan chuyên môn về xây dựng, kết quả thẩm định của chủ đầu tư và ý kiến cơ quan liên quan để trình người quyết định đầu tư",
        "en": "The appraisal agency synthesizes the results of the specialized construction agency, the appraisal results of the investor and opinions of relevant agencies to submit to the investment decision maker.",
        "zh-CN": "评估机构综合专业建设机构的评估结果、投资方的评估结果以及有关机构的意见，提交给投资决策者。"
    },
    "Cơ quan chuyên môn về xây dựng thẩm định BCNCKT đối với dự án đầu tư công, dự án PPP, dự án đầu tư kinh doanh quy mô lớn và dự án đầu tư kinh doanh có công trình ảnh hưởng lớn đến an toàn, lợi ích cộng đồng thuộc Phụ lục IV": {
        "vi": "Cơ quan chuyên môn về xây dựng thẩm định BCNCKT đối với dự án đầu tư công, dự án PPP, dự án đầu tư kinh doanh quy mô lớn và dự án đầu tư kinh doanh có công trình ảnh hưởng lớn đến an toàn, lợi ích cộng đồng thuộc Phụ lục IV",
        "en": "The agency specialized in building and appraising feasibility reports for public investment projects, PPP projects, large-scale business investment projects and business investment projects with works that greatly affect safety and community benefits are listed in Appendix IV.",
        "zh-CN": "专门负责公共投资项目、PPP项目、大型企业投资项目以及影响安全和社会效益的企业投资项目可行性报告的机构见附件四。"
    },
    "Cơ quan Công an thẩm định thiết kế về PCCC đối với dự án, công trình thuộc Phụ lục III trong phạm vi pháp luật giao": {
        "vi": "Cơ quan Công an thẩm định thiết kế về PCCC đối với dự án, công trình thuộc Phụ lục III trong phạm vi pháp luật giao",
        "en": "The Police Department evaluates fire prevention and fighting designs for projects and works listed in Appendix III within the scope assigned by law.",
        "zh-CN": "警察局在法律规定的范围内对附录三所列项目和工程的消防设计进行评估。"
    },
    "Cơ sở dữ liệu GIS": {
        "vi": "Cơ sở dữ liệu GIS",
        "en": "GIS database",
        "zh-CN": "地理信息系统数据库"
    },
    "Cơ sở dữ liệu quy hoạch:": {
        "vi": "Cơ sở dữ liệu quy hoạch:",
        "en": "Planning database:",
        "zh-CN": "规划数据库："
    },
    "Cơ quan chuyên môn về xây dựng thẩm định các nội dung về PCCC thuộc phạm vi được giao khi thẩm định BCNCKT, BCKTKT hoặc thiết kế xây dựng": {
        "vi": "Cơ quan chuyên môn về xây dựng thẩm định các nội dung về PCCC thuộc phạm vi được giao khi thẩm định BCNCKT, BCKTKT hoặc thiết kế xây dựng",
        "en": "The specialized construction agency appraises fire prevention and fighting contents within the assigned scope when appraising the feasibility study report, feasibility study report or construction design.",
        "zh-CN": "专业建设机构在评审可行性研究报告、可行性研究报告或者施工设计时，对指定范围内的消防内容进行评审。"
    },
    "ĐTM/ Giấy phép môi trường/ Giấy tiếp nhận hồ sơ đăng ký môi trường": {
        "vi": "ĐTM/ Giấy phép môi trường/ Giấy tiếp nhận hồ sơ đăng ký môi trường",
        "en": "EIA/ Environmental permit/ Environmental registration receipt",
        "zh-CN": "环评/环境许可证/环境登记受理单"
    },
    "DTM/ Giấy phép môi trường/ Giấy tiếp nhận hồ sơ đăng ký môi trường": {
        "vi": "DTM/ Giấy phép môi trường/ Giấy tiếp nhận hồ sơ đăng ký môi trường",
        "en": "DTM/Environmental permit/Receipt of environmental registration dossier",
        "zh-CN": "DTM/环境许可证/环境登记卷宗收据"
    },
    "Dự án hạ tầng KCN/CCN dùng chung trạm xử lý nước thải của khu khác": {
        "vi": "Dự án hạ tầng KCN/CCN dùng chung trạm xử lý nước thải của khu khác",
        "en": "Industrial park/CCN infrastructure projects share wastewater treatment stations of other areas",
        "zh-CN": "工业园区/CCN基础设施项目共用其他地区污水处理站"
    },
    "Dự án đầu tư kinh doanh của doanh nghiệp nhà nước: chủ đầu tư tự quyết định việc thẩm định, xác định giá trị dự toán xây dựng bảo đảm hiệu quả sử dụng vốn đầu tư của doanh nghiệp": {
        "vi": "Dự án đầu tư kinh doanh của doanh nghiệp nhà nước: chủ đầu tư tự quyết định việc thẩm định, xác định giá trị dự toán xây dựng bảo đảm hiệu quả sử dụng vốn đầu tư của doanh nghiệp",
        "en": "Business investment projects of state-owned enterprises: the investor decides to appraise and determine the value of construction estimates to ensure effective use of the enterprise's investment capital.",
        "zh-CN": "国有企业经营性投资项目：投资方自行评估确定建设概算价值，保证企业投资资金的有效使用。"
    },
    "Do một chủ đầu tư thực hiện đầu tư xây dựng hoặc do cơ quan nhà nước được giao lập quy hoạch tổng mặt bằng": {
        "vi": "Do một chủ đầu tư thực hiện đầu tư xây dựng hoặc do cơ quan nhà nước được giao lập quy hoạch tổng mặt bằng",
        "en": "Construction is carried out by an investor or by a state agency assigned to prepare the overall site planning",
        "zh-CN": "施工由投资者或指定负责制定总体场地规划的国家机构进行"
    },
    "Dự án khác phát sinh nước thải >= 150 m3/ngày hoặc khí thải >= 100.000 m3/giờ": {
        "vi": "Dự án khác phát sinh nước thải >= 150 m3/ngày hoặc khí thải >= 100.000 m3/giờ",
        "en": "Other projects generating wastewater >= 150 m3/day or emissions >= 100,000 m3/hour",
        "zh-CN": "其他项目产生废水≥150立方米/天或排放量≥100,000立方米/小时"
    },
    "Dự án có sử dụng đất, đất có mặt nước hoặc chuyển mục đích sử dụng từ 0,5 ha trở lên tại khu bảo tồn, vùng lõi di sản thiên nhiên; hoặc từ 0,2 ha trở lên tại vùng đất ngập nước quan trọng, rừng tự nhiên hoặc rừng phòng hộ": {
        "vi": "Dự án có sử dụng đất, đất có mặt nước hoặc chuyển mục đích sử dụng từ 0,5 ha trở lên tại khu bảo tồn, vùng lõi di sản thiên nhiên; hoặc từ 0,2 ha trở lên tại vùng đất ngập nước quan trọng, rừng tự nhiên hoặc rừng phòng hộ",
        "en": "Projects that use land, land with water surface or change the use purpose of 0.5 hectares or more in conservation areas or natural heritage core areas; or 0.2 hectares or more in important wetlands, natural forests or protective forests",
        "zh-CN": "在保护区或自然遗产核心区内使用土地、水面土地或改变用途0.5公顷及以上的项目；或重要湿地、天然林、防护林0.2公顷以上"
    },
    "Dự án trong KCN/CCN đã có quy hoạch phân khu thường không phải lập Nhiệm vụ quy hoạch.": {
        "vi": "Dự án trong KCN/CCN đã có quy hoạch phân khu thường không phải lập Nhiệm vụ quy hoạch.",
        "en": "Projects in industrial parks/clusters that already have zoning plans usually do not have to prepare planning tasks.",
        "zh-CN": "已制定分区规划的工业园区/集群内的项目通常无需准备规划任务。"
    },
    "Dự án quan trọng quốc gia, nhóm A: Tối đa 10 ngày làm việc": {
        "vi": "Dự án quan trọng quốc gia, nhóm A: Tối đa 10 ngày làm việc",
        "en": "Nationally important projects, group A: Maximum 10 working days",
        "zh-CN": "国家重要项目A组：最多10个工作日"
    },
    "Dự án thuộc đối tượng phải có GPMT phải được cấp GPMT trước khi vận hành thử nghiệm công trình xử lý chất thải": {
        "vi": "Dự án thuộc đối tượng phải có GPMT phải được cấp GPMT trước khi vận hành thử nghiệm công trình xử lý chất thải",
        "en": "Projects that are required to have an environmental license must be granted an environmental license before testing the waste treatment facility",
        "zh-CN": "需要取得环境许可证的项目必须在测试废物处理设施之前获得环境许可证"
    },
    "Dữ liệu BIM (Cấp II trở lên, nhóm B)": {
        "vi": "Dữ liệu BIM (Cấp II trở lên, nhóm B)",
        "en": "BIM data (Level II or higher, group B)",
        "zh-CN": "BIM 数据（II 级或更高级别，B 组）"
    },
    "Dự thảo quyết định phê duyệt Quy hoạch tổng mặt bằng hoặc quy hoạch chi tiết xây dựng của cơ quan chuyên môn": {
        "vi": "Dự thảo quyết định phê duyệt Quy hoạch tổng mặt bằng hoặc quy hoạch chi tiết xây dựng của cơ quan chuyên môn",
        "en": "Draft decision approving the general site planning or detailed construction planning of a specialized agency",
        "zh-CN": "批准专门机构总体规划或建设详细规划的决定草案"
    },
    "Dữ liệu GIS định dạng *.gdb, *.gpkg hoặc địa lý phù hợp": {
        "vi": "Dữ liệu GIS định dạng *.gdb, *.gpkg hoặc địa lý phù hợp",
        "en": "GIS data in *.gdb, *.gpkg or suitable geographic format",
        "zh-CN": "*.gdb、*.gpkg 或合适的地理格式的 GIS 数据"
    },
    "Dự án, cơ sở thực hiện dịch vụ tái chế, xử lý chất thải nguy hại hoặc có hoạt động nhập khẩu phế liệu từ nước ngoài làm nguyên liệu sản xuất": {
        "vi": "Dự án, cơ sở thực hiện dịch vụ tái chế, xử lý chất thải nguy hại hoặc có hoạt động nhập khẩu phế liệu từ nước ngoài làm nguyên liệu sản xuất",
        "en": "Projects and facilities providing recycling and treatment services for hazardous waste or importing scrap from abroad as raw materials for production",
        "zh-CN": "为危险废物提供回收处理服务或从国外进口废料作为生产原料的项目和设施"
    },
    "Đảm bảo an toàn kết cấu, công trình lân cận, PCCC & môi trường": {
        "vi": "Đảm bảo an toàn kết cấu, công trình lân cận, PCCC & môi trường",
        "en": "Ensuring structural safety, neighboring works, fire prevention and the environment",
        "zh-CN": "确保结构安全、邻近工程、防火和环境"
    },
    "Đánh giá mức độ đáp ứng và kết luận chung": {
        "vi": "Đánh giá mức độ đáp ứng và kết luận chung",
        "en": "Evaluate the level of response and general conclusions",
        "zh-CN": "评估反应水平和一般结论"
    },
    "Đánh giá sự phù hợp của thiết kế cơ sở với quy hoạch": {
        "vi": "Đánh giá sự phù hợp của thiết kế cơ sở với quy hoạch",
        "en": "Evaluate the conformity of the basic design with the planning",
        "zh-CN": "评价基本设计与规划的符合性"
    },
    "Đánh giá theo quy mô tổng thể dự án, không tách phân kỳ": {
        "vi": "Đánh giá theo quy mô tổng thể dự án, không tách phân kỳ",
        "en": "Evaluated according to the overall project scale, not divided into segments",
        "zh-CN": "按项目总体规模评估，不分段评估"
    },
    "Đăng ký tại UBND cấp xã: Các trường hợp có nước thải, khí thải phải xử lý còn lại": {
        "vi": "Đăng ký tại UBND cấp xã: Các trường hợp có nước thải, khí thải phải xử lý còn lại",
        "en": "Register at the commune-level People's Committee: Cases with wastewater and exhaust gases must be treated",
        "zh-CN": "乡级人委会登记：有废水、废气必须处理"
    },
    "Đăng ký tại UBND cấp tỉnh: Nước thải phải xử lý >= 50 m3/ngày hoặc bụi, khí thải phải xử lý >= 20.000 m3/giờ": {
        "vi": "Đăng ký tại UBND cấp tỉnh: Nước thải phải xử lý >= 50 m3/ngày hoặc bụi, khí thải phải xử lý >= 20.000 m3/giờ",
        "en": "Register at the Provincial People's Committee: Wastewater must be treated >= 50 m3/day or dust and exhaust gas must be treated >= 20,000 m3/hour",
        "zh-CN": "省人民委员会登记：废水处理量≥50立方米/天或粉尘、废气处理量≥20000立方米/小时"
    },
    "Đấu nối hạ tầng kỹ thuật bên ngoài": {
        "vi": "Đấu nối hạ tầng kỹ thuật bên ngoài",
        "en": "Connect to external technical infrastructure",
        "zh-CN": "连接到外部技术基础设施"
    },
    "Đăng ký doanh nghiệp/tổ chức kinh tế thực hiện dự án (nếu nhà đầu tư lựa chọn hoặc thuộc trường hợp phải thành lập); không mặc nhiên phải lập pháp nhân mới cho mọi dự án": {
        "vi": "Đăng ký doanh nghiệp/tổ chức kinh tế thực hiện dự án (nếu nhà đầu tư lựa chọn hoặc thuộc trường hợp phải thành lập); không mặc nhiên phải lập pháp nhân mới cho mọi dự án",
        "en": "Register the enterprise/economic organization implementing the project (if the investor chooses or is required to establish it); It is not automatically necessary to establish a new legal entity for every project",
        "zh-CN": "注册实施项目的企业/经济组织（如果投资者选择或要求设立）；并非自动需要为每个项目建立一个新的法人实体"
    },
    "Đất dự án >= 50 ha hoặc biển >= 10 ha": {
        "vi": "Đất dự án >= 50 ha hoặc biển >= 10 ha",
        "en": "Project land >= 50 hectares or sea >= 10 hectares",
        "zh-CN": "项目土地>= 50公顷或海洋>= 10公顷"
    },
    "điểm a khoản 1 Điều 63 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm a khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
        "en": "Point a Clause 1 Article 63 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 63 条第 1 款"
    },
    "điểm a khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm a khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point a Clause 2 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 2 款"
    },
    "Điểm a khoản 3 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP": {
        "vi": "Điểm a khoản 3 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP",
        "en": "Point a Clause 3 Article 10 Decree 178/2025/ND-CP, amended by Article 7 Decree 34/2026/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 3 条，经第 34/2026/ND-CP 号法令第 7 条修订"
    },
    "Điểm a khoản 4 Điều 10 NĐ 178/2025/NĐ-CP": {
        "vi": "Điểm a khoản 4 Điều 10 NĐ 178/2025/NĐ-CP",
        "en": "Point a Clause 4 Article 10 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 4 条"
    },
    "điểm a khoản 2 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm a khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Point a Clause 2 Article 41 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 2 款"
    },
    "điểm a khoản 2 Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm a khoản 2 Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Point a Clause 2 Article 40 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 40 条第 2 款"
    },
    "điểm a khoản 4 Điều 38; điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm a khoản 4 Điều 38; điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "en": "Point a, Clause 4, Article 38; Point h Clause 2 Article 35 Decree 217/2026/ND-CP",
        "zh-CN": "第 38 条第 4 款 a 点；第 h 点第 2 条第 35 号法令 217/2026/ND-CP"
    },
    "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point a Clause 4 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 4 款"
    },
    "Điểm a khoản 6 Điều 10 NĐ 178/2025/NĐ-CP": {
        "vi": "Điểm a khoản 6 Điều 10 NĐ 178/2025/NĐ-CP",
        "en": "Point a Clause 6 Article 10 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 6 款"
    },
    "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP; Mẫu PC11": {
        "vi": "điểm a khoản 4 Điều 9 NĐ 105/2025/NĐ-CP; Mẫu PC11",
        "en": "Point a Clause 4 Article 9 Decree 105/2025/ND-CP; Model PC11",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 4 款；型号 PC11"
    },
    "điểm a khoản 5 và khoản 6 Điều 73 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm a khoản 5 và khoản 6 Điều 73 NĐ 217/2026/NĐ-CP",
        "en": "Point a Clause 5 and Clause 6 Article 73 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 73 条第 5 条和第 6 条"
    },
    "điểm a khoản 6 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm a khoản 6 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point a Clause 6 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 6 款"
    },
    "điểm b khoản 1 Điều 63 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm b khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
        "en": "Point b Clause 1 Article 63 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 63 条第 b 款"
    },
    "điểm b khoản 1 Điều 54 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm b khoản 1 Điều 54 NĐ 217/2026/NĐ-CP",
        "en": "Point b Clause 1 Article 54 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 54 条第 b 款"
    },
    "điểm b khoản 2 Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm b khoản 2 Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Point b Clause 2 Article 40 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 40 条第 b 款"
    },
    "điểm a và điểm đ khoản 1 Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; khoản 1 Điều 8 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm a và điểm đ khoản 1 Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; khoản 1 Điều 8 NĐ 105/2025/NĐ-CP",
        "en": "Points a and dd Clause 1 Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Clause 1, Article 8, Decree 105/2025/ND-CP",
        "zh-CN": "a 点和 dd 点第 1 条《防火、扑救和救援法》第 17 条 55/2024/QH15；第 105/2025/ND-CP 号法令第 8 条第 1 款"
    },
    "điểm b khoản 2 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm b khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Point b Clause 2 Article 41 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 b 款第 2 款"
    },
    "điểm b khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm b khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point b Clause 2 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 b 款"
    },
    "điểm b khoản 2 Điều 67 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm b khoản 2 Điều 67 NĐ 217/2026/NĐ-CP",
        "en": "Point b Clause 2 Article 67 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 67 条第 b 款第 2 款"
    },
    "điểm b khoản 3 Điều 43 Luật Xây dựng 135/2025/QH15": {
        "vi": "điểm b khoản 3 Điều 43 Luật Xây dựng 135/2025/QH15",
        "en": "Point b Clause 3 Article 43 Construction Law 135/2025/QH15",
        "zh-CN": "b点第3款第43条建筑法135/2025/QH15"
    },
    "Điểm b khoản 4 Điều 10 NĐ 178/2025/NĐ-CP": {
        "vi": "Điểm b khoản 4 Điều 10 NĐ 178/2025/NĐ-CP",
        "en": "Point b Clause 4 Article 10 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 4 款 b 点"
    },
    "Điểm b khoản 3 Điều 10 NĐ 178/2025/NĐ-CP": {
        "vi": "Điểm b khoản 3 Điều 10 NĐ 178/2025/NĐ-CP",
        "en": "Point b Clause 3 Article 10 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 3 款 b 点"
    },
    "điểm b khoản 4 Điều 21 TT 02/2022/TT-BTNMT được sửa đổi bởi khoản 1 Điều 14 TT 09/2026/TT-BNNMT": {
        "vi": "điểm b khoản 4 Điều 21 TT 02/2022/TT-BTNMT được sửa đổi bởi khoản 1 Điều 14 TT 09/2026/TT-BNNMT",
        "en": "Point b Clause 4 Article 21 Circular 02/2022/TT-BTNMT is amended by Clause 1 Article 14 Circular 09/2026/TT-BNNMT",
        "zh-CN": "b点第4条第21条通知02/2022/TT-BTNMT经第1款修改第14条通知09/2026/TT-BNNMT"
    },
    "điểm c khoản 1 Điều 63 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm c khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
        "en": "Point c Clause 1 Article 63 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 63 条第 c 点"
    },
    "điểm c khoản 2 Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm c khoản 2 Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Point c Clause 2 Article 40 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 40 条第 c 点"
    },
    "điểm c khoản 2 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm c khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Point c Clause 2 Article 41 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 c 点第 2 款"
    },
    "điểm c khoản 2 Điều 67 NĐ 217/2026/NĐ-CP; khoản 2 Điều 43 Luật Xây dựng 135/2025/QH15": {
        "vi": "điểm c khoản 2 Điều 67 NĐ 217/2026/NĐ-CP; khoản 2 Điều 43 Luật Xây dựng 135/2025/QH15",
        "en": "Point c Clause 2 Article 67 Decree 217/2026/ND-CP; Clause 2, Article 43 of Construction Law 135/2025/QH15",
        "zh-CN": "第 217/2026/ND-CP 号法令第 67 条第 c 款；第135/2025/QH15号建筑法第43条第2款"
    },
    "điểm b khoản 4 Điều 38 NĐ 217/2026/NĐ-CP; khoản 1 Điều 6 NĐ 105/2025/NĐ-CP, sửa đổi bởi khoản 1 Điều 74 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm b khoản 4 Điều 38 NĐ 217/2026/NĐ-CP; khoản 1 Điều 6 NĐ 105/2025/NĐ-CP, sửa đổi bởi khoản 1 Điều 74 NĐ 217/2026/NĐ-CP",
        "en": "Point b Clause 4 Article 38 Decree 217/2026/ND-CP; Clause 1, Article 6, Decree 105/2025/ND-CP, amended by Clause 1, Article 74, Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 38 条第 b 款；第 105/2025/ND-CP 号法令第 6 条第 1 款，经第 217/2026/ND-CP 号法令第 74 条第 1 款修订"
    },
    "Điểm b khoản 6 Điều 10 NĐ 178/2025/NĐ-CP; Điều 37 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15": {
        "vi": "Điểm b khoản 6 Điều 10 NĐ 178/2025/NĐ-CP; Điều 37 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15",
        "en": "Point b Clause 6 Article 10 Decree 178/2025/ND-CP; Article 37 Law on Urban and Rural Planning 47/2024/QH15",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 b 款；第三十七条 城乡规划法 47/2024/QH15"
    },
    "điểm c khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm c khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point c Clause 2 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 c 点"
    },
    "điểm c khoản 5 và khoản 6 Điều 73 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm c khoản 5 và khoản 6 Điều 73 NĐ 217/2026/NĐ-CP",
        "en": "Point c Clause 5 and Clause 6 Article 73 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 73 条第 c 点第 5 条和第 6 条"
    },
    "Điểm c khoản 3 Điều 10 NĐ 178/2025/NĐ-CP": {
        "vi": "Điểm c khoản 3 Điều 10 NĐ 178/2025/NĐ-CP",
        "en": "Point c Clause 3 Article 10 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 c 点"
    },
    "điểm c khoản 4 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm c khoản 4 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point c Clause 4 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 4 款 c 点"
    },
    "Điểm c khoản 6 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP; khoản 2 Điều 9 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 6 NĐ 34/2026/NĐ-CP": {
        "vi": "Điểm c khoản 6 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP; khoản 2 Điều 9 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 6 NĐ 34/2026/NĐ-CP",
        "en": "Point c Clause 6 Article 10 Decree 178/2025/ND-CP, amended by Article 7 Decree 34/2026/ND-CP; Clause 2, Article 9, Decree 178/2025/ND-CP, amended by Article 6, Decree 34/2026/ND-CP",
        "zh-CN": "c点第6条第178/2025/ND-CP号法令第10条，经第34/2026/ND-CP号法令第7条修订；第 178/2025/ND-CP 号法令第 9 条第 2 款，经第 34/2026/ND-CP 号法令第 6 条修订"
    },
    "điểm c khoản 6 Điều 9 NĐ 105/2025/NĐ-CP; Mẫu PC12 và Mẫu PC14": {
        "vi": "điểm c khoản 6 Điều 9 NĐ 105/2025/NĐ-CP; Mẫu PC12 và Mẫu PC14",
        "en": "Point c Clause 6 Article 9 Decree 105/2025/ND-CP; Model PC12 and Model PC14",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 6 款 c 点； PC12 型和 PC14 型"
    },
    "điểm d khoản 1 Điều 63 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm d khoản 1 Điều 63 NĐ 217/2026/NĐ-CP",
        "en": "Point d Clause 1 Article 63 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 63 条第 1 点 d"
    },
    "điểm d khoản 1 Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; khoản 1 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm d khoản 1 Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; khoản 1 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point d Clause 1 Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Clause 1, Article 9, Decree 105/2025/ND-CP",
        "zh-CN": "d 点第 1 条《防火、扑救和救援法》第 17 条 55/2024/QH15；第 105/2025/ND-CP 号法令第 9 条第 1 款"
    },
    "điểm d khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm d khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point d Clause 2 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 d 点"
    },
    "điểm d khoản 2 Điều 35 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm d khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "en": "Point d Clause 2 Article 35 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 35 条第 2 款第 d 点"
    },
    "điểm d khoản 2 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm d khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Point d Clause 2 Article 41 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 2 款第 d 点"
    },
    "Điểm d khoản 2 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD": {
        "vi": "Điểm d khoản 2 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD",
        "en": "Point d Clause 2 Article 2 Circular 16/2025/TT-BXD, amended by Clause 1 Article 1 Circular 43/2025/TT-BXD",
        "zh-CN": "d点第2款第2条第16/2025/TT-BXD号通知，经第1款修改第1条第43/2025/TT-BXD号通知"
    },
    "điểm d khoản 6 Điều 31 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm d khoản 6 Điều 31 NĐ 217/2026/NĐ-CP",
        "en": "Point d Clause 6 Article 31 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 31 条第 6 条第 d 点"
    },
    "điểm e khoản 2 Điều 43 Luật Xây dựng 135/2025/QH15": {
        "vi": "điểm e khoản 2 Điều 43 Luật Xây dựng 135/2025/QH15",
        "en": "Point e Clause 2 Article 43 Construction Law 135/2025/QH15",
        "zh-CN": "e 点第 2 条《建筑法》135/2025/QH15 第 43 条"
    },
    "Điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP": {
        "vi": "Điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "en": "Point dd Clause 2 Article 35 Decree 217/2026/ND-CP",
        "zh-CN": "第 dd 点 第 217/2026/ND-CP 号法令第 35 条第 2 款"
    },
    "điểm đ khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm đ khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point dd Clause 2 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "dd 第 2 条第 9 条第 105/2025/ND-CP 号法令"
    },
    "điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Point e Clause 2 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 e 点"
    },
    "điểm e khoản 2 Điều 43 Luật Xây dựng 135/2025/QH15; Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm e khoản 2 Điều 43 Luật Xây dựng 135/2025/QH15; Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Point e Clause 2 Article 43 Construction Law 135/2025/QH15; Article 40 Decree 217/2026/ND-CP",
        "zh-CN": "第 e 点第 2 条《建筑法》135/2025/QH15 第 43 条；第 217/2026/ND-CP 号法令第 40 条"
    },
    "điểm i khoản 1 Điều 26 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm i khoản 1 Điều 26 NĐ 217/2026/NĐ-CP",
        "en": "Point i Clause 1 Article 26 Decree 217/2026/ND-CP",
        "zh-CN": "第 i 点第 1 条第 217/2026/ND-CP 号法令第 26 条"
    },
    "điểm i khoản 1 Điều 26; điểm d khoản 2 Điều 35; khoản 1 Điều 38 NĐ 217/2026/NĐ-CP": {
        "vi": "điểm i khoản 1 Điều 26; điểm d khoản 2 Điều 35; khoản 1 Điều 38 NĐ 217/2026/NĐ-CP",
        "en": "Point i, Clause 1, Article 26; Point d, Clause 2, Article 35; Clause 1 Article 38 Decree 217/2026/ND-CP",
        "zh-CN": "第 26 条第 1 款 i 点；第 35 条第 2 款 d 点；第 217/2026/ND-CP 号法令第 38 条第 1 款"
    },
    "điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP; Mẫu số 02 Phụ lục I": {
        "vi": "điểm h khoản 2 Điều 35 NĐ 217/2026/NĐ-CP; Mẫu số 02 Phụ lục I",
        "en": "Point h Clause 2 Article 35 Decree 217/2026/ND-CP; Form No. 02 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 35 条第 h 款第 2 款；表格编号 02 附录一"
    },
    "điểm k khoản 1 Điều 31 NĐ 08/2022/NĐ-CP được bổ sung bởi khoản 1 Điều 11 NĐ 48/2026/NĐ-CP": {
        "vi": "điểm k khoản 1 Điều 31 NĐ 08/2022/NĐ-CP được bổ sung bởi khoản 1 Điều 11 NĐ 48/2026/NĐ-CP",
        "en": "Point k Clause 1 Article 31 Decree 08/2022/ND-CP is supplemented by Clause 1 Article 11 Decree 48/2026/ND-CP",
        "zh-CN": "第 k 点 第 08/2022/ND-CP 号法令第 31 条第 1 款由第 48/2026/ND-CP 号法令第 11 条第 1 款补充"
    },
    "điểm l khoản 1 Điều 31 NĐ 08/2022/NĐ-CP được bổ sung bởi khoản 1 Điều 11 NĐ 48/2026/NĐ-CP": {
        "vi": "điểm l khoản 1 Điều 31 NĐ 08/2022/NĐ-CP được bổ sung bởi khoản 1 Điều 11 NĐ 48/2026/NĐ-CP",
        "en": "Point l Clause 1 Article 31 Decree 08/2022/ND-CP is supplemented by Clause 1 Article 11 Decree 48/2026/ND-CP",
        "zh-CN": "第 08/2022/ND-CP 号法令第 31 条第 1 款由第 48/2026/ND-CP 号法令第 11 条第 1 款补充"
    },
    "Điều 12 NĐ 178/2025/NĐ-CP": {
        "vi": "Điều 12 NĐ 178/2025/NĐ-CP",
        "en": "Article 12 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 12 条"
    },
    "Điều 111 và Điều 112 Luật Bảo vệ môi trường 72/2020/QH14; Điều 97 và Điều 98 NĐ 08/2022/NĐ-CP được sửa đổi, bổ sung": {
        "vi": "Điều 111 và Điều 112 Luật Bảo vệ môi trường 72/2020/QH14; Điều 97 và Điều 98 NĐ 08/2022/NĐ-CP được sửa đổi, bổ sung",
        "en": "Article 111 and Article 112 of Environmental Protection Law 72/2020/QH14; Article 97 and Article 98 of Decree 08/2022/ND-CP are amended and supplemented",
        "zh-CN": "环境保护法72/2020/QH14第111条和第112条；修订补充第08/2022/ND-CP号法令第97条、第98条"
    },
    "Điều 11 NĐ 178/2025/NĐ-CP; Điều 36 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15": {
        "vi": "Điều 11 NĐ 178/2025/NĐ-CP; Điều 36 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15",
        "en": "Article 11 Decree 178/2025/ND-CP; Article 36 of Law on Urban and Rural Planning 47/2024/QH15",
        "zh-CN": "第 178/2025/ND-CP 号法令第 11 条；城乡规划法第36条 47/2024/QH15"
    },
    "Điều 13 NĐ 178/2025/NĐ-CP": {
        "vi": "Điều 13 NĐ 178/2025/NĐ-CP",
        "en": "Article 13 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 13 条"
    },
    "Điều 11 đến Điều 16 NĐ 178/2025/NĐ-CP": {
        "vi": "Điều 11 đến Điều 16 NĐ 178/2025/NĐ-CP",
        "en": "Article 11 to Article 16 of Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 11 条至第 16 条"
    },
    "Điều 13 và Điều 14 NĐ 105/2025/NĐ-CP": {
        "vi": "Điều 13 và Điều 14 NĐ 105/2025/NĐ-CP",
        "en": "Article 13 and Article 14 of Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 13 条和第 14 条"
    },
    "Điều 16 NĐ 178/2025/NĐ-CP": {
        "vi": "Điều 16 NĐ 178/2025/NĐ-CP",
        "en": "Article 16 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 16 条"
    },
    "Điều 14 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 9 NĐ 34/2026/NĐ-CP; Điều 37 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15": {
        "vi": "Điều 14 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 9 NĐ 34/2026/NĐ-CP; Điều 37 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15",
        "en": "Article 14 Decree 178/2025/ND-CP, amended by Article 9 Decree 34/2026/ND-CP; Article 37 Law on Urban and Rural Planning 47/2024/QH15",
        "zh-CN": "第 178/2025/ND-CP 号法令第 14 条，经第 34/2026/ND-CP 号法令第 9 条修订；第三十七条 城乡规划法 47/2024/QH15"
    },
    "Điều 15 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 10 NĐ 34/2026/NĐ-CP": {
        "vi": "Điều 15 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 10 NĐ 34/2026/NĐ-CP",
        "en": "Article 15 Decree 178/2025/ND-CP, amended by Article 10 Decree 34/2026/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 15 条，经第 34/2026/ND-CP 号法令第 10 条修订"
    },
    "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Point e Clause 2 Article 9 Decree 105/2025/ND-CP",
        "zh-CN": "第十七条《防火、扑救和救援法》55/2024/QH15；第 105/2025/ND-CP 号法令第 9 条第 e 点"
    },
    "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 9 NĐ 105/2025/NĐ-CP; khoản 2 Điều 74 NĐ 217/2026/NĐ-CP": {
        "vi": "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 9 NĐ 105/2025/NĐ-CP; khoản 2 Điều 74 NĐ 217/2026/NĐ-CP",
        "en": "Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Article 9 Decree 105/2025/ND-CP; Clause 2, Article 74 Decree 217/2026/ND-CP",
        "zh-CN": "第十七条《防火、扑救和救援法》55/2024/QH15；第 105/2025/ND-CP 号法令第 9 条；第 217/2026/ND-CP 号法令第 74 条第 2 款"
    },
    "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP; khoản 1 Điều 74 NĐ 217/2026/NĐ-CP": {
        "vi": "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; điểm e khoản 2 Điều 9 NĐ 105/2025/NĐ-CP; khoản 1 Điều 74 NĐ 217/2026/NĐ-CP",
        "en": "Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Point e Clause 2 Article 9 Decree 105/2025/ND-CP; Clause 1 Article 74 Decree 217/2026/ND-CP",
        "zh-CN": "第十七条《防火、扑救和救援法》55/2024/QH15；第 105/2025/ND-CP 号法令第 9 条第 e 款；第 217/2026/ND-CP 号法令第 74 条第 1 款"
    },
    "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 6, khoản 1 Điều 8 và khoản 1 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 6, khoản 1 Điều 8 và khoản 1 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Article 6, Clause 1, Article 8 and Clause 1, Article 9, Decree 105/2025/ND-CP",
        "zh-CN": "第十七条《防火、扑救和救援法》55/2024/QH15；第 105/2025/ND-CP 号法令第 6 条、第 1 款、第 8 条和第 9 条第 1 款"
    },
    "Điều 2 NQ 66.19/2026/NQ-CP": {
        "vi": "Điều 2 NQ 66.19/2026/NQ-CP",
        "en": "Article 2 NQ 66.19/2026/NQ-CP",
        "zh-CN": "第 2 条 NQ 66.19/2026/NQ-CP"
    },
    "Điều 19, khoản 3 Điều 20 Luật Đầu tư 143/2025/QH15; NĐ 168/2025/NĐ-CP": {
        "vi": "Điều 19, khoản 3 Điều 20 Luật Đầu tư 143/2025/QH15; NĐ 168/2025/NĐ-CP",
        "en": "Article 19, Clause 3, Article 20 of Investment Law 143/2025/QH15; Decree 168/2025/ND-CP",
        "zh-CN": "第143/2025/QH15号投资法第19条第3款、第20条；第 168/2025/ND-CP 号法令"
    },
    "Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD và Điều 22 TT 24/2026/TT-BXD": {
        "vi": "Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD và Điều 22 TT 24/2026/TT-BXD",
        "en": "Article 2 Circular 16/2025/TT-BXD, amended by Clause 1 Article 1 Circular 43/2025/TT-BXD and Article 22 Circular 24/2026/TT-BXD",
        "zh-CN": "第 16/2025/TT-BXD 号通知第 2 条，经第 1 条修订 第 43/2025/TT-BXD 号通知第 1 条和 24/2026/TT-BXD 号通知第 22 条"
    },
    "Điều 202 Luật Đất đai 31/2024/QH15": {
        "vi": "Điều 202 Luật Đất đai 31/2024/QH15",
        "en": "Article 202 Land Law 31/2024/QH15",
        "zh-CN": "土地法 31/2024/QH15 第 202 条"
    },
    "Điều 28, Điều 206 Luật Đất đai 31/2024/QH15 và quy định liên quan về giao đất, cho thuê đất, chuyển mục đích sử dụng đất": {
        "vi": "Điều 28, Điều 206 Luật Đất đai 31/2024/QH15 và quy định liên quan về giao đất, cho thuê đất, chuyển mục đích sử dụng đất",
        "en": "Article 28, Article 206 Land Law 31/2024/QH15 and related regulations on land allocation, land lease, and change of land use purpose",
        "zh-CN": "第31/2024/QH15号《土地法》第28条、第206条及有关土地分配、土地租赁和土地用途变更的相关规定"
    },
    "Điều 26, Điều 27 Luật Đầu tư 143/2025/QH15; NĐ 96/2026/NĐ-CP": {
        "vi": "Điều 26, Điều 27 Luật Đầu tư 143/2025/QH15; NĐ 96/2026/NĐ-CP",
        "en": "Article 26, Article 27 Investment Law 143/2025/QH15; Decree 96/2026/ND-CP",
        "zh-CN": "投资法143/2025/QH15第26条、第27条；第 96/2026/ND-CP 号法令"
    },
    "Điều 24, Điều 25 Luật Đầu tư 143/2025/QH15; NĐ 96/2026/NĐ-CP": {
        "vi": "Điều 24, Điều 25 Luật Đầu tư 143/2025/QH15; NĐ 96/2026/NĐ-CP",
        "en": "Article 24, Article 25 Investment Law 143/2025/QH15; Decree 96/2026/ND-CP",
        "zh-CN": "投资法143/2025/QH15第24条、第25条；第 96/2026/ND-CP 号法令"
    },
    "Điều 34, 35, 36, 38 NĐ 207/2026/NĐ-CP": {
        "vi": "Điều 34, 35, 36, 38 NĐ 207/2026/NĐ-CP",
        "en": "Article 34, 35, 36, 38 Decree 207/2026/ND-CP",
        "zh-CN": "第 207/2026/ND-CP 号法令第 34、35、36、38 条"
    },
    "Điều 28 Luật Xây dựng 135/2025/QH15; Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "Điều 28 Luật Xây dựng 135/2025/QH15; Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Article 28 Construction Law 135/2025/QH15; Article 40 Decree 217/2026/ND-CP",
        "zh-CN": "第 28 条 建筑法 135/2025/QH15；第 217/2026/ND-CP 号法令第 40 条"
    },
    "Điều 31 và Điều 43 Luật Xây dựng 135/2025/QH15; Điều 40, Điều 43 và Điều 63 NĐ 217/2026/NĐ-CP; Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 44 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "Điều 31 và Điều 43 Luật Xây dựng 135/2025/QH15; Điều 40, Điều 43 và Điều 63 NĐ 217/2026/NĐ-CP; Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 44 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "Article 31 and Article 43 of Construction Law 135/2025/QH15; Article 40, Article 43 and Article 63 of Decree 217/2026/ND-CP; Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Article 44 of Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "第 135/2025/QH15 号建筑法第 31 条和第 43 条；第217/2026/ND-CP号法令第40条、第43条和第63条；第十七条《防火、扑救和救援法》55/2024/QH15；环境保护法第72/2020/QH14号第四十四条"
    },
    "Điều 31 Luật Xây dựng 135/2025/QH15; khoản 4 và khoản 5 Điều 43 NĐ 217/2026/NĐ-CP": {
        "vi": "Điều 31 Luật Xây dựng 135/2025/QH15; khoản 4 và khoản 5 Điều 43 NĐ 217/2026/NĐ-CP",
        "en": "Article 31 Construction Law 135/2025/QH15; Clause 4 and Clause 5 Article 43 Decree 217/2026/ND-CP",
        "zh-CN": "第 31 条 建筑法 135/2025/QH15；第 217/2026/ND-CP 号法令第 43 条第 4 条和第 5 条"
    },
    "Điều 38 NĐ 217/2026/NĐ-CP": {
        "vi": "Điều 38 NĐ 217/2026/NĐ-CP",
        "en": "Article 38 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 38 条"
    },
    "Điều 42 Luật Bảo vệ môi trường 72/2020/QH14; điểm b khoản 4 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP đối với trường hợp chuyển tiếp": {
        "vi": "Điều 42 Luật Bảo vệ môi trường 72/2020/QH14; điểm b khoản 4 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP đối với trường hợp chuyển tiếp",
        "en": "Article 42 of Law on Environmental Protection 72/2020/QH14; Point b Clause 4 Section VII Part A Appendix IX NQ 66.19/2026/NQ-CP for transition cases",
        "zh-CN": "《环境保护法》72/2020/QH14第42条； b 点第 4 节第七节 A 部分附录 IX NQ 66.19/2026/NQ-CP 适用于过渡案例"
    },
    "Điều 44 Luật Bảo vệ môi trường 72/2020/QH14; Điều 30 NĐ 08/2022/NĐ-CP được sửa đổi bởi Điều 10 NĐ 48/2026/NĐ-CP": {
        "vi": "Điều 44 Luật Bảo vệ môi trường 72/2020/QH14; Điều 30 NĐ 08/2022/NĐ-CP được sửa đổi bởi Điều 10 NĐ 48/2026/NĐ-CP",
        "en": "Article 44 of Law on Environmental Protection 72/2020/QH14; Article 30 of Decree 08/2022/ND-CP is amended by Article 10 of Decree 48/2026/ND-CP",
        "zh-CN": "《环境保护法》72/2020/QH14第44条；第 08/2022/ND-CP 号法令第 30 条由第 48/2026/ND-CP 号法令第 10 条修订"
    },
    "Điều 5, Điều 6 NĐ 34/2026/NĐ-CP thay thế, sửa đổi Điều 8, Điều 9 NĐ 178/2025/NĐ-CP": {
        "vi": "Điều 5, Điều 6 NĐ 34/2026/NĐ-CP thay thế, sửa đổi Điều 8, Điều 9 NĐ 178/2025/NĐ-CP",
        "en": "Article 5 and Article 6 of Decree 34/2026/ND-CP replace and amend Article 8 and Article 9 of Decree 178/2025/ND-CP",
        "zh-CN": "第34/2026/ND-CP号法令第5条和第6条取代并修改第178/2025/ND-CP号法令第8条和第9条"
    },
    "Điều 42, Điều 43 và Phụ lục II TT 16/2025/TT-BXD": {
        "vi": "Điều 42, Điều 43 và Phụ lục II TT 16/2025/TT-BXD",
        "en": "Article 42, Article 43 and Appendix II Circular 16/2025/TT-BXD",
        "zh-CN": "第16/2025/TT-BXD号通知第四十二条、第四十三条及附录二"
    },
    "Điều 8 NĐ 178/2025/NĐ-CP, được thay thế bởi Điều 5 NĐ 34/2026/NĐ-CP": {
        "vi": "Điều 8 NĐ 178/2025/NĐ-CP, được thay thế bởi Điều 5 NĐ 34/2026/NĐ-CP",
        "en": "Article 8 Decree 178/2025/ND-CP, replaced by Article 5 Decree 34/2026/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 8 条，由第 34/2026/ND-CP 号法令第 5 条取代"
    },
    "Điều 8, Điều 9 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 5, Điều 6 NĐ 34/2026/NĐ-CP": {
        "vi": "Điều 8, Điều 9 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 5, Điều 6 NĐ 34/2026/NĐ-CP",
        "en": "Article 8, Article 9 Decree 178/2025/ND-CP, amended by Article 5, Article 6 Decree 34/2026/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 8 条、第 9 条，经第 34/2026/ND-CP 号法令第 5 条、第 6 条修订"
    },
    "Điều chỉnh / sửa chữa: Tối đa 09 ngày làm việc": {
        "vi": "Điều chỉnh / sửa chữa: Tối đa 09 ngày làm việc",
        "en": "Adjustment/repair: Maximum 09 working days",
        "zh-CN": "调整/维修：最多9个工作日"
    },
    "Điều 48 Luật Xây dựng 135/2025/QH15": {
        "vi": "Điều 48 Luật Xây dựng 135/2025/QH15",
        "en": "Article 48 Construction Law 135/2025/QH15",
        "zh-CN": "第 48 条 建筑法 135/2025/QH15"
    },
    "Điều chỉnh GPXD / Điều kiện miễn GPXD:": {
        "vi": "Điều chỉnh GPXD / Điều kiện miễn GPXD:",
        "en": "Adjustment of construction permit/Conditions for exemption from construction permit:",
        "zh-CN": "施工许可证调整/免办施工许可证的条件："
    },
    "Điều 9 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 6 NĐ 34/2026/NĐ-CP": {
        "vi": "Điều 9 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 6 NĐ 34/2026/NĐ-CP",
        "en": "Article 9 Decree 178/2025/ND-CP, amended by Article 6 Decree 34/2026/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 9 条，经第 34/2026/ND-CP 号法令第 6 条修订"
    },
    "Điều chỉnh dự án (phải thẩm định BCNCKT điều chỉnh):": {
        "vi": "Điều chỉnh dự án (phải thẩm định BCNCKT điều chỉnh):",
        "en": "Adjusting the project (must appraise the adjusted F/S):",
        "zh-CN": "调整项目（必须评估调整后的F/S）："
    },
    "Điều chỉnh thiết kế (không làm điều chỉnh dự án):": {
        "vi": "Điều chỉnh thiết kế (không làm điều chỉnh dự án):",
        "en": "Adjust the design (do not modify the project):",
        "zh-CN": "调整设计（不修改项目）："
    },
    "Điều chỉnh GPXD:": {
        "vi": "Điều chỉnh GPXD:",
        "en": "Adjusting GPXD:",
        "zh-CN": "调整 GPXD："
    },
    "Điều kiện cấp mới:": {
        "vi": "Điều kiện cấp mới:",
        "en": "New level conditions:",
        "zh-CN": "新等级条件："
    },
    "Điều chỉnh thiết kế:": {
        "vi": "Điều chỉnh thiết kế:",
        "en": "Design adjustments:",
        "zh-CN": "设计调整："
    },
    "ĐKMT (Đăng ký môi trường):": {
        "vi": "ĐKMT (Đăng ký môi trường):",
        "en": "DKMT (Environmental registration):",
        "zh-CN": "DKMT（环境注册）："
    },
    "Định dạng hồ sơ giấy hoặc điện tử, có xác nhận của CĐT & đơn vị thiết kế": {
        "vi": "Định dạng hồ sơ giấy hoặc điện tử, có xác nhận của CĐT & đơn vị thiết kế",
        "en": "Paper or electronic document format, with confirmation from the Investor & design unit",
        "zh-CN": "纸质或电子文件格式，经投资方和设计单位确认"
    },
    "Đóng dấu xác nhận bản vẽ thiết kế cơ sở": {
        "vi": "Đóng dấu xác nhận bản vẽ thiết kế cơ sở",
        "en": "Stamp to confirm the basic design drawing",
        "zh-CN": "确认基本设计图的印章"
    },
    "Đóng dấu, ký trực tiếp xác nhận lên bản vẽ & thuyết minh": {
        "vi": "Đóng dấu, ký trực tiếp xác nhận lên bản vẽ & thuyết minh",
        "en": "Stamp, sign directly for confirmation on drawings & explanations",
        "zh-CN": "图纸和说明上直接盖章、签字确认"
    },
    "Đóng dấu xác nhận thuyết minh và bản vẽ trong hồ sơ giấy đã được phê duyệt hoặc chấp thuận": {
        "vi": "Đóng dấu xác nhận thuyết minh và bản vẽ trong hồ sơ giấy đã được phê duyệt hoặc chấp thuận",
        "en": "Stamp to confirm that the notes and drawings in the paper documents have been approved or approved",
        "zh-CN": "盖章以确认纸质文件中的注释和图纸已被批准或批准"
    },
    "ĐKMT: Dự án không thuộc diện thực hiện ĐTM, đồng thời không thuộc diện phải có GPMT, phải đăng ký trước khi triển khai thi công; trừ trường hợp được miễn theo Điều 49 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "ĐKMT: Dự án không thuộc diện thực hiện ĐTM, đồng thời không thuộc diện phải có GPMT, phải đăng ký trước khi triển khai thi công; trừ trường hợp được miễn theo Điều 49 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "DKMT: The project is not subject to EIA implementation, and is not required to have a Land License and must be registered before construction begins; except for cases exempted according to Article 49 of the Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "DKMT：该项目不需实施环评，无需办理土地许可证，需在开工前进行登记；根据环境保护法72/2020/QH14第四十九条规定豁免的情况除外"
    },
    "Đối với dự án đầu tư công, dự án PPP: thẩm định tổng mức đầu tư theo pháp luật về quản lý chi phí đầu tư xây dựng": {
        "vi": "Đối với dự án đầu tư công, dự án PPP: thẩm định tổng mức đầu tư theo pháp luật về quản lý chi phí đầu tư xây dựng",
        "en": "For public investment projects and PPP projects: appraise total investment according to the law on construction investment cost management",
        "zh-CN": "公共投资项目、PPP项目：按照建设投资成本管理法核定投资总额"
    },
    "Đối với các dự án còn lại: sử dụng Quy hoạch chi tiết hoặc Quy hoạch tổng mặt bằng làm căn cứ lập BCNCKT": {
        "vi": "Đối với các dự án còn lại: sử dụng Quy hoạch chi tiết hoặc Quy hoạch tổng mặt bằng làm căn cứ lập BCNCKT",
        "en": "For the remaining projects: use the detailed planning or general site planning as a basis for preparing the feasibility study report.",
        "zh-CN": "其余项目：以详细规划或场地总体规划为依据编制可行性研究报告。"
    },
    "Đối tượng thực hiện:": {
        "vi": "Đối tượng thực hiện:",
        "en": "Implementation objects:",
        "zh-CN": "实施对象："
    },
    "Đối với dự án đầu tư kinh doanh của doanh nghiệp nhà nước: cơ quan chuyên môn thuộc người quyết định đầu tư quyết định việc thẩm định, xác định tổng mức đầu tư, bảo đảm hiệu quả sử dụng vốn đầu tư của doanh nghiệp": {
        "vi": "Đối với dự án đầu tư kinh doanh của doanh nghiệp nhà nước: cơ quan chuyên môn thuộc người quyết định đầu tư quyết định việc thẩm định, xác định tổng mức đầu tư, bảo đảm hiệu quả sử dụng vốn đầu tư của doanh nghiệp",
        "en": "For business investment projects of state-owned enterprises: specialized agencies under the investment decider decide on the appraisal and determination of total investment, ensuring effective use of investment capital of the enterprise.",
        "zh-CN": "国有企业经营性投资项目：投资决策机构下设的专门机构负责投资总额的评审和确定，保证企业投资资金的有效使用。"
    },
    "Đơn đề nghị cấp giấy phép xây dựng mới": {
        "vi": "Đơn đề nghị cấp giấy phép xây dựng mới",
        "en": "Application for a new construction permit",
        "zh-CN": "申请新建筑许可证"
    },
    "ERC (Giấy chứng nhận đăng ký doanh nghiệp)": {
        "vi": "ERC (Giấy chứng nhận đăng ký doanh nghiệp)",
        "en": "ERC (Enterprise Registration Certificate)",
        "zh-CN": "ERC（企业登记证）"
    },
    "ĐTM (Đánh giá tác động môi trường):": {
        "vi": "ĐTM (Đánh giá tác động môi trường):",
        "en": "EIA (Environmental Impact Assessment):",
        "zh-CN": "EIA（环境影响评估）："
    },
    "Đối với trường hợp còn lại, người quyết định đầu tư giao cơ quan chuyên môn trực thuộc hoặc cơ quan chuyên môn về xây dựng trực thuộc chủ trì thẩm định; nếu không có thì giao tổ chức có nhân sự chuyên môn, kinh nghiệm phù hợp": {
        "vi": "Đối với trường hợp còn lại, người quyết định đầu tư giao cơ quan chuyên môn trực thuộc hoặc cơ quan chuyên môn về xây dựng trực thuộc chủ trì thẩm định; nếu không có thì giao tổ chức có nhân sự chuyên môn, kinh nghiệm phù hợp",
        "en": "For the remaining cases, the investment decider assigns the affiliated specialized agency or affiliated specialized construction agency to preside over the appraisal; If not, assign it to an organization with appropriate professional and experienced personnel",
        "zh-CN": "其余情况，由投资决定机构指定所属专门机构或者所属专业建设机构主持评审；如果没有，请将其分配给拥有适当专业人员和经验丰富人员的组织"
    },
    "Gia hạn / cấp lại: Tối đa 05 ngày làm việc": {
        "vi": "Gia hạn / cấp lại: Tối đa 05 ngày làm việc",
        "en": "Renewal/re-issuance: Maximum 05 working days",
        "zh-CN": "续签/重新签发：最长 05 个工作日"
    },
    "ĐTM: Dự án thuộc một trong các trường hợp phải thực hiện ĐTM tại khoản 1 Mục VI Phần A Phụ lục IX": {
        "vi": "ĐTM: Dự án thuộc một trong các trường hợp phải thực hiện ĐTM tại khoản 1 Mục VI Phần A Phụ lục IX",
        "en": "EIA: The project falls into one of the cases where EIA must be carried out in Clause 1, Section VI, Part A, Appendix IX",
        "zh-CN": "环评：该项目属于附录九A部分第六节第1款必须进行环评的情况之一"
    },
    "Giấy Ủy quyền": {
        "vi": "Giấy Ủy quyền",
        "en": "Power of Attorney",
        "zh-CN": "授权书"
    },
    "Giấy phép xây dựng mới/điều chỉnh/gia hạn": {
        "vi": "Giấy phép xây dựng mới/điều chỉnh/gia hạn",
        "en": "New/adjustment/renewal construction permit",
        "zh-CN": "新建/调整/续签施工许可证"
    },
    "Giấy chứng nhận đăng ký đầu tư (IRC, nếu thuộc diện phải cấp): Ban quản lý KCN/KCX/KCNC/KKT cấp dự án trong khu; Sở Tài chính cấp dự án ngoài khu": {
        "vi": "Giấy chứng nhận đăng ký đầu tư (IRC, nếu thuộc diện phải cấp): Ban quản lý KCN/KCX/KCNC/KKT cấp dự án trong khu; Sở Tài chính cấp dự án ngoài khu",
        "en": "Investment registration certificate (IRC, if required): Industrial park/export processing park/high-tech park/economic zone management board issues the project in the area; The Department of Finance grants projects outside the area",
        "zh-CN": "投资登记证书（IRC，如果需要）：工业园区/出口加工园区/高科技园区/经济区管理委员会为该地区的项目颁发；财政部资助区外项目"
    },
    "GPMT (Giấy phép môi trường):": {
        "vi": "GPMT (Giấy phép môi trường):",
        "en": "GPMT (Environmental Permit):",
        "zh-CN": "GPMT（环境许可证）："
    },
    "GPMT tích hợp nội dung nước thải và khí thải khi dự án phát sinh đồng thời các nội dung thuộc diện cấp phép": {
        "vi": "GPMT tích hợp nội dung nước thải và khí thải khi dự án phát sinh đồng thời các nội dung thuộc diện cấp phép",
        "en": "Licensed permit integrates wastewater and emissions content when the project generates concurrent content subject to licensing",
        "zh-CN": "当项目产生需要许可的并发内容时，许可许可证会整合废水和排放内容"
    },
    "Hệ thống báo cháy, thiết bị báo cháy độc lập": {
        "vi": "Hệ thống báo cháy, thiết bị báo cháy độc lập",
        "en": "Fire alarm system, independent fire alarm equipment",
        "zh-CN": "火灾报警系统、独立火灾报警设备"
    },
    "Giấy tờ đất đai hợp pháp hoặc văn bản chủ trương đầu tư/xây dựng": {
        "vi": "Giấy tờ đất đai hợp pháp hoặc văn bản chủ trương đầu tư/xây dựng",
        "en": "Legal land documents or investment/construction policy documents",
        "zh-CN": "合法土地文件或投资/建设政策文件"
    },
    "Báo cáo kết quả vận hành thử nghiệm công trình xử lý chất thải theo GPMT": {
        "vi": "Báo cáo kết quả vận hành thử nghiệm công trình xử lý chất thải theo GPMT",
        "en": "Report on trial operation results of waste treatment facilities under environmental permit",
        "zh-CN": "根据环境许可证的废物处理设施试运行结果报告"
    },
    "Giấy phép/Văn bản chấp thuận nghiệm thu bảo vệ môi trường": {
        "vi": "Giấy phép/Văn bản chấp thuận nghiệm thu bảo vệ môi trường",
        "en": "License/Document of acceptance of environmental protection",
        "zh-CN": "环保许可证/环保验收文件"
    },
    "Hệ thống xử lý nước thải có công suất thiết kế dưới 10 m³/ngày: Quan trắc ít nhất 01 mẫu đơn tại đầu ra": {
        "vi": "Hệ thống xử lý nước thải có công suất thiết kế dưới 10 m³/ngày: Quan trắc ít nhất 01 mẫu đơn tại đầu ra",
        "en": "Wastewater treatment systems with design capacity less than 10 m³/day: Monitor at least 01 single sample at the outlet",
        "zh-CN": "设计处理能力小于10立方米/天的废水处理系统：在出口处监测至少01个单一样品"
    },
    "Hệ thống chữa cháy, bình chữa cháy, phương tiện chữa cháy cơ giới": {
        "vi": "Hệ thống chữa cháy, bình chữa cháy, phương tiện chữa cháy cơ giới",
        "en": "Fire fighting system, fire extinguisher, motorized fire fighting equipment",
        "zh-CN": "消防系统、灭火器、机动消防设备"
    },
    "Hệ thống điện PCCC, hút khói, tăng áp, thang máy chữa cháy, ngăn cháy": {
        "vi": "Hệ thống điện PCCC, hút khói, tăng áp, thang máy chữa cháy, ngăn cháy",
        "en": "Fire protection electrical system, smoke extraction, pressure booster, fire fighting elevator, fire prevention",
        "zh-CN": "消防电气系统、排烟、增压、消防电梯、消防"
    },
    "GPMT: Dự án, cơ sở thuộc một trong các trường hợp tại khoản 1 Mục VII Phần A Phụ lục IX, theo loại hình và ngưỡng nước thải/khí thải hoặc hoạt động xử lý chất thải nguy hại, nhập khẩu phế liệu": {
        "vi": "GPMT: Dự án, cơ sở thuộc một trong các trường hợp tại khoản 1 Mục VII Phần A Phụ lục IX, theo loại hình và ngưỡng nước thải/khí thải hoặc hoạt động xử lý chất thải nguy hại, nhập khẩu phế liệu",
        "en": "Environmental clearance: Projects and facilities falling into one of the cases in Clause 1, Section VII, Part A, Appendix IX, according to type and wastewater/emission threshold or hazardous waste treatment activities, scrap import",
        "zh-CN": "环境许可：根据类型和废水/排放阈值或危险废物处理活动，属于附录九第VII节第1款第1款情况之一的项目和设施、废料进口"
    },
    "Hồ sơ bản vẽ Thiết kế cơ sở của dự án": {
        "vi": "Hồ sơ bản vẽ Thiết kế cơ sở của dự án",
        "en": "Drawing profile of the project's basic design",
        "zh-CN": "绘制项目基本设计剖面图"
    },
    "Hồ sơ & Thẩm quyền:": {
        "vi": "Hồ sơ & Thẩm quyền:",
        "en": "Profile & Authority:",
        "zh-CN": "简介及权限："
    },
    "Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500": {
        "vi": "Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500",
        "en": "Drawings of detailed construction planning or general site planning at 1/500 scale",
        "zh-CN": "1/500比例的详细施工规划或总体场地规划图"
    },
    "Hệ thống xử lý nước thải sinh hoạt hoặc hệ thống xử lý nước thải, khí thải chỉ bổ sung công đoạn nâng cao hiệu quả: Quan trắc ít nhất 03 mẫu đơn trong 03 ngày liên tiếp của giai đoạn vận hành ổn định": {
        "vi": "Hệ thống xử lý nước thải sinh hoạt hoặc hệ thống xử lý nước thải, khí thải chỉ bổ sung công đoạn nâng cao hiệu quả: Quan trắc ít nhất 03 mẫu đơn trong 03 ngày liên tiếp của giai đoạn vận hành ổn định",
        "en": "Domestic wastewater treatment systems or wastewater and exhaust gas treatment systems only add an additional step to improve efficiency: Monitor at least 03 samples for 03 consecutive days during the stable operation period.",
        "zh-CN": "家用废水处理系统或废水废气处理系统只需增加一个额外步骤即可提高效率：在稳定运行期间连续03天监测至少03个样品。"
    },
    "Hồ sơ BCNCKT: Đính kèm văn bản thỏa thuận/xác nhận đấu nối hạ tầng kỹ thuật của dự án, nếu có": {
        "vi": "Hồ sơ BCNCKT: Đính kèm văn bản thỏa thuận/xác nhận đấu nối hạ tầng kỹ thuật của dự án, nếu có",
        "en": "Pre-F/S dossier: Attach a written agreement/confirmation of the project's technical infrastructure connection, if any",
        "zh-CN": "Pre-F/S 档案：附上项目技术基础设施连接的书面协议/确认书（如果有）"
    },
    "Hồ sơ đề nghị thẩm định thiết kế về PCCC:": {
        "vi": "Hồ sơ đề nghị thẩm định thiết kế về PCCC:",
        "en": "Dossier requesting appraisal of fire protection design:",
        "zh-CN": "要求消防设计鉴定的资料："
    },
    "Hồ sơ điện tử được xây dựng đồng thời trong quá trình lập, thẩm định và phê duyệt quy hoạch": {
        "vi": "Hồ sơ điện tử được xây dựng đồng thời trong quá trình lập, thẩm định và phê duyệt quy hoạch",
        "en": "Electronic records are built simultaneously during the process of planning, appraisal and approval",
        "zh-CN": "规划、评审、审批过程同步建立电子记录"
    },
    "Hồ sơ đấu nối": {
        "vi": "Hồ sơ đấu nối",
        "en": "Connection profile",
        "zh-CN": "连接配置文件"
    },
    "Hồ sơ điện tử gồm HoSoBASIC, HoSoScan, HoSoGIS": {
        "vi": "Hồ sơ điện tử gồm HoSoBASIC, HoSoScan, HoSoGIS",
        "en": "Electronic records include HoSoBASIC, HoSoScan, HoSoGIS",
        "zh-CN": "电子记录包括HoSoBASIC、HoSoScan、HoSoGIS"
    },
    "Hồ sơ gửi cơ quan Công an không phải kèm văn bản thẩm định thiết kế về PCCC của chủ đầu tư/chủ sở hữu; nghĩa vụ tự thẩm định trong phạm vi được giao vẫn phải thực hiện": {
        "vi": "Hồ sơ gửi cơ quan Công an không phải kèm văn bản thẩm định thiết kế về PCCC của chủ đầu tư/chủ sở hữu; nghĩa vụ tự thẩm định trong phạm vi được giao vẫn phải thực hiện",
        "en": "The dossier sent to the police agency does not have to be accompanied by a written appraisal of the investor/owner's fire prevention design; The obligation to self-assess within the assigned scope must still be performed",
        "zh-CN": "发送给警察机构的档案不必附有投资者/业主防火设计的书面评估；仍须履行指定范围内的自我评估义务"
    },
    "Hồ sơ khảo sát địa chất": {
        "vi": "Hồ sơ khảo sát địa chất",
        "en": "Geological survey records",
        "zh-CN": "地质调查记录"
    },
    "Hồ sơ quản lý chất lượng công trình": {
        "vi": "Hồ sơ quản lý chất lượng công trình",
        "en": "Construction quality management documents",
        "zh-CN": "工程质量管理文件"
    },
    "Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)": {
        "vi": "Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)",
        "en": "Investor legal documents (IRC, ERC, Land lease contract)",
        "zh-CN": "投资者法律文件（IRC、ERC、土地租赁合同）"
    },
    "Hồ sơ hoàn công": {
        "vi": "Hồ sơ hoàn công",
        "en": "Completion profile",
        "zh-CN": "完成概况"
    },
    "Hồ sơ pháp lý, khảo sát, BCNCKT, thiết kế cơ sở": {
        "vi": "Hồ sơ pháp lý, khảo sát, BCNCKT, thiết kế cơ sở",
        "en": "Legal documents, surveys, feasibility studies, basic designs",
        "zh-CN": "法律文件、调查、可行性研究、基本设计"
    },
    "Hồ sơ pháp lý của đơn vị Tư vấn thiết kế, Tư vấn thẩm tra, Đơn vị khảo sát địa chất,...": {
        "vi": "Hồ sơ pháp lý của đơn vị Tư vấn thiết kế, Tư vấn thẩm tra, Đơn vị khảo sát địa chất,...",
        "en": "Legal documents of Design Consulting Unit, Verification Consulting Unit, Geological Survey Unit,...",
        "zh-CN": "设计咨询单位、验证咨询单位、地质调查单位的法律文件..."
    },
    "Hồ sơ thiết kế kỹ thuật / thi công thể hiện chi tiết PCCC": {
        "vi": "Hồ sơ thiết kế kỹ thuật / thi công thể hiện chi tiết PCCC",
        "en": "Technical design/construction documents show fire protection details",
        "zh-CN": "技术设计/施工文件显示消防细节"
    },
    "Hồ sơ thẩm định ĐTM không yêu cầu thiết kế cơ sở hệ thống xử lý chất thải": {
        "vi": "Hồ sơ thẩm định ĐTM không yêu cầu thiết kế cơ sở hệ thống xử lý chất thải",
        "en": "The EIA appraisal dossier does not require the basic design of the waste treatment system",
        "zh-CN": "环评评审资料不要求垃圾处理系统的基本设计"
    },
    "Hồ sơ quy hoạch:": {
        "vi": "Hồ sơ quy hoạch:",
        "en": "Planning documents:",
        "zh-CN": "规划文件："
    },
    "IRC (Chấp thuận chủ trương đầu tư)": {
        "vi": "IRC (Chấp thuận chủ trương đầu tư)",
        "en": "IRC (Investment policy approval)",
        "zh-CN": "IRC（投资政策批准）"
    },
    "Hồ sơ trình phê duyệt: Tờ trình, hồ sơ bản giấy, báo cáo thẩm định và hồ sơ điện tử theo quy định": {
        "vi": "Hồ sơ trình phê duyệt: Tờ trình, hồ sơ bản giấy, báo cáo thẩm định và hồ sơ điện tử theo quy định",
        "en": "Documents submitted for approval: Proposal, paper documents, appraisal reports and electronic documents according to regulations",
        "zh-CN": "报批文件：按规定提交建议书、纸质文件、评估报告、电子文件"
    },
    "Hồ sơ trình thẩm định BCNCKT:": {
        "vi": "Hồ sơ trình thẩm định BCNCKT:",
        "en": "Documents submitted for appraisal of feasibility study report:",
        "zh-CN": "可行性研究报告评审提交的文件："
    },
    "Hợp đồng thuê đất": {
        "vi": "Hợp đồng thuê đất",
        "en": "Land lease contract",
        "zh-CN": "土地租赁合同"
    },
    "Kết quả và thời hạn giải quyết:": {
        "vi": "Kết quả và thời hạn giải quyết:",
        "en": "Results and resolution deadline:",
        "zh-CN": "结果和解决期限："
    },
    "Kết quả và phê duyệt dự án:": {
        "vi": "Kết quả và phê duyệt dự án:",
        "en": "Results and project approval:",
        "zh-CN": "结果和项目批准："
    },
    "Hồ sơ trình thẩm định: Tờ trình; thuyết minh và bản vẽ bằng hồ sơ giấy hoặc bản sao điện tử; hồ sơ điện tử theo quy định": {
        "vi": "Hồ sơ trình thẩm định: Tờ trình; thuyết minh và bản vẽ bằng hồ sơ giấy hoặc bản sao điện tử; hồ sơ điện tử theo quy định",
        "en": "Documents submitted for appraisal: Proposal; Explanations and drawings in paper documents or electronic copies; electronic records according to regulations",
        "zh-CN": "提交评估的文件：建议书；纸质文件或电子副本中的说明和附图；按规定电子记录"
    },
    "Kết quả: Văn bản thẩm định thiết kế về PCCC và đóng dấu thẩm định": {
        "vi": "Kết quả: Văn bản thẩm định thiết kế về PCCC và đóng dấu thẩm định",
        "en": "Result: Fire protection design appraisal document and appraisal stamp",
        "zh-CN": "结果：消防设计鉴定文件及鉴定印章"
    },
    "Khi cần trong quá trình thẩm định, chủ đầu tư hoặc cơ quan có thẩm quyền theo pháp luật PPP được đề nghị/mời cơ quan liên quan góp ý, tham gia thẩm định hoặc thuê tổ chức, cá nhân có chuyên môn phù hợp": {
        "vi": "Khi cần trong quá trình thẩm định, chủ đầu tư hoặc cơ quan có thẩm quyền theo pháp luật PPP được đề nghị/mời cơ quan liên quan góp ý, tham gia thẩm định hoặc thuê tổ chức, cá nhân có chuyên môn phù hợp",
        "en": "When necessary during the appraisal process, the investor or competent agency under PPP law may request/invite relevant agencies to comment, participate in the appraisal or hire organizations and individuals with appropriate expertise.",
        "zh-CN": "评估过程中必要时，投资者或者PPP法规定的主管机构可以要求/邀请有关机构发表意见、参与评估或者聘请具有适当专业知识的组织和个人。"
    },
    "khoản 1 Điều 38 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 38 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1 Article 38 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 38 条第 1 款"
    },
    "Khi vận hành chính thức, quan trắc nước thải và bụi, khí thải định kỳ hoặc tự động, liên tục theo đúng đối tượng, ngưỡng phát thải và nội dung GPMT; vị trí trong hay ngoài KCN không phải tiêu chí duy nhất": {
        "vi": "Khi vận hành chính thức, quan trắc nước thải và bụi, khí thải định kỳ hoặc tự động, liên tục theo đúng đối tượng, ngưỡng phát thải và nội dung GPMT; vị trí trong hay ngoài KCN không phải tiêu chí duy nhất",
        "en": "When officially operating, monitor wastewater, dust, and emissions periodically or automatically and continuously according to the correct objects, emission thresholds, and environmental clearance content; Location inside or outside the industrial park is not the only criterion",
        "zh-CN": "正式运行时，按照正确的对象、排放阈值、环境许可内容，定期或自动连续监测废水、粉尘、排放情况；园区内或园区外位置不是唯一标准"
    },
    "khoản 1 Điều 39 NĐ 217/2026/NĐ-CP; Mẫu số 09 hoặc 10 Phụ lục I": {
        "vi": "khoản 1 Điều 39 NĐ 217/2026/NĐ-CP; Mẫu số 09 hoặc 10 Phụ lục I",
        "en": "Clause 1, Article 39, Decree 217/2026/ND-CP; Form No. 09 or 10 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 39 条第 1 款；表格编号 09 或 10 附录一"
    },
    "khoản 1 Điều 24 NĐ 207/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 24 NĐ 207/2026/NĐ-CP",
        "en": "Clause 1 Article 24 Decree 207/2026/ND-CP",
        "zh-CN": "第 207/2026/ND-CP 号法令第 24 条第 1 款"
    },
    "khoản 1 Điều 27 Luật Xây dựng 135/2025/QH15; các điểm a, b, c, d khoản 1 Điều 32 NĐ 217/2026/NĐ-CP; Phụ lục IV NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 27 Luật Xây dựng 135/2025/QH15; các điểm a, b, c, d khoản 1 Điều 32 NĐ 217/2026/NĐ-CP; Phụ lục IV NĐ 217/2026/NĐ-CP",
        "en": "Clause 1, Article 27 Construction Law 135/2025/QH15; Points a, b, c, d Clause 1 Article 32 Decree 217/2026/ND-CP; Appendix IV Decree 217/2026/ND-CP",
        "zh-CN": "第 135/2025/QH15 号建筑法第 27 条第 1 款；第 217/2026/ND-CP 号法令第 32 条第 a、b、c、d 点；附录 IV 第 217/2026/ND-CP 号法令"
    },
    "khoản 1 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1 Article 41 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 1 款"
    },
    "khoản 1 Điều 53 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 53 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1 Article 53 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 53 条第 1 款"
    },
    "khoản 1 Điều 37 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 37 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1 Article 37 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 37 条第 1 款"
    },
    "khoản 1 Điều 50 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 50 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1 Article 50 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 50 条第 1 款"
    },
    "khoản 1 Điều 6 NĐ 105/2025/NĐ-CP được sửa đổi bởi khoản 1 Điều 74 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 Điều 6 NĐ 105/2025/NĐ-CP được sửa đổi bởi khoản 1 Điều 74 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1, Article 6, Decree 105/2025/ND-CP is amended by Clause 1, Article 74, Decree 217/2026/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 6 条第 1 款经第 217/2026/ND-CP 号法令第 74 条第 1 款修订"
    },
    "khoản 1 và điểm b khoản 2 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 và điểm b khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1 and Point b Clause 2 Article 41 Decree 217/2026/ND-CP",
        "zh-CN": "第 1 条和 b 点 第 2 条第 41 条第 217/2026/ND-CP 号法令"
    },
    "khoản 1 Mục I Phần B Phụ lục IX NQ 66.19/2026/NQ-CP": {
        "vi": "khoản 1 Mục I Phần B Phụ lục IX NQ 66.19/2026/NQ-CP",
        "en": "Clause 1 Section I Part B Appendix IX Resolution 66.19/2026/NQ-CP",
        "zh-CN": "第 1 节 B 部分附录 IX 第 66.19/2026/NQ-CP 号决议"
    },
    "khoản 1 Mục VI Phần A Phụ lục IX NQ 66.19/2026/NQ-CP": {
        "vi": "khoản 1 Mục VI Phần A Phụ lục IX NQ 66.19/2026/NQ-CP",
        "en": "Clause 1 Section VI Part A Appendix IX Resolution 66.19/2026/NQ-CP",
        "zh-CN": "第 1 节第 A 部分附录 IX 决议 66.19/2026/NQ-CP"
    },
    "khoản 1 Mục II Phần B Phụ lục IX NQ 66.19/2026/NQ-CP": {
        "vi": "khoản 1 Mục II Phần B Phụ lục IX NQ 66.19/2026/NQ-CP",
        "en": "Clause 1 Section II Part B Appendix IX Resolution 66.19/2026/NQ-CP",
        "zh-CN": "第 1 节第 B 部分附录 IX 决议 66.19/2026/NQ-CP"
    },
    "khoản 1 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP; Điều 39 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "khoản 1 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP; Điều 39 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "Clause 1, Section VII, Part A, Appendix IX, Resolution 66.19/2026/NQ-CP; Article 39 of Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "第 66.19/2026/NQ-CP 号决议附录九 A 部分第七节第 1 条；环境保护法第72/2020/QH14号第39条"
    },
    "Khoản 1, khoản 6 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD": {
        "vi": "Khoản 1, khoản 6 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD",
        "en": "Clause 1, Clause 6, Article 2, Circular 16/2025/TT-BXD, amended by Clause 1, Article 1, Circular 43/2025/TT-BXD",
        "zh-CN": "16/2025/TT-BXD号文第二条第1款、第6款经43/2025/TT-BXD号文第1条第1款修改"
    },
    "khoản 1 và khoản 2 Điều 63 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 1 và khoản 2 Điều 63 NĐ 217/2026/NĐ-CP",
        "en": "Clause 1 and Clause 2 Article 63 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 63 条第 1 条和第 2 条"
    },
    "khoản 1, 3 Điều 28 NĐ 207/2026/NĐ-CP": {
        "vi": "khoản 1, 3 Điều 28 NĐ 207/2026/NĐ-CP",
        "en": "Clause 1, 3 Article 28 Decree 207/2026/ND-CP",
        "zh-CN": "第 207/2026/ND-CP 号法令第 28 条第 1、3 款"
    },
    "Khoản 1, khoản 2 Điều 11 NĐ 178/2025/NĐ-CP; Điều 36 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15": {
        "vi": "Khoản 1, khoản 2 Điều 11 NĐ 178/2025/NĐ-CP; Điều 36 Luật Quy hoạch đô thị và nông thôn 47/2024/QH15",
        "en": "Clause 1, Clause 2, Article 11 Decree 178/2025/ND-CP; Article 36 of Law on Urban and Rural Planning 47/2024/QH15",
        "zh-CN": "第 178/2025/ND-CP 号法令第 11 条第 1 款、第 2 款；城乡规划法第36条 47/2024/QH15"
    },
    "khoản 1, 2, 4 Điều 33 NĐ 207/2026/NĐ-CP": {
        "vi": "khoản 1, 2, 4 Điều 33 NĐ 207/2026/NĐ-CP",
        "en": "Clause 1, 2, 4 Article 33 Decree 207/2026/ND-CP",
        "zh-CN": "第 207/2026/ND-CP 号法令第 33 条第 1、2、4 款"
    },
    "khoản 2 Điều 35 NĐ 217/2026/NĐ-CP; Mẫu số 01 Phụ lục I": {
        "vi": "khoản 2 Điều 35 NĐ 217/2026/NĐ-CP; Mẫu số 01 Phụ lục I",
        "en": "Clause 2, Article 35, Decree 217/2026/ND-CP; Form No. 01 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 35 条第 2 款；表格编号 01 附录一"
    },
    "khoản 2 Điều 35 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "en": "Clause 2, Article 35, Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 35 条第 2 款"
    },
    "khoản 2 Điều 36 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 2 Điều 36 NĐ 217/2026/NĐ-CP",
        "en": "Clause 2 Article 36 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 36 条第 2 款"
    },
    "khoản 2 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 2 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Clause 2, Article 41, Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 2 款"
    },
    "khoản 2 Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 2 Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Clause 2, Article 40, Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 40 条第 2 款"
    },
    "khoản 2 Điều 38; điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 2 Điều 38; điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "en": "Clause 2, Article 38; Point dd Clause 2 Article 35 Decree 217/2026/ND-CP",
        "zh-CN": "第三十八条第二款；第 dd 点 第 217/2026/ND-CP 号法令第 35 条第 2 款"
    },
    "khoản 2 Điều 42 NĐ 217/2026/NĐ-CP; Mẫu số 13 Phụ lục I": {
        "vi": "khoản 2 Điều 42 NĐ 217/2026/NĐ-CP; Mẫu số 13 Phụ lục I",
        "en": "Clause 2, Article 42, Decree 217/2026/ND-CP; Form No. 13 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 42 条第 2 款；表格 13 附录一"
    },
    "khoản 2 Điều 50 NĐ 217/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15": {
        "vi": "khoản 2 Điều 50 NĐ 217/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15",
        "en": "Clause 2, Article 50, Decree 217/2026/ND-CP; Construction Law 135/2025/QH15",
        "zh-CN": "第 217/2026/ND-CP 号法令第 50 条第 2 款；建筑法 135/2025/QH15"
    },
    "khoản 2 Điều 43 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 2 Điều 43 NĐ 217/2026/NĐ-CP",
        "en": "Clause 2 Article 43 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 43 条第 2 款"
    },
    "khoản 2 Điều 53 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 2 Điều 53 NĐ 217/2026/NĐ-CP",
        "en": "Clause 2 Article 53 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 53 条第 2 款"
    },
    "khoản 2 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "khoản 2 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Clause 2, Article 9, Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 2 款"
    },
    "khoản 2 Điều 8 NĐ 105/2025/NĐ-CP; Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP": {
        "vi": "khoản 2 Điều 8 NĐ 105/2025/NĐ-CP; Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP",
        "en": "Clause 2, Article 8, Decree 105/2025/ND-CP; Appendix I.1 part C section 2 NQ 66.18/2026/NQ-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 8 条第 2 款；附录 I.1 C 部分第 2 节 NQ 66.18/2026/NQ-CP"
    },
    "khoản 2, 3 Mục I Phần B Phụ lục IX NQ 66.19/2026/NQ-CP": {
        "vi": "khoản 2, 3 Mục I Phần B Phụ lục IX NQ 66.19/2026/NQ-CP",
        "en": "Clause 2, 3 Section I Part B Appendix IX Resolution 66.19/2026/NQ-CP",
        "zh-CN": "第 B 部分第 2、3 条附录 IX 决议 66.19/2026/NQ-CP"
    },
    "khoản 2 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP": {
        "vi": "khoản 2 Mục VII Phần A Phụ lục IX NQ 66.19/2026/NQ-CP",
        "en": "Clause 2 Section VII Part A Appendix IX Resolution 66.19/2026/NQ-CP",
        "zh-CN": "第 2 节第 A 部分附录 IX 决议 66.19/2026/NQ-CP"
    },
    "khoản 2 Mục VI Phần A Phụ lục IX NQ 66.19/2026/NQ-CP; Điều 49 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "khoản 2 Mục VI Phần A Phụ lục IX NQ 66.19/2026/NQ-CP; Điều 49 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "Clause 2, Section VI, Part A, Appendix IX, Resolution 66.19/2026/NQ-CP; Article 49 of Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "第 66.19/2026/NQ-CP 号决议附录九 A 部分第六节第 2 条；环境保护法第72/2020/QH14号第49条"
    },
    "Khoản 2 Điều 9, Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 6, Điều 7 NĐ 34/2026/NĐ-CP": {
        "vi": "Khoản 2 Điều 9, Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 6, Điều 7 NĐ 34/2026/NĐ-CP",
        "en": "Clause 2, Article 9, Article 10 of Decree 178/2025/ND-CP, amended by Article 6, Article 7 of Decree 34/2026/ND-CP",
        "zh-CN": "第178/2025/ND-CP号法令第2条、第9条、第10条经第34/2026/ND-CP号法令第6条、第7条修订"
    },
    "khoản 2 Mục II Phần B Phụ lục IX NQ 66.19/2026/NQ-CP": {
        "vi": "khoản 2 Mục II Phần B Phụ lục IX NQ 66.19/2026/NQ-CP",
        "en": "Clause 2 Section II Part B Appendix IX Resolution 66.19/2026/NQ-CP",
        "zh-CN": "第 2 节第 B 部分附录 IX 第 66.19/2026/NQ-CP 号决议"
    },
    "khoản 3 Điều 31 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 31 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3 Article 31 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 31 条第 3 款"
    },
    "khoản 2, 3, 5 Điều 30 NĐ 207/2026/NĐ-CP": {
        "vi": "khoản 2, 3, 5 Điều 30 NĐ 207/2026/NĐ-CP",
        "en": "Clause 2, 3, 5 Article 30 Decree 207/2026/ND-CP",
        "zh-CN": "第 207/2026/ND-CP 号法令第 30 条第 2、3、5 条"
    },
    "Khoản 3 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP": {
        "vi": "Khoản 3 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP",
        "en": "Clause 3, Article 10, Decree 178/2025/ND-CP, amended by Article 7, Decree 34/2026/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 3 款，经第 34/2026/ND-CP 号法令第 7 条修订"
    },
    "khoản 3 Điều 32; điểm d khoản 5 và điểm a khoản 6 Điều 73 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 32; điểm d khoản 5 và điểm a khoản 6 Điều 73 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3, Article 32; Point d Clause 5 and Point a Clause 6 Article 73 Decree 217/2026/ND-CP",
        "zh-CN": "第三十二条第三款；第 217/2026/ND-CP 号法令第 73 条第 5 点 d 点和第 6 点 a 点"
    },
    "khoản 3 Điều 36 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 36 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3 Article 36 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 36 条第 3 款"
    },
    "khoản 3 Điều 50 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 50 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3 Article 50 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 50 条第 3 款"
    },
    "khoản 3 Điều 38 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 38 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3 Article 38 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 38 条第 3 款"
    },
    "khoản 3 Điều 53 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 53 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3 Article 53 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 53 条第 3 款"
    },
    "khoản 3 Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3 Article 40 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 40 条第 3 款"
    },
    "khoản 3 Điều 41 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 3 Điều 41 NĐ 217/2026/NĐ-CP",
        "en": "Clause 3 Article 41 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 3 款"
    },
    "Khoản 3, khoản 4 Điều 15 NĐ 178/2025/NĐ-CP": {
        "vi": "Khoản 3, khoản 4 Điều 15 NĐ 178/2025/NĐ-CP",
        "en": "Clause 3, Clause 4 Article 15 Decree 178/2025/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 15 条第 3 条、第 4 条"
    },
    "khoản 4 Điều 36 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 4 Điều 36 NĐ 217/2026/NĐ-CP",
        "en": "Clause 4 Article 36 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 36 条第 4 款"
    },
    "Khoản 4 Điều 10 NĐ 178/2025/NĐ-CP; Điều 21 TT 16/2025/TT-BXD": {
        "vi": "Khoản 4 Điều 10 NĐ 178/2025/NĐ-CP; Điều 21 TT 16/2025/TT-BXD",
        "en": "Clause 4 Article 10 Decree 178/2025/ND-CP; Article 21 Circular 16/2025/TT-BXD",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 4 款；第 21 条 16/2025/TT-BXD 号通知"
    },
    "Khoản 4 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD và Điều 22 TT 24/2026/TT-BXD": {
        "vi": "Khoản 4 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD và Điều 22 TT 24/2026/TT-BXD",
        "en": "Clause 4, Article 2, Circular 16/2025/TT-BXD, amended by Clause 1, Article 1, Circular 43/2025/TT-BXD and Article 22, Circular 24/2026/TT-BXD",
        "zh-CN": "16/2025/TT-BXD号通知第2条第4款，经43/2025/TT-BXD号通知第1条第1款和24/2026/TT-BXD号通知第22条修订"
    },
    "khoản 3 Điều 74 NĐ 217/2026/NĐ-CP; điểm a và điểm đ khoản 1 Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15": {
        "vi": "khoản 3 Điều 74 NĐ 217/2026/NĐ-CP; điểm a và điểm đ khoản 1 Điều 17 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15",
        "en": "Clause 3, Article 74, Decree 217/2026/ND-CP; Points a and dd Clause 1 Article 17 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15",
        "zh-CN": "第 217/2026/ND-CP 号法令第 74 条第 3 款； a 点和 dd 点 第 1 条 《防火、扑救和救援法》第 17 条 55/2024/QH15"
    },
    "khoản 4 Điều 37 và Điều 44 Luật Bảo vệ môi trường 72/2020/QH14; Điều 27 và khoản 2 Điều 30 NĐ 08/2022/NĐ-CP được sửa đổi bởi Điều 8 và Điều 10 NĐ 48/2026/NĐ-CP": {
        "vi": "khoản 4 Điều 37 và Điều 44 Luật Bảo vệ môi trường 72/2020/QH14; Điều 27 và khoản 2 Điều 30 NĐ 08/2022/NĐ-CP được sửa đổi bởi Điều 8 và Điều 10 NĐ 48/2026/NĐ-CP",
        "en": "Clause 4, Article 37 and Article 44 of Environmental Protection Law 72/2020/QH14; Article 27 and Clause 2, Article 30 of Decree 08/2022/ND-CP are amended by Article 8 and Article 10 of Decree 48/2026/ND-CP",
        "zh-CN": "第72/2020/QH14号环境保护法第4条、第37条和第44条；第08/2022/ND-CP号法令第27条、第2款、第30条经第48/2026/ND-CP号法令第8条、第10条修改"
    },
    "khoản 4 Điều 41 NĐ 217/2026/NĐ-CP; khoản 3 Điều 29 Luật Xây dựng 135/2025/QH15; Mẫu số 11, 14 Phụ lục I NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 4 Điều 41 NĐ 217/2026/NĐ-CP; khoản 3 Điều 29 Luật Xây dựng 135/2025/QH15; Mẫu số 11, 14 Phụ lục I NĐ 217/2026/NĐ-CP",
        "en": "Clause 4, Article 41, Decree 217/2026/ND-CP; Clause 3, Article 29 of Construction Law 135/2025/QH15; Form No. 11, 14 Appendix I Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 4 款；第135/2025/QH15号建筑法第29条第3款；表格 11、14 附录 I 第 217/2026/ND-CP 号法令"
    },
    "khoản 4 Điều 40 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 4 Điều 40 NĐ 217/2026/NĐ-CP",
        "en": "Clause 4 Article 40 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 40 条第 4 款"
    },
    "khoản 4 Điều 9 NĐ 105/2025/NĐ-CP": {
        "vi": "khoản 4 Điều 9 NĐ 105/2025/NĐ-CP",
        "en": "Clause 4, Article 9, Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令第 9 条第 4 款"
    },
    "khoản 4 Điều 43 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 4 Điều 43 NĐ 217/2026/NĐ-CP",
        "en": "Clause 4 Article 43 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 43 条第 4 款"
    },
    "khoản 4 Điều 42 NĐ 217/2026/NĐ-CP; Mẫu số 14 Phụ lục I": {
        "vi": "khoản 4 Điều 42 NĐ 217/2026/NĐ-CP; Mẫu số 14 Phụ lục I",
        "en": "Clause 4, Article 42, Decree 217/2026/ND-CP; Form No. 14 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 42 条第 4 款；表格 14 附录一"
    },
    "khoản 5 Điều 18 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; khoản 2 Điều 8 NĐ 105/2025/NĐ-CP": {
        "vi": "khoản 5 Điều 18 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; khoản 2 Điều 8 NĐ 105/2025/NĐ-CP",
        "en": "Clause 5, Article 18 of the Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Clause 2, Article 8, Decree 105/2025/ND-CP",
        "zh-CN": "第55/2024/QH15号《防火、扑救和救援法》第18条第5款；第 105/2025/ND-CP 号法令第 8 条第 2 款"
    },
    "Khoản 5 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD": {
        "vi": "Khoản 5 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD",
        "en": "Clause 5, Article 2, Circular 16/2025/TT-BXD, amended by Clause 1, Article 1, Circular 43/2025/TT-BXD",
        "zh-CN": "16/2025/TT-BXD号通知第2条第5款，经43/2025/TT-BXD号通知第1条第1款修改"
    },
    "khoản 5 Điều 21 TT 02/2022/TT-BTNMT được sửa đổi bởi khoản 8 Điều 1 TT 07/2025/TT-BTNMT": {
        "vi": "khoản 5 Điều 21 TT 02/2022/TT-BTNMT được sửa đổi bởi khoản 8 Điều 1 TT 07/2025/TT-BTNMT",
        "en": "Clause 5, Article 21, Circular 02/2022/TT-BTNMT is amended by Clause 8, Article 1, Circular 07/2025/TT-BTNMT",
        "zh-CN": "02/2022/TT-BTNMT通知第21条第5款修改为07/2025/TT-BTNMT通知第1条第8款"
    },
    "khoản 5 Điều 36 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 5 Điều 36 NĐ 217/2026/NĐ-CP",
        "en": "Clause 5 Article 36 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 36 条第 5 款"
    },
    "khoản 5 Điều 38 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 5 Điều 38 NĐ 217/2026/NĐ-CP",
        "en": "Clause 5 Article 38 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 38 条第 5 款"
    },
    "Khoản 6 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP": {
        "vi": "Khoản 6 Điều 10 NĐ 178/2025/NĐ-CP, sửa đổi bởi Điều 7 NĐ 34/2026/NĐ-CP",
        "en": "Clause 6, Article 10, Decree 178/2025/ND-CP, amended by Article 7, Decree 34/2026/ND-CP",
        "zh-CN": "第 178/2025/ND-CP 号法令第 10 条第 6 款，经第 34/2026/ND-CP 号法令第 7 条修订"
    },
    "khoản 5 Điều 41 NĐ 217/2026/NĐ-CP; Mẫu số 12 Phụ lục I": {
        "vi": "khoản 5 Điều 41 NĐ 217/2026/NĐ-CP; Mẫu số 12 Phụ lục I",
        "en": "Clause 5, Article 41, Decree 217/2026/ND-CP; Form No. 12 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 41 条第 5 款；表格 12 附录一"
    },
    "khoản 6 Điều 31 NĐ 08/2022/NĐ-CP được sửa đổi bởi khoản 2 Điều 11 NĐ 48/2026/NĐ-CP": {
        "vi": "khoản 6 Điều 31 NĐ 08/2022/NĐ-CP được sửa đổi bởi khoản 2 Điều 11 NĐ 48/2026/NĐ-CP",
        "en": "Clause 6, Article 31, Decree 08/2022/ND-CP is amended by Clause 2, Article 11, Decree 48/2026/ND-CP",
        "zh-CN": "第 08/2022/ND-CP 号法令第 31 条第 6 款经第 48/2026/ND-CP 号法令第 11 条第 2 款修订"
    },
    "khoản 6 Điều 38 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 6 Điều 38 NĐ 217/2026/NĐ-CP",
        "en": "Clause 6 Article 38 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 38 条第 6 款"
    },
    "khoản 7 Điều 21 TT 02/2022/TT-BTNMT được sửa đổi bởi khoản 2 Điều 14 TT 09/2026/TT-BNNMT": {
        "vi": "khoản 7 Điều 21 TT 02/2022/TT-BTNMT được sửa đổi bởi khoản 2 Điều 14 TT 09/2026/TT-BNNMT",
        "en": "Clause 7, Article 21, Circular 02/2022/TT-BTNMT is amended by Clause 2, Article 14, Circular 09/2026/TT-BNNMT",
        "zh-CN": "02/2022/TT-BTNMT通知第21条第7款经09/2026/TT-BNNMT通知第14条第2款修改"
    },
    "khoản 6 Điều 29 NĐ 207/2026/NĐ-CP": {
        "vi": "khoản 6 Điều 29 NĐ 207/2026/NĐ-CP",
        "en": "Clause 6 Article 29 Decree 207/2026/ND-CP",
        "zh-CN": "第 207/2026/ND-CP 号法令第 29 条第 6 款"
    },
    "khoản 6 Điều 38 NĐ 217/2026/NĐ-CP; Mẫu số 03 Phụ lục I": {
        "vi": "khoản 6 Điều 38 NĐ 217/2026/NĐ-CP; Mẫu số 03 Phụ lục I",
        "en": "Clause 6, Article 38, Decree 217/2026/ND-CP; Form No. 03 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 38 条第 6 款；表格编号 03 附录一"
    },
    "Khoản 7 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD; khoản 6 Điều 1 TT 43/2025/TT-BXD": {
        "vi": "Khoản 7 Điều 2 TT 16/2025/TT-BXD, sửa đổi bởi khoản 1 Điều 1 TT 43/2025/TT-BXD; khoản 6 Điều 1 TT 43/2025/TT-BXD",
        "en": "Clause 7, Article 2, Circular 16/2025/TT-BXD, amended by Clause 1, Article 1, Circular 43/2025/TT-BXD; Clause 6, Article 1, Circular 43/2025/TT-BXD",
        "zh-CN": "16/2025/TT-BXD号文第2条第7款，经43/2025/TT-BXD号文第1条第1款修改；第 43/2025/TT-BXD 号通知第 1 条第 6 款"
    },
    "khoản 8 Điều 31 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 8 Điều 31 NĐ 217/2026/NĐ-CP",
        "en": "Clause 8 Article 31 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 31 条第 8 款"
    },
    "khoản 7 Điều 31 NĐ 217/2026/NĐ-CP": {
        "vi": "khoản 7 Điều 31 NĐ 217/2026/NĐ-CP",
        "en": "Clause 7 Article 31 Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令第 31 条第 7 款"
    },
    "khoản 8 Điều 36 NĐ 217/2026/NĐ-CP; Mẫu số 14 Phụ lục I": {
        "vi": "khoản 8 Điều 36 NĐ 217/2026/NĐ-CP; Mẫu số 14 Phụ lục I",
        "en": "Clause 8, Article 36 of Decree 217/2026/ND-CP; Form No. 14 Appendix I",
        "zh-CN": "第 217/2026/ND-CP 号法令第 36 条第 8 款；表格 14 附录一"
    },
    "Không áp dụng điều kiện kinh doanh dịch vụ xác định giá đất trong thời gian NQ 66.19/2026/NQ-CP có hiệu lực": {
        "vi": "Không áp dụng điều kiện kinh doanh dịch vụ xác định giá đất trong thời gian NQ 66.19/2026/NQ-CP có hiệu lực",
        "en": "Do not apply the conditions for land price determination service business during the effective period of Resolution 66.19/2026/NQ-CP",
        "zh-CN": "第66.19/2026/NQ-CP号决议有效期内不适用土地定价服务业务条件"
    },
    "Không áp dụng ngưỡng cố định 200 ha để lựa chọn giữa quy hoạch phân khu và quy hoạch chi tiết": {
        "vi": "Không áp dụng ngưỡng cố định 200 ha để lựa chọn giữa quy hoạch phân khu và quy hoạch chi tiết",
        "en": "A fixed threshold of 200 hectares is not applied to choose between subdivision planning and detailed planning",
        "zh-CN": "细分规划和详细规划的选择不适用200公顷的固定门槛"
    },
    "Không phải đăng ký môi trường nếu thuộc trường hợp miễn theo Điều 49 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "Không phải đăng ký môi trường nếu thuộc trường hợp miễn theo Điều 49 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "Environmental registration is not required if it falls into an exemption according to Article 49 of the Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "根据环境保护法72/2020/QH14第49条规定属于豁免范围的，无需进行环境登记"
    },
    "Không phải điều chỉnh GPXD khi thay đổi không thuộc các trường hợp tại điểm a, b và c khoản 1 Điều 63": {
        "vi": "Không phải điều chỉnh GPXD khi thay đổi không thuộc các trường hợp tại điểm a, b và c khoản 1 Điều 63",
        "en": "It is not necessary to adjust the construction permit when the change does not fall into the cases in Points a, b and c, Clause 1, Article 63.",
        "zh-CN": "变更不属于第六十三条第一项第（一）、（二）、（三）项情形的，无需调整施工许可证。"
    },
    "Không thực hiện thủ tục hành chính riêng về cung cấp thông tin, dữ liệu đất đai; việc cung cấp vẫn thực hiện theo Luật Tiếp cận thông tin và quy định về phí khai thác dữ liệu đất đai": {
        "vi": "Không thực hiện thủ tục hành chính riêng về cung cấp thông tin, dữ liệu đất đai; việc cung cấp vẫn thực hiện theo Luật Tiếp cận thông tin và quy định về phí khai thác dữ liệu đất đai",
        "en": "Failure to carry out separate administrative procedures for providing land information and data; The provision is still carried out in accordance with the Law on Access to Information and regulations on land data exploitation fees",
        "zh-CN": "未履行提供土地信息和数据的单独行政程序；该规定仍按照信息公开法和土地数据使用费规定执行"
    },
    "Không phải có GPMT nếu là dự án đầu tư công khẩn cấp hoặc thuộc trường hợp được miễn theo luật, nghị quyết của Quốc hội": {
        "vi": "Không phải có GPMT nếu là dự án đầu tư công khẩn cấp hoặc thuộc trường hợp được miễn theo luật, nghị quyết của Quốc hội",
        "en": "A license is not required if it is an emergency public investment project or is exempted according to laws or resolutions of the National Assembly.",
        "zh-CN": "如果是紧急公共投资项目或根据法律或国会决议豁免的项目，则不需要许可证。"
    },
    "Khu vực đã có quy hoạch phân khu được phê duyệt hoặc đã có quy hoạch chung được phê duyệt nếu không quy định lập quy hoạch phân khu": {
        "vi": "Khu vực đã có quy hoạch phân khu được phê duyệt hoặc đã có quy hoạch chung được phê duyệt nếu không quy định lập quy hoạch phân khu",
        "en": "Areas that have approved zoning plans or have approved general plans if zoning planning is not required",
        "zh-CN": "已批准分区规划或已批准总体规划（如果不需要分区规划）的区域"
    },
    "Không phải thực hiện ĐTM: Dự án trong KCN/CCN đã được phê duyệt kết quả thẩm định ĐTM hoặc đã được cấp GPMT cho dự án xây dựng và kinh doanh kết cấu hạ tầng khu": {
        "vi": "Không phải thực hiện ĐTM: Dự án trong KCN/CCN đã được phê duyệt kết quả thẩm định ĐTM hoặc đã được cấp GPMT cho dự án xây dựng và kinh doanh kết cấu hạ tầng khu",
        "en": "Not required to carry out EIA: Projects in industrial parks/industrial parks have had their EIA appraisal results approved or have been granted environmental clearance for projects to build and operate the zone's infrastructure.",
        "zh-CN": "不需要进行环境影响评价的：工业园区/工业园区内的项目已获得环境影响评价结果批准或已获得园区基础设施建设和运营项目的环境许可。"
    },
    "Lấy ý kiến các đối tượng liên quan, tiếp thu, giải trình và hoàn thiện nhiệm vụ quy hoạch": {
        "vi": "Lấy ý kiến các đối tượng liên quan, tiếp thu, giải trình và hoàn thiện nhiệm vụ quy hoạch",
        "en": "Collect opinions from relevant subjects, receive, explain and complete planning tasks",
        "zh-CN": "收集相关主体意见，接收、解释并完成规划任务"
    },
    "Lập thuyết minh, bản vẽ và xác định mục tiêu, yêu cầu của nhiệm vụ quy hoạch": {
        "vi": "Lập thuyết minh, bản vẽ và xác định mục tiêu, yêu cầu của nhiệm vụ quy hoạch",
        "en": "Prepare explanations, drawings and determine the goals and requirements of planning tasks",
        "zh-CN": "准备解释、图纸并确定规划任务的目标和要求"
    },
    "Khởi công khi có mặt bằng; có GPXD hoặc thuộc diện miễn GPXD; có thiết kế bản vẽ thi công được phê duyệt; có hợp đồng thi công; và đã gửi thông báo khởi công theo quy định": {
        "vi": "Khởi công khi có mặt bằng; có GPXD hoặc thuộc diện miễn GPXD; có thiết kế bản vẽ thi công được phê duyệt; có hợp đồng thi công; và đã gửi thông báo khởi công theo quy định",
        "en": "Start construction when the premises are available; Have a construction permit or be exempt from a construction permit; have approved construction drawing design; have a construction contract; and has sent a notice to start construction according to regulations",
        "zh-CN": "当场地可用时开始施工；具有施工许可证或免予施工许可证；有批准的施工图设计；有施工合同；并已按规定发出开工通知"
    },
    "Loại hình nguy cơ ô nhiễm phát sinh nước thải >= 100 m3/ngày hoặc khí thải >= 100.000 m3/giờ": {
        "vi": "Loại hình nguy cơ ô nhiễm phát sinh nước thải >= 100 m3/ngày hoặc khí thải >= 100.000 m3/giờ",
        "en": "Type of pollution risk generating wastewater >= 100 m3/day or emissions >= 100,000 m3/hour",
        "zh-CN": "产生废水 >= 100 立方米/天或排放量 >= 100,000 立方米/小时的污染风险类型"
    },
    "Loại hình sản xuất nguy cơ ô nhiễm công suất lớn chưa có GPMT": {
        "vi": "Loại hình sản xuất nguy cơ ô nhiễm công suất lớn chưa có GPMT",
        "en": "This type of production with high pollution risk does not have environmental clearance",
        "zh-CN": "此类污染风险高的生产没有环境许可"
    },
    "Luật Đất đai 31/2024/QH15": {
        "vi": "Luật Đất đai 31/2024/QH15",
        "en": "Land Law 31/2024/QH15",
        "zh-CN": "土地法 31/2024/QH15"
    },
    "Luật Bảo vệ môi trường 72/2020/QH14; NQ 66.19/2026/NQ-CP": {
        "vi": "Luật Bảo vệ môi trường 72/2020/QH14; NQ 66.19/2026/NQ-CP",
        "en": "Law on Environmental Protection 72/2020/QH14; Resolution 66.19/2026/NQ-CP",
        "zh-CN": "环境保护法72/2020/QH14；第 66.19/2026/NQ-CP 号决议"
    },
    "Luật Quy hoạch đô thị và nông thôn 47/2024/QH15, sửa đổi bởi Luật 144/2025/QH15; NĐ 178/2025/NĐ-CP, sửa đổi bởi NĐ 34/2026/NĐ-CP; TT 16/2025/TT-BXD, sửa đổi bởi TT 43/2025/TT-BXD và TT 24/2026/TT-BXD": {
        "vi": "Luật Quy hoạch đô thị và nông thôn 47/2024/QH15, sửa đổi bởi Luật 144/2025/QH15; NĐ 178/2025/NĐ-CP, sửa đổi bởi NĐ 34/2026/NĐ-CP; TT 16/2025/TT-BXD, sửa đổi bởi TT 43/2025/TT-BXD và TT 24/2026/TT-BXD",
        "en": "Law on Urban and Rural Planning 47/2024/QH15, amended by Law 144/2025/QH15; Decree 178/2025/ND-CP, amended by Decree 34/2026/ND-CP; Circular 16/2025/TT-BXD, amended by Circular 43/2025/TT-BXD and Circular 24/2026/TT-BXD",
        "zh-CN": "城乡规划法47/2024/QH15，经第144/2025/QH15法修订；第 178/2025/ND-CP 号法令，经第 34/2026/ND-CP 号法令修订； 16/2025/TT-BXD号通知，经43/2025/TT-BXD号通知和24/2026/TT-BXD号通知修订"
    },
    "Luật Đất đai 31/2024/QH15; Luật Quy hoạch đô thị và nông thôn 47/2024/QH15, sửa đổi bởi Luật 144/2025/QH15; đây là bước rà soát, không phải thủ tục hành chính độc lập": {
        "vi": "Luật Đất đai 31/2024/QH15; Luật Quy hoạch đô thị và nông thôn 47/2024/QH15, sửa đổi bởi Luật 144/2025/QH15; đây là bước rà soát, không phải thủ tục hành chính độc lập",
        "en": "Land Law 31/2024/QH15; Law on Urban and Rural Planning 47/2024/QH15, amended by Law 144/2025/QH15; This is a review step, not an independent administrative procedure",
        "zh-CN": "土地法 31/2024/QH15；城乡规划法47/2024/QH15，经第144/2025/QH15法修订；这是一个审查步骤，而不是一个独立的行政程序"
    },
    "Luật Đầu tư 143/2025/QH15; NĐ 96/2026/NĐ-CP; NĐ 168/2025/NĐ-CP": {
        "vi": "Luật Đầu tư 143/2025/QH15; NĐ 96/2026/NĐ-CP; NĐ 168/2025/NĐ-CP",
        "en": "Investment Law 143/2025/QH15; Decree 96/2026/ND-CP; Decree 168/2025/ND-CP",
        "zh-CN": "投资法 143/2025/QH15；第 96/2026/ND-CP 号法令；第 168/2025/ND-CP 号法令"
    },
    "Mẫu 02 - Báo cáo kết quả thẩm tra thiết kế xây dựng trong BCNCKT": {
        "vi": "Mẫu 02 - Báo cáo kết quả thẩm tra thiết kế xây dựng trong BCNCKT",
        "en": "Form 02 - Report on results of construction design verification in F/S report",
        "zh-CN": "表格 02 - F/S 报告中施工设计验证结果报告"
    },
    "Lưu ý hiệu lực: NQ 66.19/2026/NQ-CP áp dụng từ 18/05/2026 đến hết 28/02/2027; riêng Phần B Phụ lục IX áp dụng từ 01/07/2026. Nội dung tương ứng chấm dứt sớm khi văn bản sửa đổi, bổ sung hoặc thay thế có hiệu lực": {
        "vi": "Lưu ý hiệu lực: NQ 66.19/2026/NQ-CP áp dụng từ 18/05/2026 đến hết 28/02/2027; riêng Phần B Phụ lục IX áp dụng từ 01/07/2026. Nội dung tương ứng chấm dứt sớm khi văn bản sửa đổi, bổ sung hoặc thay thế có hiệu lực",
        "en": "Effective note: NQ 66.19/2026/NQ-CP applies from May 18, 2026 to February 28, 2027; Particularly, Part B, Appendix IX, applies from July 1, 2026. The corresponding content will terminate early when the amended, supplemented or replaced text takes effect",
        "zh-CN": "生效说明：NQ 66.19/2026/NQ-CP适用时间为2026年5月18日至2027年2月28日；特别是，附录九B部分自2026年7月1日起适用。修改、补充或替换的文本生效后，相应内容将提前终止"
    },
    "Mẫu 01 - Tờ trình thẩm định BCNCKT": {
        "vi": "Mẫu 01 - Tờ trình thẩm định BCNCKT",
        "en": "Form 01 - Proposal for appraisal of feasibility study report",
        "zh-CN": "表01-可行性研究报告评审建议书"
    },
    "Mẫu 01 - Đơn đề nghị cấp giấy phép xây dựng mới": {
        "vi": "Mẫu 01 - Đơn đề nghị cấp giấy phép xây dựng mới",
        "en": "Form 01 - Application for new construction permit",
        "zh-CN": "表格 01 - 新建建筑许可证申请表"
    },
    "Mẫu 02 - Đơn đề nghị điều chỉnh, gia hạn, cấp lại GPXD": {
        "vi": "Mẫu 02 - Đơn đề nghị điều chỉnh, gia hạn, cấp lại GPXD",
        "en": "Form 02 - Application for adjustment, extension, re-issuance of Construction License",
        "zh-CN": "表格02 - 施工许可证调整、延期、补发申请表"
    },
    "Mẫu 03 - Giấy phép xây dựng mới, điều chỉnh, gia hạn": {
        "vi": "Mẫu 03 - Giấy phép xây dựng mới, điều chỉnh, gia hạn",
        "en": "Form 03 - New construction permit, adjustment, extension",
        "zh-CN": "表格 03 - 新建施工许可证、调整、延期"
    },
    "Mẫu 05 - Tờ trình thẩm định quy hoạch đô thị và nông thôn": {
        "vi": "Mẫu 05 - Tờ trình thẩm định quy hoạch đô thị và nông thôn",
        "en": "Form 05 - Application for appraisal of urban and rural planning",
        "zh-CN": "表05-城乡规划评审申请书"
    },
    "Mẫu 05 - Văn bản đề nghị thẩm định BCNCKT": {
        "vi": "Mẫu 05 - Văn bản đề nghị thẩm định BCNCKT",
        "en": "Form 05 - Document requesting appraisal of feasibility study report",
        "zh-CN": "表格 05 - 请求评估可行性研究报告的文件"
    },
    "Mẫu 08 - Quyết định phê duyệt quy hoạch đô thị và nông thôn": {
        "vi": "Mẫu 08 - Quyết định phê duyệt quy hoạch đô thị và nông thôn",
        "en": "Form 08 - Decision approving urban and rural planning",
        "zh-CN": "表08-城乡规划批准决定"
    },
    "Mẫu 07 - Tờ trình phê duyệt quy hoạch đô thị và nông thôn": {
        "vi": "Mẫu 07 - Tờ trình phê duyệt quy hoạch đô thị và nông thôn",
        "en": "Form 07 - Application for approval of urban and rural planning",
        "zh-CN": "表07-城乡规划报批申请表"
    },
    "Mẫu 10 - Quyết định phê duyệt dự án BCKTKT": {
        "vi": "Mẫu 10 - Quyết định phê duyệt dự án BCKTKT",
        "en": "Form 10 - Decision approving the project feasibility study report",
        "zh-CN": "表10——批准项目可行性研究报告的决定"
    },
    "Mẫu 09 - Quyết định phê duyệt dự án BCNCKT": {
        "vi": "Mẫu 09 - Quyết định phê duyệt dự án BCNCKT",
        "en": "Form 09 - Decision approving the feasibility report project",
        "zh-CN": "表09-批准可行性报告项目的决定"
    },
    "Mẫu 11 - Báo cáo kết quả thẩm tra TKXD sau phê duyệt": {
        "vi": "Mẫu 11 - Báo cáo kết quả thẩm tra TKXD sau phê duyệt",
        "en": "Form 11 - Report on construction design verification results after approval",
        "zh-CN": "表11-批准后的施工设计验证结果报告"
    },
    "Mẫu 12 - Thông báo kết quả thẩm định TKXD sau phê duyệt": {
        "vi": "Mẫu 12 - Thông báo kết quả thẩm định TKXD sau phê duyệt",
        "en": "Form 12 - Notice of construction design appraisal results after approval",
        "zh-CN": "表12-建筑设计评审结果批准后通知书"
    },
    "Mẫu số 01 Phụ lục I": {
        "vi": "Mẫu số 01 Phụ lục I",
        "en": "Form No. 01 Appendix I",
        "zh-CN": "表格编号 01 附录一"
    },
    "Mẫu PC11": {
        "vi": "Mẫu PC11",
        "en": "Model PC11",
        "zh-CN": "型号 PC11"
    },
    "Mẫu số 02 Phụ lục I": {
        "vi": "Mẫu số 02 Phụ lục I",
        "en": "Form No. 02 Appendix I",
        "zh-CN": "表格编号 02 附录一"
    },
    "Mẫu HTKT": {
        "vi": "Mẫu HTKT",
        "en": "Form of Technical Support",
        "zh-CN": "技术支持形式"
    },
    "Mẫu 13 - Quyết định phê duyệt TKXD sau phê duyệt": {
        "vi": "Mẫu 13 - Quyết định phê duyệt TKXD sau phê duyệt",
        "en": "Form 13 - Decision on approval of construction design after approval",
        "zh-CN": "表13施工图设计批准后决定"
    },
    "Mẫu số 03 Phụ lục II": {
        "vi": "Mẫu số 03 Phụ lục II",
        "en": "Form No. 03 Appendix II",
        "zh-CN": "表格编号 03 附录二"
    },
    "Mẫu số 05, 07 Phụ lục III": {
        "vi": "Mẫu số 05, 07 Phụ lục III",
        "en": "Form No. 05, 07 Appendix III",
        "zh-CN": "表格编号05、07 附录三"
    },
    "Mẫu số 12 Phụ lục I": {
        "vi": "Mẫu số 12 Phụ lục I",
        "en": "Form No. 12 Appendix I",
        "zh-CN": "表格 12 附录一"
    },
    "Mẫu số 13 Phụ lục I": {
        "vi": "Mẫu số 13 Phụ lục I",
        "en": "Form No. 13 Appendix I",
        "zh-CN": "表格 13 附录一"
    },
    "Mẫu số 11 Phụ lục I": {
        "vi": "Mẫu số 11 Phụ lục I",
        "en": "Form No. 11 Appendix I",
        "zh-CN": "表格 11 附录一"
    },
    "Mẫu số 01 Phụ lục II": {
        "vi": "Mẫu số 01 Phụ lục II",
        "en": "Form No. 01 Appendix II",
        "zh-CN": "表格编号 01 附录二"
    },
    "Mẫu số 09, 10 Phụ lục I": {
        "vi": "Mẫu số 09, 10 Phụ lục I",
        "en": "Form No. 09, 10 Appendix I",
        "zh-CN": "表格编号 09、10 附录一"
    },
    "Mẫu số 08 Phụ lục III": {
        "vi": "Mẫu số 08 Phụ lục III",
        "en": "Form No. 08 Appendix III",
        "zh-CN": "表格编号 08 附录 III"
    },
    "Môi trường sau vận hành: Điều chỉnh GPMT trước khi thực hiện thay đổi thuộc khoản 2 Điều 30; cấp lại GPMT hoặc đăng ký môi trường khi thuộc trường hợp pháp luật quy định": {
        "vi": "Môi trường sau vận hành: Điều chỉnh GPMT trước khi thực hiện thay đổi thuộc khoản 2 Điều 30; cấp lại GPMT hoặc đăng ký môi trường khi thuộc trường hợp pháp luật quy định",
        "en": "Post-operation environment: Adjust environmental clearance before making changes in Clause 2, Article 30; Reissue environmental registration or environmental registration when required by law",
        "zh-CN": "运营后环境：在进行第三十条第二款变更前调整环境清理；重新签发环境登记或法律要求时的环境登记"
    },
    "Môi trường (Vận hành thử nghiệm & Quan trắc):": {
        "vi": "Môi trường (Vận hành thử nghiệm & Quan trắc):",
        "en": "Environment (Testing & Monitoring):",
        "zh-CN": "环境（测试和监控）："
    },
    "Môi trường: Đối chiếu tiêu chí để xác định nghĩa vụ ĐTM; nếu thay đổi thuộc diện điều chỉnh GPMT thì phải được cấp điều chỉnh trước khi triển khai nội dung thay đổi": {
        "vi": "Môi trường: Đối chiếu tiêu chí để xác định nghĩa vụ ĐTM; nếu thay đổi thuộc diện điều chỉnh GPMT thì phải được cấp điều chỉnh trước khi triển khai nội dung thay đổi",
        "en": "Environment: Compare criteria to determine EIA obligations; If the change is subject to GPMT adjustment, it must be granted an adjustment before implementing the change",
        "zh-CN": "环境：比较标准以确定环境影响评估义务；如果变更需要进行 GPMT 调整，则必须在实施变更之前获得调整批准"
    },
    "Miễn Giấy phép xây dựng (GPXD):": {
        "vi": "Miễn Giấy phép xây dựng (GPXD):",
        "en": "Exemption from Construction Permit (GPXD):",
        "zh-CN": "豁免施工许可证 (GPXD)："
    },
    "Mở rộng công suất, nâng quy mô hoặc xây thêm hạng mục: Phân loại là điều chỉnh dự án hiện hữu hoặc dự án mới và thực hiện thủ tục tương ứng": {
        "vi": "Mở rộng công suất, nâng quy mô hoặc xây thêm hạng mục: Phân loại là điều chỉnh dự án hiện hữu hoặc dự án mới và thực hiện thủ tục tương ứng",
        "en": "Expanding capacity, increasing scale or building additional items: Classified as adjusting existing projects or new projects and implementing corresponding procedures",
        "zh-CN": "扩大产能、增加规模或增建项目：分类为调整现有项目或新建项目并办理相应手续"
    },
    "Nếu không đạt chỉ tiêu, thông số kỹ thuật chủ yếu thì công trình không đủ điều kiện nghiệm thu; riêng công trình hạ tầng kỹ thuật phục vụ lợi ích công cộng sử dụng vốn đầu tư công thuộc khoản 6 Điều 29 chỉ được xem xét đưa vào khai thác, sử dụng sau khi đánh giá lại và được chấp thuận theo quy định": {
        "vi": "Nếu không đạt chỉ tiêu, thông số kỹ thuật chủ yếu thì công trình không đủ điều kiện nghiệm thu; riêng công trình hạ tầng kỹ thuật phục vụ lợi ích công cộng sử dụng vốn đầu tư công thuộc khoản 6 Điều 29 chỉ được xem xét đưa vào khai thác, sử dụng sau khi đánh giá lại và được chấp thuận theo quy định",
        "en": "If the targets and main technical specifications are not met, the project is not eligible for acceptance; Particularly, technical infrastructure works serving public benefits using public investment capital under Clause 6, Article 29 can only be considered for exploitation and use after re-evaluation and approval according to regulations.",
        "zh-CN": "达不到指标和主要技术指标的，项目不予验收；其中第二十九条第六款规定的利用公共投资资金服务于公益的技术基础设施工程，必须按照规定重新评估批准后，方可考虑开发使用。"
    },
    "Nghị định 105/2025/NĐ-CP": {
        "vi": "Nghị định 105/2025/NĐ-CP",
        "en": "Decree 105/2025/ND-CP",
        "zh-CN": "第 105/2025/ND-CP 号法令"
    },
    "Nghị định 207/2026/NĐ-CP": {
        "vi": "Nghị định 207/2026/NĐ-CP",
        "en": "Decree 207/2026/ND-CP",
        "zh-CN": "第 207/2026/ND-CP 号法令"
    },
    "Nghị định 217/2026/NĐ-CP": {
        "vi": "Nghị định 217/2026/NĐ-CP",
        "en": "Decree 217/2026/ND-CP",
        "zh-CN": "第 217/2026/ND-CP 号法令"
    },
    "NĐ 35/2022/NĐ-CP đối với KCN; NĐ 32/2024/NĐ-CP đối với CCN; hợp đồng hạ tầng và pháp luật chuyên ngành tương ứng": {
        "vi": "NĐ 35/2022/NĐ-CP đối với KCN; NĐ 32/2024/NĐ-CP đối với CCN; hợp đồng hạ tầng và pháp luật chuyên ngành tương ứng",
        "en": "Decree 35/2022/ND-CP for Industrial Parks; Decree 32/2024/ND-CP for industrial clusters; infrastructure contracts and corresponding specialized laws",
        "zh-CN": "针对工业园区的第 35/2022/ND-CP 号法令；针对产业集群的第 32/2024/ND-CP 号法令；基础设施合同和相应的专门法律"
    },
    "Nếu miễn GPXD: Chỉ phải thẩm định BCNCKT điều chỉnh trước khi thi công phần thay đổi khi nội dung thay đổi thuộc trường hợp phải điều chỉnh, thẩm định theo Điều 40": {
        "vi": "Nếu miễn GPXD: Chỉ phải thẩm định BCNCKT điều chỉnh trước khi thi công phần thay đổi khi nội dung thay đổi thuộc trường hợp phải điều chỉnh, thẩm định theo Điều 40",
        "en": "If the construction permit is exempted: The adjusted FS is only required to be appraised before constructing the changed part when the changed content is subject to adjustment and appraisal according to Article 40.",
        "zh-CN": "若免办施工许可证：变更内容按照本办法第四十条规定进行调整评估时，只需在变更部分施工前对调整后的FS进行评估即可。"
    },
    "Nếu pháp luật PPP giao cơ quan có thẩm quyền thẩm định thiết kế xây dựng thì cơ quan đó thẩm định theo nội dung dành cho dự án PPP": {
        "vi": "Nếu pháp luật PPP giao cơ quan có thẩm quyền thẩm định thiết kế xây dựng thì cơ quan đó thẩm định theo nội dung dành cho dự án PPP",
        "en": "If the PPP law assigns a competent agency to appraise construction designs, that agency shall appraise according to the content for the PPP project.",
        "zh-CN": "PPP法指定主管机构对建设工程设计进行评审的，该机构应当根据PPP项目的内容进行评审。"
    },
    "Nghiệm thu và vận hành:": {
        "vi": "Nghiệm thu và vận hành:",
        "en": "Acceptance and operation:",
        "zh-CN": "验收及运行："
    },
    "Ngoài KCN/CCN: Làm việc với đơn vị sở hữu, quản lý hoặc vận hành mạng lưới tại điểm đấu nối; không mặc định là EVN hoặc đơn vị quản lý cấp tỉnh": {
        "vi": "Ngoài KCN/CCN: Làm việc với đơn vị sở hữu, quản lý hoặc vận hành mạng lưới tại điểm đấu nối; không mặc định là EVN hoặc đơn vị quản lý cấp tỉnh",
        "en": "Outside the Industrial Park/Industrial Complex: Work with the unit that owns, manages or operates the network at the connection point; does not default to EVN or the provincial management unit",
        "zh-CN": "工业园区/工业园区外：与连接点网络拥有、管理或运营的单位合作；不默认为EVN或省级管理单位"
    },
    "Người quyết định đầu tư, chủ đầu tư hoặc chủ sở hữu tự thẩm định các nội dung thuộc trách nhiệm của mình": {
        "vi": "Người quyết định đầu tư, chủ đầu tư hoặc chủ sở hữu tự thẩm định các nội dung thuộc trách nhiệm của mình",
        "en": "The investment decision maker, investor or owner self-evaluates the contents under their responsibility",
        "zh-CN": "投资决策者、投资者或所有者对自己负责的内容进行自我评估"
    },
    "Ngoài KCN/CCN: Xác lập quyền sử dụng đất theo phương thức phù hợp như giao đất, thuê đất, nhận chuyển nhượng, thuê, thuê lại hoặc nhận góp vốn; chỉ chuyển mục đích sử dụng đất khi thuộc trường hợp phải thực hiện": {
        "vi": "Ngoài KCN/CCN: Xác lập quyền sử dụng đất theo phương thức phù hợp như giao đất, thuê đất, nhận chuyển nhượng, thuê, thuê lại hoặc nhận góp vốn; chỉ chuyển mục đích sử dụng đất khi thuộc trường hợp phải thực hiện",
        "en": "Outside of industrial parks/clusters: Establish land use rights in appropriate ways such as land allocation, land lease, transfer, lease, sublease or capital contribution; Only change land use purposes when it is necessary to do so",
        "zh-CN": "园区/集群外：通过划拨、租赁、转让、出租、转租或出资等适当方式设立土地使用权；仅在必要时改变土地用途"
    },
    "Nội dung thẩm định chính của cơ quan chuyên môn:": {
        "vi": "Nội dung thẩm định chính của cơ quan chuyên môn:",
        "en": "Main appraisal content of specialized agencies:",
        "zh-CN": "专门机构主要考核内容："
    },
    "Nghiệm thu hoàn thành khi công việc đã thi công theo thiết kế được phê duyệt, kết quả thử nghiệm/chạy thử đạt yêu cầu và đáp ứng quy định về PCCC, môi trường cùng pháp luật liên quan": {
        "vi": "Nghiệm thu hoàn thành khi công việc đã thi công theo thiết kế được phê duyệt, kết quả thử nghiệm/chạy thử đạt yêu cầu và đáp ứng quy định về PCCC, môi trường cùng pháp luật liên quan",
        "en": "Acceptance is completed when the work has been constructed according to the approved design, the testing/testing results are satisfactory and meet regulations on fire prevention and fighting, the environment and relevant laws.",
        "zh-CN": "当工程按照批准的设计进行施工，检测/测试结果令人满意并符合消防、环境和相关法律规定时，验收即告完成。"
    },
    "Nội dung thẩm định được xác định theo loại dự án:": {
        "vi": "Nội dung thẩm định được xác định theo loại dự án:",
        "en": "Appraisal content is determined by project type:",
        "zh-CN": "评估内容根据项目类型确定："
    },
    "Nội dung thẩm định của cơ quan Công an:": {
        "vi": "Nội dung thẩm định của cơ quan Công an:",
        "en": "Content of appraisal by the police agency:",
        "zh-CN": "公安机关鉴定内容："
    },
    "NQ 66.19/2026/NQ-CP có hiệu lực đến hết 28/02/2027 hoặc hết hiệu lực sớm khi văn bản thay thế có hiệu lực": {
        "vi": "NQ 66.19/2026/NQ-CP có hiệu lực đến hết 28/02/2027 hoặc hết hiệu lực sớm khi văn bản thay thế có hiệu lực",
        "en": "NQ 66.19/2026/NQ-CP is effective until February 28, 2027 or expires soon when the replacement document takes effect.",
        "zh-CN": "NQ 66.19/2026/NQ-CP有效期至2027年2月28日或在替代文件生效后不久到期。"
    },
    "PCCC sau vận hành: Thẩm định thiết kế về PCCC đối với phạm vi cải tạo, điều chỉnh thuộc diện phải thẩm định trước khi thi công": {
        "vi": "PCCC sau vận hành: Thẩm định thiết kế về PCCC đối với phạm vi cải tạo, điều chỉnh thuộc diện phải thẩm định trước khi thi công",
        "en": "Fire protection after operation: Appraisal of fire protection designs for areas of renovation and adjustment that must be appraised before construction",
        "zh-CN": "运营后的消防：对施工前必须审核的改造、调整区域的消防设计进行审核"
    },
    "Phải có quyết định và bản vẽ quy hoạch trong hồ sơ thẩm định": {
        "vi": "Phải có quyết định và bản vẽ quy hoạch trong hồ sơ thẩm định",
        "en": "There must be a decision and planning drawings in the appraisal dossier",
        "zh-CN": "评估档案中必须有决策和规划图"
    },
    "PCCC: Từ 01/07/2026 đến hết 28/02/2027, chủ đầu tư vẫn tổ chức nghiệm thu, lập Mẫu PC18 và lưu hồ sơ; cơ quan Công an không thực hiện thủ tục kiểm tra công tác nghiệm thu": {
        "vi": "PCCC: Từ 01/07/2026 đến hết 28/02/2027, chủ đầu tư vẫn tổ chức nghiệm thu, lập Mẫu PC18 và lưu hồ sơ; cơ quan Công an không thực hiện thủ tục kiểm tra công tác nghiệm thu",
        "en": "Fire protection: From July 1, 2026 to February 28, 2027, the investor still organizes acceptance, prepares Form PC18 and saves records; The police agency did not carry out procedures for checking and accepting the work",
        "zh-CN": "消防：2026年7月1日至2027年2月28日，投资者仍组织验收，准备Form PC18并保存记录；公安机关未办理验收手续"
    },
    "PCCC: Thẩm định thiết kế về PCCC đối với phần điều chỉnh, cải tạo thuộc diện phải thẩm định; cơ quan thẩm định chỉ xem xét phạm vi điều chỉnh, cải tạo": {
        "vi": "PCCC: Thẩm định thiết kế về PCCC đối với phần điều chỉnh, cải tạo thuộc diện phải thẩm định; cơ quan thẩm định chỉ xem xét phạm vi điều chỉnh, cải tạo",
        "en": "Fire protection: Appraisal of fire protection designs for adjustments and renovations subject to appraisal; The appraisal agency only considers the scope of adjustment and renovation",
        "zh-CN": "消防：对待鉴定的调整、改造的消防设计进行鉴定；评估机构仅考虑调整、改造范围"
    },
    "Phải điều chỉnh GPXD trước khi thi công nếu thay đổi thuộc khoản 1 Điều 63; thay đổi kiến trúc mặt ngoài chỉ áp dụng với công trình trong khu vực có yêu cầu quản lý kiến trúc": {
        "vi": "Phải điều chỉnh GPXD trước khi thi công nếu thay đổi thuộc khoản 1 Điều 63; thay đổi kiến trúc mặt ngoài chỉ áp dụng với công trình trong khu vực có yêu cầu quản lý kiến trúc",
        "en": "Construction permits must be adjusted before construction if the change falls under Clause 1, Article 63; Changing the exterior architecture only applies to works in areas that require architectural management",
        "zh-CN": "变更施工许可证有第六十三条第一项规定情形的，应当在施工前办理调整；更改外部建筑仅适用于需要建筑管理的区域的工程"
    },
    "Phân loại thủ tục:": {
        "vi": "Phân loại thủ tục:",
        "en": "Procedure classification:",
        "zh-CN": "程序分类："
    },
    "Phê duyệt dự án/quyết định đầu tư": {
        "vi": "Phê duyệt dự án/quyết định đầu tư",
        "en": "Project approval/investment decision",
        "zh-CN": "项目批准/投资决策"
    },
    "Phê duyệt thiết kế:": {
        "vi": "Phê duyệt thiết kế:",
        "en": "Design approval:",
        "zh-CN": "设计批准："
    },
    "Phù hợp mục đích sử dụng đất": {
        "vi": "Phù hợp mục đích sử dụng đất",
        "en": "Suitable for land use purposes",
        "zh-CN": "适合土地用途"
    },
    "Pháp luật chuyên ngành tương ứng; điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP về tài liệu trong hồ sơ BCNCKT": {
        "vi": "Pháp luật chuyên ngành tương ứng; điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP về tài liệu trong hồ sơ BCNCKT",
        "en": "Corresponding specialized laws; Point dd Clause 2 Article 35 Decree 217/2026/ND-CP on documents in the feasibility study report file",
        "zh-CN": "相应的专门法律； dd 第 2 条第 217/2026/ND-CP 号法令第 35 条关于可行性研究报告文件中的文件"
    },
    "Phải đồng thời đáp ứng ngưỡng diện tích theo loại dự án và các điều kiện về quy hoạch, chủ thể lập": {
        "vi": "Phải đồng thời đáp ứng ngưỡng diện tích theo loại dự án và các điều kiện về quy hoạch, chủ thể lập",
        "en": "Must simultaneously meet the area threshold according to project type and planning conditions and planning entity",
        "zh-CN": "根据项目类型、规划条件和规划主体，必须同时满足面积门槛"
    },
    "Phụ lục II Phần 1 mục 3, 6 TT 16/2025/TT-BXD": {
        "vi": "Phụ lục II Phần 1 mục 3, 6 TT 16/2025/TT-BXD",
        "en": "Appendix II Part 1, Section 3, 6 Circular 16/2025/TT-BXD",
        "zh-CN": "附录二第 1 部分、第 3 节、第 6 号通知 16/2025/TT-BXD"
    },
    "Phụ lục II Phần 1 mục 2 TT 16/2025/TT-BXD": {
        "vi": "Phụ lục II Phần 1 mục 2 TT 16/2025/TT-BXD",
        "en": "Appendix II Part 1, Section 2, Circular 16/2025/TT-BXD",
        "zh-CN": "附录二第 1 部分第 2 节，16/2025/TT-BXD 号通知"
    },
    "Phụ lục II Phần 1 mục 6 điểm b TT 16/2025/TT-BXD; NĐ 111/2024/NĐ-CP": {
        "vi": "Phụ lục II Phần 1 mục 6 điểm b TT 16/2025/TT-BXD; NĐ 111/2024/NĐ-CP",
        "en": "Appendix II Part 1 section 6 point b Circular 16/2025/TT-BXD; Decree 111/2024/ND-CP",
        "zh-CN": "附录 II 第 1 部分第 6 节 b 点 16/2025/TT-BXD 号通知；第 111/2024/ND-CP 号法令"
    },
    "Phù hợp quy hoạch chi tiết/tổng mặt bằng": {
        "vi": "Phù hợp quy hoạch chi tiết/tổng mặt bằng",
        "en": "Compatible with detailed/total site planning",
        "zh-CN": "与详细/总体场地规划兼容"
    },
    "Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP; điểm c khoản 5 Điều 18 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 10 NĐ 105/2025/NĐ-CP": {
        "vi": "Phụ lục I.1 phần C mục 2 NQ 66.18/2026/NQ-CP; điểm c khoản 5 Điều 18 Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Điều 10 NĐ 105/2025/NĐ-CP",
        "en": "Appendix I.1 part C section 2 NQ 66.18/2026/NQ-CP; Point c Clause 5 Article 18 Law on Fire Prevention, Fighting and Rescue 55/2024/QH15; Article 10 Decree 105/2025/ND-CP",
        "zh-CN": "附录 I.1 C 部分第 2 节 NQ 66.18/2026/NQ-CP； c点第5条《防火、扑救和救援法》第18条第55/2024/QH15；第 105/2025/ND-CP 号法令第 10 条"
    },
    "Phụ lục IX phần A mục VI khoản 1 NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VI khoản 1 NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VI clause 1 NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录 IX A 部分第 VI 节第 1 条 NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VI khoản 1 điểm d NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VI khoản 1 điểm d NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VI clause 1 point d NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录九 A 部分第六节第 1 点 d NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VI khoản 1 điểm g NQ 66.19/2026/NQ-CP; Điều 28 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "Phụ lục IX phần A mục VI khoản 1 điểm g NQ 66.19/2026/NQ-CP; Điều 28 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "Appendix IX part A section VI clause 1 point g NQ 66.19/2026/NQ-CP; Article 28 of Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "附录九 A 部分第 VI 条第 1 点 g NQ 66.19/2026/NQ-CP；环境保护法第72/2020/QH14号第28条"
    },
    "Phụ lục IX phần A mục VI khoản 1 điểm e NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VI khoản 1 điểm e NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VI clause 1 point e NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录 IX A 部分第 VI 条第 1 点 e NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VI khoản 1 điểm b NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VI khoản 1 điểm b NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VI clause 1 point b NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录 IX A 部分第 VI 节第 1 点 b NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VII khoản 1 điểm c NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VII khoản 1 điểm c NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VII clause 1 point c NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录九 A 部分第七节第 1 点 c NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VII khoản 1 điểm b NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VII khoản 1 điểm b NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VII clause 1 point b NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录九 A 部分第七节第 1 点 b NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VI khoản 2 NQ 66.19/2026/NQ-CP; Điều 49 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "Phụ lục IX phần A mục VI khoản 2 NQ 66.19/2026/NQ-CP; Điều 49 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "Appendix IX part A section VI clause 2 NQ 66.19/2026/NQ-CP; Article 49 of Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "附录九 A 部分第 VI 节第 2 条 NQ 66.19/2026/NQ-CP；环境保护法第72/2020/QH14号第49条"
    },
    "Phụ lục IX phần A mục VII khoản 1 điểm a NQ 66.19/2026/NQ-CP; Điều 39 Luật Bảo vệ môi trường 72/2020/QH14": {
        "vi": "Phụ lục IX phần A mục VII khoản 1 điểm a NQ 66.19/2026/NQ-CP; Điều 39 Luật Bảo vệ môi trường 72/2020/QH14",
        "en": "Appendix IX part A section VII clause 1 point a NQ 66.19/2026/NQ-CP; Article 39 of Law on Environmental Protection 72/2020/QH14",
        "zh-CN": "附录九 A 部分第七节第 1 点 a NQ 66.19/2026/NQ-CP；环境保护法第72/2020/QH14号第39条"
    },
    "Phụ lục IX phần A mục VII khoản 1 NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VII khoản 1 NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VII clause 1 NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录九 A 部分第七节第 1 条 NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần B mục I khoản 5 NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần B mục I khoản 5 NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part B section I clause 5 NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录 IX B 部分第 I 节第 5 条 NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VII khoản 3 điểm a NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VII khoản 3 điểm a NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VII clause 3 point a NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录九 A 部分第七节第 3 点 a NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần B mục I khoản 4 NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần B mục I khoản 4 NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part B section I clause 4 NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录 IX B 部分第 I 节第 4 条 NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục IX phần A mục VII khoản 3 điểm b NQ 66.19/2026/NQ-CP": {
        "vi": "Phụ lục IX phần A mục VII khoản 3 điểm b NQ 66.19/2026/NQ-CP",
        "en": "Appendix IX part A section VII clause 3 point b NQ 66.19/2026/NQ-CP",
        "zh-CN": "附录九 A 部分第七节第 3 点 b NQ 66.19/2026/NQ-CP"
    },
    "Phụ lục V": {
        "vi": "Phụ lục V",
        "en": "Appendix V",
        "zh-CN": "附录 V"
    },
    "Phụ lục V - Thông báo khởi công xây dựng công trình": {
        "vi": "Phụ lục V - Thông báo khởi công xây dựng công trình",
        "en": "Appendix V - Construction commencement notice",
        "zh-CN": "附录 V - 工程开工通知"
    },
    "Phụ lục VI phần A mục I NQ 66.19/2026/NQ-CP; điểm i khoản 1 Điều 223 Luật Đất đai 31/2024/QH15; TT 56/2024/TT-BTC; hiệu lực từ 18/05/2026 đến hết 28/02/2027": {
        "vi": "Phụ lục VI phần A mục I NQ 66.19/2026/NQ-CP; điểm i khoản 1 Điều 223 Luật Đất đai 31/2024/QH15; TT 56/2024/TT-BTC; hiệu lực từ 18/05/2026 đến hết 28/02/2027",
        "en": "Appendix VI part A section I NQ 66.19/2026/NQ-CP; Point i Clause 1 Article 223 Land Law 31/2024/QH15; Circular 56/2024/TT-BTC; Valid from May 18, 2026 to February 28, 2027",
        "zh-CN": "附录 VI A 部分 I 第 NQ 66.19/2026/NQ-CP；第 i 点第 1 条 土地法 31/2024/QH15 第 223 条；通告 56/2024/TT-BTC；有效期为2026年5月18日至2027年2月28日"
    },
    "Quản lý trật tự xây dựng:": {
        "vi": "Quản lý trật tự xây dựng:",
        "en": "Construction order management:",
        "zh-CN": "施工订单管理："
    },
    "Quy hoạch chi tiết 1/500 hoặc quy hoạch tổng mặt bằng": {
        "vi": "Quy hoạch chi tiết 1/500 hoặc quy hoạch tổng mặt bằng",
        "en": "1/500 detailed planning or master layout planning",
        "zh-CN": "1/500详细规划或总平面规划"
    },
    "Phụ lục VI phần A mục II NQ 66.19/2026/NQ-CP; khoản 3 Điều 162 Luật Đất đai 31/2024/QH15; Điều 36 NĐ 71/2024/NĐ-CP, sửa đổi bởi NĐ 226/2025/NĐ-CP; hiệu lực từ 01/07/2026 đến hết 28/02/2027": {
        "vi": "Phụ lục VI phần A mục II NQ 66.19/2026/NQ-CP; khoản 3 Điều 162 Luật Đất đai 31/2024/QH15; Điều 36 NĐ 71/2024/NĐ-CP, sửa đổi bởi NĐ 226/2025/NĐ-CP; hiệu lực từ 01/07/2026 đến hết 28/02/2027",
        "en": "Appendix VI part A section II NQ 66.19/2026/NQ-CP; Clause 3, Article 162 of Land Law 31/2024/QH15; Article 36 of Decree 71/2024/ND-CP, amended by Decree 226/2025/ND-CP; Valid from July 1, 2026 to February 28, 2027",
        "zh-CN": "附录 VI A 部分第二部分 NQ 66.19/2026/NQ-CP；第31/2024/QH15号土地法第162条第3款；第 71/2024/ND-CP 号法令第 36 条，经第 226/2025/ND-CP 号法令修订；有效期为2026年7月1日至2027年2月28日"
    },
    "Quy định cấp phép:": {
        "vi": "Quy định cấp phép:",
        "en": "Licensing regulations:",
        "zh-CN": "许可规定："
    },
    "Quy hoạch chi tiết theo quy trình rút gọn (quy hoạch tổng mặt bằng)": {
        "vi": "Quy hoạch chi tiết theo quy trình rút gọn (quy hoạch tổng mặt bằng)",
        "en": "Detailed planning according to an abbreviated process (total ground planning)",
        "zh-CN": "根据简化流程进行详细规划（总体规划）"
    },
    "Quá 20 ngày làm việc không bổ sung thì dừng thẩm định": {
        "vi": "Quá 20 ngày làm việc không bổ sung thì dừng thẩm định",
        "en": "If more than 20 working days do not supplement, the appraisal will stop",
        "zh-CN": "超过20个工作日不补充的，鉴定将停止"
    },
    "Phương tiện phá dỡ thô sơ, mặt nạ lọc độc, mặt nạ phòng độc cách ly": {
        "vi": "Phương tiện phá dỡ thô sơ, mặt nạ lọc độc, mặt nạ phòng độc cách ly",
        "en": "Rudimentary demolition vehicles, toxic filtering masks, isolation gas masks",
        "zh-CN": "简陋拆除车、毒物过滤面罩、隔离防毒面具"
    },
    "Quy hoạch phân khu hoặc quy hoạch chi tiết theo trình tự thông thường": {
        "vi": "Quy hoạch phân khu hoặc quy hoạch chi tiết theo trình tự thông thường",
        "en": "Subdivision planning or detailed planning follows the usual order",
        "zh-CN": "细分规划或详细规划遵循通常的顺序"
    },
    "Quy hoạch làm căn cứ lập BCNCKT:": {
        "vi": "Quy hoạch làm căn cứ lập BCNCKT:",
        "en": "Planning as a basis for preparing feasibility study report:",
        "zh-CN": "规划作为编制可行性研究报告的依据："
    },
    "Quy hoạch chi tiết: Thực hiện đối với khu vực thuộc trường hợp quy định tại Điều 9; phạm vi khu chức năng do cấp có thẩm quyền xác định, trừ trường hợp đủ điều kiện lập quy hoạch tổng mặt bằng": {
        "vi": "Quy hoạch chi tiết: Thực hiện đối với khu vực thuộc trường hợp quy định tại Điều 9; phạm vi khu chức năng do cấp có thẩm quyền xác định, trừ trường hợp đủ điều kiện lập quy hoạch tổng mặt bằng",
        "en": "Detailed planning: Implemented for areas falling under the cases specified in Article 9; The scope of the functional area is determined by the competent authority, except in cases where the conditions for general ground planning are met",
        "zh-CN": "详细规划：对属于第九条规定情形的地区实施；功能区范围由主管机关定之，但符合地面总体规划条件者除外。"
    },
    "Quy mô đất < 5 ha đối với các trường hợp còn lại": {
        "vi": "Quy mô đất < 5 ha đối với các trường hợp còn lại",
        "en": "Land size < 5 hectares for the remaining cases",
        "zh-CN": "其余案例的土地面积 < 5 公顷"
    },
    "Quy mô đất < 10 ha đối với nhà máy, xí nghiệp, cơ sở sản xuất công nghiệp, cơ sở giáo dục đào tạo hoặc công trình hạ tầng kỹ thuật không theo tuyến": {
        "vi": "Quy mô đất < 10 ha đối với nhà máy, xí nghiệp, cơ sở sản xuất công nghiệp, cơ sở giáo dục đào tạo hoặc công trình hạ tầng kỹ thuật không theo tuyến",
        "en": "Land size < 10 hectares for factories, enterprises, industrial production establishments, educational and training establishments or non-linear technical infrastructure works",
        "zh-CN": "工厂、企业、工业生产场所、教育培训机构或非线性技术基础设施工程用地面积<10公顷"
    },
    "Quy hoạch phân khu: Thực hiện khi khu vực được xác định trong quy hoạch chung, kế hoạch thực hiện quy hoạch hoặc theo yêu cầu quản lý, phát triển do UBND cấp tỉnh xác định": {
        "vi": "Quy hoạch phân khu: Thực hiện khi khu vực được xác định trong quy hoạch chung, kế hoạch thực hiện quy hoạch hoặc theo yêu cầu quản lý, phát triển do UBND cấp tỉnh xác định",
        "en": "Subdivision planning: Implemented when the area is determined in the general planning, planning implementation plan or according to management and development requirements determined by the Provincial People's Committee",
        "zh-CN": "分区规划：在总体规划、规划实施方案确定面积或根据省人民委员会确定的管理和发展要求时实施"
    },
    "Rà soát địa điểm, hiện trạng hạ tầng, quy hoạch và pháp lý khu đất": {
        "vi": "Rà soát địa điểm, hiện trạng hạ tầng, quy hoạch và pháp lý khu đất",
        "en": "Review the site, infrastructure conditions, planning and land legal status",
        "zh-CN": "审查项目地点、基础设施现状、规划及土地法律状况"
    },
    "Quy mô đất < 2 ha đối với dự án đầu tư xây dựng nhà ở chung cư": {
        "vi": "Quy mô đất < 2 ha đối với dự án đầu tư xây dựng nhà ở chung cư",
        "en": "Land size < 2 hectares for investment projects to build apartment buildings",
        "zh-CN": "用于建设公寓楼的投资项目土地面积<2公顷"
    },
    "Quyết định chỉ định đơn vị tư vấn lập quy hoạch": {
        "vi": "Quyết định chỉ định đơn vị tư vấn lập quy hoạch",
        "en": "Decision to appoint a planning consultant",
        "zh-CN": "任命规划顾问的决定"
    },
    "Quyết định phê duyệt dự án đầu tư xây dựng công trình": {
        "vi": "Quyết định phê duyệt dự án đầu tư xây dựng công trình",
        "en": "Decision approving construction investment projects",
        "zh-CN": "关于批准建设投资项目的决定"
    },
    "Quyết định phê duyệt dự án đầu tư xây dựng công trình (kế thừa từ Bước 6)": {
        "vi": "Quyết định phê duyệt dự án đầu tư xây dựng công trình (kế thừa từ Bước 6)",
        "en": "Decision approving the construction investment project (inherited from Step 6)",
        "zh-CN": "批准建设投资项目的决定（继承自第6步）"
    },
    "Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt": {
        "vi": "Quyết định phê duyệt thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
        "en": "The decision to approve construction design is implemented after the project is approved",
        "zh-CN": "批准施工设计的决定在项目批准后实施"
    },
    "Rà soát điều chỉnh sau vận hành:": {
        "vi": "Rà soát điều chỉnh sau vận hành:",
        "en": "Review adjustments after operation:",
        "zh-CN": "操作后查看调整："
    },
    "Sau khi đưa công trình vào hoạt động, cơ sở vẫn phải tự kiểm tra và có thể được kiểm tra định kỳ hoặc đột xuất về PCCC theo quy định": {
        "vi": "Sau khi đưa công trình vào hoạt động, cơ sở vẫn phải tự kiểm tra và có thể được kiểm tra định kỳ hoặc đột xuất về PCCC theo quy định",
        "en": "After putting the project into operation, the facility must still self-inspect and can be periodically or unexpectedly inspected for fire prevention and fighting according to regulations.",
        "zh-CN": "项目投入运行后，设施仍须进行自检，并可按规定定期或不定期进行防火、消防检查。"
    },
    "Rà soát, thỏa thuận và thực hiện đấu nối từng hệ thống hạ tầng kỹ thuật theo yêu cầu của đơn vị sở hữu, quản lý hoặc vận hành tại điểm đấu nối (điện, cấp/thoát nước, xử lý nước thải, giao thông, viễn thông)": {
        "vi": "Rà soát, thỏa thuận và thực hiện đấu nối từng hệ thống hạ tầng kỹ thuật theo yêu cầu của đơn vị sở hữu, quản lý hoặc vận hành tại điểm đấu nối (điện, cấp/thoát nước, xử lý nước thải, giao thông, viễn thông)",
        "en": "Review, agree and implement the connection of each technical infrastructure system according to the requirements of the unit that owns, manages or operates at the connection point (electricity, water supply/drainage, wastewater treatment, traffic, telecommunications)",
        "zh-CN": "根据连接点拥有、管理或运营单位的要求（电力、给排水、污水处理、交通、电信）审核、同意并实施各技术基础设施系统的连接"
    },
    "Rà soát điều chỉnh trước nghiệm thu:": {
        "vi": "Rà soát điều chỉnh trước nghiệm thu:",
        "en": "Review adjustments before acceptance:",
        "zh-CN": "验收前检查调整："
    },
    "Sở Công Thương: Thẩm định dự án cơ khí, năng lượng, hóa chất, dầu khí...": {
        "vi": "Sở Công Thương: Thẩm định dự án cơ khí, năng lượng, hóa chất, dầu khí...",
        "en": "Department of Industry and Trade: Appraisal of mechanical, energy, chemical, oil and gas projects...",
        "zh-CN": "工贸部：机械、能源、化工、油气项目评估..."
    },
    "Sở Xây dựng cấp GPXD cho các công trình không thuộc thẩm quyền của UBND cấp xã hoặc Ban quản lý KCN/KKT": {
        "vi": "Sở Xây dựng cấp GPXD cho các công trình không thuộc thẩm quyền của UBND cấp xã hoặc Ban quản lý KCN/KKT",
        "en": "The Department of Construction issues construction permits for projects that are not under the authority of the Commune People's Committee or the Industrial Park/EZ Management Board.",
        "zh-CN": "建设部为不属于公社人民委员会或工业园区/经济区管理委员会管辖的项目颁发施工许可证。"
    },
    "Thay đổi giải pháp kiến trúc phân khu chức năng chính, kết cấu chính hoặc sơ đồ hệ thống kỹ thuật chính": {
        "vi": "Thay đổi giải pháp kiến trúc phân khu chức năng chính, kết cấu chính hoặc sơ đồ hệ thống kỹ thuật chính",
        "en": "Change the architectural solution of the main functional subdivision, main structure or main technical system diagram",
        "zh-CN": "变更主要功能细分、主要结构或主要技术系统图的架构方案"
    },
    "Sở Xây dựng: Thẩm định dự án công nghiệp nhẹ, vật liệu xây dựng": {
        "vi": "Sở Xây dựng: Thẩm định dự án công nghiệp nhẹ, vật liệu xây dựng",
        "en": "Department of Construction: Appraisal of light industry projects and construction materials",
        "zh-CN": "建设部：轻工项目和建筑材料鉴定"
    },
    "Thay đổi chỉ tiêu quy hoạch/thông số sử dụng đất trong khu đất": {
        "vi": "Thay đổi chỉ tiêu quy hoạch/thông số sử dụng đất trong khu đất",
        "en": "Change planning criteria/land use parameters in the land area",
        "zh-CN": "更改土地区域的规划标准/土地利用参数"
    },
    "Tạm dừng thẩm định không quá 1 lần để sửa lỗi": {
        "vi": "Tạm dừng thẩm định không quá 1 lần để sửa lỗi",
        "en": "Pause the appraisal no more than once to correct errors",
        "zh-CN": "为了纠正错误而暂停评估不超过一次"
    },
    "Thay đổi mục tiêu hoặc quy mô đầu tư xây dựng dự án, trừ các trường hợp ngoại lệ được quy định tại điểm b khoản 2 Điều 40": {
        "vi": "Thay đổi mục tiêu hoặc quy mô đầu tư xây dựng dự án, trừ các trường hợp ngoại lệ được quy định tại điểm b khoản 2 Điều 40",
        "en": "Changing the objective or scale of investment in project construction, except for the exceptions specified in Point b, Clause 2, Article 40",
        "zh-CN": "改变项目建设投资目标或者规模的，但第四十条第二款b点规定的除外"
    },
    "Thẩm định thiết kế hệ thống PCCC kèm bản vẽ thẩm định": {
        "vi": "Thẩm định thiết kế hệ thống PCCC kèm bản vẽ thẩm định",
        "en": "Appraisal of fire protection system design with appraisal drawings",
        "zh-CN": "利用鉴定图对消防系统设计进行鉴定"
    },
    "Thẩm quyền cụ thể theo địa bàn & ngành:": {
        "vi": "Thẩm quyền cụ thể theo địa bàn & ngành:",
        "en": "Specific authority by location & industry:",
        "zh-CN": "按地点和行业划分的具体权限："
    },
    "Thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt:": {
        "vi": "Thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt:",
        "en": "Appraisal of construction design implemented after the project is approved:",
        "zh-CN": "立项后实施的施工图设计评审："
    },
    "Thẩm quyền: Cơ quan chuyên môn chỉ thẩm định phần điều chỉnh; CĐT trình duyệt dự án điều chỉnh": {
        "vi": "Thẩm quyền: Cơ quan chuyên môn chỉ thẩm định phần điều chỉnh; CĐT trình duyệt dự án điều chỉnh",
        "en": "Jurisdiction: The specialized agency only appraises the adjustment part; The Investor submits the adjusted project for approval",
        "zh-CN": "管辖权：专门机构仅对调整部分进行评审；投资方提交调整后项目报批"
    },
    "Thẩm quyền thẩm định BCNCKT:": {
        "vi": "Thẩm quyền thẩm định BCNCKT:",
        "en": "Competence to appraise feasibility study reports:",
        "zh-CN": "评估可行性研究报告的能力："
    },
    "Thẩm quyền cấp GPXD:": {
        "vi": "Thẩm quyền cấp GPXD:",
        "en": "Authority to issue Construction License:",
        "zh-CN": "颁发施工许可证的机关："
    },
    "Thiết kế điều chỉnh/cải tạo: Chỉ xem xét trong phạm vi điều chỉnh, cải tạo": {
        "vi": "Thiết kế điều chỉnh/cải tạo: Chỉ xem xét trong phạm vi điều chỉnh, cải tạo",
        "en": "Adjustment/renovation design: Only considered within the scope of adjustment and renovation",
        "zh-CN": "调整/改造设计：仅在调整、改造范围内考虑"
    },
    "Thể hiện vị trí, quy mô công trình và phương án đấu nối hạ tầng kỹ thuật đồng bộ với khu vực": {
        "vi": "Thể hiện vị trí, quy mô công trình và phương án đấu nối hạ tầng kỹ thuật đồng bộ với khu vực",
        "en": "Shows the location, scale of the project and plan to connect technical infrastructure in sync with the area",
        "zh-CN": "显示项目的位置、规模以及与该地区同步连接技术基础设施的计划"
    },
    "Thông báo kết quả thẩm định": {
        "vi": "Thông báo kết quả thẩm định",
        "en": "Notification of appraisal results",
        "zh-CN": "评审结果通知"
    },
    "Thiết kế điều chỉnh phải được thẩm định, phê duyệt trước khi thi công phần điều chỉnh và phải thẩm tra khi thuộc trường hợp pháp luật yêu cầu": {
        "vi": "Thiết kế điều chỉnh phải được thẩm định, phê duyệt trước khi thi công phần điều chỉnh và phải thẩm tra khi thuộc trường hợp pháp luật yêu cầu",
        "en": "The adjusted design must be evaluated and approved before constructing the adjusted part and must be verified when required by law.",
        "zh-CN": "调整后的设计必须在建造调整后的部分之前进行评估和批准，并且在法律要求时必须进行验证。"
    },
    "Thiết kế về PCCC chỉ được tích hợp, lồng ghép trong thẩm định BCNCKT khi công trình đồng thời thuộc diện cơ quan chuyên môn về xây dựng thẩm định BCNCKT và thuộc Phụ lục III NĐ 105/2025/NĐ-CP": {
        "vi": "Thiết kế về PCCC chỉ được tích hợp, lồng ghép trong thẩm định BCNCKT khi công trình đồng thời thuộc diện cơ quan chuyên môn về xây dựng thẩm định BCNCKT và thuộc Phụ lục III NĐ 105/2025/NĐ-CP",
        "en": "Fire protection design can only be integrated and integrated into the appraisal of the feasibility study report when the project is also subject to the appraisal of the feasibility report by a specialized construction agency and is included in Appendix III Decree 105/2025/ND-CP",
        "zh-CN": "只有当项目同时接受专门建设机构的可行性报告评审并列入第105/2025/ND-CP号法令附录三时，消防设计才能纳入并纳入可行性研究报告评审"
    },
    "Thời điểm thực hiện: Thẩm định tại bước thiết kế xây dựng thuộc diện phải thẩm định; đối với thiết kế triển khai sau khi dự án được phê duyệt, phải có kết quả trước khi thi công phần việc PCCC": {
        "vi": "Thời điểm thực hiện: Thẩm định tại bước thiết kế xây dựng thuộc diện phải thẩm định; đối với thiết kế triển khai sau khi dự án được phê duyệt, phải có kết quả trước khi thi công phần việc PCCC",
        "en": "Implementation time: Appraisal at the construction design step is subject to appraisal; For designs implemented after the project is approved, results must be available before fire protection work is performed",
        "zh-CN": "实施时间：以施工设计阶段评审为准；对于项目批准后实施的设计，必须在进行消防工作之前获得结果"
    },
    "Thông báo khởi công gửi cơ quan thẩm quyền": {
        "vi": "Thông báo khởi công gửi cơ quan thẩm quyền",
        "en": "Notice of construction commencement sent to competent authorities",
        "zh-CN": "向主管部门发出开工通知"
    },
    "Thông báo khởi công gửi cơ quan thẩm quyền (gửi trước ngày khởi công tối thiểu 03 ngày làm việc)": {
        "vi": "Thông báo khởi công gửi cơ quan thẩm quyền (gửi trước ngày khởi công tối thiểu 03 ngày làm việc)",
        "en": "Notice of construction commencement sent to competent authorities (at least 03 working days before commencement)",
        "zh-CN": "向主管部门发出开工通知（至少在开工日前03个工作日提交）"
    },
    "Thông báo kết quả thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt": {
        "vi": "Thông báo kết quả thẩm định thiết kế xây dựng triển khai sau khi dự án được phê duyệt",
        "en": "Notify the results of construction design appraisal after the project is approved",
        "zh-CN": "立项后通报施工设计评审结果"
    },
    "Thông tư 16/2025/TT-BXD": {
        "vi": "Thông tư 16/2025/TT-BXD",
        "en": "Circular 16/2025/TT-BXD",
        "zh-CN": "16/2025/TT-BXD 号通知"
    },
    "Thông tư 43/2025/TT-BXD": {
        "vi": "Thông tư 43/2025/TT-BXD",
        "en": "Circular 43/2025/TT-BXD",
        "zh-CN": "43/2025/TT-BXD 号通知"
    },
    "Thời gian & quy trình xử lý:": {
        "vi": "Thời gian & quy trình xử lý:",
        "en": "Processing time & process:",
        "zh-CN": "处理时间及流程："
    },
    "Thời hạn giải quyết đối với công trình công nghiệp:": {
        "vi": "Thời hạn giải quyết đối với công trình công nghiệp:",
        "en": "Processing time limit for industrial projects:",
        "zh-CN": "工业项目办理时限："
    },
    "Thời gian vận hành thử nghiệm do chủ dự án quyết định; thời điểm kết thúc không quá 06 tháng kể từ ngày bắt đầu và phải được ghi trong GPMT": {
        "vi": "Thời gian vận hành thử nghiệm do chủ dự án quyết định; thời điểm kết thúc không quá 06 tháng kể từ ngày bắt đầu và phải được ghi trong GPMT",
        "en": "The trial operation time is decided by the project owner; The ending time must not exceed 06 months from the starting date and must be recorded in the driving license",
        "zh-CN": "试运行时间由项目业主决定；结束时间自开始日期起不得超过 6 个月，并且必须记录在驾驶执照中"
    },
    "Thủ tục đầu tư và đăng ký doanh nghiệp:": {
        "vi": "Thủ tục đầu tư và đăng ký doanh nghiệp:",
        "en": "Investment procedures and business registration:",
        "zh-CN": "投资程序及商业登记："
    },
    "Thời gian thẩm định: dự án quan trọng quốc gia 60 ngày; nhóm A 25 ngày nếu có công trình cấp I trở lên, còn lại 20 ngày; nhóm B tương ứng 20/16 ngày; nhóm C tương ứng 15/12 ngày": {
        "vi": "Thời gian thẩm định: dự án quan trọng quốc gia 60 ngày; nhóm A 25 ngày nếu có công trình cấp I trở lên, còn lại 20 ngày; nhóm B tương ứng 20/16 ngày; nhóm C tương ứng 15/12 ngày",
        "en": "Appraisal time: national important projects 60 days; Group A 25 days if there are works of level I or higher, remaining 20 days; Group B corresponds to 20/16 days; Group C corresponds to 15/12 days",
        "zh-CN": "评审时间：国家重要项目60天； A组25天，如有一级及以上作品，剩余20天； B组对应20/16天； C组对应15/12天"
    },
    "Thời hạn thẩm định: không quá 30 ngày thuộc thẩm quyền của Bộ Nông nghiệp và Môi trường, Bộ Quốc phòng hoặc Bộ Công an; 20 ngày thuộc thẩm quyền của Chủ tịch UBND cấp tỉnh; 10 ngày đối với dự án đầu tư công đặc biệt": {
        "vi": "Thời hạn thẩm định: không quá 30 ngày thuộc thẩm quyền của Bộ Nông nghiệp và Môi trường, Bộ Quốc phòng hoặc Bộ Công an; 20 ngày thuộc thẩm quyền của Chủ tịch UBND cấp tỉnh; 10 ngày đối với dự án đầu tư công đặc biệt",
        "en": "Appraisal time limit: no more than 30 days under the authority of the Ministry of Agriculture and Environment, Ministry of National Defense or Ministry of Public Security; 20 days under the authority of the Chairman of the Provincial People's Committee; 10 days for special public investment projects",
        "zh-CN": "评审时限：农业部、环境部、国防部、公安部授权的不超过30日；省人民委员会主席授权20日；特殊公共投资项目10天"
    },
    "Thuyết minh Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500": {
        "vi": "Thuyết minh Quy hoạch chi tiết xây dựng hoặc Quy hoạch Tổng mặt bằng tỷ lệ 1/500",
        "en": "Explanation of detailed construction planning or general site planning at 1/500 scale",
        "zh-CN": "1/500比例施工详细规划或场地总体规划说明"
    },
    "Thủ tục PCCC & Môi trường khi điều chỉnh trước nghiệm thu:": {
        "vi": "Thủ tục PCCC & Môi trường khi điều chỉnh trước nghiệm thu:",
        "en": "Fire Prevention & Environmental Procedures when adjusting before acceptance:",
        "zh-CN": "验收前调整时的防火及环保程序："
    },
    "Thuyết minh thiết kế đã được thẩm tra": {
        "vi": "Thuyết minh thiết kế đã được thẩm tra",
        "en": "Design explanations have been verified",
        "zh-CN": "设计说明已被验证"
    },
    "Thuyết minh báo cáo nghiên cứu khả thi": {
        "vi": "Thuyết minh báo cáo nghiên cứu khả thi",
        "en": "Explanation of feasibility study report",
        "zh-CN": "可行性研究报告说明"
    },
    "Thuyết minh Thiết kế cơ sở (Kiến trúc + Kết cấu + Hạ tầng + MEP)": {
        "vi": "Thuyết minh Thiết kế cơ sở (Kiến trúc + Kết cấu + Hạ tầng + MEP)",
        "en": "Explanation of Basic Design (Architecture + Structure + Infrastructure + MEP)",
        "zh-CN": "基本设计说明（建筑+结构+基础设施+MEP）"
    },
    "Tờ trình thẩm định": {
        "vi": "Tờ trình thẩm định",
        "en": "Appraisal report",
        "zh-CN": "评估报告"
    },
    "Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết hoặc Tổng mặt bằng 1/500": {
        "vi": "Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết hoặc Tổng mặt bằng 1/500",
        "en": "Submission for appraisal/approval of detailed planning project or 1/500 total area",
        "zh-CN": "详细规划项目或总面积的1/500报批"
    },
    "Tờ trình phê duyệt bản vẽ đấu nối hoặc văn bản xin chấp thuận đấu nối hạ tầng kỹ thuật": {
        "vi": "Tờ trình phê duyệt bản vẽ đấu nối hoặc văn bản xin chấp thuận đấu nối hạ tầng kỹ thuật",
        "en": "Submission for approval of connection drawings or written request for approval of technical infrastructure connection",
        "zh-CN": "提交连接图纸批准或技术基础设施连接书面请求批准"
    },
    "Tờ trình thẩm định Báo cáo nghiên cứu khả thi": {
        "vi": "Tờ trình thẩm định Báo cáo nghiên cứu khả thi",
        "en": "Proposal for appraisal of Feasibility Study Report",
        "zh-CN": "可行性研究报告评审建议"
    },
    "Trình tự chấp thuận quy hoạch tổng mặt bằng:": {
        "vi": "Trình tự chấp thuận quy hoạch tổng mặt bằng:",
        "en": "Procedure for approval of master plan:",
        "zh-CN": "总体规划审批程序："
    },
    "Tờ trình thẩm định, báo cáo thẩm định, tờ trình phê duyệt và quyết định phê duyệt sử dụng Mẫu 01–08 Phụ lục III": {
        "vi": "Tờ trình thẩm định, báo cáo thẩm định, tờ trình phê duyệt và quyết định phê duyệt sử dụng Mẫu 01–08 Phụ lục III",
        "en": "Appraisal submission, appraisal report, approval submission and approval decision using Form 01–08 Appendix III",
        "zh-CN": "使用表 01-08 附录 III 提交评估报告、评估报告、批准提交和批准决定"
    },
    "Trình tự lập, thẩm định và phê duyệt:": {
        "vi": "Trình tự lập, thẩm định và phê duyệt:",
        "en": "Procedure for preparation, appraisal and approval:",
        "zh-CN": "准备、评审和批准程序："
    },
    "Trong 05 ngày làm việc sau khi tiếp nhận, cơ quan chuyên môn về xây dựng yêu cầu bổ sung thành phần hồ sơ một lần hoặc từ chối thẩm định khi nội dung hồ sơ khác với Tờ trình": {
        "vi": "Trong 05 ngày làm việc sau khi tiếp nhận, cơ quan chuyên môn về xây dựng yêu cầu bổ sung thành phần hồ sơ một lần hoặc từ chối thẩm định khi nội dung hồ sơ khác với Tờ trình",
        "en": "Within 05 working days after receipt, the specialized construction agency requests to supplement the dossier components once or refuses to appraise when the dossier content differs from the Proposal.",
        "zh-CN": "专业建设机构收到后5个工作日内，要求补充一次资料内容，或者当资料内容与建议书不符时拒绝鉴定。"
    },
    "Trong KCN/CCN: Xác định đúng đơn vị sở hữu, quản lý hoặc vận hành từng mạng lưới; không mặc định mọi tiện ích đều do chủ đầu tư hạ tầng trực tiếp thỏa thuận": {
        "vi": "Trong KCN/CCN: Xác định đúng đơn vị sở hữu, quản lý hoặc vận hành từng mạng lưới; không mặc định mọi tiện ích đều do chủ đầu tư hạ tầng trực tiếp thỏa thuận",
        "en": "In industrial parks/international clusters: Identify the correct unit that owns, manages or operates each network; It is not assumed that all utilities are directly agreed upon by the infrastructure investor",
        "zh-CN": "在工业园区/国际集群中：确定拥有、管理或运营每个网络的正确单位；不假设所有公用事业均由基础设施投资者直接同意"
    },
    "Trách nhiệm: Gửi thông báo khởi công kèm hồ sơ tương ứng hồ sơ đề nghị cấp GPXD đến cơ quan quản lý, không gồm đơn đề nghị cấp GPXD": {
        "vi": "Trách nhiệm: Gửi thông báo khởi công kèm hồ sơ tương ứng hồ sơ đề nghị cấp GPXD đến cơ quan quản lý, không gồm đơn đề nghị cấp GPXD",
        "en": "Responsibility: Send a notice of construction commencement with corresponding documents to request a construction permit to the management agency, excluding the application for a construction permit.",
        "zh-CN": "职责：向管理机构发送开工通知书及相应文件，申请施工许可证，但申请施工许可证除外。"
    },
    "Trong KCN/KCX/KCNC/KKT: Ban quản lý thẩm định dự án thuộc khoản 1 Điều 32 trên địa bàn được giao quản lý, trừ dự án thuộc khoản 2 Điều 32 và trừ khi UBND cấp tỉnh điều chỉnh, phân cấp lại thẩm quyền": {
        "vi": "Trong KCN/KCX/KCNC/KKT: Ban quản lý thẩm định dự án thuộc khoản 1 Điều 32 trên địa bàn được giao quản lý, trừ dự án thuộc khoản 2 Điều 32 và trừ khi UBND cấp tỉnh điều chỉnh, phân cấp lại thẩm quyền",
        "en": "In industrial parks/export processing zones/high-tech zones/EZs: The Management Board appraises projects under Clause 1, Article 32 in the assigned management area, except for projects under Clause 2, Article 32 and unless the Provincial People's Committee adjusts and re-decentralizes authority.",
        "zh-CN": "工业园区/出口加工区/高新区/经济特区：管理委员会对指定管理区域内第三十二条第一款规定的项目进行评审，但第三十二条第二款规定的项目除外，除非省人民委员会调整和重新下放权力。"
    },
    "Trong KCN/CCN: Xác lập quyền sử dụng đất theo hợp đồng thuê lại đất với nhà đầu tư hạ tầng nếu khu đất được tổ chức theo phương thức này; không phải là trường hợp miễn thủ tục chung": {
        "vi": "Trong KCN/CCN: Xác lập quyền sử dụng đất theo hợp đồng thuê lại đất với nhà đầu tư hạ tầng nếu khu đất được tổ chức theo phương thức này; không phải là trường hợp miễn thủ tục chung",
        "en": "In industrial parks/clusters: Establish land use rights according to the land sublease contract with the infrastructure investor if the land is organized in this method; is not a case of exemption from general procedures",
        "zh-CN": "工业园区/集群内：按此方式组织土地的，按照与基础设施投资者签订的土地转租合同确定土地使用权；不属于一般程序豁免的情况"
    },
    "Trường hợp phải cấp GPXD:": {
        "vi": "Trường hợp phải cấp GPXD:",
        "en": "In case a construction permit must be issued:",
        "zh-CN": "如果必须颁发施工许可证："
    },
    "Trước khi thi công: Báo cáo người quyết định đầu tư chấp thuận": {
        "vi": "Trước khi thi công: Báo cáo người quyết định đầu tư chấp thuận",
        "en": "Before construction: Report to the investment decision maker for approval",
        "zh-CN": "施工前：报投资决策者批准"
    },
    "Trường hợp thông thường: Quan trắc ít nhất 03 mẫu đơn trong 03 ngày liên tiếp của giai đoạn vận hành ổn định; gồm 01 mẫu nước thải đầu vào và 03 mẫu đầu ra hoặc 03 mẫu bụi, khí thải đầu ra": {
        "vi": "Trường hợp thông thường: Quan trắc ít nhất 03 mẫu đơn trong 03 ngày liên tiếp của giai đoạn vận hành ổn định; gồm 01 mẫu nước thải đầu vào và 03 mẫu đầu ra hoặc 03 mẫu bụi, khí thải đầu ra",
        "en": "Normal case: Monitor at least 03 single samples for 03 consecutive days during the stable operation period; includes 01 input wastewater sample and 03 output samples or 03 output dust and exhaust samples",
        "zh-CN": "正常情况：稳定运行期间连续03天监测至少03个单样本；包括 01 输入废水样品和 03 输出样品或 03 输出粉尘和废气样品"
    },
    "Từ 01/07/2026 đến hết 28/02/2027: Cơ quan Công an không thực hiện thủ tục kiểm tra công tác nghiệm thu về PCCC": {
        "vi": "Từ 01/07/2026 đến hết 28/02/2027: Cơ quan Công an không thực hiện thủ tục kiểm tra công tác nghiệm thu về PCCC",
        "en": "From July 1, 2026 to February 28, 2027: The Police Department does not carry out procedures for checking and accepting fire prevention and fighting work",
        "zh-CN": "2026年7月1日至2027年2月28日：公安机关未办理消防工作验收手续"
    },
    "Văn bản nghiệm thu về PCCC của Chủ đầu tư (Mẫu PC18 NĐ 105/2025 / NQ 66.18)": {
        "vi": "Văn bản nghiệm thu về PCCC của Chủ đầu tư (Mẫu PC18 NĐ 105/2025 / NQ 66.18)",
        "en": "Investor's Fire Protection Acceptance Document (Form PC18 Decree 105/2025 / Resolution 66.18)",
        "zh-CN": "业主的消防验收文件（第105/2025号法令表格PC18/第66.18号决议）"
    },
    "Văn bản chấp thuận nghiệm thu PCCC": {
        "vi": "Văn bản chấp thuận nghiệm thu PCCC",
        "en": "Document accepting acceptance of fire protection",
        "zh-CN": "消防验收文件"
    },
    "Văn bản chấp thuận Quy hoạch 1/500 + bản vẽ Quy hoạch được chấp thuận": {
        "vi": "Văn bản chấp thuận Quy hoạch 1/500 + bản vẽ Quy hoạch được chấp thuận",
        "en": "1/500 Planning approval document + approved Planning drawing",
        "zh-CN": "1/500 规划审批文件+批准的规划图"
    },
    "TT 05/2025/TT-BCT, sửa đổi bởi TT 46/2025/TT-BCT đối với đấu nối điện; pháp luật chuyên ngành tương ứng đối với các hệ thống khác": {
        "vi": "TT 05/2025/TT-BCT, sửa đổi bởi TT 46/2025/TT-BCT đối với đấu nối điện; pháp luật chuyên ngành tương ứng đối với các hệ thống khác",
        "en": "Circular 05/2025/TT-BCT, amended by Circular 46/2025/TT-BCT for electrical connection; Corresponding specialized laws for other systems",
        "zh-CN": "Circular 05/2025/TT-BCT，经 Circular 46/2025/TT-BCT 电气连接修订；其他系统相应的专门法律"
    },
    "Điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP": {
        "vi": "Điểm đ khoản 2 Điều 35 NĐ 217/2026/NĐ-CP",
        "en": "Point dd, Clause 2, Article 35 of Decree 217/2026/ND-CP",
        "zh-CN": "第217/2026/NĐ-CP号法令第35条第2款dd点"
    },
    "Văn bản đề nghị thẩm định thiết kế về phòng cháy và chữa cháy": {
        "vi": "Văn bản đề nghị thẩm định thiết kế về phòng cháy và chữa cháy",
        "en": "Document requesting appraisal of fire prevention and fighting design",
        "zh-CN": "消防设计评审申请文件"
    },
    "Văn bản đề nghị thẩm duyệt thiết kế về phòng cháy và chữa cháy": {
        "vi": "Văn bản đề nghị thẩm duyệt thiết kế về phòng cháy và chữa cháy",
        "en": "Document requesting approval for fire prevention and fighting design",
        "zh-CN": "消防设计申请审批文件"
    },
    "Văn bản đề nghị thẩm định thiết kế về PCCC": {
        "vi": "Văn bản đề nghị thẩm định thiết kế về PCCC",
        "en": "Document requesting appraisal of fire protection design",
        "zh-CN": "要求消防设计鉴定的文件"
    },
    "UBND cấp xã cấp GPXD cho công trình cấp III, cấp IV và nhà ở riêng lẻ, trừ công trình thuộc phạm vi Ban quản lý KCN/KKT": {
        "vi": "UBND cấp xã cấp GPXD cho công trình cấp III, cấp IV và nhà ở riêng lẻ, trừ công trình thuộc phạm vi Ban quản lý KCN/KKT",
        "en": "Commune-level People's Committees issue construction permits for level III, level IV works and individual houses, except for works within the scope of the Industrial Park/EZ Management Board.",
        "zh-CN": "乡级人民委员会负责颁发三级、四级工程和个人住房的施工许可证，但工业园区/经济特区管理委员会范围内的工程除外。"
    },
    "Văn bản thỏa thuận, xác nhận về việc đấu nối hạ tầng kỹ thuật của dự án (điện, nước, giao thông...)": {
        "vi": "Văn bản thỏa thuận, xác nhận về việc đấu nối hạ tầng kỹ thuật của dự án (điện, nước, giao thông...)",
        "en": "Document of agreement and confirmation of connection to the project's technical infrastructure (electricity, water, traffic...)",
        "zh-CN": "项目技术基础设施（电力、水、交通……）连接的协议文件和确认书"
    },
    "Xác định chủ thể và phạm vi thẩm định thiết kế về PCCC:": {
        "vi": "Xác định chủ thể và phạm vi thẩm định thiết kế về PCCC:",
        "en": "Determine the subject and scope of design appraisal on fire protection:",
        "zh-CN": "确定消防设计评审的主体和范围："
    },
    "Xác lập quyền sử dụng đất:": {
        "vi": "Xác lập quyền sử dụng đất:",
        "en": "Establishing land use rights:",
        "zh-CN": "设立土地使用权："
    },
    "Yêu cầu hồ sơ: Làm rõ lý do, tiến độ thực hiện và tình hình thi công thực tế": {
        "vi": "Yêu cầu hồ sơ: Làm rõ lý do, tiến độ thực hiện và tình hình thi công thực tế",
        "en": "Document requirements: Clarify reasons, implementation progress and actual construction situation",
        "zh-CN": "文件要求：明确原因、实施进度和实际施工情况"
    },
    "Xác định yêu cầu tổ chức không gian, kiến trúc cảnh quan, hạ tầng kỹ thuật và các chỉ tiêu sử dụng đất": {
        "vi": "Xác định yêu cầu tổ chức không gian, kiến trúc cảnh quan, hạ tầng kỹ thuật và các chỉ tiêu sử dụng đất",
        "en": "Determine requirements for spatial organization, landscape architecture, technical infrastructure and land use criteria",
        "zh-CN": "确定空间组织、景观设计、技术基础设施和土地使用标准的要求"
    },
    "IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư": {
        "vi": "IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư",
        "en": "IRC (Investment Registration Certificate) / Investment policy approval decision",
        "zh-CN": "IRC（投资登记证）/投资政策批准决定"
    },
    "Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)": {
        "vi": "Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)",
        "en": "Lawful land documents (land lease contract / on-site handover record / cadastral map extract / land-use-right certificate)",
        "zh-CN": "合法土地文件（土地租赁合同/现场交地记录/地籍图摘录/土地使用权证）"
    },
    "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)": {
        "vi": "Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)",
        "en": "Investor legal dossier (IRC, ERC and lawful land documents)",
        "zh-CN": "投资方法律文件（IRC、ERC及合法土地文件）"
    },
    "Cơ sở dữ liệu GIS (tùy địa phương)": {
        "vi": "Cơ sở dữ liệu GIS (tùy địa phương)",
        "en": "GIS database (depending on the locality)",
        "zh-CN": "GIS数据库（视地方情况而定）"
    },
    "Bản vẽ thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)": {
        "vi": "Bản vẽ thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)",
        "en": "Basic design drawings (architecture, structure, MEP and technical infrastructure)",
        "zh-CN": "基础设计图纸（建筑、结构、机电及技术基础设施）"
    },
    "Thuyết minh thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)": {
        "vi": "Thuyết minh thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)",
        "en": "Basic design explanation (architecture, structure, MEP and technical infrastructure)",
        "zh-CN": "基础设计说明（建筑、结构、机电及技术基础设施）"
    },
    "Dữ liệu BIM (áp dụng đối với công trình cấp II trở lên)": {
        "vi": "Dữ liệu BIM (áp dụng đối với công trình cấp II trở lên)",
        "en": "BIM data (applicable to Grade II or higher works)",
        "zh-CN": "BIM数据（适用于二级及以上工程）"
    },
    "Thuyết minh TKXD sau khi phê duyệt dự án đã được thẩm tra": {
        "vi": "Thuyết minh TKXD sau khi phê duyệt dự án đã được thẩm tra",
        "en": "Verified explanation of construction design after project approval",
        "zh-CN": "项目批准后经审查的施工设计说明"
    },
    "Hồ sơ và kết quả Thẩm định BCNCKT (nếu có)": {
        "vi": "Hồ sơ và kết quả Thẩm định BCNCKT (nếu có)",
        "en": "Feasibility study appraisal documents and result (if applicable)",
        "zh-CN": "可行性研究报告审查资料及结果（如有）"
    },
    "Dự toán tổng mức đầu tư": {
        "vi": "Dự toán tổng mức đầu tư",
        "en": "Total investment estimate",
        "zh-CN": "项目总投资估算"
    },
    "Hồ sơ thiết kế + thuyết minh bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, hệ thống PCCC)": {
        "vi": "Hồ sơ thiết kế + thuyết minh bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, hệ thống PCCC)",
        "en": "Construction drawing design dossier and explanation (architecture, structure, MEP, technical infrastructure, fire-safety electrical drawings and fire protection system)",
        "zh-CN": "施工图设计文件及说明（建筑、结构、机电、技术基础设施、消防电气图及消防系统）"
    },
    "Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).": {
        "vi": "Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).",
        "en": "Other relevant legal documents (including fire-protection appraisal, review or acceptance dossiers from earlier stages, if any)",
        "zh-CN": "其他相关法律文件（包括前期消防审查、评审或验收资料，如有）"
    },
    "Tờ trình chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)": {
        "vi": "Tờ trình chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)",
        "en": "Submission for approval of the 1/500 general site plan",
        "zh-CN": "1:500总平面规划批准申请"
    },
    "Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết xây dựng tỷ lệ 1/500": {
        "vi": "Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết xây dựng tỷ lệ 1/500",
        "en": "Submission for appraisal/approval of the 1/500 detailed construction plan",
        "zh-CN": "1:500详细建设规划评审/批准申请"
    },
    "Bản vẽ Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)": {
        "vi": "Bản vẽ Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)",
        "en": "1/500 general site plan drawings",
        "zh-CN": "1:500总平面规划图"
    },
    "Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500": {
        "vi": "Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500",
        "en": "1/500 detailed construction plan drawings",
        "zh-CN": "1:500详细建设规划图纸"
    },
    "Thuyết minh Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)": {
        "vi": "Thuyết minh Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)",
        "en": "Explanation of the 1/500 general site plan",
        "zh-CN": "1:500总平面规划说明"
    },
    "Thuyết minh đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500": {
        "vi": "Thuyết minh đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500",
        "en": "Explanation of the 1/500 detailed construction plan",
        "zh-CN": "1:500详细建设规划说明"
    },
    "Dự thảo Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)": {
        "vi": "Dự thảo Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)",
        "en": "Draft approval document for the 1/500 general site plan",
        "zh-CN": "1:500总平面规划批准文件草案"
    },
    "Dự thảo Quyết định phê duyệt đồ án QH chi tiết 1/500 (kèm Dự thảo Quy định quản lý và Tờ trình Mẫu 07)": {
        "vi": "Dự thảo Quyết định phê duyệt đồ án QH chi tiết 1/500 (kèm Dự thảo Quy định quản lý và Tờ trình Mẫu 07)",
        "en": "Draft decision approving the 1/500 detailed plan (with draft management regulations and Form 07 submission)",
        "zh-CN": "批准1:500详细规划的决定草案（附管理规定草案和表格07申请）"
    },
    "Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500) kèm bản vẽ được duyệt": {
        "vi": "Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500) kèm bản vẽ được duyệt",
        "en": "Approval document for the 1/500 general site plan with approved drawings",
        "zh-CN": "附批准图纸的1:500总平面规划批准文件"
    },
    "Quyết định phê duyệt đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 kèm bản vẽ được duyệt": {
        "vi": "Quyết định phê duyệt đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 kèm bản vẽ được duyệt",
        "en": "Decision approving the 1/500 detailed construction plan with approved drawings",
        "zh-CN": "附批准图纸的1:500详细建设规划批准决定"
    }
});

    i18n.registerTextCatalog('roadmap-basis-summaries', {
        'Luật Bảo vệ môi trường 72/2020/QH14; NQ 66.19/2026/NQ-CP; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP; TT 02/2022/TT-BTNMT; TT 07/2025/TT-BTNMT; TT 09/2026/TT-BNNMT': { vi: 'Luật Bảo vệ môi trường 72/2020/QH14; NQ 66.19/2026/NQ-CP; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP; TT 02/2022/TT-BTNMT; TT 07/2025/TT-BTNMT; TT 09/2026/TT-BNNMT', en: 'Law on Environmental Protection 72/2020/QH14; Resolution 66.19/2026/NQ-CP; Decrees 08/2022/NĐ-CP and 48/2026/NĐ-CP; Circulars 02/2022/TT-BTNMT, 07/2025/TT-BTNMT and 09/2026/TT-BNNMT', 'zh-CN': '《环境保护法》72/2020/QH14；决议66.19/2026/NQ-CP；第08/2022/NĐ-CP号和第48/2026/NĐ-CP号法令；第02/2022/TT-BTNMT号、第07/2025/TT-BTNMT号和第09/2026/TT-BNNMT号通知' },
        'Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; NĐ 105/2025/NĐ-CP; NĐ 217/2026/NĐ-CP; Luật Bảo vệ môi trường 72/2020/QH14; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP': { vi: 'Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; NĐ 105/2025/NĐ-CP; NĐ 217/2026/NĐ-CP; Luật Bảo vệ môi trường 72/2020/QH14; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP', en: 'Law on Fire Prevention, Firefighting and Rescue 55/2024/QH15; Decrees 105/2025/NĐ-CP and 217/2026/NĐ-CP; Law on Environmental Protection 72/2020/QH14; Decrees 08/2022/NĐ-CP and 48/2026/NĐ-CP', 'zh-CN': '《消防与救援法》55/2024/QH15；第105/2025/NĐ-CP号和第217/2026/NĐ-CP号法令；《环境保护法》72/2020/QH14；第08/2022/NĐ-CP号和第48/2026/NĐ-CP号法令' },
        'Luật Xây dựng 135/2025/QH15; NĐ 217/2026/NĐ-CP': { vi: 'Luật Xây dựng 135/2025/QH15; NĐ 217/2026/NĐ-CP', en: 'Construction Law 135/2025/QH15; Decree 217/2026/NĐ-CP', 'zh-CN': '《建设法》135/2025/QH15；第217/2026/NĐ-CP号法令' },
        'NQ 66.18/2026/NQ-CP; Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; NĐ 105/2025/NĐ-CP': { vi: 'NQ 66.18/2026/NQ-CP; Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; NĐ 105/2025/NĐ-CP', en: 'Resolution 66.18/2026/NQ-CP; Law on Fire Prevention, Firefighting and Rescue 55/2024/QH15; Decree 105/2025/NĐ-CP', 'zh-CN': '决议66.18/2026/NQ-CP；《消防与救援法》55/2024/QH15；第105/2025/NĐ-CP号法令' },
        'NQ 66.19/2026/NQ-CP': { vi: 'NQ 66.19/2026/NQ-CP', en: 'Resolution 66.19/2026/NQ-CP', 'zh-CN': '决议66.19/2026/NQ-CP' },
        'NQ 66.19/2026/NQ-CP; Luật Bảo vệ môi trường 72/2020/QH14': { vi: 'NQ 66.19/2026/NQ-CP; Luật Bảo vệ môi trường 72/2020/QH14', en: 'Resolution 66.19/2026/NQ-CP; Law on Environmental Protection 72/2020/QH14', 'zh-CN': '决议66.19/2026/NQ-CP；《环境保护法》72/2020/QH14' },
        'NĐ 105/2025/NĐ-CP': { vi: 'NĐ 105/2025/NĐ-CP', en: 'Decree 105/2025/NĐ-CP', 'zh-CN': '第105/2025/NĐ-CP号法令' },
        'NĐ 207/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15; NĐ 217/2026/NĐ-CP; Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Luật Bảo vệ môi trường 72/2020/QH14; NĐ 105/2025/NĐ-CP; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP': { vi: 'NĐ 207/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15; NĐ 217/2026/NĐ-CP; Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; Luật Bảo vệ môi trường 72/2020/QH14; NĐ 105/2025/NĐ-CP; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP', en: 'Decree 207/2026/NĐ-CP; Construction Law 135/2025/QH15; Decree 217/2026/NĐ-CP; Law on Fire Prevention, Firefighting and Rescue 55/2024/QH15; Law on Environmental Protection 72/2020/QH14; Decrees 105/2025/NĐ-CP, 08/2022/NĐ-CP and 48/2026/NĐ-CP', 'zh-CN': '第207/2026/NĐ-CP号法令；《建设法》135/2025/QH15；第217/2026/NĐ-CP号法令；《消防与救援法》55/2024/QH15；《环境保护法》72/2020/QH14；第105/2025/NĐ-CP号、第08/2022/NĐ-CP号和第48/2026/NĐ-CP号法令' },
        'NĐ 207/2026/NĐ-CP; NĐ 105/2025/NĐ-CP; NQ 66.18/2026/NQ-CP; Luật Bảo vệ môi trường 72/2020/QH14; NQ 66.19/2026/NQ-CP; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP; TT 02/2022/TT-BTNMT; TT 07/2025/TT-BTNMT; TT 09/2026/TT-BNNMT': { vi: 'NĐ 207/2026/NĐ-CP; NĐ 105/2025/NĐ-CP; NQ 66.18/2026/NQ-CP; Luật Bảo vệ môi trường 72/2020/QH14; NQ 66.19/2026/NQ-CP; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP; TT 02/2022/TT-BTNMT; TT 07/2025/TT-BTNMT; TT 09/2026/TT-BNNMT', en: 'Decrees 207/2026/NĐ-CP and 105/2025/NĐ-CP; Resolution 66.18/2026/NQ-CP; Law on Environmental Protection 72/2020/QH14; Resolution 66.19/2026/NQ-CP; Decrees 08/2022/NĐ-CP and 48/2026/NĐ-CP; Circulars 02/2022/TT-BTNMT, 07/2025/TT-BTNMT and 09/2026/TT-BNNMT', 'zh-CN': '第207/2026/NĐ-CP号和第105/2025/NĐ-CP号法令；决议66.18/2026/NQ-CP；《环境保护法》72/2020/QH14；决议66.19/2026/NQ-CP；第08/2022/NĐ-CP号和第48/2026/NĐ-CP号法令；第02/2022/TT-BTNMT号、第07/2025/TT-BTNMT号和第09/2026/TT-BNNMT号通知' },
        'NĐ 217/2026/NĐ-CP': { vi: 'NĐ 217/2026/NĐ-CP', en: 'Decree 217/2026/NĐ-CP', 'zh-CN': '第217/2026/NĐ-CP号法令' },
        'NĐ 217/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15': { vi: 'NĐ 217/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15', en: 'Decree 217/2026/NĐ-CP; Construction Law 135/2025/QH15', 'zh-CN': '第217/2026/NĐ-CP号法令；《建设法》135/2025/QH15' },
        'NĐ 217/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15; Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; NĐ 105/2025/NĐ-CP; Luật Bảo vệ môi trường 72/2020/QH14; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP; NĐ 207/2026/NĐ-CP': { vi: 'NĐ 217/2026/NĐ-CP; Luật Xây dựng 135/2025/QH15; Luật Phòng cháy, chữa cháy và cứu nạn, cứu hộ 55/2024/QH15; NĐ 105/2025/NĐ-CP; Luật Bảo vệ môi trường 72/2020/QH14; NĐ 08/2022/NĐ-CP; NĐ 48/2026/NĐ-CP; NĐ 207/2026/NĐ-CP', en: 'Decree 217/2026/NĐ-CP; Construction Law 135/2025/QH15; Law on Fire Prevention, Firefighting and Rescue 55/2024/QH15; Decree 105/2025/NĐ-CP; Law on Environmental Protection 72/2020/QH14; Decrees 08/2022/NĐ-CP, 48/2026/NĐ-CP and 207/2026/NĐ-CP', 'zh-CN': '第217/2026/NĐ-CP号法令；《建设法》135/2025/QH15；《消防与救援法》55/2024/QH15；第105/2025/NĐ-CP号法令；《环境保护法》72/2020/QH14；第08/2022/NĐ-CP号、第48/2026/NĐ-CP号和第207/2026/NĐ-CP号法令' }
    });

    i18n.registerCatalog('roadmap-runtime', {
        vi: {
            'roadmap.hero.defaultTitle': 'Quy trình pháp lý đầu tư dự án xây dựng',
            'roadmap.hero.defaultDescription': 'Sơ đồ pháp lý chung cho một dự án đầu tư xây dựng công nghiệp, dùng làm chuẩn tham chiếu cho tiến độ ở mục Pháp lý dự án.',
            'roadmap.stepOverview': 'Gồm {count} đầu việc pháp lý. Trọng tâm: {focus}',
            'roadmap.stepOverview.1': 'Rà soát đất đai, thủ tục đầu tư và đăng ký doanh nghiệp theo trường hợp áp dụng.',
            'roadmap.stepOverview.2': 'Phê duyệt quy hoạch chi tiết hoặc chấp thuận quy hoạch tổng mặt bằng theo trường hợp áp dụng.',
            'roadmap.stepOverview.3': 'Thỏa thuận và đấu nối điện, cấp thoát nước, giao thông, viễn thông.',
            'roadmap.stepOverview.4': 'Thẩm định ĐTM, đề nghị cấp Giấy phép môi trường hoặc đăng ký môi trường theo trường hợp áp dụng.',
            'roadmap.stepOverview.5': 'Thẩm định thiết kế cơ sở, BCNCKT và phê duyệt dự án.',
            'roadmap.stepOverview.6': 'Thẩm định, phê duyệt thiết kế xây dựng triển khai sau thiết kế cơ sở và dự toán (nếu có).',
            'roadmap.stepOverview.7': 'Thẩm định thiết kế về PCCC theo đúng thẩm quyền và trường hợp áp dụng.',
            'roadmap.stepOverview.8': 'Cấp Giấy phép xây dựng hoặc xác định trường hợp miễn giấy phép.',
            'roadmap.stepOverview.9': 'Theo dõi thi công, nghiệm thu, hoàn công và vận hành.',
            'roadmap.stepOverview.fallback': 'các thủ tục pháp lý chính của giai đoạn này',
            'roadmap.appliedCount': '{count} đầu việc áp dụng',
            'roadmap.moreTasks': '+ {count} đầu việc khác, bấm để xem chi tiết',
            'roadmap.noMatchingTasks': 'Không có đầu việc phù hợp bộ lọc',
            'roadmap.mindmapSummary': 'Mindmap {count} đầu việc và căn cứ pháp lý theo giai đoạn.',
            'roadmap.noFilteredData': 'Không có dữ liệu phù hợp với bộ lọc hiện tại.',
            'roadmap.noSpecificTasks': 'Không có đầu việc cụ thể cho bộ lọc hiện tại.',
            'roadmap.detailTitle': 'Bước {step}: {title}',
            'roadmap.detailSummary': 'Đầu việc và căn cứ pháp lý - {summary} · Rà soát ngày {date}',
            'roadmap.tableCaption': 'Danh sách đầu việc pháp lý và căn cứ pháp lý của Bước {step}: {title}',
            'roadmap.taskNumberAria': 'Đầu việc {number}',
            'roadmap.workItemFallback': 'đầu việc',
            'roadmap.expandChildAria': 'Mở rộng đầu việc con của {task}',
            'roadmap.collapseChildAria': 'Thu gọn đầu việc con của {task}',
            'roadmap.collapseChildTitle': 'Thu gọn/mở rộng đầu việc con',
            'roadmap.unlinkedBasis': 'Chưa gắn căn cứ riêng',
            'roadmap.detailBasisFallback': 'Căn cứ tại các đầu việc chi tiết',
            'roadmap.flow.next': 'Chưa tới bước',
            'roadmap.flow.step': 'Bước quy trình',
            'roadmap.flow.done': 'Đã hoàn thành',
            'roadmap.flow.overdue': 'Đang bị trễ',
            'roadmap.flow.current': 'Đang thực hiện',
            'roadmap.flow.viewing': 'Đang xem',
            'roadmap.flow.legend.done': 'Xong',
            'roadmap.flow.legend.current': 'Đang thực hiện',
            'roadmap.flow.legend.warning': 'Cảnh báo',
            'roadmap.flow.legend.overdue': 'Trễ',
            'roadmap.flow.help': 'Bấm vào từng khối để xem đầu việc và căn cứ pháp lý; sơ đồ này không thể hiện tiến độ dự án'
        },
        en: {
            'roadmap.hero.defaultTitle': 'Investment project legal workflow',
            'roadmap.hero.defaultDescription': 'A standard legal map for an industrial construction investment project, used as a schedule reference in the Project Legal section.',
            'roadmap.stepOverview': '{count} legal work items. Focus: {focus}',
            'roadmap.stepOverview.1': 'Review land, investment procedures and business registration as applicable.',
            'roadmap.stepOverview.2': 'Approve detailed planning or accept the master layout plan as applicable.',
            'roadmap.stepOverview.3': 'Agree and connect electricity, water supply and drainage, transport and telecommunications.',
            'roadmap.stepOverview.4': 'Appraise the EIA, apply for an environmental permit or register the environment as applicable.',
            'roadmap.stepOverview.5': 'Appraise the basic design and feasibility study, then approve the project.',
            'roadmap.stepOverview.6': 'Appraise and approve post-basic-design construction documents and the estimate, where applicable.',
            'roadmap.stepOverview.7': 'Appraise fire-safety design under the applicable authority and conditions.',
            'roadmap.stepOverview.8': 'Issue a construction permit or determine whether the project is exempt.',
            'roadmap.stepOverview.9': 'Monitor construction, acceptance, as-built records and operation.',
            'roadmap.stepOverview.fallback': 'the key legal procedures for this phase',
            'roadmap.appliedCount': '{count} applicable work items',
            'roadmap.moreTasks': '+ {count} more work items; click for details',
            'roadmap.noMatchingTasks': 'No work items match the current filters',
            'roadmap.mindmapSummary': 'Mind map of {count} work items and legal bases by phase.',
            'roadmap.noFilteredData': 'No data matches the current filters.',
            'roadmap.noSpecificTasks': 'No specific work items match the current filters.',
            'roadmap.detailTitle': 'Step {step}: {title}',
            'roadmap.detailSummary': 'Work items and legal bases — {summary} · Reviewed {date}',
            'roadmap.tableCaption': 'Legal work items and legal bases for Step {step}: {title}',
            'roadmap.taskNumberAria': 'Work item {number}',
            'roadmap.workItemFallback': 'work item',
            'roadmap.expandChildAria': 'Expand child work items of {task}',
            'roadmap.collapseChildAria': 'Collapse child work items of {task}',
            'roadmap.collapseChildTitle': 'Collapse/expand child work items',
            'roadmap.unlinkedBasis': 'No separate legal basis linked',
            'roadmap.detailBasisFallback': 'See the detailed work items for legal bases',
            'roadmap.flow.next': 'Not reached',
            'roadmap.flow.step': 'Procedure step',
            'roadmap.flow.done': 'Completed',
            'roadmap.flow.overdue': 'Delayed',
            'roadmap.flow.current': 'In progress',
            'roadmap.flow.viewing': 'Viewing',
            'roadmap.flow.legend.done': 'Done',
            'roadmap.flow.legend.current': 'In progress',
            'roadmap.flow.legend.warning': 'Warning',
            'roadmap.flow.legend.overdue': 'Delayed',
            'roadmap.flow.help': 'Click a block to view its work items and legal bases; this diagram does not show project progress'
        },
        'zh-CN': {
            'roadmap.hero.defaultTitle': '建设投资项目法律流程',
            'roadmap.hero.defaultDescription': '工业建设投资项目的标准法律流程图，用作“项目法律”模块中的进度参考。',
            'roadmap.stepOverview': '共 {count} 项法律工作。重点：{focus}',
            'roadmap.stepOverview.1': '按适用情形审查土地、投资手续和企业登记。',
            'roadmap.stepOverview.2': '按适用情形批准详细规划或总平面规划。',
            'roadmap.stepOverview.3': '协调并接入电力、给排水、交通和通信。',
            'roadmap.stepOverview.4': '按适用情形开展环评、申请环境许可证或进行环境登记。',
            'roadmap.stepOverview.5': '审查基础设计和可行性研究报告，并批准项目。',
            'roadmap.stepOverview.6': '在适用时审查和批准基础设计后的施工设计文件及概算。',
            'roadmap.stepOverview.7': '按主管权限和适用条件审查消防设计。',
            'roadmap.stepOverview.8': '签发建设许可证或确定项目是否免办许可证。',
            'roadmap.stepOverview.9': '跟踪施工、验收、竣工资料和运营。',
            'roadmap.stepOverview.fallback': '本阶段的主要法律程序',
            'roadmap.appliedCount': '{count} 项适用工作',
            'roadmap.moreTasks': '+ 另有 {count} 项工作，点击查看详情',
            'roadmap.noMatchingTasks': '没有符合当前筛选条件的工作项',
            'roadmap.mindmapSummary': '按阶段展示 {count} 项工作及法律依据的思维导图。',
            'roadmap.noFilteredData': '没有符合当前筛选条件的数据。',
            'roadmap.noSpecificTasks': '没有符合当前筛选条件的具体工作项。',
            'roadmap.detailTitle': '步骤 {step}：{title}',
            'roadmap.detailSummary': '工作项和法律依据 — {summary} · 审查日期 {date}',
            'roadmap.tableCaption': '步骤 {step}“{title}”的法律工作项和法律依据',
            'roadmap.taskNumberAria': '工作项 {number}',
            'roadmap.workItemFallback': '工作项',
            'roadmap.expandChildAria': '展开“{task}”的子工作项',
            'roadmap.collapseChildAria': '收起“{task}”的子工作项',
            'roadmap.collapseChildTitle': '收起/展开子工作项',
            'roadmap.unlinkedBasis': '未关联单独的法律依据',
            'roadmap.detailBasisFallback': '请参阅详细工作项中的法律依据',
            'roadmap.flow.next': '尚未到达',
            'roadmap.flow.step': '流程步骤',
            'roadmap.flow.done': '已完成',
            'roadmap.flow.overdue': '延误',
            'roadmap.flow.current': '进行中',
            'roadmap.flow.viewing': '正在查看',
            'roadmap.flow.legend.done': '完成',
            'roadmap.flow.legend.current': '进行中',
            'roadmap.flow.legend.warning': '警告',
            'roadmap.flow.legend.overdue': '延误',
            'roadmap.flow.help': '点击方块可查看工作项和法律依据；此图不显示项目进度'
        }
    });
}(window));
