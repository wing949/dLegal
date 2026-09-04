# Báo cáo audit toàn bộ đầu việc và thành phần hồ sơ

## Tab “Tổng quan dự án (Chi tiết dự án)” – NĐ 217/2026 và NĐ 105/2025

**Ngày:** 04/09/2026
**Phạm vi:** 60 mục trong `project-workflow-catalog.js`, các bước hiển thị/Gantt, requirements, completion và các điểm giao tiếp mà Tab Chi tiết dự án sử dụng.
**Trạng thái:** Chỉ rà soát; **không sửa code, không sửa dữ liệu, không thay đổi Rules/API, không commit**.

## 1. Kết luận ngắn

Danh mục hiện tại là danh sách tài liệu rút gọn, chưa phải ma trận thủ tục có điều kiện. Kết quả audit cho thấy:

- Có **sai nội dung ở bước 4**: tiêu đề là “Môi trường” nhưng ba mục thực tế là hồ sơ CĐT, bản vẽ thiết kế cơ sở và công việc tư vấn.
- **Bước 9** có sáu mục trong catalog nhưng không nằm trong tập bước mặc định của Tab Chi tiết (mặc định chỉ 1–8), nên thi công, nghiệm thu và vận hành không được nối vào progress/Gantt chính.
- Với **GPXD**, mục hiện tại chưa tách đủ các thành phần khoản 1 Điều 57 NĐ217, đồng thời đang trộn hồ sơ đầu vào, kết quả giấy phép và thông báo khởi công.
- Với **PCCC**, danh mục chưa phân biệt thẩm định tích hợp, tự thẩm định, cơ quan Công an thẩm định và trường hợp loại trừ theo NĐ105/Điều 74 NĐ217.
- Có các mục **trùng** giữa nhiều bước và các mục **thừa hoặc chưa đúng vị trí**; một số mục đúng về tên nhưng thiếu điều kiện áp dụng, kết quả hoặc bằng chứng.
- Đối với **công nghiệp FDI**, chưa có mô hình riêng cho giấy tờ/chủ thể quyết định theo hình thức đầu tư, thẩm quyền Ban quản lý KCN và các điều kiện kỹ thuật quyết định PCCC/môi trường.

Đây là kết luận về **độ đầy đủ và truy vết của phần mềm**, không phải kết luận một hồ sơ cụ thể đã hoặc chưa đủ điều kiện pháp lý.

## 2. Căn cứ và phương pháp

### 2.1. Nguồn pháp lý

- [Nghị định 217/2026/NĐ-CP – Cổng Công báo](https://congbao.chinhphu.vn/van-ban/nghi-dinh-so-217-2026-nd-cp-469819.htm), ban hành 19/06/2026, hiệu lực 01/07/2026.
- [Nghị định 105/2025/NĐ-CP – CSDL quốc gia về VBPL](https://vbpl.vn/bocongan/Pages/vbpq-toanvan.aspx?ItemID=177733), hiệu lực 01/07/2025.
- Bản toàn văn dùng để tra cứu điều/khoản chi tiết: [NĐ217/2026 – toàn văn tra cứu](https://thuvienphapluat.vn/van-ban/Xay-dung-Do-thi/Nghi-dinh-217-2026-ND-CP-huong-dan-Luat-Xay-dung-quan-ly-hoat-dong-xay-dung-696494.aspx).

### 2.2. Đường đi dữ liệu được kiểm tra

`project-workflow-catalog.js` → `buildProjectWorkflowItemsSnapshot()` → `getStepDocuments()` → progress/roadmap/Gantt → work-item record/check-in → `getDerivedProjectStepActual()`.

Các điểm code chính:

- Bước mặc định: `assets/js/tracker.js:629, 1012-1055`.
- Snapshot catalog khi tạo dự án: `assets/js/tracker.js:749-775`.
- Danh mục 60 mục: `assets/js/data/project-workflow-catalog.js:3-254`.
- Roadmap chín bước và căn cứ pháp lý chi tiết: `assets/js/data/roadmap-steps.js`.
- Điều kiện sinh workflow: `assets/js/data/project-requirements.js:8-173`.
- Completion/progress: `assets/js/tracker.js:3761-3881, 3914-3946`.
- Actual dùng nguồn tĩnh: `assets/js/tracker.js:3984-4032`.
- Check-in chỉ yêu cầu kết quả cuối cho hai key: `functions/src/work-item-checkins.js:175-179, 284-305`.

### 2.3. Cách phân loại

- **Đúng:** có thể đối chiếu trực tiếp với thành phần/kết quả pháp luật, không khẳng định áp dụng cho mọi dự án.
- **Điều kiện:** chỉ áp dụng khi dự án/công trình, nguồn vốn, nhóm/cấp, địa điểm hoặc kết quả thủ tục đáp ứng điều kiện.
- **Thiếu:** còn thiếu thành phần, nhánh, kết quả, điều kiện hoặc thời hạn cần theo dõi.
- **Thừa:** không phải thành phần hồ sơ của thủ tục đang xét hoặc là dữ liệu nội bộ nên không được coi là bằng chứng pháp lý bắt buộc.
- **Trùng:** cùng một tài liệu đang tạo nhiều mục độc lập thay vì dùng identity/liên kết dùng chung.
- **Sai vị trí:** nội dung có thể cần ở quy trình khác nhưng đang đặt trong bước hiện tại.

### 2.4. Kiểm kê phạm vi thực tế

| Nguồn | Số bước cấp cao | Số node/đầu việc | Vai trò trong Tab Chi tiết |
|---|---:|---:|---|
| `assets/js/data/project-workflow-catalog.js` | 9 key bước | **60 mục** | Nguồn item được dùng để tạo `workflowWorkItems` và hiển thị chi tiết. |
| `assets/js/data/roadmap-steps.js` | 9 bước | **230 node con** (gồm cả cấp con) | Nguồn roadmap pháp lý tham chiếu; không được chuyển đầy đủ thành item của project instance. |
| `functions/src/governance.js` – `defaultRoadmap()` | **8 node mặc định** | Không có work item chi tiết | Fallback server khi chưa có roadmap lưu trên Firestore; thiếu bước 9. |

Vì vậy, con số “60 mục” là **60 item đang được snapshot vào dự án**, không phải toàn bộ 230 node pháp lý trong roadmap. Đây là một khoảng cách coverage cần được xử lý trước khi tuyên bố “đã rà soát đủ toàn bộ đầu việc”.

## 3. Khoản 1 Điều 57 NĐ217 – chuẩn đối chiếu GPXD

Đối với công trình theo tuyến hoặc không theo tuyến, khoản 1 Điều 57 yêu cầu bốn nhóm chính:

| Điểm | Thành phần pháp lý phải có | Ý nghĩa khi lập checklist |
|---|---|---|
| a | Đơn đề nghị cấp GPXD theo Mẫu 01 Phụ lục II | Đầu vào bắt buộc của nhánh “cấp mới”; không dùng cho điều chỉnh/gia hạn/cấp lại. |
| b | Một loại giấy tờ hợp pháp về đất đai theo Điều 55, hoặc văn bản chấp thuận vị trí/phương án tuyến, hoặc quyết định thu hồi đất phù hợp trường hợp | Là nhóm lựa chọn thay thế; không được khóa cứng chỉ “hợp đồng thuê đất”. |
| c | Quyết định phê duyệt dự án; báo cáo kết quả thẩm tra thiết kế nếu có; kết quả thủ tục PCCC nếu có yêu cầu; kết quả thủ tục môi trường nếu có yêu cầu; ý kiến cơ quan văn hóa cấp tỉnh nếu có yêu cầu | Phải tách kết quả bắt buộc/điều kiện/N/A và ghi cơ quan, số, ngày, phiên bản. |
| d | Bộ bản vẽ thiết kế được phê duyệt hoặc đóng dấu, gồm tổng mặt bằng, định vị, kiến trúc, móng, kết cấu chính và đấu nối hạ tầng; công trình theo tuyến có sơ đồ/bình đồ/mặt cắt tuyến tương ứng | Không chỉ kiểm tra “đã upload bản vẽ”; phải kiểm tra đủ loại bản vẽ theo tuyến/không tuyến và chữ ký/dấu. |

**Lưu ý FDI/KCN:** khoản 1 Điều 57 không biến IRC/ERC thành hai thành phần bắt buộc độc lập trong mọi bộ hồ sơ GPXD. Với dự án công nghiệp FDI, IRC/ERC, văn bản chấp thuận chủ trương đầu tư, quyết định giao/thuê đất và quyết định phê duyệt dự án phải được phân loại đúng vai trò theo Điều 35/Điều 55 và pháp luật đầu tư, đất đai; không gộp thành một mục “IRC (Chấp thuận chủ trương đầu tư)”.

## 4. Ma trận kiểm tra toàn bộ 60 mục hiện tại

### Bước 1 – Hồ sơ pháp lý đầu tư

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 1 | `irc` | IRC (ghi chú là “Chấp thuận chủ trương đầu tư”) | NĐ217 Điều 35(2)(a),(b) cần phân biệt văn bản chấp thuận/chủ trương và giấy chứng nhận đăng ký đầu tư; NĐ217 Điều 57(1)(c) cần quyết định phê duyệt dự án khi xin GPXD | **Thiếu và sai tên**: một mục đang gộp hai giấy tờ khác bản chất; đặc biệt rủi ro với FDI. |
| 2 | `erc` | ERC | Là bằng chứng pháp nhân của doanh nghiệp; không phải thành phần độc lập bắt buộc trong mọi bộ hồ sơ GPXD Điều 57(1) | **Điều kiện**: dùng cho nhận diện chủ đầu tư/FDI, không đánh dấu “bắt buộc mọi dự án”. |
| 3 | `land_contract` | Hợp đồng thuê đất | Điều 55 và Điều 57(1)(b) cho nhiều loại giấy tờ đất thay thế | **Đúng có điều kiện nhưng thiếu lựa chọn**: cần danh mục alternative và kiểm tra mục đích sử dụng đất. |

### Bước 2 – Quy hoạch 1/500

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 4 | `submission` | Tờ trình thẩm định/phê duyệt quy hoạch 1/500 | Phụ thuộc pháp luật quy hoạch và tình trạng quy hoạch KCN/địa phương; không phải mọi dự án FDI đều phải lập mới | **Điều kiện**; cần route “đã có quy hoạch được duyệt/không phải lập”. |
| 5 | `drawings_1_500` | Bản vẽ quy hoạch | Là thành phần của hồ sơ quy hoạch khi thủ tục áp dụng | **Điều kiện**; chưa kiểm tra loại quy hoạch, tỷ lệ và phê duyệt. |
| 6 | `explanation_1_500` | Thuyết minh quy hoạch | Là thành phần hồ sơ quy hoạch khi áp dụng | **Điều kiện**; thiếu căn cứ và kết quả phê duyệt. |
| 7 | `consultation_request` | Công văn lấy ý kiến | Có thể phát sinh theo quy trình quy hoạch | **Điều kiện**; không được yêu cầu mặc định khi pháp luật/địa bàn không yêu cầu. |
| 8 | `draft_approval` | Dự thảo quyết định phê duyệt | Dự thảo là tài liệu nội bộ trước kết quả chính thức | **Thừa nếu dùng làm bằng chứng hoàn thành**; không thay thế quyết định đã ký. |
| 9 | `consultant_decision` | Quyết định chỉ định tư vấn | Quan hệ thuê/chỉ định tư vấn, không phải thành phần bắt buộc chung của hồ sơ GPXD Điều 57 | **Điều kiện/thừa** tùy hình thức lựa chọn; cần tách procurement khỏi dossier. |
| 10 | `consultation_report` | Báo cáo tổng hợp ý kiến | Chỉ có khi nhánh lấy ý kiến áp dụng | **Điều kiện**; thiếu mốc lấy ý kiến và kết quả xử lý. |
| 11 | `certificates` | Chứng chỉ hành nghề | Bằng chứng năng lực của người lập hồ sơ; không phải tài liệu bắt buộc độc lập của mọi nhánh | **Điều kiện**; cần gắn với người, phạm vi và hiệu lực chứng chỉ. |
| 12 | `cdt_legal` | IRC, ERC, hợp đồng thuê đất | Lặp hồ sơ bước 1; một phần có thể được tham chiếu | **Trùng**; cần liên kết bản gốc thay vì tạo bản checklist thứ hai. |
| 13 | `gis_database` | Cơ sở dữ liệu GIS | Có thể là dữ liệu kỹ thuật/quy hoạch, không phải thành phần chung của GPXD Điều 57 | **Điều kiện/thừa** nếu đánh dấu bắt buộc mọi dự án. |

### Bước 3 – Đấu nối hạ tầng

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 14 | `infra_submission` | Tờ trình/văn bản xin chấp thuận đấu nối | NĐ217 Điều 35(2)(đ) dùng khi đấu nối là yêu cầu của dự án | **Đúng có điều kiện**; cần chủ thể, cơ quan, văn bản chấp thuận và ngày hiệu lực. |
| 15 | `infra_drawings` | Bản vẽ TMB và đấu nối HTKT | Phù hợp phần đấu nối trong hồ sơ thiết kế và Điều 57(1)(d) khi xin GPXD | **Đúng có điều kiện**; có thể là một phần bộ bản vẽ, không nên tạo bản sao độc lập. |

### Bước 4 – Môi trường

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 16 | `cdt_legal` | Hồ sơ pháp lý CĐT | Không phải đầu việc môi trường | **Sai vị trí và trùng**. |
| 17 | `basic_design_drawings` | Bản vẽ thiết kế cơ sở | Không phải kết quả ĐTM/GPMT/đăng ký môi trường | **Sai vị trí và trùng** với bước 5. |
| 18 | `consultant_tasks` | Công việc khác của tư vấn độc lập | Không xác định được nghĩa vụ/hồ sơ pháp lý cụ thể | **Potential/thừa** nếu dùng để hoàn thành bước môi trường. |

### Bước 5 – BCNCKT và phê duyệt dự án

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 19 | `power_of_attorney` | Giấy ủy quyền | Có thể cần khi người nộp/đại diện không phải chủ thể có thẩm quyền | **Điều kiện**, không phải thành phần chung của mọi dự án. |
| 20 | `geology_report` | Hồ sơ khảo sát địa chất | NĐ217 Điều 35(2)(g) nói hồ sơ khảo sát xây dựng được phê duyệt, không chỉ địa chất | **Thiếu**: phạm vi quá hẹp; cần “khảo sát xây dựng được phê duyệt” và các chuyên ngành liên quan. |
| 21 | `cdt_legal` | IRC, ERC, hợp đồng thuê đất | Đã có ở bước 1; phần FDI cần link tới bản gốc và trạng thái hiệu lực | **Trùng**. |
| 22 | `partners_legal` | Pháp lý tư vấn/khảo sát/thẩm tra | Có thể dùng để chứng minh năng lực, nhưng không phải thành phần Điều 35 bắt buộc cho mọi hồ sơ | **Điều kiện/thừa** nếu coi là required chung. |
| 23 | `feasibility_submission` | Tờ trình thẩm định BCNCKT | Phù hợp Điều 35(2) và Mẫu 01 Phụ lục I; phải phân biệt BCNCKT/BCKTKT và nguồn vốn | **Đúng nhưng thiếu nhánh**. |
| 24 | `basic_design_docs` | Bản vẽ thiết kế cơ sở | Là phần của BCNCKT theo Điều 35(2)(h) | **Đúng nhưng thiếu kiểm tra nội dung**: PCCC, môi trường, đấu nối, ký/dấu và phụ lục tính toán. |
| 25 | `basic_design_explanation` | Thuyết minh thiết kế cơ sở | Là phần của hồ sơ thiết kế cơ sở | **Đúng nhưng thiếu cấu trúc** theo loại dự án/công nghệ. |
| 26 | `feasibility_report` | Thuyết minh BCNCKT | Điều 35 yêu cầu hồ sơ/báo cáo khả thi, không chỉ một file “thuyết minh” không có nội dung bắt buộc | **Thiếu**: cần checklist nội dung theo Điều 26/35 và phân biệt BCKTKT. |
| 27 | `basic_design_review_report` | Báo cáo thẩm tra thiết kế cơ sở | Điều 35(2)(h) và Mẫu 02 áp dụng khi có yêu cầu | **Đúng có điều kiện**; hiện chưa có rule xác định khi nào bắt buộc. |
| 28 | `basic_design_reviewed_drawings` | Bản vẽ đã thẩm tra | Là bằng chứng kèm báo cáo thẩm tra khi thẩm tra áp dụng | **Đúng có điều kiện**, nên liên kết với report/version. |
| 29 | `approval_1_500` | Chấp thuận quy hoạch 1/500 + bản vẽ | Là căn cứ quy hoạch/đấu vào dự án khi áp dụng | **Điều kiện**; trùng bước 2 và không phải mọi FDI KCN đều lập mới. |
| 30 | `technical_infrastructure_connection_agreement` | Văn bản đấu nối | Điều 35(2)(đ) khi có yêu cầu | **Đúng có điều kiện**; trùng bước 3 và cần trạng thái hiệu lực. |
| 31 | `bim_data` | BIM “Cấp II trở lên, nhóm B” | NĐ217 Điều 8 áp dụng công trình mới từ cấp II trở lên, có ngoại lệ; không đồng nhất với điều kiện “nhóm B” | **Sai điều kiện áp dụng**; cần tách bắt buộc/khuyến khích/ngoại lệ. |

### Bước 6 – Thiết kế sau phê duyệt dự án

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 32 | `construction_review_report` | Báo cáo thẩm tra thiết kế sau phê duyệt | NĐ217 Điều 41(4), Mẫu 11 khi công trình thuộc trường hợp phải thẩm tra | **Đúng có điều kiện**. |
| 33 | `post_approval_design_appraisal_notice` | Thông báo kết quả thẩm định | NĐ217 Điều 41(5), Mẫu 12 | **Đúng**, nhưng phải là kết quả sau thẩm định và trước phê duyệt thiết kế. |
| 34 | `construction_reviewed_drawings` | Bản vẽ đã thẩm tra | NĐ217 Điều 41(4), Mẫu 14 khi áp dụng | **Đúng có điều kiện**; cần dấu/version. |
| 35 | `post_approval_design_reviewed_explanation` | Thuyết minh thiết kế đã thẩm tra | Có thể là thành phần thiết kế, nhưng không phải kết quả độc lập được Điều 41 liệt kê cho mọi dự án | **Điều kiện**, không đánh dấu bắt buộc chung. |
| 36 | `project_approval` | Quyết định phê duyệt dự án | NĐ217 Điều 39 thuộc giai đoạn phê duyệt dự án, phải có trước bước thiết kế sau phê duyệt | **Sai vị trí** khi đặt như đầu việc mới của bước 6; nên tham chiếu kết quả bước 5. |
| 37 | `drawing_approval` | Quyết định phê duyệt thiết kế sau phê duyệt | NĐ217 Điều 42, Mẫu 13 | **Đúng**, phải là gate sau kết quả thẩm định và trước thi công/GPXD khi áp dụng. |

### Bước 7 – Thẩm định thiết kế PCCC

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 38 | `fire_request` | Đề nghị thẩm định PCCC, Mẫu PC11 | NĐ105 Điều 9(4)(a) khi thuộc nhánh Công an thẩm định | **Đúng có điều kiện**; không áp dụng cho nhánh tích hợp hoặc chỉ tự thẩm định. |
| 39 | `land_docs` | Giấy tờ đất/chủ trương đầu tư | Có trong hồ sơ PC11 nhưng phải theo alternative và có thể đã có từ project dossier | **Điều kiện và trùng** với bước 1/8. |
| 40 | `fire_design` | Thiết kế kỹ thuật/thi công thể hiện PCCC | NĐ105 Điều 9(2),(4) và Điều 6; phải nêu đủ phạm vi giải pháp | **Đúng có điều kiện**, thiếu kiểm tra sáu nhóm nội dung PCCC và phiên bản bản vẽ. |

### Bước 8 – GPXD/thông báo khởi công

| STT | Key hiện tại | Thành phần đang có | Đối chiếu khoản 1 Điều 57 NĐ217 | Đánh giá |
|---:|---|---|---|---|
| 41 | `permit_request` | Đơn xin cấp GPXD mới, Mẫu 01 | Khớp điểm a cho nhánh cấp mới | **Đúng có điều kiện**; thiếu Mẫu 02 cho điều chỉnh/gia hạn/cấp lại. |
| 42 | `construction_permit_certificate` | GPXD mới/điều chỉnh/gia hạn | Đây là **kết quả** của thủ tục, không phải thành phần hồ sơ đầu vào; các thủ tục có mẫu/hồ sơ khác nhau | **Sai loại và trộn nhánh**. |
| 43 | `cdt_legal` | Hồ sơ CĐT | Không phải một mục độc lập của khoản 1 Điều 57; pháp nhân/đầu tư phải được liên kết đúng thành phần | **Trùng/thừa** nếu yêu cầu như dossier riêng. |
| 44 | `partners_legal` | Pháp lý tư vấn/khảo sát | Không nằm trong bốn nhóm khoản 1 Điều 57 một cách độc lập; có thể là bằng chứng năng lực/thẩm tra khi pháp luật yêu cầu | **Điều kiện/thừa**. |
| 45 | `construction_review_report` | Báo cáo thẩm tra sau phê duyệt | Khớp điểm c “nếu có” | **Đúng có điều kiện nhưng trùng** với bước 6; phải dùng tham chiếu. |
| 46 | `construction_design_reviewed_explanation` | Thuyết minh thiết kế đã thẩm tra | Điểm d yêu cầu bộ bản vẽ; thuyết minh không phải mục độc lập trong mọi hồ sơ Điều 57 | **Điều kiện/thừa** nếu required chung; có thể nằm trong bộ thiết kế. |
| 47 | `construction_reviewed_drawings` | Bản vẽ thiết kế đã thẩm tra | Khớp điểm d nếu là bộ bản vẽ được phê duyệt/đóng dấu và đủ nội dung | **Đúng nhưng thiếu cấu trúc** bản vẽ theo tuyến/không tuyến. |
| 48 | `drawing_approval` | Quyết định phê duyệt thiết kế | Có thể là bằng chứng của bộ bản vẽ; đã có ở bước 6 | **Trùng**; không tạo bản ghi độc lập làm lệch progress. |
| 49 | `approval_1_500` | Quy hoạch 1/500 | Không phải thành phần độc lập ở điểm a–d; có thể là căn cứ trong quyết định/điều kiện cấp phép | **Điều kiện và trùng** bước 2/5. |
| 50 | `permit_technical_infrastructure_connection_agreement` | Văn bản đấu nối | Bản vẽ điểm d phải thể hiện đấu nối; văn bản thỏa thuận chỉ khi pháp luật/điều kiện dự án yêu cầu | **Điều kiện và trùng** bước 3/5. |
| 51 | `geology_report` | Khảo sát địa chất | Không phải một thành phần độc lập bắt buộc của mọi hồ sơ Điều 57; có thể nằm trong hồ sơ thiết kế/thẩm tra | **Điều kiện và trùng** bước 5. |
| 52 | `env_permit` | ĐTM/GPMT/đăng ký môi trường | Khớp điểm c “nếu có yêu cầu” | **Đúng có điều kiện**; phải lưu đúng loại kết quả, cơ quan, ngày và hiệu lực. |
| 53 | `fire_approval` | Thẩm định thiết kế PCCC kèm bản vẽ | Khớp điểm c “nếu có yêu cầu” nhưng phải phân biệt PC12/PC14, PC13 hoặc kết quả tích hợp Điều 6/8/9 | **Đúng có điều kiện nhưng thiếu nhánh kết quả**. |
| 54 | `start_notice` | Thông báo khởi công | Là công việc sau/đồng thời chuẩn bị khởi công, không phải thành phần hồ sơ xin GPXD Điều 57; catalog còn dẫn NĐ207, ngoài hai nghị định đang đối chiếu | **Sai vị trí**; tách khỏi thủ tục GPXD. |

### Bước 9 – Thi công, nghiệm thu, vận hành

| STT | Key hiện tại | Thành phần đang có | Đối chiếu | Đánh giá |
|---:|---|---|---|---|
| 55 | `quality_docs` | Hồ sơ quản lý chất lượng | Phù hợp giai đoạn thi công/nghiệm thu nhưng cần căn cứ pháp luật quản lý chất lượng riêng; không phải một thành phần duy nhất | **Đúng ở cấp khái quát, thiếu cấu trúc**. |
| 56 | `as_built_drawings` | Hồ sơ hoàn công | Là bằng chứng hoàn thành/bàn giao; cần quy định thành phần, người ký và liên kết thiết kế được duyệt | **Đúng nhưng thiếu thành phần**. |
| 57 | `fire_acceptance` | PC18 nghiệm thu PCCC của chủ đầu tư | NĐ105 Điều 8(2)(b) cho nhánh tự tổ chức nghiệm thu; không áp dụng như một kết quả duy nhất cho mọi công trình | **Đúng có điều kiện**; hiện chưa có route PC15/PC17. |
| 58 | `env_acceptance` | Báo cáo vận hành thử nghiệm công trình xử lý chất thải | Chỉ khi dự án/cơ sở thuộc diện GPMT và phải vận hành thử | **Đúng có điều kiện**; cần thời gian, thông số và kết quả quan trắc. |
| 59 | `inspection_report` | Báo cáo kiểm tra nghiệm thu của cơ quan chuyên môn | Cần tách kiểm tra PCCC của Công an theo Điều 10 (PC15/PC17) và kiểm tra nghiệm thu xây dựng theo thẩm quyền khác | **Thiếu và mơ hồ**: tên hiện tại không xác định cơ quan, thủ tục, biểu mẫu. |
| 60 | `handover` | Bàn giao đưa công trình vào vận hành | NĐ217 Điều 4 có giai đoạn bàn giao; hồ sơ thực tế còn biên bản, hoàn công, vận hành/bảo trì, bảo hành | **Đúng ở cấp giai đoạn, thiếu bộ bằng chứng**. |

### Kiểm tra pipeline tạo dự án và điều kiện FDI/KCN

| STT | Vị trí | Hiện trạng quan sát được | Đối chiếu pháp lý/nghiệp vụ | Đánh giá |
|---:|---|---|---|---|
| 61 | Tạo dự án mới | `constructionGroup`, `permitAssessment`, `hasApprovedUpperPlan`, `singleInvestor` bị gán cứng lần lượt là `industrial`, `auto`, `yes`, `yes`; `constructionLevel` không được truyền vào `deriveProjectRequirements()` | Các điều kiện Điều 32/35/50/53/57 NĐ217 và Phụ lục III NĐ105 phụ thuộc loại dự án, nhóm/cấp, địa điểm, quy hoạch và route thẩm định | **High – sai điều kiện áp dụng tiềm ẩn**: dự án FDI nhiều nhà đầu tư, chưa có quy hoạch cấp trên, cấp công trình khác hoặc đã xác nhận miễn GPXD vẫn có thể sinh checklist sai. |
| 62 | Xác định dự án trong KCN | `location` được suy ra chỉ từ việc ô `industrialPark` có chữ (`kcn`/`non-kcn`); người dùng có thể nhập tên mới, còn `industrialZoneId` chỉ là tùy chọn | Thẩm quyền Ban Quản lý KCN theo NĐ217 Điều 32(3), Điều 53(2) chỉ áp dụng khi địa điểm thực sự thuộc phạm vi KCN/KCX/KCNC/KKT được giao | **High – không đủ căn cứ định tuyến**: text tự nhập không chứng minh địa điểm và thẩm quyền. |
| 63 | Roadmap server và catalog | `defaultRoadmap()` chỉ có 8 node; catalog có 60 item; roadmap tĩnh có 230 node nhưng không được flatten/đồng bộ đầy đủ vào project | NĐ217 Điều 4 yêu cầu trình tự từ chuẩn bị, thực hiện đến kết thúc; NĐ105 yêu cầu các route PCCC/kiểm tra tương ứng | **High – drift schema**: cùng tên bước nhưng ba nguồn có số lượng/nội dung khác nhau; sửa một nguồn không đảm bảo project instance đổi theo. |

## 5. Ma trận riêng cho dự án công nghiệp FDI

FDI là một thuộc tính của hình thức đầu tư, **không tự động quyết định** mọi nghĩa vụ PCCC/môi trường/GPXD. Phần mềm cần xác định dự án có thuộc khu công nghiệp, loại công trình, nhóm/cấp, quy mô/công suất, công nghệ, nguồn vốn và tình trạng quy hoạch trước khi sinh đầu việc.

| Nội dung cần kiểm tra | Quy định/logic cần đối chiếu | Hiện trạng trong Tab | Rủi ro |
|---|---|---|---|
| Phân biệt chủ trương đầu tư, IRC, ERC | NĐ217 Điều 35(2)(a),(b) và pháp luật đầu tư | `irc` ghi IRC nhưng chú thích là chấp thuận chủ trương; ERC đứng riêng không có applicability | **High:** sai identity hồ sơ FDI và có thể bỏ sót văn bản chấp thuận dự án. |
| Thẩm định BCNCKT tại KCN | NĐ217 Điều 32(3): Ban quản lý KCN/KCX/KCNC/KKT thẩm định các dự án thuộc phạm vi được giao, trừ ngoại lệ | Không thấy resolver bắt buộc chọn Ban quản lý KCN theo địa điểm và loại dự án | **High:** sai cơ quan/đường nộp hồ sơ. |
| Cấp GPXD tại KCN | NĐ217 Điều 53(2): Ban quản lý KCN/KCX/KCNC/KKT cấp phép trong phạm vi quản lý | Bước 8 chỉ có mục GPXD chung, không có authority field | **High:** không chứng minh đúng thẩm quyền. |
| Quy hoạch KCN | Nhu cầu lập quy hoạch 1/500 phụ thuộc quy hoạch phân khu/chi tiết đã được duyệt | Bước 2 có thể sinh các mục quy hoạch dù KCN đã có quy hoạch | **High:** thừa đầu việc hoặc sai thứ tự. |
| Hồ sơ đất | NĐ217 Điều 55, Điều 57(1)(b) cho nhiều loại giấy tờ thay thế | Chỉ có “hợp đồng thuê đất” và lặp lại nhiều bước | **Medium:** không nhận diện quyết định cho thuê/GCN/văn bản thay thế. |
| PCCC công nghiệp | NĐ105 Điều 6/8/9 phụ thuộc Phụ lục III, công năng/quy mô và phạm vi thẩm quyền, không phụ thuộc riêng FDI | Step 7 luôn có 3 mục; không có Appendix III/authority/exemption resolver | **Critical/High:** áp dụng thừa hoặc bỏ sót route PCCC. |
| Môi trường công nghiệp | ĐTM/GPMT/đăng ký môi trường và vận hành thử phụ thuộc công suất, loại chất thải, công nghệ | Bước 4 sai catalog; Step 8 chỉ có một mục gộp ĐTM/GPMT/ĐKMT | **Critical/High:** không thể xác định nghĩa vụ môi trường. |
| Công nghệ/BIM | NĐ217 Điều 8 yêu cầu BIM theo cấp công trình và ngoại lệ; Điều 31 yêu cầu xem xét công nghệ trong trường hợp liên quan | `bim_data` ghi “cấp II trở lên, nhóm B” và không có ngoại lệ | **High:** sinh sai đầu việc cho dự án FDI công nghiệp. |
| Chuỗi thay đổi thiết kế/GPXD | NĐ217 Điều 40–43, 63 yêu cầu đánh giá phạm vi thay đổi và phê duyệt trước thi công | Bước 6/8 có tài liệu lặp, chưa có change trigger | **High:** không kiểm soát điều chỉnh thiết kế, PCCC, môi trường và giấy phép. |
| Dữ liệu đầu vào để suy luận | Nhóm/cấp, diện tích, địa điểm KCN thật, quy hoạch cấp trên, loại công trình, route GPXD/PCCC | Khi tạo dự án, nhiều giá trị bị gán cứng; cấp công trình không đi vào resolver; KCN dựa vào text | **High:** cùng một checklist được áp cho các dự án FDI có điều kiện pháp lý khác nhau. |

## 6. Các nhóm thiếu, thừa, trùng và sai vị trí

### 6.1. Thiếu trọng yếu

1. GPXD khoản 1 Điều 57: quyết định phê duyệt dự án, lựa chọn giấy tờ đất theo Điều 55, ý kiến văn hóa khi cần, bộ bản vẽ đầy đủ theo tuyến/không tuyến.
2. Điều 36–37: ngày hồ sơ hợp lệ, thông báo bổ sung, thời hạn và gia hạn.
3. Điều 38–39: nội dung đánh giá và các trường bắt buộc của quyết định phê duyệt.
4. Điều 41–43: cổng trước chọn nhà thầu, Mẫu 11/12/13/14, kiểm soát điều chỉnh.
5. NĐ105 Điều 6/8/9: route tích hợp/tự thẩm định/Công an, PC11/12/13/14, ngoại lệ và phạm vi điều chỉnh.
6. NĐ105 Điều 10: PC15/PC17 và thời hạn kiểm tra khi nhánh này áp dụng.
7. NĐ105 Điều 13–14: tự kiểm tra và kiểm tra định kỳ/đột xuất sau vận hành.

### 6.2. Thừa hoặc cần tách khỏi dossier

- Dự thảo quyết định, thông báo khởi công và “công việc tư vấn độc lập” không nên được coi là thành phần bắt buộc của hồ sơ đang xét.
- `construction_permit_certificate` là kết quả, không phải tài liệu đầu vào.
- ERC/IRC/đối tác tư vấn có thể là dữ liệu nhận diện/năng lực, nhưng không được đánh dấu required chung cho mọi thủ tục.

### 6.3. Trùng cần canonical link

Các key bị lặp giữa bước: `cdt_legal` (2, 4, 5, 8), `geology_report` (5, 8), `partners_legal` (5, 8), `approval_1_500` (5, 8), `construction_review_report` (6, 8), `construction_reviewed_drawings` (6, 8), `drawing_approval` (6, 8). Nếu tạo instance độc lập, một tài liệu có thể hoàn thành ở bước này nhưng vẫn thiếu ở bước khác.

## 6.4. Hiệu chỉnh các nhận định dễ nhầm

1. **Không được coi IRC là “chấp thuận chủ trương đầu tư”.** Đây là hai loại văn bản khác nhau; việc có cần chấp thuận chủ trương hay không phải suy ra từ pháp luật đầu tư và dữ kiện dự án, không phải mặc định do FDI.
2. **Không được coi hợp đồng thuê đất là loại giấy tờ duy nhất.** NĐ217 Điều 55 và Điều 57(1)(b) cho phép nhiều loại giấy tờ đất hoặc văn bản thay thế phù hợp trường hợp; không có căn cứ để biến biên bản bàn giao mốc giới thành thành phần bắt buộc chung trong mọi bộ hồ sơ GPXD.
3. **Không được coi mọi dự án công nghiệp FDI phải qua cùng một route PCCC.** NĐ105 Điều 6, 8, 9 và Điều 74 NĐ217 phân nhánh theo Phụ lục III, thẩm quyền, tự thẩm định, tích hợp và ngoại lệ.
4. **Không được coi PC17 là kết quả bắt buộc cho mọi dự án.** PC18 là văn bản nghiệm thu của chủ đầu tư; PC15/PC17 chỉ phát sinh theo nhánh kiểm tra của cơ quan Công an và phạm vi áp dụng tương ứng.
5. **Không được coi 230 node roadmap đã được đưa vào project.** Instance hiện tại chỉ nhận tối đa 60 item catalog và tập bước mặc định 1–8.

## 7. Chuỗi tái hiện audit

1. **Mở/tạo dự án:** snapshot 1–8 được tạo từ catalog; step 4 nhận ba mục không phải môi trường, step 9 không được đưa vào mặc định.
2. **Mở bước:** title lấy từ roadmap, items lấy từ catalog/snapshot; đây là điểm tạo mismatch.
3. **Upload/check-in:** đa số item không có `completionRequirement`; backend có thể chuyển `completed` mà không có kết quả cuối.
4. **Xem progress/Gantt:** progress dùng `getStepDocuments()`, trong khi actual dùng `STEP_DOCUMENTS[stepId]` tĩnh; dự án có snapshot tùy chỉnh có thể cho hai kết quả khác nhau.
5. **Xin GPXD:** danh mục không tách bốn nhóm Điều 57(1), trộn kết quả giấy phép và thông báo khởi công.
6. **Nghiệm thu/vận hành:** không có route đầy đủ PC15/PC17, tự kiểm tra Điều 13–14 trong pipeline mặc định.

## 8. Kết luận và thứ tự xử lý đề xuất

**P0 – trước khi dùng Tab làm checklist pháp lý:**

1. Chọn canonical model cho từng *procedure* và *dossier component*; sửa mismatch bước 4, drift 8/9 bước và quyết định đưa bước 9 vào detail hay liên kết bắt buộc.
2. Xây applicability resolver cho FDI/KCN, GPXD Điều 57 và PCCC NĐ105; không sinh item chỉ dựa vào “FDI”, text KCN hoặc giá trị mặc định.
3. Tách `input`, `conditional input`, `authority result`, `output` và `post-completion evidence`; loại `start_notice` khỏi hồ sơ GPXD.

**P1 – đầy đủ thành phần và điều kiện:**

1. Lập ma trận Điều 35–43 và Điều 50, 53–57, 63, 67 cho dự án xây dựng.
2. Lập ma trận NĐ105 Điều 6, 8, 9, 10, 13, 14 với PC11/12/13/14/15/17/18.
3. Thêm các trường authority, project group/class, route, legal basis, effective date, document number, version, N/A reason và SLA.

**P2 – kiểm thử:**

1. Tạo fixture FDI trong KCN đã có quy hoạch; FDI ngoài KCN; công trình cấp II/III; PCCC Phụ lục III và ngoại lệ; có/không GPMT; cấp mới/điều chỉnh/gia hạn GPXD.
2. Kiểm thử “đúng/thiếu/thừa/trùng” trên từng thành phần, không chỉ kiểm tra progress 100%.
3. Kiểm tra lại sau khi owner đổi template: dữ liệu dự án hiện hữu không bị ghi đè và revision/identity không tách đôi.

## 9. Giới hạn và xác nhận

- Audit này đã bao phủ toàn bộ 60 item trong catalog hiện tại và cross-check lại đường đi tới progress, Gantt, check-in và actual.
- `node scripts/test-project-overview-workflow.js` đã đạt, nhưng đây là test contract/projection/UI; **không** phải test đầy đủ thành phần hồ sơ theo NĐ217/NĐ105.
- Manifest pháp lý nội bộ ghi nhận lần rà soát 16/07/2026; mọi quyết định áp dụng cho hồ sơ Production phải kiểm tra lại toàn văn, phụ lục, văn bản sửa đổi và hướng dẫn cơ quan có thẩm quyền.

**Truth:** phần mềm hiện theo dõi tài liệu/tiến độ tổng quát, chưa đủ điều kiện tuyên bố “đúng và đủ hồ sơ pháp lý” cho toàn bộ dự án, đặc biệt dự án công nghiệp FDI.
**Actionable:** xử lý P0 về nguồn canonical, applicability và GPXD Điều 57 trước khi bổ sung UI hoặc bật các rule bắt buộc.
**Next Gap:** cần đối chiếu tiếp với Luật Đầu tư, Luật Đất đai, Luật Bảo vệ môi trường, pháp luật quy hoạch và quy định KCN cụ thể của địa phương để chốt checklist FDI theo từng dự án.

Đây là báo cáo audit kỹ thuật/pháp chế nội bộ, không thay thế ý kiến tư vấn pháp lý hoặc quyết định của cơ quan có thẩm quyền.
