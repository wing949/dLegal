# DLegal — Ghi chú bàn giao giữa các session

- Cập nhật: 09/10/2026
- Repo: `github.com/wing949/dLegal`
- Production: `https://legal.dacvn.top/app` (Domain truy cập mới: `https://legal.dinco.app/`)
- **Cân bằng chiều cao Thẻ Cam bằng Thẻ Xanh trong Flowchart (09/10/2026)** (`flowchart.html`):
  - Tinh chỉnh nội dung 3 ngôn ngữ (Việt - Anh - Trung) của thẻ Cam (Lưu ý quy định mới về ERC trước IRC) và điều chỉnh chiều cao `<foreignObject>` từ `268px` xuống đúng `250px` (đồng bộ hoàn hảo với thẻ Xanh Bước 1 tại `y=408..658`, `height=250px`).
  - ScrollHeight và OffsetHeight của cả 2 thẻ đạt đúng `248px` và `250px`, mép đáy thẳng tắp, không bị tràn viền hay xuất hiện thanh cuộn.
  - Căn giữa đường mũi tên đứt đoạn kết nối giữa 2 thẻ tại `y=533` (tâm đối xứng chuẩn của chiều cao 250px).
  - Đã kiểm thử live DOM Playwright và chụp ảnh màn hình xác thực trên giao diện Sáng, Tối (Dark mode) và Mobile.
- **Bổ sung Nghị định 347/2026/NĐ-CP vào Thư viện văn bản & AI Knowledge (09/10/2026)** (`assets/js/data/legal-docs.js`, `api/legal-document-catalog.js`, `scripts/test-legal-document-catalog.js`, `flowchart.html`, `docs/so_do_khoi_quy_trinh_dau_tu.md`, `Tai_lieu_phap_ly_du_an/05_PCCC/`):
  - Bổ sung Nghị định số 347/2026/NĐ-CP ngày 08/09/2026 (hiệu lực 15/09/2026) vào Thư viện văn bản (STT 68, lĩnh vực PCCC) sửa đổi bổ sung NĐ 105/2025/NĐ-CP (PCCC), NĐ 106/2025/NĐ-CP (Xử phạt PCCC), NĐ 169/2025/NĐ-CP (Dữ liệu), NĐ 282/2025/NĐ-CP (Xử phạt ANTT).
  - Tải và đồng bộ đầy đủ tệp văn bản gốc `347_2026_ND-CP_724038.docx` và bản PDF `347_2026_ND-CP_724038.pdf` vào thư mục `Tai_lieu_phap_ly_du_an/05_PCCC/`.
  - Đồng bộ RAG/AI Knowledge index (`ai-knowledge-index.json`), trích xuất 40 chunks ngữ nghĩa sạch phục vụ tư vấn pháp lý AI.
  - Cập nhật liên kết pháp lý PCCC trên `flowchart.html` (Khung pháp lý, Bước 6 Thẩm định thiết kế PCCC, Bước 10 Nghiệm thu PCCC theo Mẫu PC18 và khai báo CSDL PCCC theo NĐ 347) và tài liệu quy trình `docs/so_do_khoi_quy_trinh_dau_tu.md`.
  - Kiểm thử `npm run test:document-catalog`, `npm run test:knowledge`, `npm run test:ui-design` đều đạt 100%.
- **Cập nhật ghi chú quy định mới từ 01/03/2026 cho phép lấy ERC trước IRC trong Flowchart (09/10/2026)** (`flowchart.html`, `docs/so_do_khoi_quy_trinh_dau_tu.md`):
  - Bổ sung ghi chú quy định mới theo Luật Đầu tư số 143/2025/QH15 (hiệu lực từ 01/03/2026): Nhà đầu tư nước ngoài (FDI) được phép đăng ký thành lập doanh nghiệp (lấy Giấy chứng nhận đăng ký doanh nghiệp - ERC) trước, sau đó mới thực hiện thủ tục xin cấp Giấy chứng nhận đăng ký đầu tư (IRC) trong thời hạn quy định (trong vòng 12 tháng nếu dự án thuộc diện phải có IRC).
  - Trình bày trực quan đa ngữ (Việt - Anh - Trung) bằng khối Callout thẻ Amber chuyên dụng (`y=408..676, h=268`) nằm cạnh Bước 1 và có mũi tên đứt đoạn kết nối trực tiếp vào Bước 1; tinh chỉnh thẻ Bước 1 với nhãn ghi chú nội tuyến gọn gàng, tránh tràn viền ở cả giao diện Sáng và Tối (Dark mode).
  - Đồng bộ chi tiết quy định và căn cứ pháp lý vào Tab Căn cứ pháp lý (`tabLegal`), Tab Từ điển viết tắt (`tabAbbr`) của thanh bên (Sidebar Drawer) và tài liệu đối chiếu `docs/so_do_khoi_quy_trinh_dau_tu.md`.
- **Kế thừa ngày hoàn thành thực tế cho đầu việc liên kết (18/09/2026)** (`functions/src/work-item-links.js`, `assets/js/tracker.js`, `scripts/test-project-overview-workflow.js`, `functions/test/work-item-links.test.js`):
  - Khi Bước 1/Bước 6 hoàn thành, đầu việc liên kết kế thừa ngày hoàn thành thực tế mới nhất của các đầu việc nguồn; không còn lấy thời điểm đồng bộ làm ngày hoàn thành khiến deadline cũ bị báo “Xong trễ”.
  - Backend ghi ngày thực tế và thời điểm hoàn thành kế thừa vào bản ghi liên kết trong cùng transaction; fingerprint nguồn bao gồm ngày thực tế để tự sửa các bản ghi liên kết cũ khi có lần đồng bộ kế tiếp.
  - Projection phía client cũng lấy ngày thực tế từ nguồn để dữ liệu cũ hiển thị đúng ngay trước khi backend reconcile; ngày thực tế của bước trong Gantt ưu tiên `actualCompletionDate` rồi mới fallback về timestamp audit.
  - Cache-buster `tracker.js?v=20260918-01`; regression liên kết, Check-in, phân công và workflow overview đều đạt.
- **Deadline đầu việc liên kết kế thừa lịch thủ tục nguồn (17/09/2026)** (`assets/js/tracker-linked-deadline.js`, `assets/js/tracker.js`, `scripts/test-project-overview-workflow.js`):
  - Các đầu việc tự động liên kết từ thủ tục trước hiển thị deadline, trạng thái sớm/trễ và lịch sử đối chiếu theo ngày kết thúc của thủ tục nguồn; thay đổi lịch nguồn được phản ánh động mà không dùng deadline riêng của bước đích.
  - Lịch liên kết vẫn ở chế độ chỉ đọc trên giao diện, giữ nguyên metadata phân công/trạng thái kế thừa và không làm thay đổi các đầu việc thông thường.
- **Sửa lỗi Lưu lịch với đầu việc liên kết (18/09/2026)** (`assets/js/tracker-linked-deadline.js`, `app.html`, `scripts/test-project-overview-workflow.js`):
  - Resolver deadline liên kết trước đây trả về alias client-only `inherit`, khiến toàn bộ payload Lưu lịch bị backend từ chối với lỗi “Kiểu deadline đầu việc không hợp lệ”.
  - Chuẩn hóa về wire value `follow_procedure` mà RPC lịch chấp nhận; đầu việc liên kết tiếp tục kế thừa lịch thủ tục nguồn và không cần cho phép deadline riêng.
  - Bổ sung regression kiểm tra cả resolver và payload lưu lịch; bump cache-buster module để Production nhận mã sửa.
- **Bổ sung danh mục đầu việc Thẩm định thiết kế hệ thống PCCC (22/09/2026)** (`assets/js/data/project-workflow-catalog.js`, `assets/js/data/project-requirements.js`, `assets/js/tracker.js`, `functions/src/work-item-catalog.js`, `assets/js/i18n-roadmap-catalog.js`, `scripts/test-project-workflow-adjustments.js`, `scripts/test-project-overview-workflow.js`, `scripts/test-project-work-item-migration.js`):
  - Bước 7 có 6 đầu việc: giữ văn bản đề nghị, đầu việc pháp lý CĐT liên kết từ Bước 1, bổ sung hồ sơ/kết quả Thẩm định BCNCKT (nếu có), dự toán tổng mức đầu tư, đổi tên thành hồ sơ thiết kế + thuyết minh bản vẽ thi công và thêm nhóm giấy tờ pháp lý PCCC liên quan khác.
  - Đồng bộ mã catalog frontend/backend để phân công, check-in, migration và đồng bộ liên kết chấp nhận đúng 58 đầu việc.
  - Snapshot cũ đúng bộ 3 đầu việc PCCC trước đây được nâng cấp không phá tùy chỉnh: bổ sung 3 mục mới và chuẩn hóa nhãn `fire_design`; snapshot khác không bị ghi đè.
  - Bump cache-buster catalog, requirements, roadmap i18n và Tracker lên `20260922-01`.
- **Chuẩn hóa nhãn hồ sơ pháp lý PCCC liên quan (22/09/2026)** (`assets/js/data/project-workflow-catalog.js`, `assets/js/data/project-requirements.js`, `assets/js/tracker.js`, `assets/js/i18n-roadmap-catalog.js`, `app.html`):
  - Đổi nhãn thành “Các văn bản pháp lý liên quan khác (bao gồm hồ sơ thẩm duyệt/ thẩm định/nghiệm thu PCCC của các giai đoạn trước, nếu có).” theo cách diễn đạt nghiệp vụ mới.
  - Giữ nguyên key `fire_related_legal_docs` để dữ liệu và snapshot cũ không bị thay đổi cấu trúc; bổ sung chuẩn hóa nhãn khi đọc snapshot cũ.
  - Bump cache-buster các module liên quan lên `20260922-02`.
- **Chỉ hiển thị kết quả cuối cùng của thủ tục (17/09/2026)** (`assets/js/project-result-linking.js`, `assets/js/tracker.js`, `scripts/test-project-overview-workflow.js`):
  - Tab Kết quả thủ tục lọc các hồ sơ trung gian khi thủ tục có đầu việc yêu cầu `final_result`; Quy hoạch chỉ còn kết quả của Tờ trình thay vì liệt kê bản vẽ, báo cáo và công văn hỗ trợ.
  - Nhãn kết quả của Tờ trình Quy hoạch được hiển thị là “Văn bản chấp thuận”, vẫn giữ liên kết/file và thao tác mở đầu việc nguồn.
- **Lưu bộ đệm Client Stale-While-Revalidate hiển thị ngay tiến trình Dashboard 0ms và loại bỏ hoàn toàn hiện tượng chờ 2–3s (17/09/2026)** (`assets/js/tracker-work-item-cache.js`, `assets/js/firebase-work-item-portfolio-subscription.js`, `assets/js/core.js`, `assets/js/tracker.js`, `app.html`, `scripts/test-tracker-work-item-cache.js`, `scripts/test-project-overview-workflow.js`):
  - Khắc phục triệt để độ trễ mạng vật lý 2–3s của Cloud Firestore: mở rộng module `tracker-work-item-cache.js` lưu trữ và khôi phục đồng thời cả danh sách dự án (`dlegal_projects_cache_v1`) và bản ghi đầu việc (`dlegal_portfolio_work_items_cache_v1`).
  - Đưa `tracker-work-item-cache.js` lên đầu trước `firebase-work-item-portfolio-subscription.js` và `core.js`; khởi tạo `projects` ngay tại dòng đầu của `core.js` và gọi render ngay khi script `tracker.js` vừa nạp (0ms).
  - Khắc phục 2 lỗi race condition gây sụt % về 0% sau 2–3s:
    1. Bộ lắng nghe sự kiện `dlegal:project-access` trong `tracker.js` trước đây xoá cache khi `!access.canRead` khiến cache bị xoá sạch ngay lúc bắt đầu kiểm tra đăng nhập (`phase: checking-auth` / `loading`). Đã sửa để chỉ xoá cache khi phiên thực sự bị thu hồi hoặc từ chối (`signed-out`, `forbidden`).
    2. Module `firebase-work-item-portfolio-subscription.js` phát sự kiện `emit([])` rỗng trước khi snapshot Firestore đầu tiên trả về và xoá đè các dự án chưa kịp tải xong; đã seed subscription từ cache và bảo toàn dữ liệu của các dự án đang chờ snapshot trong `tracker.js`.
  - Kết quả Playwright live test trên trình duyệt thực tế: Bảng dự án và % tiến độ (ví dụ 33%) xuất hiện ngay lập tức ở frame đầu tiên (0ms) và duy trì liên tục, hoàn toàn không bị trễ hay chớp về 0%.
  - Bump cache-buster `tracker-work-item-cache.js?v=20260917-02`, `firebase-work-item-portfolio-subscription.js?v=20260917-02`, `core.js?v=20260917-02`, `tracker.js?v=20260917-06`.
- **Hiển thị ngày hoàn thành thực tế và trạng thái tiến độ trong lịch sử Check-in (17/09/2026)** (`assets/js/project-work-item-revision-history.js`, `assets/js/tracker.js`, `assets/css/90-project-workflow.css`, `functions/src/work-item-checkins.js`, `scripts/test-project-work-item-revision-history.js`, `scripts/test-project-overview-workflow.js`, `functions/test/work-item-checkins.test.js`, `app.html`):
  - Mỗi revision Check-in có ngày hoàn thành thực tế dạng `dd/MM/yyyy`, deadline đối chiếu và nhãn `Xong sớm`, `Xong trễ` hoặc `Xong đúng hạn`; revision cũ chưa có ngày vẫn hiển thị rõ `Chưa ghi nhận` và `Chưa đủ dữ liệu đối chiếu`, không suy đoán từ thời điểm tạo revision.
  - Deadline tại thời điểm Check-in được snapshot vào revision để việc điều chỉnh lịch sau đó không làm thay đổi kết quả so sánh lịch sử; Check-in nhanh cũng ghi nhận ngày hiện tại.
  - Tách renderer thuần `project-work-item-revision-history.js`, dùng lại bộ định dạng ngày và cách tính ngày làm việc hiện có của Tracker; style mới thuộc `90-project-workflow.css`, không thay đổi bố cục Mobile riêng.
  - Bổ sung regression cho helper, renderer, luồng Tracker và backend snapshot deadline; revision legacy hiển thị trạng thái thiếu dữ liệu minh bạch; bump cache-buster `project-work-item-revision-history.js?v=20260917-02`, `90-project-workflow.css?v=20260917-01`, `tracker.js?v=20260917-04`.
- **Hiển thị tiến độ Dashboard ngay khi tải trang, không chờ truy vấn collectionGroup (17/09/2026)** (`assets/js/tracker.js`, `app.html`, `scripts/test-dashboard-work-item-forwarding.js`, `package.json`):
  - Luồng Dashboard truyền tiếp danh sách `projectIds` đã có từ project index vào bộ điều phối subscription, thay vì làm rơi tham số rồi rơi về truy vấn `collectionGroup` toàn cục có thể chậm 5–7 giây.
  - Listener từng dự án được mở song song ngay sau khi danh sách dự án sẵn sàng; đường fallback vẫn giữ nguyên khi không có danh sách ID hợp lệ.
  - Thêm regression bảo đảm `subscribeAllProjectWorkItems` nhận đúng các ID dự án và bump cache-buster `tracker.js?v=20260917-03`.
- **Đổi nhãn embed Tờ trình thành Kết quả sau khi xác nhận kết quả cuối cùng (17/09/2026)** (`assets/js/project-result-linking.js`, `assets/js/tracker.js`, `scripts/test-project-overview-workflow.js`, `app.html`):
  - Khi đầu việc nghiệp vụ yêu cầu `final_result` (như Tờ trình quy hoạch) đã lưu hồ sơ Kết quả thành công, embed trong Tab Kết quả thủ tục hiển thị `CP lần đầu · Kết quả` thay vì lặp lại tên Tờ trình nguồn.
  - Embed sinh tạm từ revision Check-in chưa phải hồ sơ Kết quả riêng nên vẫn giữ tên đầu việc; các đầu việc thông thường vẫn giữ nhãn riêng để phân biệt nhiều kết quả trong cùng thủ tục.
  - Logic nhãn dùng module liên kết kết quả với cờ yêu cầu nghiệp vụ, không suy đoán từ nội dung tiêu đề; bump cache-buster `project-result-linking.js?v=20260917-02`, `tracker.js?v=20260917-02`.
  - Regression bao phủ kết quả cuối cùng của Tờ trình và bảo đảm embed Check-in chưa ghi Kết quả không đổi nhãn.
- **Rút ngắn thời gian hydrate tiến độ Dashboard sau reload (17/09/2026)** (`assets/js/firebase-work-item-portfolio-subscription.js`, `assets/js/tracker-dashboard-work-item-hydration.js`, `assets/js/firebase-sync.js`, `assets/js/core.js`, `app.html`):
  - Dashboard truyền danh sách dự án đã có sẵn từ project index để mở listener đầu việc theo từng dự án song song ngay lập tức; không chờ đọc lại state doc rồi mới fan-out.
  - Module portfolio duy trì map listener theo project, gộp snapshot realtime và reconcile khi danh sách dự án thay đổi qua sự kiện `dlegal:projects-updated`; dự án lưu trữ không được mở listener.
  - Cache-buster mới `firebase-work-item-portfolio-subscription.js?v=20260917-01`, `firebase-sync.js?v=20260917-01`, `core.js?v=20260917-01`; các module cũ vẫn giữ fallback tương thích nếu không có danh sách project IDs.
- **Khắc phục lỗi Lưu lịch khi còn thủ tục thiếu ngày (17/09/2026)** (`functions/src/projects.js`, `functions/test/projects.test.js`):
  - `scheduleSnapshotFromProject` chỉ đưa một thủ tục vào Kế hoạch gốc/Revision khi có đủ ngày bắt đầu, ngày kết thúc và thời lượng; các bước chưa lập lịch được bỏ qua an toàn để hỗ trợ lưu từng bước.
  - Dữ liệu lịch cũ dạng ISO có phần thời gian (`yyyy-MM-ddTHH:mm:ss...`) được chuẩn hóa về ngày ISO trước khi tạo snapshot; ngày hiển thị `dd/MM/yyyy` tiếp tục được hỗ trợ.
  - Khi dữ liệu ngày thực sự sai, thông báo nêu rõ tên thủ tục bị lỗi thay vì dùng nhãn chung; bổ sung regression cho lịch từng bước thiếu ngày và dữ liệu ISO có thời gian.
- **Hydrate tiến độ thực tế trên Dashboard ngay sau reload (17/09/2026)** (`assets/js/tracker-dashboard-work-item-hydration.js`, `assets/js/tracker.js`, `app.html`, `scripts/test-dashboard-work-item-hydration.js`, `scripts/test-project-overview-workflow.js`):
  - Dashboard Tổng quan không còn dừng listener đầu việc khi ở scope `portfolio`; module điều phối mới đăng ký `subscribeAllProjectWorkItems` để nạp work item của toàn bộ dự án ngay khi tải lại trang.
  - Khi snapshot Firestore trả về, luồng `refreshProjectWorkflowView()` hiện có dựng lại ma trận tiến độ, KPI và danh sách bước, nên các phần trăm phản ánh dữ liệu thực tế mà không cần mở Chi tiết rồi quay lại hoặc reload thủ công.
  - Trang Chi tiết vẫn chỉ theo dõi dự án đang mở; scope **Công việc của tôi** vẫn truyền `assigneeUid` và lọc trên portfolio. Khi không còn dự án hợp lệ, listener cũ được dừng an toàn.
  - Bổ sung regression test cho ba scope và trường hợp rỗng; bump cache-buster `tracker-dashboard-work-item-hydration.js?v=20260917-01`, `tracker.js?v=20260917-01`.
- **Liên kết Kết quả thủ tục từ revision Check-in (16/09/2026)** (`assets/js/project-result-linking.js`, `assets/js/firebase-sync.js`, `assets/js/tracker.js`, `assets/js/i18n-project-workflow-catalog.js`, `scripts/test-firebase-project-sync.js`, `app.html`):
  - Tab **Kết quả thủ tục** vẫn ưu tiên hồ sơ `final_result`; nếu đầu việc đã `completed` nhưng chưa có hồ sơ Kết quả riêng, hệ thống lấy revision Check-in gần nhất có tệp hoặc Link SharePoint để hiển thị liên kết kết quả.
  - Projection này chỉ đọc và không tạo bản ghi giả trong Firestore; tệp tải bằng đúng `recordType: revision`, Link SharePoint mở trực tiếp, và nút **Mở đầu việc** đưa tới đúng revision Check-in trong drawer.
  - Các kết quả của nhiều đầu việc trong cùng một thủ tục được hiển thị thành từng liên kết riêng và đếm đúng số kết quả; các revision cũ trùng cùng một đầu việc chỉ giữ bản mới nhất để tránh lặp lịch sử.
  - Các liên kết kết quả được dàn theo lưới nhiều cột trên Desktop; khi vùng hiển thị hẹp sẽ tự xếp dọc với khoảng cách theo token giao diện.
  - Callback tải kết quả luôn tìm lại panel đang kết nối sau khi chi tiết dự án hydrate/rerender, tránh giữ spinner cũ dù dữ liệu đã sẵn sàng.
  - Các thẻ kết quả trong cùng hàng dùng chung chiều cao theo thẻ dài nhất; khi xếp dọc vẫn giữ khoảng cách theo token giao diện.
  - Các ô trong bảng kết quả căn giữa theo chiều dọc để tiêu đề thủ tục và các thẻ kết quả cùng nằm giữa hàng.
  - Cache-buster: `project-result-linking.js?v=20260916-03`, `firebase-sync.js?v=20260916-03`, `tracker.js?v=20260916-12`, `10-tracker.css?v=20260916-09`, `i18n-project-workflow-catalog.js?v=20260916-03`.
- **Đồng nhất style ô người phụ trách của đầu việc liên kết (16/09/2026)** (`assets/js/tracker.js`, `assets/css/90-project-workflow.css`, `scripts/test-project-overview-workflow.js`, `app.html`):
  - Đầu việc liên kết vẫn giữ nhận diện bằng class/tooltip và nhãn liên kết ở các cột liên quan, nhưng ô người phụ trách dùng chung chế độ `avatar-only` với đầu việc thường.
  - Bỏ nhãn tên dạng pill trong ô người phụ trách để không còn nền/viền và cách căn khác biệt; tên người kế thừa vẫn có trong tooltip để tra cứu.
  - Bump cache-buster `90-project-workflow.css?v=20260916-05`, `tracker.js?v=20260916-08`; không thay đổi dữ liệu, phân công hay logic đồng bộ.
- **Thu gọn lý do mẫu mở lại và tự đóng popup sau Check-in (16/09/2026)** (`assets/js/tracker.js`, `assets/css/90-project-workflow.css`, `assets/js/i18n-project-workflow-catalog.js`, `app.html`):
  - Popup “Mở lại đầu việc” dùng đúng 4 mẫu lý do nghiệp vụ chung, tái sử dụng nhóm câu mẫu Check-in; loại bỏ các diễn đạt gắn với IRC, chủ đầu tư hoặc trường hợp cụ thể.
  - Các nút mẫu dùng bố cục lưới 4 cột trên Desktop, cuộn ngang có chủ đích trên Mobile và giới hạn nội dung tối đa 2 dòng để giữ popup gọn như form Revision hiện hành.
  - Check-in tiêu chuẩn và Check-in nhanh đều cập nhật bản ghi local, tự đóng drawer sau khi backend xác nhận thành công và gọi refresh đúng project một lần; lỗi vẫn giữ popup mở để người dùng xử lý.
  - Bump cache-buster `90-project-workflow.css?v=20260916-02`, `i18n-project-workflow-catalog.js?v=20260916-02`, `tracker.js?v=20260916-04`.
- **Tối ưu lưu phân công hàng loạt và đồng bộ đầu việc liên kết (16/09/2026)** (`assets/js/tracker.js`, `assets/js/firebase-sync.js`, `api/auth-rpc.js`, `functions/src/work-item-assignments.js`, `functions/src/work-item-checkins.js`, `functions/src/work-item-links.js`, `functions/src/work-item-catalog.js`):
  - Hộp thoại phân công dùng RPC `assignWorkItems` nhận tối đa 80 đầu việc mỗi transaction, xác thực thành viên một lần theo UID/vai trò và ghi toàn bộ đầu việc, event, projection Schema v2 trong một transaction; giới hạn này chừa ngân sách cho đồng bộ liên kết trong mức 500 write của Firestore. RPC đơn lẻ vẫn được giữ làm fallback tương thích.
  - UI không còn gọi tuần tự từng đầu việc khi bulk RPC sẵn sàng, chỉ refresh một lần sau khi transaction commit; nút Lưu và hộp thoại công bố trạng thái `Đang lưu…`/`aria-busy` và chỉ báo thành công sau khi backend trả đủ revision.
  - `syncLinkedWorkItems` xác định lại các đầu việc kế thừa từ Bước 1/Bước 6, đọc toàn bộ nguồn/đích trước khi ghi, cập nhật trạng thái, revision, source IDs, fingerprint và event `linked_sync` nguyên tử; được gọi trong cùng transaction khi phân công nguồn, bắt đầu, check-in hoặc mở lại.
  - Đồng bộ hai chiều legacy/Schema v2 giữ dữ liệu nhất quán sau khi lưu; guard nhận diện cả item key của lần điều chỉnh (`__amendment_N`), không cho phân công/check-in trực tiếp đầu việc tự liên kết và không làm thay đổi luồng nghiệp vụ khác. Bump cache-buster `firebase-sync.js?v=20260916-02`, `tracker.js?v=20260916-03`.
- **Sửa đồng bộ trạng thái và người phụ trách của đầu việc liên kết (16/09/2026)** (`functions/src/work-item-links.js`, `functions/src/work-item-assignments.js`, `functions/src/work-item-checkins.js`, `assets/js/tracker.js`, `assets/css/90-project-workflow.css`, `app.html`):
  - Khi nguồn được phân công, bắt đầu, check-in hoặc mở lại, `syncLinkedWorkItems` cập nhật trạng thái và toàn bộ người phụ trách kế thừa trong cùng transaction; bản ghi liên kết còn thiếu được materialize ở legacy và Schema v2, kèm `sourceWorkItemIds`, fingerprint và audit event.
  - Đồng bộ xử lý đúng các trạng thái `completed`, `in_progress`, `awaiting_result`, `revision_required`; nhiều liên kết cùng nguồn được reconcile trong một luồng, không còn phụ thuộc việc người dùng reload hoặc target đã tồn tại từ trước.
  - Payload phân công vô tình chứa đầu việc liên kết được bỏ qua an toàn, không báo lỗi; UI khóa thao tác phân công/check-in riêng và hiển thị nhẹ người phụ trách kế thừa cùng biểu tượng liên kết.
  - Projection UI đọc trạng thái/người phụ trách từ nguồn để phản ánh ngay qua listener realtime trong lúc Firestore commit; bump cache-buster `tracker.js?v=20260916-05`, `90-project-workflow.css?v=20260916-03`.
- **Ngăn nhấp nháy trạng thái khi mở chi tiết dự án (16/09/2026)** (`assets/js/project-workflow-hydration.js`, `assets/js/tracker.js`, `assets/css/90-project-workflow.css`, `functions/src/project-data-split.js`, `app.html`):
  - Khi Schema v2 đang được hydrate, chi tiết dự án hiển thị trạng thái đồng bộ rõ ràng và không dựng roadmap từ project index rút gọn; listener đầu việc khởi động song song và dựng roadmap ngay khi snapshot mới nhất sẵn sàng, sau đó hydrate bổ sung các trường tùy chỉnh.
  - Work-item snapshot giữ `key`, cờ liên kết và `linkedSourceStepId` theo catalog máy chủ; khi đọc Schema v2 cũng chuẩn hóa lại các trường này cho dữ liệu cũ, giúp chi tiết khớp đúng ID và kế thừa trạng thái/người phụ trách thay vì chờ một vòng render sau.
  - Façade hydrate dùng chung một request đang chạy, xử lý ready/error và tự dựng lại chi tiết khi dữ liệu đã sẵn sàng; cache-buster `project-workflow-hydration.js?v=20260916-01`, `tracker.js?v=20260916-07`.
- **Bỏ qua an toàn đầu việc liên kết khi lưu phân công (16/09/2026)** (`assets/js/tracker.js`, `app.html`):
  - Snapshot dự án cũ thiếu cờ liên kết được bổ sung metadata từ catalog ngay khi dựng danh sách; vì vậy đầu việc liên kết không còn xuất hiện trong danh sách chọn phân công.
  - Nếu payload cũ vẫn chứa đầu việc liên kết, client và backend cùng bỏ qua mục đó, vẫn lưu các đầu việc thường, đóng popup và thông báo kết quả thành công sau khi transaction hoàn tất.
  - Bump cache-buster `tracker.js?v=20260916-07`.
- **Hoàn chỉnh lưu lịch từng thủ tục và tương thích lịch cũ (16/09/2026)** (`functions/src/projects.js`, `functions/test/projects.test.js`):
  - Khi chỉ một phần quy trình đã được lập lịch, Baseline/Revision chỉ snapshot các thủ tục có đủ ngày bắt đầu, thời lượng và deadline; không bịa lịch cho các bước chưa lập và vẫn cho phép lưu để so sánh dần.
  - Dependency và deadline đầu việc trong snapshot partial chỉ giữ các phần thuộc thủ tục đã được lập lịch, tránh tạo tham chiếu đến bước chưa có lịch.
  - Đề xuất tiến độ cũ còn ngày hiển thị `dd/MM/yyyy` được chấp nhận, chuẩn hóa và ghi lại ISO khi xác nhận; ngày kỹ thuật lưu bền vẫn là `yyyy-MM-dd`.
  - Regression bao phủ cả snapshot partial và đề xuất legacy, khắc phục popup sai “Ngày bắt đầu kế hoạch phải theo định dạng YYYY-MM-DD.”
- **Chuẩn hóa định dạng ngày và tương thích dữ liệu lịch cũ (16/09/2026)** (`functions/src/projects.js`, `assets/js/tracker.js`, `assets/js/i18n.js`, `assets/js/schedule-manager.js`, `assets/js/library.js`, `assets/js/admin-governance.js`):
  - Mọi ngày hiển thị cho người dùng dùng dạng zero-padded `dd/MM/yyyy`; ngày kỹ thuật/API vẫn giữ ISO `yyyy-MM-dd`.
  - Dữ liệu lịch cũ dạng `dd/MM/yyyy` được đổi về ISO trước khi gọi API lưu lịch và khi tạo snapshot Baseline/Revision; phần hoàn chỉnh bên trên bổ sung cả lịch partial và proposal legacy.
  - Mẫu tiến độ nhận ngày nhập theo `dd/MM/yyyy`, kiểm tra ngày hợp lệ rồi chuyển về ISO nội bộ; thay đổi cấu hình mẫu không ghi đè lịch đã lưu.
  - Bump cache-buster `i18n.js?v=20260916-01`, `schedule-manager.js?v=20260916-01`, `library.js?v=20260916-01`, `admin-governance.js?v=20260916-01`.
- **Bổ sung lý do mẫu khi mở lại đầu việc (16/09/2026)** (`assets/js/tracker.js`, `assets/css/90-project-workflow.css`, `assets/js/i18n-project-workflow-catalog.js`):
  - Form “Mở lại đầu việc” có 5 lựa chọn dùng nhanh: cập nhật số lần thay đổi của IRC; bổ sung hồ sơ, tài liệu còn thiếu; điều chỉnh theo phản hồi của cơ quan chuyên môn; cập nhật thông tin chủ đầu tư/dự án; bổ sung hoặc làm rõ nội dung hồ sơ.
  - Chọn một mẫu sẽ điền vào trường `reason`, phát sự kiện `input`/`change` và trả focus về textarea để người dùng chỉnh sửa tự do trước khi gửi; không thay đổi payload, schema hoặc quyền mở lại đầu việc.
  - Các nút dùng chung token giao diện với mẫu ghi chú Check-in; trên Mobile giữ cơ chế cuộn ngang có chủ ý cho nhóm lựa chọn dài. Bump cache-buster `90-project-workflow.css?v=20260916-01`, `i18n-project-workflow-catalog.js?v=20260916-01`, `tracker.js?v=20260916-02`.
- **Lưu ngày hoàn thành thực tế của Check-in và tính trễ đúng lịch sử (16/09/2026)** (`functions/src/work-item-checkins.js`, `assets/js/firebase-sync.js`, `assets/js/tracker.js`):
  - Ngày người dùng nhập trong form Check-in được validate theo dạng ngày thực `yyyy-MM-dd`, truyền xuyên suốt qua Cloud adapter/Auth RPC và lưu riêng tại revision cùng work item dưới trường `actualCompletionDate`.
  - `completedAt` vẫn giữ thời điểm server để phục vụ audit; phần hiển thị Deadline/Gantt ưu tiên ngày hoàn thành thực tế, còn bản ghi cũ chưa có trường này tiếp tục fallback về timestamp hiện có.
  - Mở lại đầu việc hoặc bắt đầu revision mới sẽ xóa ngày hoàn thành của phiên hiện hành để không làm dữ liệu cũ chảy sang revision mới; các bản ghi revision trước vẫn giữ lịch sử riêng.
  - Bump cache-buster `firebase-sync.js?v=20260916-01` và `tracker.js?v=20260916-01` để Production không dùng bundle cũ.
  - Regression đã bổ sung cho Auth RPC adapter, Cloud function (kể cả ngày không tồn tại) và tính chênh lệch Deadline trên UI.
- **Loại bỏ đường viền kép ở mép phải/dưới bảng Dashboard (14/09/2026)** (`assets/css/10-tracker.css`, `app.html`):
  - Các ô ở cột cuối và hàng cuối của ma trận tiến độ/heatmap không còn tự vẽ `border-right`/`border-bottom`; mép ngoài dùng viền card/section duy nhất, đồng nhất với cạnh trái.
  - Không thay đổi kích thước cột, dữ liệu hoặc logic; bump cache-buster `10-tracker.css?v=20260914-05`.
- **Giữ Dashboard ngang và chặn bảng/thẻ tràn mép section ở desktop gọn (14/09/2026)** (`assets/css/10-tracker.css`, `app.html`):
  - Ở viewport 1201–1600px, ma trận tiến độ và cột Điểm nghẽn/Lịch sắp tới vẫn nằm cùng hàng; cột phụ co trong khoảng 250–300px thay vì đẩy nội dung vượt khung.
  - Nội dung dài của ma trận chỉ cuộn trong vùng bảng; layout tổng quan cắt tại hai mép section. Gantt giữ ở hàng riêng và vẫn cuộn ngang trong vùng của nó.
  - Thu gọn donut/risk về 96px và dùng cột danh sách co giãn để không chồng sang section kế bên; menu dropdown đang mở vẫn được phép vượt khung để không bị cắt.
  - KPI Dashboard ở breakpoint này giữ 3 cột, tránh thẻ thứ sáu bị cắt khỏi viewport.
  - Bump cache-buster: `10-tracker.css?v=20260914-04`; không thay đổi dữ liệu, listener hay logic nghiệp vụ.
- **Ẩn lựa chọn Vị trí dự án và Quy hoạch cấp trên trong biểu mẫu tạo dự án mới (14/09/2026)** (`app.html`, `assets/js/tracker.js`, `assets/css/10-tracker.css`):
  - Biểu mẫu tạo dự án không còn hiển thị hai trường này; hệ thống mặc định lưu `locationType = kcn` (nằm trong Khu công nghiệp) và `hasApprovedUpperPlan = yes` (đã có quy hoạch cấp trên/phân khu).
  - Các biểu mẫu chỉnh sửa cũng ẩn hai select nhưng vẫn giữ chúng trong FormData; khi lưu sẽ bảo toàn giá trị hiện có của dự án cũ, không ghi đè các dự án từng khai báo ngoài KCN hoặc chưa có quy hoạch.
  - Bump cache-buster: `10-tracker.css?v=20260914-02`; không thay đổi schema, Storage path hoặc logic phân loại yêu cầu GPXD.
- **Ẩn trường “Quy hoạch cấp trên” trong biểu mẫu chỉnh sửa thông tin dự án (14/09/2026)** (`assets/css/10-tracker.css`, `app.html`, `scripts/test-project-overview-workflow.js`):
  - Trường này không còn hiển thị trong modal chỉnh sửa dự án đang thực hiện và drawer chỉnh sửa của dự án đã thực hiện; các trường khác giữ nguyên bố cục.
  - Select vẫn tồn tại trong FormData với giá trị hiện có để thao tác lưu không ghi đè `hasApprovedUpperPlan` về mặc định; biểu mẫu tạo dự án mới đã chuyển sang giá trị mặc định cố định và không hiển thị lựa chọn.
  - Bump cache-buster: `10-tracker.css?v=20260914-01`.
- **Tự động phân loại điều kiện GPXD theo quy mô và cấp công trình (14/09/2026)** (`assets/js/data/project-requirements.js`, `assets/js/tracker.js`, `app.html`):
  - Đã bỏ trường chọn thủ công “Điều kiện giấy phép xây dựng” khỏi biểu mẫu tạo dự án và các biểu mẫu chỉnh sửa; dữ liệu cũ vẫn được đọc để bảo toàn các trường hợp đã xác nhận miễn.
  - Bộ suy luận trung tâm tự phân loại: công trình cấp IV không quá 500 m² được đưa vào nhánh miễn để rà soát; các cấp công trình đã biết với quy mô xác định giữ nhánh phải cấp GPXD; thiếu dữ liệu vẫn yêu cầu rà soát.
  - Luồng tạo/sửa dùng cùng `derivePermitFields`, cập nhật `workflowRequirementProfile` và cờ `isPermitExempt`; không thay đổi Storage path hay dữ liệu đầu việc hiện có.
  - Bump cache-buster: `project-requirements.js?v=20260914-01`, `tracker.js?v=20260914-02`.
- **Điều chỉnh bố cục Mobile danh sách đầu việc trong Chi tiết dự án (05/09/2026)** (`assets/css/90-project-workflow.css`):
  - Trên Mobile, tên đầu việc và nút thêm comment nằm cùng một hàng; nút `+` bỏ khung viền nhưng vẫn giữ focus ring chuẩn khi thao tác bằng bàn phím.
  - Các trường `Trạng thái`/`Revision` nằm cùng hàng, `Người phụ trách`/`Deadline` nằm cùng hàng; chỉ áp dụng trong breakpoint Mobile, không thay đổi Desktop hoặc logic dữ liệu.
- **Xây dựng Sổ tay Ghi chú Điều chỉnh Đầu việc & Quy trình Pháp lý DLegal theo NĐ 217/2026 và NĐ 105/2025 (04/09/2026)** (`docs/GHI_CHU_DIEU_CHINH_QUY_TRINH_PHAP_LY.md`, `docs/BAO_CAO_DOI_CHIEU_DAU_VIEC_HO_SO_ND217_ND105_FDI.md`):
  - Khởi tạo Sổ tay ghi chú độc lập `docs/GHI_CHU_DIEU_CHINH_QUY_TRINH_PHAP_LY.md` để rà soát, thảo luận và chốt phương án chuẩn hóa danh mục đầu việc, biểu mẫu, thứ tự quy trình trước khi can thiệp mã nguồn.
  - Xác lập 2 nguyên tắc kiến trúc hệ thống cốt lõi:
    1. Bắt buộc đồng bộ hóa toàn diện giữa Cài đặt Quản trị hệ thống (Admin Master Catalog/Settings) và Giao diện theo dõi dự án (Project Tracker/Workflow Runtime).
    2. Cơ chế Dynamic Rendering hiển thị động theo: Quy mô diện tích đất (dưới 10ha áp dụng Tổng mặt bằng 1/500 rút gọn vs trên 10ha áp dụng Đồ án QH chi tiết đầy đủ); Cấp công trình (Cấp II trở lên áp dụng BIM data vs Cấp III, IV tự động ẩn); và Điều kiện Miễn GPXD (ẩn Đơn GPXD, chuyển thẳng Thông báo khởi công).
  - Chốt điều chỉnh các bước:
    - Bước 1: Chuẩn hóa `irc` thành `IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư`; `land_contract` thành `Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)`.
    - Bước 2: Phân luồng `submission`, `drawings_1_500`, `explanation_1_500`, `draft_approval` theo quy mô dự án; thêm hậu tố `(tùy địa phương)` cho `gis_database`; đồng bộ gói `cdt_legal`.
    - Bước 5: Chi tiết hóa `basic_design_docs` và `basic_design_explanation` theo 4 bộ môn (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật); đồng bộ `approval_1_500`; gắn điều kiện hiển thị cho `bim_data` (công trình Cấp II trở lên).
    - Bước 6: Sắp xếp lại thứ tự 6 đầu việc chuẩn theo Điều 39, 41, 42 NĐ 217 (Quyết định duyệt dự án -> Bản vẽ thẩm tra -> Thuyết minh thẩm tra -> Báo cáo thẩm tra Mẫu 11 -> Thông báo thẩm định CĐT Mẫu 12 -> Quyết định duyệt thiết kế Mẫu 13).
    - Bước 7: Đồng bộ `land_docs` thành `Hồ sơ pháp lý CĐT (...)`; chi tiết hóa `fire_design` đủ 6 bộ môn nộp Thẩm duyệt PCCC.
    - Bước 8: Toggle ẩn/hiện `permit_request` theo cờ Miễn GPXD; kế thừa `project_approval`; giữ `start_notice` ở cuối bước với tên mở ngoặc thời hạn gửi trước tối thiểu 03 ngày làm việc; ẩn `geology_report`.
- **Tạo dự án phản hồi tức thì với đồng bộ nền (04/09/2026)** (`assets/js/project-create-fast-path.js`, `assets/js/tracker.js`, `app.html`, `scripts/test-project-create-fast-path.js`):
  - Luồng tạo dự án active đưa bản ghi vào state và render ngay, hiển thị trạng thái `Đang lưu…`; không còn chờ toàn bộ `flushProjectChanges()`, gợi ý KCN hoặc upload media trước khi người dùng thấy dự án.
  - Đồng bộ Firebase, upload media và các side effect tiếp tục chạy nền; khi thành công bản ghi pending được xác nhận, khi thất bại bản ghi tạm được hoàn tác và hiển thị lỗi. Không cho mở chi tiết, archive hoặc xóa trong lúc đang lưu.
  - Snapshot/lifecycle listener không khởi tạo cho dự án pending; thao tác chọn dự án đang lưu được chặn an toàn. Luồng tạo trực tiếp vào danh sách đã thực hiện vẫn dùng đường cũ cho tới khi có RPC tạo archived nguyên tử.
  - Bổ sung đo mốc `dlegal-project-create-click` → `dlegal-project-create-visible`, cache-buster `tracker.js?v=20260904-02` và kiểm thử `npm run test:project-create-fast-path`.
- **Khắc phục lỗi Xóa vĩnh viễn dự án bị lỗi nội bộ khi dọn Storage (04/09/2026)** (`functions/src/deleted-projects.js`, `functions/test/deleted-projects.test.js`):
  - **Nguyên nhân**: Auth RPC quét toàn bộ `private/projects/` rồi gọi metadata cho mọi tệp không khớp tiền tố. Khi bucket lớn hoặc quyền listing toàn bucket bị nghẽn, thao tác xóa trả lỗi `internal` và UI chỉ hiển thị thông báo chung.
  - **Khắc phục**: Chỉ liệt kê Storage theo tiền tố chính xác `private/projects/<projectId>/` của các dự án đang chờ xóa; dedupe tệp theo tên; đồng thời lưu các `storagePath` đã biết vào kế hoạch xóa để tiếp tục dọn tệp legacy có metadata khớp mà không cần quét toàn bucket.
  - **Khả năng retry**: `permanentDeletionPlan.storagePaths` được lưu cùng kế hoạch Firestore, nên đường dẫn đã biết không bị mất nếu lần xóa bị gián đoạn. Tệp descriptor/finding cũ không tồn tại được bỏ qua an toàn.
  - **Regression**: Bổ sung test xác nhận listing toàn bucket bị từ chối vẫn xóa thành công qua tiền tố dự án và test dọn tệp legacy qua `dlegal_file_integrity_findings`.
- **Canh đều 2 lề văn bản, Chuyển đổi "Kỹ sư" thành "Chuyên viên", Bỏ mục 10, 12, 17 và Bảng tra cứu nhanh cuối User Guide (04/09/2026)** (`scripts/generate-guide-pdf.js`, `docs/USER_GUIDE.md`, `docs/ADMIN_GUIDE.md`, `docs/GUIDE.md`, `docs/USER_GUIDE.pdf`, `docs/ADMIN_GUIDE.pdf`, `docs/GUIDE.pdf`):
  - Theo các chỉ đạo liên tiếp từ người dùng:
    1. *"Chữ viết canh đều lề 2 bên"*: Chuẩn hóa canh đều 2 lề (`text-align: justify; text-justify: inter-word;`) cho toàn bộ các đoạn văn (`p`), các gạch đầu dòng danh sách (`li`), khối trích dẫn (`blockquote`), hộp chỉ dẫn tác nghiệp (`.guide-tip-box`) và khối mô tả trang bìa (`.guide-cover-box p`). Riêng các ô trong bảng (`td`) giữ căn lề trái tự nhiên (`text-align: left`) để tránh kéo dãn khoảng cách từ nhân tạo trong các cột hẹp.
    2. *"Trong bài phần lớn đề cập là Kỹ sư thì đổi thành Chuyên viên"*: Rà soát và chuyển đổi toàn diện tất cả các cụm từ *"Kỹ sư"* và *"kỹ sư"* thành *"Chuyên viên"* / *"chuyên viên"* trên cả 3 bộ tài liệu `USER_GUIDE.md`, `ADMIN_GUIDE.md` và `GUIDE.md`.
    3. *"Bỏ mục 10"*: Loại bỏ hoàn toàn Mục 10 (*Tùy chỉnh Lộ trình Thủ tục Đặc thù Dự án*) khỏi User Guide và Guide; cập nhật nút trên Header thành *[Khóa Baseline]*.
    4. *"Bỏ mục 12"*: Loại bỏ hoàn toàn Mục 12 (*Phân hệ Cây Quy trình Đầu tư 4 Cấp Pháp lý*) khỏi User Guide và Guide.
    5. *"Bỏ mục 17"*: Loại bỏ hoàn toàn Mục 17 (*Trợ lý AI Copilot & Trải nghiệm Di động*) khỏi User Guide và Guide.
    6. *"Bỏ mục này (BẢNG TRA CỨU NHANH & QUY CHUẨN VẬN HÀNH)"*: Loại bỏ toàn bộ phần phụ lục cuối cùng khỏi User Guide.
  - **Tối ưu hóa dòng chảy phân trang & triệt tiêu khoảng trắng thừa**:
    - Chuẩn hóa Mục lục Trang bìa còn đúng 13 chức năng cốt lõi (01 đến 13) đánh số liền mạch, thanh thoát.
    - Bổ sung *Bảng Đối chiếu Mối Liên kết Pháp lý Đa ngành giữa các Đạo luật* dưới sơ đồ Mindmap tại Trang 12, lấp đầy hoàn hảo đáy Trang 12 (khoảng trống đáy 0.7 cm, [OK]).
    - Tinh chỉnh câu chữ Mục 13, triệt tiêu từ rớt dòng đơn độc ở đầu trang; toàn bộ tài liệu User Guide chuẩn xác 14 trang A4 không tì vết.
    - Kết quả kiểm chứng tự động `audit_pdf_whitespace.py`: 14/14 trang đạt chuẩn hoàn hảo [OK], 0 trang cảnh báo.
- **Chuẩn hóa Bộ nhận diện Tài liệu Executive Minimalist, Khắc phục lỗi lệch 2 Style Chữ & Xóa bỏ Yếu tố Trang trí Vụn vặt (04/09/2026)** (`scripts/generate-guide-pdf.js`, `docs/USER_GUIDE.md`, `docs/ADMIN_GUIDE.md`, `docs/GUIDE.md`, `docs/USER_GUIDE.pdf`, `docs/ADMIN_GUIDE.pdf`, `docs/GUIDE.pdf`):
  - Theo phản ánh của người dùng: *"Tôi thấy có nhiều style, không chuyên nghiệp"* và *"Dường như 2 style chữ khác nhau phải ko"*:
    - **Nguyên nhân gốc rễ 1 (Lệch 2 cỡ/kiểu chữ giữa bảng và thân bài)**: Trong CSS của `scripts/generate-guide-pdf.js`, bộ chọn `table:first-of-type` được dùng để thu nhỏ bảng Mục lục ở Trang bìa xuống `8.2pt`. Tuy nhiên theo chuẩn CSS, `:first-of-type` áp dụng cho phần tử `table` đầu tiên của *từng phần tử cha* chứa nó. Do mỗi phân hệ được bọc trong `<div class="guide-section-block">`, toàn bộ các bảng nội dung trong tài liệu đều bị ép co về `font-size: 8.2pt !important; line-height: 1.25 !important; padding: 2px 6px !important;`. Trong khi thân bài ở ngay phía trên là **Arial 12pt** giãn dòng 1.5, tạo ra sự chênh lệch thị giác nghiêm trọng giữa hai khối chữ liền kề.
    - **Nguyên nhân gốc rễ 2 (Nhảy font Monospace Consolas lộn xộn trong ô bảng và văn bản)**: Các nhãn nút bấm như `` `📅 Sửa lịch` `` và quy chuẩn `` `dd/MM/yyyy` `` dùng thẻ `code`, vốn được gán font `Consolas 9pt`. Khi nằm trong ô bảng cỡ 8.2pt Arial, chữ "Sửa lịch" bị phóng to lên 9pt, biến thành font máy tính thô kệch và chèn thêm khung icon lịch rỗng, làm vỡ tính thống nhất của câu chữ.
    - **Nguyên nhân gốc rễ 3 (Quá nhiều style vụn vặt)**: Tài liệu bị phân mảnh với nhiều màu badge cầu vồng (`badge-blue`, `badge-amber`, `badge-red`...), các vòng tròn emoji màu xanh/đỏ (`🔴`, `🔵`, `🟢`), đường viền nét đứt (`dashed border`) và các hộp mẹo vặt màu xanh chói gán dưới từng mục.
  - **Chuẩn hóa toàn diện theo phong cách Executive Minimalist đẳng cấp doanh nghiệp**:
    - **Đồng bộ Typography 100% Arial**: Thân bài **Arial 12pt** (`line-height: 1.5`), Bảng nội dung **Arial 11pt** (`padding: 8px 12px; line-height: 1.45; color: #1e293b`), Tiêu đề H3/H4 **Arial Bold 12pt/11.5pt**, Chú thích ảnh **Arial Italic 9.5pt**. Tách riêng class `.guide-toc-table` (8.2pt) chỉ dành riêng cho trang bìa.
    - **Chuẩn hóa Thẻ Code thành UI Pill Arial**: Thẻ `code` dùng font `Arial` chuẩn với cỡ `0.9em; font-weight: 600; background: #f1f5f9; border: 1px solid #cbd5e1`, hiển thị sắc nét như nhãn điều khiển native; chuyển các nhãn nút bấm thành dạng in đậm trang trọng `**[Sửa lịch]**`.
    - **Xóa bỏ triệt để Emojis, Nét đứt và Badges màu**: Loại bỏ toàn bộ `🔴`, `🔵`, `🟢`, `🟡`, `🟣`, `📌`, `🌟`, `📅`. Thay bằng thuật ngữ chuẩn mực: `**Đường găng**`, `Song song (bước 02 - 04)`, `**Mốc hoàn thành Đích**`, `**[Sửa lịch]**`. Xóa bỏ hoàn toàn đường viền nét đứt và ẩn triệt để các badge màu vụn vặt.
    - **Chuẩn hóa Bảng Executive Consulting**: Viền trên/dưới `1.5px solid #1e3a8a` (Navy), nền tiêu đề `#f8fafc`, viền hàng mềm mại `#f1f5f9`, căn giữa theo chiều dọc (`vertical-align: middle`), loại bỏ 100% khung lưới dọc thô cứng.
    - **Chuẩn hóa Hộp Chỉ dẫn Nhất quán**: Khối `.guide-tip-box` và `blockquote` dùng chung nền Slate dịu mắt `#f8fafc`, viền trái Navy thanh lịch `3px solid #1e3a8a`, viền khung `1px solid #e2e8f0`, chữ Slate `#334155` cỡ 11pt.
  - **Biên dịch và Kiểm thử**:
    - Re-render thành công toàn bộ `USER_GUIDE.pdf` (7.62 MB), `ADMIN_GUIDE.pdf` (2.94 MB) và `GUIDE.pdf` (18.35 MB).
    - `python scripts/audit_pdf_whitespace.py`: 18/20 trang của User Guide đạt chuẩn hoàn hảo (khoảng trống đáy 0.0 cm - 3.3 cm), 2 trang còn lại chứa đầy đủ bảng và đề mục phân bố hài hòa; Admin Guide (5 trang) và Guide (14 trang) đạt chuẩn 100%.
    - Chạy xác thực UTF-8, `git diff --check` và `npm run test:ui-design` đều PASS tuyệt đối.
- **Tối ưu hóa toàn diện dòng chảy phân trang & triệt tiêu không gian trắng thừa trên toàn bộ Cẩm nang User Guide (04/09/2026)** (`docs/USER_GUIDE.md`, `docs/USER_GUIDE.pdf`):
  - Theo phản ánh của người dùng: *"Tương tự đối với các đầu mục khác, hạn chế các không gian trắng, thừa"*, tiến hành rà soát đo lường chính xác khoảng trống thừa (whitespace to bottom margin) trên toàn bộ 10 trang của `USER_GUIDE.pdf`.
  - Phát hiện các điểm hẫng trang lớn do cơ chế ngắt nguyên khối của trình duyệt: Trang 3 (trống 5.1 cm), Trang 4 (trống 8.0 cm), Trang 6 (trống 6.6 cm), Trang 8 (trống 5.6 cm), Trang 9 (trống 6.9 cm) và Trang 10 (trống 6.0 cm).
  - Tối ưu hóa dòng chảy (fluid flow) thông minh giữa các phân hệ:
    - **Trang 2 -> Mục 3**: Đưa phần mở đầu Mục 3 lên chân Trang 2, ngắt trang tự nhiên trước Bảng Thông số Dự án mới.
    - **Trang 3 -> Mục 5**: Đưa tiêu đề, badges và 4 tính năng then chốt của Mục 5 lên chân Trang 3, ngắt trang trước Chuỗi 8 bước đường găng.
    - **Trang 4 -> Mục 7**: Đưa tiêu đề, badges và 3 nguyên tắc checklist của Mục 7 lên chân Trang 4, xóa sạch 8.0 cm khoảng trắng thừa.
    - **Trang 5 -> Mục 9**: Đưa phần mở đầu Mục 9 lên chân Trang 5, ngắt trang trước Bảng Quy chuẩn Số hóa Văn bản.
    - **Trang 6 -> Mục 11**: Đưa tiêu đề, badges và 4 tính năng báo cáo đa ngôn ngữ của Mục 11 lên chân Trang 6, lấp đầy hoàn hảo đáy trang.
    - **Trang 7 -> Mục 13**: Đưa phần mở đầu Mục 13 lên chân Trang 7, ngắt trang trước sơ đồ Flowchart tương tác.
    - **Trang 8 -> Mục 15**: Đưa tiêu đề, badges và 3 tính năng của Mục 15 lên chân Trang 8, xóa sạch 5.6 cm khoảng trắng thừa.
    - **Trang 9 (Mục 15 & Mục 16)**: Bổ sung chỉ tiêu Môi trường & Xả thải vào bảng KCN và tình huống tư vấn tăng vốn FDI vào bảng AI Copilot, giúp Trang 9 dàn đều cân xứng tuyệt đẹp.
    - **Trang 10 (Tra cứu & Quy chuẩn)**: Bổ sung Bảng 5 giải nghĩa Thuật ngữ Viết tắt Pháp lý & Dự án FDI (IRC, ERC, 1/500, ĐTM/GPMT, PCCC, GPXD), lấp đầy trọn vẹn toàn bộ đáy Trang 10 mà không bị tràn trang.
  - Kết quả kiểm chứng tự động: Toàn bộ 10 trang của `USER_GUIDE.pdf` đều có khoảng trống đáy lý tưởng (0.7 cm - 3.8 cm), không còn bất kỳ trang nào bị hẫng trắng lớn; tài liệu đạt chuẩn mực xuất bản ấn phẩm quốc tế, đúng chuẩn 10 trang A4 ISO 216 và giãn dòng 1.5.
- **Tối ưu liền mạch Mục 11 tại chân Trang 6, xóa bỏ hoàn toàn khoảng trống lớn (04/09/2026)** (`docs/USER_GUIDE.md`, `docs/USER_GUIDE.pdf`):
  - Theo phản ánh của người dùng về khoảng trống lớn ở cuối Trang 6: nguyên nhân do Mục 11 (dài ~300 pt) bị trình duyệt tự động đẩy nguyên khối sang Trang 7 để tránh ngắt đôi bảng thuật ngữ, khiến đáy Trang 6 bị trống gần 7 cm.
  - Tối ưu cấu trúc phân trang: đưa phần Tiêu đề và 2 tính năng trọng tâm của Mục 11 nối tiếp ngay dưới Mục 10 ở đáy Trang 6, lấp đầy hoàn hảo khoảng trống; phần Bảng Đối chiếu Thuật ngữ Tam ngữ 7 dòng và Mục 12 mở đầu tự nhiên ở Trang 7.
  - Render lại `docs/USER_GUIDE.pdf`, xác nhận trang 6 và 7 nối tiếp liền mạch, không còn bất kỳ khoảng trống vô lý nào, toàn bộ tài liệu giữ vững chuẩn mực 10 trang A4.
- **Loại bỏ cụm nhãn "Mẹo kỹ sư" trong Cẩm nang Hướng dẫn Sử dụng (04/09/2026)** (`docs/USER_GUIDE.md`, `docs/USER_GUIDE.pdf`):
  - Theo yêu cầu của người dùng, loại bỏ hoàn toàn cụm nhãn `<strong>💡 Mẹo kỹ sư:</strong>` tại toàn bộ 16 phân hệ chức năng trong `USER_GUIDE.md`.
  - Giữ lại các câu hướng dẫn thao tác trực tiếp, tự nhiên và trang trọng trong các khung chỉ dẫn `.guide-tip-box`, nâng cao tính chuẩn mực cho tài liệu doanh nghiệp.
  - Biên dịch lại `docs/USER_GUIDE.pdf`, kiểm tra xác nhận bố cục giữ nguyên 10 trang A4 chuẩn xác, văn bản hiển thị mạch lạc, không lỗi font.
- **Khắc phục lỗi render chữ tàng hình trong PDF do Emoji Type3 Font, Giãn hàng 1.5 & Cập nhật Lời giới thiệu DLegal (04/09/2026)** (`scripts/generate-guide-pdf.js`, `docs/USER_GUIDE.md`, `docs/ADMIN_GUIDE.md`, `docs/GUIDE.md`, `docs/USER_GUIDE.pdf`, `docs/ADMIN_GUIDE.pdf`, `docs/GUIDE.pdf`):
  - Khắc phục triệt để lỗi hiển thị trắng chữ (invisible text glitch) trên các trình đọc PDF của Windows (Edge/Chrome/Acrobat): nguyên nhân do các emoji màu (`💡`, `📌`, `🟢`, `🔵`...) khi xuất từ Chromium bị biến thành font Type3 kèm nhóm mặt nạ trong suốt (`Transparency Group`), làm lỗi chuỗi ma trận đồ họa và khiến các khối văn bản sau emoji bị rơi vào trạng thái `Alpha = 0` (trong suốt trùng màu nền).
  - Bổ sung hàm tiền xử lý `sanitizeEmojisForPdf()` trong `scripts/generate-guide-pdf.js`: tự động chuyển đổi toàn bộ emoji màu sang vector SVG inline chuẩn và chấm màu CSS thuần; triệt tiêu hoàn toàn 100% font Type3 (`Type3 count = 0`) trên toàn bộ các trang PDF, bảo đảm tương thích hoàn hảo trên mọi phần mềm đọc PDF.
  - Cập nhật Lời mở đầu / Lời giới thiệu chuẩn hóa theo đúng yêu cầu: *"Hệ thống DLegal là giải pháp chuyển đổi số trong quản lý tiến độ và số hóa tri thức pháp lý đầu tư xây dựng, được phát triển phục vụ trực tiếp công tác điều hành các dự án công nghiệp có vốn đầu tư trực tiếp nước ngoài (FDI) tại Việt Nam. Nền tảng hợp nhất quản lý đường găng tiến độ, kiểm soát hồ sơ pháp lý, các văn bản pháp lý, dữ liệu nội bộ vào một không gian làm việc số thống nhất."* trên cả 3 bộ tài liệu `USER_GUIDE.md`, `ADMIN_GUIDE.md` và `GUIDE.md`.
  - Chuẩn hóa định dạng trang A4 tiêu chuẩn ISO 216 (`210.2mm x 297.3mm`, căn lề trên/dưới `20mm`, trái/phải `16mm`) và giãn dòng đúng chuẩn `line-height: 1.5;`.
  - Biên dịch lại toàn bộ các tệp PDF, xác nhận `USER_GUIDE.pdf` chuẩn xác 10 trang A4, `ADMIN_GUIDE.pdf` 3 trang, `GUIDE.pdf` 6 trang; hình ảnh và chữ hiển thị sắc nét, thoáng đãng, không còn bất kỳ khối trắng hay chữ tàng hình nào.
- **Hoàn thiện Cẩm nang Hướng dẫn Sử dụng (User Guide) & Tinh giản Bố cục 10 Trang (04/09/2026)** (`docs/USER_GUIDE.md`, `scripts/generate-guide-pdf.js`, `docs/USER_GUIDE.pdf`):
  - Theo yêu cầu người dùng, loại bỏ hoàn toàn Khối 4 Trụ cột (`Trụ cột I, II, III, IV`) và Bảng Ma trận RACI ở Trang 1; thay thế bằng Bảng Mục lục Tổng quan 16 chức năng hệ thống chuẩn mực, lấp đầy trang bìa hài hòa.
  - Xử lý triệt để phản ánh "Có nhiều màn hình bị trắng, lỗi": loại bỏ toàn bộ các ảnh chụp màn hình rỗng, mảng trắng lớn hoặc dính cảnh báo auth/dữ liệu rỗng (`user-02`, `user-03`, `user-04`, `user-06`, `user-07`, `user-08`, `user-09`, `user-10`, `user-11`, `user-13`, `user-19`, `user-20`).
  - Thay thế toàn diện bằng các bảng dữ liệu quy chuẩn nghiệp vụ Markdown thực chiến: Bảng Scope Tabs, Bảng Quy chuẩn Thông số Dự án, Bảng Đối chiếu Chuỗi 8 bước & Đường găng, Bảng So sánh Baseline vs Revision, Bảng Quy chuẩn Checklist & Sửa lịch hàng loạt, Bảng Phân khu Drawer Chi tiết & Check-in, Bảng Quản lý Kết quả Pháp lý & SharePoint, Bảng Kịch bản Tùy chỉnh Lộ trình theo loại hình dự án, Bảng Đối chiếu Thuật ngữ Tam ngữ (Việt - Anh - Trung), Bảng Phân tầng Cây Quy trình 4 Cấp, Bảng Cấu trúc Dữ liệu KCN/CCN Toàn quốc, và Bảng Tình huống Tác nghiệp & Câu lệnh Mẫu AI Copilot.
  - Cập nhật cổng truy cập chính thức: `https://legal.dinco.app/` trên toàn bộ tài liệu (Trang 1, tip box và footer script).
  - Loại bỏ khối box liên hệ thừa tại chân trang 10 theo yêu cầu.
  - Chỉ giữ lại 3 ảnh chụp giao diện thực tế rõ nét và giàu dữ liệu nhất: Dashboard Portfolio (`user-01`), Flowchart Pháp lý tương tác (`user-14`), và Trình đọc Biểu mẫu DOCX trực tuyến (`user-17`).
  - Render lại hoàn chỉnh `docs/USER_GUIDE.pdf` (dung lượng tối ưu 2.03 MB), xác nhận chuẩn xác 10 trang A4, không có trang thừa hay khoảng trống lệch.
- **Tối ưu hóa toàn diện truy vấn và vòng đời listener Tab "Công việc của tôi" (03/09/2026)** (`assets/js/firebase-sync.js`, `assets/js/tracker.js`, `functions/src/work-item-assignments.js`, `firestore.indexes.json`, `firebase.json`, `app.html`, `scripts/test-project-overview-workflow.js`, `scripts/test-ui-state.js`):
  - Bổ sung `options.assigneeUid` vào `subscribeAllProjectWorkItems()` với truy vấn Firestore có chủ đích: `.where('projectLifecycleStatus', '==', 'active').where('assigneeUid', '==', normalizedAssigneeUid)`.
  - Cơ chế Graceful Fallback tự phục hồi: nếu truy vấn ném lỗi `failed-precondition` do thiếu composite index collectionGroup trên môi trường hiện tại, hàm tự động bắt lỗi và fallback về query `projectLifecycleStatus == 'active'` cơ bản, không làm gián đoạn UI.
  - Chuẩn hóa lưu trường `assigneeUids` và `assigneeNames` trên document `workItems` khi tạo và cập nhật phân công trong `functions/src/work-item-assignments.js`.
  - Khai báo Composite Index cho collectionGroup `workItems` trong `firestore.indexes.json` và cấu hình trong `firebase.json`.
  - Triệt tiêu rò rỉ và listener thừa: giải phóng listener khi ở Dashboard `portfolio` hoặc `completed`, chỉ kích hoạt listener toàn portfolio khi ở Dashboard scope `mine`.
  - Bump cache-buster: `firebase-sync.js?v=20260903-02`, `tracker.js?v=20260903-02`.
- **Tối ưu listener đầu việc, chuẩn hóa quyền projectId và Single Sharp Focus Ring (03/09/2026)** (`assets/js/tracker.js`, `assets/css/10-tracker.css`, `assets/css/50-workflow-theme.css`, `app.html`, `scripts/test-project-overview-workflow.js`, `scripts/test-ui-state.js`):
  - Thu hẹp phạm vi listener đầu việc theo ngữ cảnh: `ensureProjectWorkItemsSubscription(projectId, { scope = 'project' })` chỉ dùng `collectionGroup` toàn portfolio khi ở Dashboard scope `mine`; khi mở chi tiết dự án chỉ lắng nghe đúng `dlegal_project_work_items` của dự án đó, giảm thiểu triệt để số lượng document đọc về client và tránh nghẽn băng thông.
  - Chuẩn hóa truyền `projectId` đích cho các kiểm tra phân quyền và thao tác dự án: `canConfigureProjectWorkflow(project.id)` tại roadmap header, `openProjectWorkflowStepsModal(projId)`, `saveProjectWorkflowSteps(modal.dataset.projectId)`, `requireProjectScheduleManageAccess(projId)`, `toggleProjectWorkItemDeadlineEditMode(projId, stepId)`, `openProjectActions(projId)`, `deleteProject(projId)`, `renderProjectWorkItemScheduleSummary()`.
  - Khôi phục trạng thái URL: deep link dự án không còn tồn tại sẽ dọn sạch URL state và hiển thị toast cảnh báo người dùng trước khi quay về Dashboard, thay vì giữ URL lỗi hoặc treo trạng thái.
  - Chuẩn hóa Single Sharp Focus Ring theo `AGENTS.md` cho các trường nhập liệu trong `assets/css/10-tracker.css` (`.project-edit-field`, `.project-delete-dialog`, `.tracker-completed-filter-control`) và `assets/css/50-workflow-theme.css` (`.tracker-date-input:focus`), loại bỏ hoàn toàn hiện tượng 2 viền chồng chéo.
  - Bump cache-buster: `10-tracker.css?v=20260903-01`, `50-workflow-theme.css?v=20260903-01`, `tracker.js?v=20260903-01`.
- **Gia cố rollout Schema v2 và checklist responsive (03/09/2026)** (`functions/src/projects.js`, `functions/src/project-data-split.js`, `assets/js/firebase-sync.js`, `assets/css/90-project-workflow.css`, `app.html`):
  - `saveProjectsAggregate()` dual-write theo delta: thay đổi metadata chỉ ghi project detail v2; lịch, đầu việc, history và results chỉ ghi khi chính phần đó thay đổi. Chỉ marker tường minh `splitProjectionComplete` do migration ghi **sau khi tất cả batch thành công**, hoặc dự án mới, mới được xem là projection hoàn tất. Root có `migration` nhưng thiếu marker vẫn được backfill đầy đủ và không bị hợp thức hóa khi lưu metadata.
  - Trong giai đoạn dual-write, `saveProjectsAggregate()` từ chối xóa work item/history/result qua aggregate để tránh child row cũ tồn tại ở v2; xóa phải đi qua RPC nghiệp vụ chuyên biệt. Budget write được kiểm tra trước khi đọc child và các child read chạy song song trong transaction.
  - Backend ước lượng số write của transaction và chặn từ 401 write trở lên, trước khi ghi legacy aggregate hoặc dữ liệu v2. Các thao tác tạo/sửa theo một dự án vẫn nằm trong ngân sách; bulk lớn phải tách theo API nghiệp vụ.
  - Đã đối chiếu reader hiện tại: kết quả và activity đọc đúng `dlegal_projects/{projectId}/workItems/...` khi canary v2 bật; không tạo thêm API trùng lặp.
  - Sau `refreshAccessProfile()` xác nhận lại quyền đọc, chỉ lỗi media loại `permission` bị xóa để UI thử lại; lỗi `not-found`/`network` vẫn giữ nguyên chẩn đoán.
  - Backup migration mới có trường `expiresAt` sau 30 ngày. **TTL Production chưa bật** vì cấu hình này sẽ xóa backup thực tế sau hạn; chỉ chạy khi có xác nhận riêng: `node scripts/configure-firestore-ttl.js --apply --firebase-cli-auth --collection-group dlegal_project_split_backups --field expiresAt --confirm-project dlegal-7678-c7a28`.
  - Checklist tự chuyển sang card dọc khi chính panel nhỏ hơn 1060px (kể cả laptop có sidebar), còn panel rộng vẫn dùng bảng desktop; CSS/JS cache-buster: `90-project-workflow.css?v=20260903-01`, `firebase-sync.js?v=20260903-01`.
- **Hoàn tất phạm vi dual-write nghiệp vụ trước canary Schema v2** (`functions/src/project-data-split.js`, RPC, work-item services, `projects.js`, `deleted-projects.js`):
  - Phân công, bắt đầu, mở lại, check-in, lưu hồ sơ/kết quả, lưu lịch, kết quả nghiệm thu, comment, iteration, archive/restore và xóa vĩnh viễn đã có đường ghi v2 tương ứng khi `DLEGAL_PROJECT_DATA_SPLIT_WRITE=true`.
  - Bắt đầu/mở lại đầu việc không còn ghi Firestore trực tiếp từ trình duyệt: chuyển qua Auth RPC để kiểm tra quyền, active marker và dual-write trong cùng transaction.
  - Reader chi tiết v2 ghép project document với `schedules/current` và `workItems`; xóa vĩnh viễn đưa cả root `dlegal_projects/{projectId}` vào recursive deletion plan.
  - Sau đối chiếu Production `mismatchCount=0` ở revision `173` (3 dự án Demo), đã bật canary đọc Schema v2 bằng `DLEGAL_PROJECT_DATA_SPLIT=true` và `DLEGAL_PROJECT_DATA_SPLIT_READY=true`; `DLEGAL_PROJECT_DATA_SPLIT_WRITE=true` vẫn giữ để ghi song song. `DLEGAL_PROJECT_DATA_SPLIT_CUTOVER` vẫn tắt: `app_state` chưa chuyển sang index-only và legacy vẫn là đường rollback.
- **Lô 1–2 của kế hoạch pipeline (31/08/2026)** (`assets/js/firebase-sync.js`, `assets/js/tracker.js`, `assets/js/core.js`, `scripts/test-firebase-project-sync.js`, `scripts/test-project-overview-workflow.js`, `app.html`):
  - URL Storage cho logo/ảnh phối cảnh có cache theo `storagePath`, dedupe Promise đang chạy và được xóa khi bắt đầu phiên Auth mới hoặc sign-out; lỗi không được cache.
  - Lỗi tải media được phân loại thành `permission`, `not-found` hoặc `network`; UI ảnh phối cảnh hiển thị thông báo tương ứng, còn logo vẫn giữ fallback initials và ghi cảnh báo có `errorKind`.
  - Tracker dùng `isProjectArchivedRecord` canonical từ Cloud Store; fallback cục bộ chỉ đọc marker `archived` legacy trong thời gian Cloud Store khởi động.
  - Khi snapshot không còn project hiện tại, `currentActiveProjectId` được đặt về `null`, không tự nhảy sang project đầu tiên.
  - Kịch bản lỗi dự kiến trong test overview được ẩn mặc định; bật `DLEGAL_TEST_VERBOSE=1` khi cần chẩn đoán.
  - Cache-buster: `firebase-sync.js?v=20260831-04`, `core.js?v=20260831-03`, `tracker.js?v=20260831-04`.
- **Khắc phục archived edit, bảo toàn media, card checklist mobile và dedupe kết quả** (`assets/js/tracker.js`, `assets/js/firebase-sync.js`, `functions/src/projects.js`, `assets/css/10-tracker.css`, `assets/css/90-project-workflow.css`):
  - Đồng bộ quy tắc lifecycle: `lifecycleStatus` hợp lệ là nguồn chính, `archived` chỉ fallback cho dữ liệu legacy; archive/restore ghi cả hai marker nhất quán.
  - Owner/Admin sửa metadata dự án archived qua `archivedProjectIds`; không cho thay logo/ảnh phối cảnh khi chưa khôi phục; sửa lỗi catch tham chiếu nhầm `drawer` và rollback snapshot khi đồng bộ thất bại.
  - Archived aggregate edit giữ nguyên logo, ảnh phối cảnh, lịch, workflow và lịch sử; resolver media hỗ trợ URL trực tiếp và `storagePath` qua Firebase SDK.
  - Thoát chế độ sửa deadline đầu việc có xác nhận dirty draft; checklist mobile dùng card dọc tự giãn, desktop giữ nguyên bảng.
  - Chuẩn hóa single sharp focus ring và cache/dedupe request kết quả thủ tục; tăng cache-buster các asset liên quan.
- **Xử lý các vấn đề audit còn tồn đọng** (`assets/js/core.js`, `assets/js/tracker.js`, `assets/js/firebase-sync.js`, `assets/js/storage-client.mjs`, `functions/src/projects.js`, `assets/css/90-project-workflow.css`):
  - Draft lịch chỉ bị xóa sau khi người dùng xác nhận; helper dùng chung cho nút Hủy, thoát drawer, chuyển tab và Back, đồng thời `beforeunload` chỉ cảnh báo khi giá trị thực sự khác canonical.
  - Listener lịch được hủy khi đổi project, chuyển archived hoặc rời Tracker; token vòng đời chặn callback cũ cập nhật project hiện tại.
  - Owner/Admin được sửa Comment và Hình thức thẩm định của project archived; user khác chỉ xem, media archived vẫn yêu cầu khôi phục.
  - Upload ảnh bắt buộc lấy được download URL sau tối đa hai lần thử; thất bại thì dọn file và không ghi Base64 vào Firestore.
  - Deep link project không tồn tại được đóng drawer và dọn URL; focus ring SharePoint dùng đúng single-sharp contract.
  - Cache-buster: `firebase-sync.js?v=20260831-02`, `core.js?v=20260831-02`, `tracker.js?v=20260831-03`, `90-project-workflow.css?v=20260831-02`, `storage-client.mjs?v=20260831-01`.
- **Rà soát & Hoàn thiện Pipeline Tab "Tổng quan & Chi tiết dự án"** (`assets/js/core.js`, `assets/js/tracker.js`, `app.html`, `scripts/`):
  - **Bảo toàn Scope `mine` khi xem chi tiết**:
    - Ngăn chặn ghi đè `trackerDashboardScope` khi người dùng mở chi tiết dự án từ danh sách "Công việc của tôi" (`scope = 'mine'`). Nút quay lại trên Toolbar tự động đổi nhãn *"Quay lại Công việc của tôi"* và điều hướng về đúng danh sách cá nhân.
  - **Dọn dẹp Realtime Listener khi rời tab Tracker**:
    - Bổ sung `window.stopProjectWorkItemsSubscription()` trong `core.js` khi chuyển sang các tab `roadmap`, `library`, `internal`, ngăn rò rỉ RAM và giảm thiểu lượt đọc Firestore không cần thiết.
  - **Thắt chặt Null-Safety & Chuẩn hóa Model**:
    - Nâng cấp `renderProjectAssigneeAvatar` xử lý an toàn giá trị `null/undefined` mà không ném ngoại lệ.
    - Chuẩn hóa `startDates` và `deadlines` thành `{}` mặc định trong `normalizeProjectData`.
  - **Tăng phiên bản Cache**:
    - Nâng `core.js` và `tracker.js` lên `v=20260831-01`.

- **Khắc phục lỗi chọn dự án FRT2 & Tối ưu bộ chọn ngày Deadline** (`assets/js/tracker.js`, `assets/js/core.js`, `assets/css/90-project-workflow.css`, `app.html`):
  - **Khắc phục triệt để lỗi không chọn được dự án Freetex FRT2**:
    - Chuẩn hóa gọi `selectProject` trong bảng ưu tiên: Dùng `getInlineJavaScriptLiteral(row.proj.id)` tránh lỗi JavaScript khi mã dự án chứa ký tự gạch dưới (`D2503_FRT2`).
    - Nâng cấp `getProjectById` theo 4 tầng ưu tiên tuyệt đối: (1) Khớp chính xác `id`, (2) Khớp chính xác slug `${code}_${shortName}`, (3) Khớp `code`, (4) Khớp `shortName`.
    - Bổ sung null-guard cho `themeIcon` và `themeBtn` trong `core.js` tránh lỗi khởi tạo UI.
  - **Thu hẹp thẻ chọn ngày/tháng/năm trong cột Deadline (Không mở rộng cột)**:
    - Giữ nguyên cột Deadline 125px theo thiết kế hệ thống.
    - Thu gọn khung `.pwi-date-picker` bên trong `.pwi-deadline-editor` còn 100px (chiều cao 26px, font size `var(--font-size-xs)`), hiển thị trọn vẹn `dd/MM/yyyy` không bị tràn viền.
  - **Căn giữa nội dung cột Deadline**:
    - Thiết lập `text-align: center;` cho `.pwi-work-deadline-cell` và `justify-items: center; text-align: center;` cho `.pwi-deadline-display`, giúp ngày deadline và nhãn trạng thái hạn (ví dụ: *Trễ 14 ngày*) căn giữa đồng bộ với tiêu đề cột.
  - **Bỏ thẻ gợi ý mẫu tiến độ ("Chưa có kế hoạch / Dùng mẫu làm gợi ý")**:
    - Loại bỏ thẻ gợi ý khởi tạo mẫu (`renderTemplateSuggestionCard`) trong tab *So sánh kế hoạch gốc và điều chỉnh*, giúp giao diện sạch sẽ, tập trung trực tiếp vào biểu đồ và trạng thái kế hoạch.
  - **Đồng bộ hóa điều hướng Tab & Bước thủ tục**:
    - Đảm bảo chuyển đổi qua lại giữa các bước thủ tục và các tab *Kết quả*, *So sánh kế hoạch*, *Nhật ký* luôn cố định đúng dự án Freetex mà không nhảy sang dự án khác.
- **Hoàn thiện & Tinh chỉnh giao diện Phân hệ Quản lý Tiến độ & So sánh Kế hoạch** (`assets/js/tracker.js`, `assets/js/schedule-manager.js`, `assets/css/10-tracker.css`, `app.html`):
  - **Chuyển thông tin tóm tắt xuống Gantt Topbar & Bỏ thẻ chip**:
    - Dời toàn bộ thông tin trạng thái kế hoạch, hạn KH gốc, hạn Revision, độ lệch, dự báo tạm tính và gợi ý thao tác từ thanh tiêu đề `<summary>` xuống thanh công cụ Gantt (`.plan-comparison-gantt-topbar`).
    - Bỏ các thẻ card/chip bao ngoài, chuyển thành dòng chữ thanh mảnh phân tách bằng dấu `|` (`.plan-comparison-meta-summary`).
    - Thống nhất 1 kích thước chữ chuẩn `var(--font-size-xs)` (12px) cho toàn bộ thanh topbar (bao gồm thông tin tóm tắt bên trái, nhãn thang đo và chú thích bên phải).
  - **Tối ưu thông báo Đề xuất điều chỉnh**:
    - Nâng cỡ chữ của banner đề xuất điều chỉnh (`.plan-proposal-strip-text`) lên 1 cỡ chuẩn `var(--font-size-sm)` (13px) kèm padding cân đối `8px 14px`.
  - **Khắc phục lỗi hiển thị tiêu đề Tháng ở đầu biểu đồ Gantt**:
    - Căn chỉnh mốc bắt đầu `ganttRangeStart` đồng bộ về `startOfWeek(ganttMin)` (Thứ 2), loại bỏ phần ngày lẻ của tháng trước gây co ép cột tháng đầu tiên.
    - Bổ sung định dạng nhãn tháng thông minh dựa trên độ rộng cột `span` và thêm `white-space: nowrap; overflow: hidden; text-overflow: ellipsis;` ngăn chặn hoàn toàn việc rớt dòng / tràn viền chữ.
  - **Chuẩn hóa & Làm gọn Popup Điều chỉnh tiến độ**:
    - Thu gọn vùng tiêu đề (`.comment-modal-head`: 10px 16px) và vùng nút hành động footer (`.comment-modal-actions`: 8px 16px 10px), loại bỏ khoảng trống thừa.
    - Bổ sung bộ **Gợi ý nhanh 6 lý do điều chỉnh** (`.tracker-note-suggestions-list`) dàn đều dạng lưới 3 cột cân xứng (`grid-template-columns: repeat(3, 1fr)`), tự động điền vào ô ghi chú khi click.
    - Tích hợp **Cảnh báo thiếu Kế hoạch gốc** (`.tracker-baseline-missing-warning`): Khi dự án chưa có Baseline, hiển thị cảnh báo giải thích rõ ràng lý do cần thiết lập mốc chuẩn cho dự án.
    - Tích hợp chuẩn form control `--control-height-md: 38px`, single sharp focus ring và dòng hướng dẫn 1 dòng gọn gàng, đồng bộ phong cách với toàn bộ hệ thống.
  - **Bổ sung tính năng Sửa lịch đầu việc hàng loạt (Batch Work Item Schedule Edit)**:
    - Bổ sung nút **`[📅 Sửa lịch]`** trên thanh *Danh sách đầu việc* (`pending-docs-actions`), cho phép người dùng mở nhanh chế độ chỉnh sửa cột Deadline của toàn bộ đầu việc trên bảng.
    - Cột Deadline chuyển thành bộ chọn ngày chuẩn định dạng Việt Nam `dd/MM/yyyy` (`.pwi-date-picker`), kèm picker ẩn và tự động snap ngày làm việc nếu chọn vào ngày nghỉ/lễ.
    - **Phân tách độc lập hoàn toàn với Lịch thủ tục**: Khi bật "Sửa lịch" ở danh sách đầu việc, khung thông tin lịch của thủ tục cha ở trên vẫn giữ nguyên trạng thái khóa (`disabled`), không kích hoạt popup cascade hay tạo Revision thủ tục thừa, chỉ lưu đúng kế hoạch deadline của các đầu việc con khi bấm `[💾 Lưu lịch]`.
    - Thống nhất thuật ngữ trong Drawer: Đổi "Sửa kế hoạch" thành "Sửa lịch" (`projectWorkflow.drawer.editPlan`).
  - **Tạo Revision kế hoạch dự án (`R1`, `R2`...) cho MỌI bước thủ tục (Bước 1–8)**:
    - Sửa `resolveProjectScheduleVersionIntent` và `saveStepScheduleDraft`: Khi dự án đã có Baseline, mọi thao tác điều chỉnh lịch ở bất kỳ bước nào (1 đến 8) đều được ghi nhận tạo Revision kế hoạch dự án (`R1`, `R2`...) với ghi chú mốc điều chỉnh tương ứng, giúp tab "So sánh kế hoạch gốc và điều chỉnh" phản ánh đúng và đủ tất cả các đợt thay đổi.
    - Giữ nguyên giao diện Popup: Chỉ Bước 1 & 2 mới hiển thị dropdown chọn *Revision Mẫu tiến độ chuẩn (Template Revision)* và nút "Áp dụng tiến độ chuẩn" để cascade toàn dự án; Bước 3 trở lên ẩn dropdown chọn mẫu và tự động chuyển thành nút "Lưu lịch".
  - **Tự động Snap ngày làm việc hợp lệ (Auto-snap to Working Days)**:
    - Bổ sung hàm `snapToProjectWorkingDay` tích hợp chặt chẽ vào các bộ chọn ngày (cả Popup điều chỉnh lịch thủ tục và Drawer sửa deadline đầu việc).
    - Khi người dùng nhập hoặc chọn ngày rơi vào Thứ 7, Chủ Nhật hoặc ngày nghỉ lễ theo lịch dự án, hệ thống tự động dịch chuyển/snap sang ngày làm việc hợp lệ tiếp theo (Thứ 2) và hiển thị thông báo nhẹ (toast) thay vì chặn lưu.
  - **Điều phối & Xử lý xung đột khung ngày giữa Thủ tục và Đầu việc con**:
    - Khi điều chỉnh lịch thủ tục, các đầu việc con được tự động tính toán đồng bộ theo khung thời gian mới.
    - Trong Drawer chi tiết đầu việc, khi phát hiện deadline đầu việc vượt khung thời gian của thủ tục, hệ thống hiển thị cảnh báo trực quan kèm liên kết/nút bấm nhanh `[Sửa lịch thủ tục]` giúp người dùng mở ngay popup sửa lịch bước thủ tục mà không bị gián đoạn luồng làm việc.
  - **Gantt So sánh Kế hoạch gốc và Điều chỉnh**:
    - Cố định Topbar và Chú thích trên Gantt So sánh khi cuộn ngang.
    - Cung cấp 3 thang đo thời gian: Ngày (28px), Tuần (92px), Tháng (144px).
    - Tự động so sánh Kế hoạch gốc hiện hành (`baselinePlanId`) với Revision mới nhất sau Baseline; hỗ trợ chuyển đổi Baseline mượt mà.
  - **Vạch mốc "Hôm nay" & Hiển thị Thực tế trên Gantt**:
    - Bổ sung vạch gióng dọc "Hôm nay" (`.tracker-chart-gantt-today-line`) màu đỏ mảnh đánh dấu ngày hiện tại trên timeline Gantt.
    - Thể hiện trạng thái/ngày hoàn thành thực tế khi thủ tục đã hoàn thành hoặc đầu việc đã check-in.
- **Chuẩn hóa giao diện Kế hoạch đầu việc trong Drawer (Không nhảy UI & Chuẩn Ngày/Tháng/Năm)** (`assets/css/90-project-workflow.css`, `assets/js/tracker.js`, `app.html`):
  - **Không nhảy UI (Zero Layout Shift)**: Toàn bộ thông tin kế hoạch đầu việc gồm `Thời lượng đầu việc`, `Bắt đầu đầu việc`, `Deadline đầu việc`, các nút hành động `[Lưu]`, `[Hủy]` và nhãn `[Trạng thái]` được ghim cố định trên **1 hàng duy nhất** (`min-height: 52px; flex-wrap: nowrap;`) ở cả 2 trạng thái Xem và Chỉnh sửa. Chiều cao và vị trí hoàn toàn không bị trượt/nhảy khi chuyển đổi.
  - **Thẳng hàng ngang tuyệt đối**: Dòng tiêu đề (`dt`) được cố định `height: 14px; line-height: 14px;` nằm trên 1 đường thẳng chuẩn ở trên; dòng giá trị (`dd`) được cố định `height: 28px; line-height: 28px;` thẳng hàng hoàn hảo với ô input và các nút hành động ở dưới.
  - **Thứ tự cột chuẩn xác**: Đảo vị trí hiển thị: `Thời lượng đầu việc` -> `Bắt đầu đầu việc` -> `Deadline đầu việc`.
  - **Đồng bộ ô chọn ngày theo RULE Ngày/Tháng/Năm (`dd/MM/yyyy`)**: Tích hợp component `.pwi-date-picker` với ô hiển thị dạng `[ dd/MM/yyyy 📅 ]` đi kèm native date picker ẩn, cho phép chọn ngày qua lịch hoặc nhập trực tiếp `dd/MM/yyyy`, không để browser locale tự quyết định.
  - **Loại bỏ flicker/nhảy màn hình nền**: Khi bấm "Sửa kế hoạch" hay thay đổi ngày trong Drawer, `refreshProjectScheduleViews` chỉ cập nhật riêng Drawer (`drawerOnly: true`), bảo toàn nguyên vẹn DOM và vị trí cuộn của trang chính.
- Nâng cấp và chuẩn hóa **Gantt So sánh Kế hoạch gốc và Điều chỉnh** (`schedule-manager.js`, `10-tracker.css`, `app.html`):
  - **Cố định thanh công cụ và chú thích**: Tách thanh topbar (`.plan-comparison-gantt-topbar`) ra ngoài vùng cuộn ngang (`.plan-comparison-gantt-wrap`), gom chung vào container `.plan-comparison-gantt-container`. Khi người dùng kéo trượt ngang timeline, thanh công cụ, bộ chọn thang đo và chú thích luôn được ghim cố định ở đầu biểu đồ, hoàn toàn không bị trượt hay lệch giao diện.
  - **Hỗ trợ kéo trượt tự do & cuộn ngang con trỏ**: Tích hợp engine kéo trượt pointer drag scroll (`initScheduleGanttPan` với `setPointerCapture`, `onpointermove`) và cuộn ngang `onwheel`, trạng thái con trỏ trực quan `grab`/`grabbing`.
  - **Bộ lọc thang đo 3 chế độ (Ngày / Tuần / Tháng)**: Chuyển đổi linh hoạt giữa Ngày (28px/ngày nhóm theo Tháng, highlight Thứ/Lễ/Cuối tuần/Hôm nay), Tuần (92px/tuần ISO nhóm theo Tháng với ngày định dạng `dd/MM`), Tháng (144px/tháng nhóm theo Năm).
  - **Làm gọn các cột thông tin**: Căn chỉnh độ rộng các cột STT (46px), Thủ tục (260px), Số ngày (52px), Bắt đầu (80px), Kết thúc (80px) với các ô STT và Ngày/Số ngày được ghim sticky mép trái, căn giữa và font chữ `var(--font-size-xs)` thanh mảnh, tối ưu diện tích cho timeline Gantt.
  - **Màu sắc và độ mờ thanh Gantt**: Quy định màu Kế hoạch gốc là **xanh dương** (`#2563eb`), Kế hoạch điều chỉnh là **xanh lá** (`#16a34a`), giảm độ mờ (opacity: 82%) thanh mảnh, dịu mắt và nổi bật văn bản bên trong; chú thích đồng bộ màu xanh dương và xanh lá với font chữ `var(--font-size-sm)` (12px) rõ ràng.
  - **Bộ lọc thang đo và Chú thích góc phải**: Đưa bộ chọn thang đo `[Thang đo: Ngày / Tuần / Tháng]` nằm cạnh phần chú thích `[• Kế hoạch gốc • ĐC 1 / Chưa có kế hoạch điều chỉnh]` ở góc phải thanh công cụ.
  - **Nút thu gọn/mở rộng đồng bộ**: Cả 3 tab thông tin chi tiết dự án (**Kết quả thủ tục**, **So sánh kế hoạch gốc và điều chỉnh**, **Nhật ký hoạt động**) đều được tích hợp nút thu gọn dạng chevron `<i class="fa-solid fa-chevron-down ..."></i>` ở góc phải header, hỗ trợ đóng/mở nội dung mượt mà, đồng bộ trải nghiệm người dùng.
  - **Tăng cỡ chữ tab dự án**: Nâng cỡ chữ của 3 tab thông tin chi tiết dự án (Kết quả thủ tục, So sánh kế hoạch, Nhật ký) lên 14px (`var(--font-size-base)`) in đậm sắc nét.
- Popup **Điều chỉnh Tiến độ của thủ tục pháp lý** (`tracker.js`, `10-tracker.css`):
  - Tiêu đề đã đổi từ `Áp dụng tiến độ chuẩn?` để phản ánh đúng thao tác điều chỉnh lịch.
  - Ngày bắt đầu/kết thúc luôn hiển thị `dd/MM/yyyy`; dữ liệu lưu/RPC vẫn là ISO `yyyy-MM-dd`. Ô hiển thị và native date picker ẩn đi cùng nhau, do đó định dạng không bị đổi theo cài đặt vùng của máy người dùng.
  - Hai ngày trong popup là ngày của **thủ tục đang sửa**, lấy trực tiếp từ `startDates[stepId]` và `deadlines[stepId]`; tuyệt đối không dùng ngày kết thúc của toàn dự án làm giá trị hiển thị. Khi áp dụng Mẫu tiến độ, lịch các thủ tục còn lại được tính từ thủ tục mốc sau khi lưu.
  - **Popup Sửa lịch thống nhất cho mọi thủ tục** (29/08/2026): `canOfferTemplateCascade` chấp nhận mọi bước thuộc lộ trình của dự án; trước đó chỉ Bước 1/2 đợt CP lần đầu mới mở popup. Popup hiện `Ngày bắt đầu`/`Ngày kết thúc` của thủ tục, nút gạt "Kế hoạch gốc" luôn hiển thị và ô "Thông tin mốc tiến độ điều chỉnh" là bắt buộc khi tắt gạt.
  - **Dropdown Revision tiến độ chỉ còn ở Bước 1/2**: `showTemplateCascadeChoice` nhận `showRevisionSelect` (`['1','2']`); Bước 3 trở lên không tải danh sách Revision, ẩn cả dropdown lẫn nút "Áp dụng tiến độ chuẩn", chỉ giữ nút "Lưu lịch".
  - **Không phát sinh Revision cho bước ngoài 1/2**: `resolveProjectScheduleVersionIntent` nhận cờ `allowRevision`; khi tắt, lưu lịch thủ tục 3+ chỉ cập nhật lịch canonical và dùng ghi chú mốc điều chỉnh làm `reason`, không tạo Kế hoạch gốc/Revision phiên bản.
  - **Mặc định nút gạt Kế hoạch gốc theo Baseline thật** (29/08/2026): `getProjectScheduleSetupDefaults` đổi điều kiện từ "chưa có ngày lưu" sang "chưa có Baseline" nên dự án đã lưu lịch nhưng chưa xác nhận Baseline vẫn thấy nút gạt bật sẵn ở lần sửa tiếp theo; dòng chú thích lần thiết lập đầu được bỏ khỏi popup. Bật gạt khi đã có Baseline tạo Revision mới với `setAsBaseline: true` và Revision đó trở thành Kế hoạch gốc hiện hành.
  - Bất cứ sửa đổi Tracker UI nào cũng phải tăng phiên bản tệp CSS/JS trong `app.html`, tránh Production giữ cache giao diện cũ.
  - Quy tắc bắt buộc này nằm trong `AGENTS.md` và `.agents/rules/ui-consistency-rules.md`, có test hồi quy tại `scripts/test-project-overview-workflow.js`.
- Tối ưu tỷ lệ chiều cao, độ giãn hàng và cỡ chữ 2 thẻ Tổng quan Dashboard (`assets/css/10-tracker.css`, `scripts/test-project-overview-workflow.js`):
  - Phân bổ lại chiều cao lưới của cột bên phải (`.tracker-chart-focus-side`): Chuyển từ tỷ lệ cứng 50%/50% sang `grid-template-rows: auto minmax(0, 1fr)`.
  - **Thẻ Điểm nghẽn dự án (trên)**: Donut chart đường kính 104px, danh sách 4 điểm nghẽn dùng `justify-content: space-between; height: 104px` phân bổ đều và cân đối từ mép trên đến mép dưới mà không làm tăng chiều cao tổng thể của thẻ.
  - **Thẻ Lịch sắp tới (3 mục) (dưới)**: Tinh chỉnh cỡ chữ chuẩn (`var(--font-size-sm)` 13px cho tiêu đề thủ tục và `var(--font-size-xs)` 12px cho tên dự án), hộp ngày `34px × 34px`, khoảng giãn dòng `padding: 5px 0; gap: 9px;` giúp hiển thị trọn vẹn cả 3 mục (bao gồm mục thứ 3 `2/10`) mà không bị cắt mép dưới hay tràn khung.
- Đồng bộ Logo DINCO và Tiêu đề chuẩn trên thanh Header Quản trị hệ thống (`admin-users.html`, `assets/css/auth-portal.css`):
  - Thay thế icon chiếc cân cũ bằng Logo DINCO không viền (`/assets/images/logo-dinco.png`) với chiều cao `35px` (desktop), `26px` (mobile).
  - Đồng bộ tiêu đề cấp 1 và cấp 2 giống hệt trang chính: `Thông tin pháp lý dự án đầu tư xây dựng` và `Quản lý văn bản, quy trình, tiến độ và cảnh báo pháp lý dự án`.
  - Giữ chuẩn i18n đa ngôn ngữ (VI/EN/ZH) tự động cập nhật theo ngôn ngữ đã chọn.
- Thay thế icon Header bằng Logo DINCO (`app.html`, `00-base.css`, `50-workflow-theme.css`, `60-mobile.css`):
  - Thay thế icon chiếc cân cũ bằng Logo DINCO (`/assets/images/logo-dinco.png`).
  - Thiết kế logo không viền (borderless, transparent background), hiển thị tự nhiên và liền mạch trên thanh header.
  - Tối ưu kích thước hiển thị cân đối (+10% chiều cao, 35px trên Desktop và 26px trên Mobile) giúp bộ nhận diện thương hiệu rõ nét, đồng bộ với tiêu đề và thanh công cụ.
- Luồng thiết lập Kế hoạch gốc/Ban đầu (`tracker.js`, `projects.js`, `work-item-schedules.js`, `schedule-manager.js`):
  - Dự án mới chỉ giữ khung Mẫu tiến độ gồm thời lượng và dependency; chưa tự sinh ngày thực hiện, Baseline hoặc Revision.
  - Popup `Áp dụng tiến độ chuẩn?` nhận Ngày bắt đầu/Ngày kết thúc dự án và lựa chọn Kế hoạch gốc. Nút gạt Kế hoạch gốc bật sẵn cho đến khi dự án có Baseline thật (kể cả khi lịch chưa phiên bản hóa đã lưu); sau đó mặc định tắt nhưng người dùng vẫn có thể bật để đưa Revision mới thành Baseline hiện hành — Baseline cũ vẫn giữ trong lịch sử so sánh. Chú thích "Lần thiết lập đầu được bật sẵn; các lần sau mặc định tắt" đã được bỏ khỏi popup.
  - Khoảng ngày dự án được lưu cùng lịch canonical và sống sau reload. Baseline cũ vẫn giữ trong lịch sử; Gantt so sánh dùng Baseline hiện hành theo `baselinePlanId` và Revision mới nhất sau đó.
  - Auth RPC bổ sung trường hẹp `projectStartDate`, `projectEndDate`, `setAsBaseline`; không mở rộng quyền hoặc cho phép client ghi trực tiếp Firestore.
- Đồng bộ thanh cuộn và bố cục modal **Phân công đầu việc** (`assets/css/90-project-workflow.css`):
  - Khắc phục lỗi danh sách đầu việc áp dụng ở cột bên phải bị tràn dài xuống dưới, che khuất và đẩy footer (nút "Lưu phân công", "Hủy") ra ngoài màn hình.
  - Sửa lỗi các đầu việc có nội dung dài nhiều dòng bị co rút, đè chữ chồng lấn lên đầu việc bên dưới: bổ sung `flex-shrink: 0; align-items: flex-start; height: auto; padding: 10px 12px;`, thiết lập `line-height: var(--line-height-normal); word-break: break-word; white-space: normal;` cho tên đầu việc và căn chỉnh checkbox cố định ở dòng đầu tiên (`margin: 2px 0 0 0; align-self: flex-start;`).
  - Cố định chiều cao và kích hoạt thanh cuộn dọc mượt mà (`height: 328px; max-height: 328px; overflow-y: auto`) cho `.pwi-assignee-item-list`, cân bằng chuẩn xác với cột bên trái (280px danh sách + 48px thanh tìm kiếm).
  - Chuẩn hóa cấu trúc hàng `grid-template-rows: auto minmax(0, 1fr) auto` trên `.pwi-assignee-dialog` và áp dụng viền focus sắc nét đồng bộ (`Single Sharp Focus Ring`) cho ô tìm kiếm.
  - Tinh chỉnh bố cục responsive trên mobile (`<= 640px`), ngăn ngừa chồng lấn và đảm bảo hiển thị trọn vẹn cả hai danh sách.
- Sửa lỗi xem văn bản pháp lý (PDF) và biểu mẫu (DOCX) trực tuyến (`.vercelignore`):
  - Khắc phục lỗi 404 khi người dùng bấm "Mở văn bản" (PDF) hoặc "Xem biểu mẫu" (DOCX Office Online Viewer) trong ứng dụng.
  - Nguyên nhân: Tệp `.vercelignore` trước đó vô tình khai báo bỏ qua thư mục `Tai_lieu_phap_ly_du_an`, khiến Vercel không tải 108 tệp văn bản và biểu mẫu lên Production.
  - Đã loại bỏ `Tai_lieu_phap_ly_du_an` khỏi `.vercelignore` và triển khai lại toàn bộ 467 tệp lên Vercel Production (`https://legal.dacvn.top/app`). Kiểm tra trực tiếp cả PDF và DOCX preview đều trả về HTTP 200 OK.
- Responsive **Ma trận tiến độ tổng quan (Dự án × Thủ tục)** (`60-mobile.css`, `test-project-overview-workflow.js`):
  - Ở mobile `<= 768px`, header ma trận chuyển hẳn sang một cột để bộ chọn kiểu xem không còn bị chú giải ép về chiều rộng `0px`; chú giải dùng lưới hai cột gọn và không đè chữ.
  - Tên thủ tục được phép xuống tối đa hai dòng; ô ma trận dùng chiều cao chạm chuẩn. Khi có nhiều dự án, chỉ vùng ma trận cuộn ngang và không tạo tràn ngang toàn trang.
  - Test hồi quy khóa grid header, overflow nội bộ, độ rộng cột thủ tục và quy tắc xuống dòng. Live test bắt buộc tại 390×844, 360×800 và đối chiếu Desktop 1366×768, 1920×1080.
- Thông báo sau khi tạo dự án (`assets/js/tracker.js`):
  - Nếu dự án đã lưu thành công nhưng bước tải logo/ảnh phối cảnh gặp lỗi, hệ thống không còn mở popup trình duyệt chứa lỗi kỹ thuật.
  - Giao diện hiển thị toast nhẹ: `Đã tạo dự án. Nếu có nhu cầu thay đổi, vui lòng bổ sung lại trong phần Chỉnh sửa dự án.`; dự án vừa tạo vẫn được giữ nguyên.
  - Metadata ảnh chưa đồng bộ được hoàn nguyên khỏi state cục bộ để không xuất hiện ảnh tạm rồi mất sau F5 và không chặn bước lưu trữ tiếp theo.
  - Kiểm thử hồi quy nằm trong `scripts/test-project-overview-workflow.js`, bao phủ lỗi upload/lỗi lưu metadata ở cả danh sách đang thực hiện/đã thực hiện; xác nhận không gọi `alert`, chỉ phát đúng một toast và dự án không bị xóa khỏi danh sách.
- Tạo dự án mới khi workspace có dự án lưu trữ (`functions/src/projects.js`):
  - `saveProjectsAggregate` vẫn nhận aggregate đầy đủ để tương thích client hiện tại, nhưng khi payload có dự án mới, mọi dự án đã lưu trữ tồn tại từ trước được lấy lại nguyên trạng authoritative của server. Sai lệch cục bộ không liên quan vì vậy không còn chặn thao tác tạo mới và cũng không thể ghi đè kho lưu trữ.
  - Lưu aggregate không được tự tạo lại active marker cho dự án có `lifecycleStatus: archived`. Chỉnh sửa trực tiếp dự án lưu trữ khi không có thao tác tạo mới vẫn bị từ chối; tombstone, biên nhận xóa vĩnh viễn và quyền `project.create` tiếp tục được kiểm tra như trước.
  - Kiểm thử hồi quy nằm trong `functions/test/projects.test.js`, bao phủ cả việc bảo toàn dữ liệu archived và không tái tạo marker hoạt động.
- Vòng đời Firebase Auth/Firestore Permission (`firebase-sync.js`, `core.js`, `internal-data.js`, `shared-resource-upload.js`, `tracker.js`):
  - `getAccessProfile` dùng single-flight theo UID để nhiều nơi cùng khởi động chỉ chia sẻ một lần đọc token/member/policy/quyền dự án; kết quả cũ không được ghi cache sau sign-out hoặc đổi tài khoản.
  - Reload thông thường không ép làm mới ID token. Chỉ làm mới khi Firebase Auth đã xác minh email nhưng claim `email_verified` còn cũ. Owner không cần gọi danh sách quyền theo dự án; các vai trò còn lại vẫn tải grant để bảo toàn quyền bổ sung theo từng dự án.
  - Timeout khởi động chỉ giới hạn thời gian chờ lần phát Auth đầu tiên; khi Auth đã trả user, việc tải quyền/dự án chậm không còn bị timeout hủy nhầm.
  - Trạng thái quyền đồng bộ trong `internal-data.js` chỉ đọc cache dùng chung, không gọi API bất đồng bộ khi render. Danh mục KCN/CCN chỉ tải sau khi quyền sẵn sàng và người dùng tương tác.
  - Listener tài liệu dùng chung được quản lý theo UID/generation, chống tạo trùng, dọn sạch khi mất quyền/đổi tài khoản và cho phép thử lại riêng scope bị lỗi. Tab Dự án đã thực hiện không còn gọi trực tiếp Firestore cho dữ liệu dự án lưu trữ vốn bị Rules khóa; kết quả được lấy qua Auth RPC.
  - Kiểm thử hồi quy bao phủ login/reload, single-flight, token claim cũ, sign-out/đổi UID, lỗi listener từng phần, quyền bổ sung theo dự án, timeout Auth và request Firestore của dự án lưu trữ.
- Nâng cấp và tinh chỉnh giao diện **Xuất báo cáo tiến độ pháp lý dự án** (`tracker.js`, `i18n.js`, `app.html`):
  - **Song ngữ Việt - Anh toàn diện**:
    - Tiêu đề & Thông tin đầu trang: Bổ sung song ngữ `Báo cáo tiến độ pháp lý dự án / Project legal progress report`, `Thời điểm xuất / Generated at`.
    - Thẻ tóm tắt tiến độ (Metrics) & Khối thông tin dự án (Project Info Grid): 100% nhãn song ngữ (Tiến độ tổng thể / Overall progress, Đầu việc hoàn thành / Completed work items, Thủ tục hoàn thành / Completed procedures, Trạng thái dự án / Project status, Tên dự án / Project name, Chủ đầu tư / Investor, Địa chỉ dự án / Project address, Quy mô / Scale).
    - Bảng 1 (Tổng hợp các bước thủ tục): Toàn bộ 8 thủ tục hiển thị song ngữ với phụ đề tiếng Anh bên dưới tên tiếng Việt; nhãn cột và trạng thái song ngữ.
    - Bảng 2 (Gantt chart tiến độ): Tên thủ tục hiển thị song ngữ (tiêu đề tiếng Việt + phụ đề tiếng Anh + khoảng ngày); header Tháng/Năm và tuần `W1..WN` rõ ràng.
    - Bảng 3 (Chi tiết đầu việc): Toàn bộ 54/60 đầu việc pháp lý hiển thị song ngữ với phụ đề tiếng Anh (`<strong class="report-bilingual-main">...</strong><small class="report-bilingual-sub">...</small>`), bước thủ tục song ngữ, người phụ trách song ngữ (`Chưa phân công / Unassigned`), trạng thái và thời hạn song ngữ.
  - **Loại bỏ Footer báo cáo**: Xóa bỏ hoàn toàn khối `.report-footer` (URL nguồn và dòng chữ `Báo cáo được tạo tự động...`), tạo phần kết trang sạch sẽ, chuyên nghiệp.
  - **Khối thông tin dự án (Project Info Grid)**: Tinh gọn còn đúng 4 trường thông tin cốt lõi (Tên dự án, Chủ đầu tư, Địa chỉ dự án, Quy mô) trên 1 hàng 4 cột sắc nét; loại bỏ các trường thừa; triển khai hàm `formatProjectReportAddress` tự động chống lặp thông tin Khu công nghiệp / Tỉnh thành khi trường địa chỉ chi tiết đã bao gồm các thông tin này.
  - **Bảng Gantt tiến độ thủ tục**:
    - Cột STT: Thu gọn chiều rộng tối ưu (`30px`), hiển thị số thứ tự `1..8` căn giữa rõ ràng; header `STT / No.`.
    - Dải tiêu đề Tháng/Năm: Tăng chiều cao lên `56px` (`28px` cho tháng, `28px` cho tuần), định dạng tháng gọn gàng `Tháng/Năm` (ví dụ `11/2026`, `12/2026`...).
    - Dải tiêu đề Tuần: Định dạng tuần chuẩn `W1`, `W2`, `W3`... kèm ngày bắt đầu tuần `dd/MM` bên dưới, giãn cách thoáng và không bị đè chữ.
    - Loại bỏ đường Gantt line/dependency arrows để giữ biểu đồ tiến độ thanh thoát, trực quan.
    - Đảm bảo in / lưu PDF chuẩn A4 landscape sạch đẹp, đồng bộ typography và CSS tokens.
- Tinh chỉnh giao diện **Quản trị Mẫu tiến độ & Lộ trình** (`auth-portal.css`, `admin-users.html`, `admin-governance.js`, `i18n.js`, `i18n-governance-catalog.js`):
  - **Menu Sidebar Quản trị**: Rút gọn nhãn thành `Tiến độ / Lộ trình` (EN: `Schedule / Roadmap`, ZH: `进度 / 路线图`).
  - **Tiêu đề Mẫu tiến độ**: Thiết lập `white-space: nowrap` và `min-width: max-content` để `Reference Gantt for new projects` / `Gantt tham khảo cho dự án mới` luôn nằm trên 1 hàng duy nhất trên desktop.
  - **Ô nhập Tên Revision**: Giới hạn `max-width: 280px` và `flex: 0 1 260px` để không bị co giãn quá rộng.
  - **Nút Thêm đầu việc**: Tiếng Việt giữ `+ Thêm đầu việc`, tiếng Anh rút gọn `+ Work item`, tiếng Trung `+ 工作项`.
  - **Thẻ số lượng đầu việc**: Thiết lập chiều rộng cố định `86px` (`flex: 0 0 86px`, `box-sizing: border-box`) cho thẻ đếm đầu việc (`3 đầu việc`, `10 đầu việc`...), đảm bảo tất cả hàng thủ tục căn thẳng tắp hàng dọc.
- Chuẩn hóa toàn diện **Tên tệp lưu trữ trên Firebase Storage** (`firebase-sync.js`, `storage.rules`, `app.html`, `test-firebase-project-sync.js`):
  - **100% Dấu gạch dưới `_`**: Loại bỏ hoàn toàn dấu gạch ngang `-`, khoảng trắng và ký tự lạ trong tên file vật lý trên Storage.
  - **Dấu thời gian thu gọn (`YYMMDD_HHmmss`)**: Định dạng ngày giờ trực quan (NămThángNgày_GiờPhútGiây), tự động sắp xếp theo thứ tự thời gian tự nhiên, kèm cơ chế chống trùng đè cùng giây (`_01`, `_02`).
  - **Bộ từ điển viết tắt chuyên ngành Xây dựng & Pháp lý**: Tự động chuyển đổi các thuật ngữ dài thành chữ viết tắt chuẩn:
    - Tiền tố: `kq` (kết quả/giấy phép), `chk` (check-in đầu việc), `doc` (tài liệu/bản vẽ), `vb` (văn bản pháp luật), `bm` (biểu mẫu nội bộ), `hsnl` (hồ sơ năng lực), `logo` (logo dự án), `render` (phối cảnh 3D).
    - Bước & Đợt: `b1..b8` (thay vì `buoc1` hay `step_1`), `goc` (initial), `dc1..dcN` (amendments).
    - Thuật ngữ kỹ thuật: `TMB` (Tổng mặt bằng), `GPXD` (Giấy phép xây dựng), `BCNCKT` (Báo cáo nghiên cứu khả thi), `DTM` (Đánh giá tác động môi trường), `PCCC` (Phòng cháy chữa cháy), `BV_TKCS` (Bản vẽ thiết kế cơ sở), `BV_QH_TMB_1_500` (Bản vẽ quy hoạch tổng mặt bằng 1/500)...
  - **Mẫu tên tệp thực tế**:
    - Giấy phép ban đầu: `kq_D2503_FRT2_b1_goc_GPXD_GD1_260826_154530.pdf`
    - Giấy phép điều chỉnh: `kq_D2503_FRT2_b1_dc1_GPXD_260826_154530.pdf`
    - Check-in đầu việc: `chk_D2503_FRT2_b1_BCNCKT_260826_154530.pdf`
    - Tài liệu / bản vẽ: `doc_D2503_FRT2_b2_BV_QH_TMB_1_500_260826_154530.dwg`
    - Văn bản pháp luật: `vb_15_2021_ND_CP_ND_quan_ly_xay_dung_260826_154530.pdf`
    - Biểu mẫu nội bộ: `bm_Mau_01_To_trinh_TD_TKCS_260826_154530.docx`
    - Hồ sơ năng lực: `hsnl_DINCO_Dinco_Profile_260826_154530.pdf`
    - Logo & Phối cảnh: `logo_D2503_FRT2_260826_154530.png`, `render_D2503_FRT2_260826_154530.jpg`
  - **Bảo toàn tên gốc tiếng Việt**: Tên gốc tiếng Việt có dấu đầy đủ (`customMetadata.originalName`) được bảo toàn tuyệt đối, người dùng luôn xem và tải về máy với tên ban đầu chuẩn xác.
- Triển khai **Hệ thống Sublink Clean URL / Path-based Routing** toàn diện (`vercel.json`, `ui-state.js`, `tracker.js`, `core.js`, `library.js`, `test-ui-state.js`, `test-tracker-deep-linking.js`):
  - **Cấu trúc URL Sublink đẹp**:
    - Dự án & Bước & Đầu việc: `/app/du-an/:projectId` (e.g. `/app/du-an/D2503_FRT2`), `/app/du-an/:projectId/buoc-:stepId` (e.g. `/app/du-an/D2503_FRT2/buoc-1`), `/app/du-an/:projectId/buoc-:stepId/dau-viec-:item` (e.g. `/app/du-an/D2503_FRT2/buoc-1/dau-viec-2`).
    - Phân hệ khác: `/app/du-an-da-thuc-hien` (scope completed), `/app/cong-viec-cua-toi` (scope mine), `/app/quy-trinh` (tab roadmap), `/app/van-ban` (tab library), `/app/du-lieu` (tab internal).
  - **Server Rewrite Vercel (`vercel.json`)**: Thêm rule rewrite `/app/:path*` -> `/app.html` cho phép người dùng truy cập trực tiếp hoặc F5 bất kỳ sublink nào mà không bị lỗi 404.
  - **Client Router (`ui-state.js`)**: `readUiState` và `buildUiStateUrl` tự động phân tích và sinh Clean URLs, đồng thời bảo toàn khả năng tương thích ngược 100% cho các query params cũ (`?project=...&step=...`).
  - **Flexible Project Lookup (`tracker.js`)**: Nâng cấp `getProjectById` và `getProjectSlug` để tìm kiếm thông minh theo cả `id`, `code`, `shortName`, và slug kết hợp `${code}_${shortName}`.
- Sửa lỗi F5 reload bị quay về trang chủ Dashboard (`library.js`, `core.js`, `test-tracker-deep-linking.js`):
  - **Nguyên nhân**: Trong `library.js`, hàm khởi động `launchApplication()` sau khi `await initProjectCloudSync()` (vốn đã gọi `renderAuthorizedProjectWorkspace()` và khôi phục đúng dự án/bước từ URL qua `restoreTrackerStateFromUrl`) lại tiếp tục gọi `switchTab('tracker')` vô điều kiện. Việc gọi `switchTab('tracker')` kích hoạt `showProjectDashboard()`, xóa sạch tham số `project`, `step`, `item` trên URL và chuyển giao diện về Dashboard.
  - **Khắc phục**: Sửa `launchApplication()` chỉ gọi `switchTab(initialTab, { syncHistory: false })` khi `initialTab !== 'tracker'`. Khi ở phân hệ tracker, `initProjectCloudSync()` hoặc `renderAuthorizedProjectWorkspace()` trực tiếp bảo toàn và khôi phục chính xác dự án và bước từ URL query parameters (`?project=...&step=...`) mà không bị xóa hay ghi đè.
- Tối ưu phản hồi tức thì cho thao tác **Sửa lịch tiến độ thủ tục** (`tracker.js`, `firebase-sync.js`):
  1. Loại bỏ hiện tượng phản hồi chậm (độ trễ 1-3s) khi người dùng bấm nút `[Sửa]` ở Bước 1 & Bước 2:
     - **In-memory Caching & Parallel Fetching**: Trong `firebase-sync.js`, thêm cache bộ nhớ (`_scheduleTemplateCache`) cho `getDefaultScheduleTemplate` và `listDefaultScheduleTemplateRevisions` (kèm cơ chế chống gọi trùng lặp promise và tự xóa cache khi lưu mẫu mới). Trong `showTemplateCascadeChoice`, chuyển sang `Promise.all` song song thay vì gọi tuần tự 2 roundtrip RPC.
     - **Background Prefetching**: Trong `selectProject`, tự động nạp ngầm mẫu tiến độ và danh sách revision ngay khi người dùng xem dự án; khi người dùng bấm `[Sửa]`, dữ liệu đã có sẵn trong bộ nhớ để mở popup / mở chế độ sửa trong <1ms.
     - **Instant Visual Feedback**: Khi bấm nút `[Sửa]`, nút hiển thị ngay biểu tượng spinner (`fa-spinner fa-spin`) và tạm khóa để phản hồi tương tác lập tức cho người dùng.
- Chuẩn hóa đồng bộ giao diện **Kết quả thủ tục** (Chi tiết dự án) & **Dự án đã thực hiện** (`tracker.js`, `10-tracker.css`, `functions/src/project-acceptance-results.js`):
  1. Trong cả 2 phân hệ (tab "Kết quả thủ tục" trong Chi tiết dự án và ma trận "Dự án đã thực hiện"), 11 thủ tục pháp lý áp dụng chung quy cách hiển thị thẻ chip embed gọn gàng và tinh tế:
     - Thẻ chip kết quả (`.tracker-completed-embed-label`) được thiết kế chiếm trọn chiều rộng ô (`width: 100%`, `display: flex`, căn giữa), bo viền góc nhẹ theo token hệ thống (`--radius-control: 5px`), có border và box-shadow nhẹ nhàng, trang nhã.
     - Khi có **1 Giấy phép/Kết quả**: Thể hiện embed nguyên ô dưới dạng chip `CP lần đầu` (hoặc tên đợt tương ứng), nhúng trực tiếp Link SharePoint (icon Microsoft) hoặc Tệp đính kèm (icon đính kèm) để mở/tải tức thì. Loại bỏ các dòng text phụ bên dưới; số hiệu và trích yếu được đưa vào `title` tooltip của chip để hiển thị đầy đủ khi hover.
     - Khi có **từ 2 Giấy phép/Kết quả trở lên** (thủ tục có đợt điều chỉnh): Tự động chia ô thành 2..n hàng con tương ứng (`.tracker-completed-iteration-entry` phân cách bởi đường kẻ nét đứt), mỗi hàng là 1 thẻ chip embed full-width (`CP lần đầu`, `Điều chỉnh 1`, `Điều chỉnh 2`...) độc lập.
     - Khi **chưa có kết quả**: Hiển thị ghi chú "Chưa có kết quả" sạch sẽ.
  2. Sửa lỗi thêm/lưu đợt điều chỉnh trong popup Cập nhật kết quả:
     - Backend `project-acceptance-results.js` chỉ chấp nhận các đợt điều chỉnh (`amendment_1`, `amendment_2`...) khi mã đó thực sự còn thuộc danh sách đợt của thủ tục trong dự án; kết quả lịch sử đã tồn tại vẫn đọc/sửa được để không mất dữ liệu.
     - Client `tracker.js` đảm bảo `await window.flushDLegalProjectChanges()` trước khi gửi mutation lên Cloud Store.
  3. Cột "Thủ tục" trong tab Kết quả thủ tục (Chi tiết dự án) chỉ giữ lại tiêu đề thủ tục duy nhất, loại bỏ chữ phụ "CP lần đầu".
- Sửa triệt để luồng **+ Thêm dự án** và lỗi render loop trong **Dự án đã thực hiện** (`tracker.js`, `firebase-sync.js`, `test-project-overview-workflow.js`, `test-firebase-project-sync.js`):
  1. Loại bỏ hoàn toàn vòng lặp re-render bất đồng bộ: `ensureTrackerCompletedProjectResults` nay ghi nhận trạng thái `error` gắn với `sourceSignature`, không gọi re-fetch lặp vô tận khi gặp lỗi dữ liệu; chỉ kích hoạt lại khi người dùng bấm "Thử lại" hoặc `sourceSignature` thay đổi.
  2. Bọc try/catch an toàn trong `loadProjectResultDocuments` và `loadProjectWorkItemActivityEvents` khi đọc Firestore trực tiếp; dự án đã lưu trữ (không có marker hoạt động) trả mảng rỗng `[]` thay vì văng exception quyền làm sập promise chain, cho phép kết quả nghiệm thu/thủ tục từ Auth RPC được nạp và hiển thị trơn tru.
  3. `subscribeAllProjectWorkItems` nay chỉ lắng nghe các dự án active (`lifecycleStatus !== 'archived'`), không cố gắng tạo listener `activeProjectWorkItemsQuery` cho dự án đã lưu trữ gây lỗi spam `permission-denied` trên Firestore listener.
  4. `renderTracker` trong scope `completed` không khởi tạo subscription work item cho dự án đã lưu trữ. Nút `+ Thêm dự án` mở drawer ngay lập tức và sau khi thêm dự án không còn hiện tượng render loop hay giật lag.
  5. Hộp thoại Cập nhật kết quả thủ tục (`openProjectAcceptanceResultDialog`): Mở modal ngay lập tức (<1ms) khi người dùng bấm dấu `+` trong ô thủ tục thay vì chờ RPC bất đồng bộ, đồng bộ dữ liệu phiên bản mới nhất ở chế độ nền.
  6. Loại bỏ nút "Xuất báo cáo" trong cụm thao tác hàng của ma trận "Dự án đã thực hiện" theo yêu cầu người dùng, giữ giao diện ma trận tinh gọn.
  7. Chuẩn hóa quy chuẩn **Viền Focus Ô Nhập Liệu (Single Sharp Focus Ring)** vào Skill UI/UX (`AGENTS.md`, `ui-consistency-rules.md`, `dlegal-ui-consistency`): Bắt buộc mọi input, select, textarea khi `:focus`/`:focus-visible` chỉ hiển thị 1 viền xanh duy nhất, sắc nét (`outline: 2px solid transparent; outline-offset: 0; border-color: var(--accent-blue); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-blue) 15%, transparent);`), triệt tiêu hoàn toàn hiện tượng 2 viền xanh xếp chồng.
  8. Cột Dự án trong ma trận **Dự án đã thực hiện** (`tracker.js`, `10-tracker.css`): (1) Bổ sung đường line phân định tinh gọn (`1px solid var(--panel-border)`) giữa Tên dự án, Chủ đầu tư, Địa chỉ, Quy mô và cụm nút thao tác; (2) Bổ sung nút "Chỉnh sửa thông tin" (`openProjectEditModal`, icon `fa-pen-to-square`) nằm cạnh nút Xóa dự án trong cụm nút thao tác hàng.
  9. Quản lý đa đợt kết quả thủ tục (**CP lần đầu + Các đợt điều chỉnh**) cho Dự án đã cấp phép / thực hiện (`tracker.js`, `10-tracker.css`, `i18n-project-workflow-catalog.js`):
     - Trong modal **Cập nhật kết quả thủ tục** (`ensureProjectAcceptanceResultDialog`, `openProjectAcceptanceResultDialog`): Bổ sung thanh chuyển đổi đợt kết quả (`#projectAcceptanceResultIterationTabsWrap`) gồm các tab `CP lần đầu`, `Điều chỉnh lần 1`... và nút `+ Thêm đợt điều chỉnh`. Cho phép người dùng chuyển qua lại giữa các đợt để xem, chỉnh sửa hoặc thêm đợt điều chỉnh mới với Tên kết quả, Số hiệu, Link SharePoint và Tệp đính kèm độc lập. Cho phép xóa đợt điều chỉnh nếu không còn nhu cầu.
     - Trong ma trận **Dự án đã thực hiện** (`renderTrackerCompletedResultCell`): Hiển thị đầy đủ danh sách các đợt kết quả đã nhập của từng thủ tục (kèm badge đợt `CP lần đầu`, `Điều chỉnh lần 1`... và đường kẻ phân cách nét đứt tinh tế) để người dùng nắm bắt toàn bộ các mốc cấp phép của dự án.
- Chuẩn hóa cấu trúc Firebase Storage (`tracker.js`, `firebase-sync.js`, `scripts/migrate-project-storage-paths.js`): Toàn bộ tệp logo/phối cảnh dự án tuân thủ cấu trúc thư mục `private/projects/${projectCode}_${shortName}/identity/` và `renderings/` với tên file `logo_${projectCode}_${shortName}_${timestamp}.${ext}`. Đã di chuyển và cập nhật tham chiếu Firestore cho các dự án D2507 (`D2507_KPA2`), D2414 (`D2414_AET`), và dọn dẹp các thư mục mồ côi theo ID số (`1787626176372`, `1787706778053`, `1787711651939`). Trong client, `createNewProject` và `uploadProjectLogo` luôn truyền và phân giải đúng object dự án để đảm bảo các tệp tạo mới sau này tự động đặt đúng folder và naming convention.
- Sidebar **Công việc của tôi** (`tracker.js`, `10-tracker.css`): Trạng thái `tracker-sidebar-collapsed` áp dụng cho cả **Dự án đã thực hiện** và **Công việc của tôi**. Trên Desktop, sidebar chỉ giữ các icon điều hướng và bắt buộc ẩn toàn bộ `tracker-create-panel` để label/input/select không tràn khỏi cột 62px; trên Mobile, sidebar collapsed tiếp tục được ẩn hoàn toàn. Kiểm thử responsive chuyên dụng: `npm run test:tracker-sidebar-collapse` tại 1920/1366/1280/390/360px.
- Xóa Mẫu tiến độ cũ (`schedule-templates.js`, `admin-users.js`, `tracker.js`): Mẫu hiện hành tiếp tục bị khóa và không thể xóa; Mẫu tiến độ không hiện hành có thể xóa qua Auth RPC. Nếu phiên xác thực quản trị đã hết hạn, giao diện yêu cầu mật khẩu rồi tự thử lại đúng thao tác xóa, không gọi nhầm Lưu Mẫu. Khóa `revision` nội bộ vẫn bất biến để bảo toàn tham chiếu dữ liệu; API danh sách bổ sung `displayRevision` liên tục `R1, R2, R3...`, vì vậy sau khi xóa mẫu cũ giao diện tự sắp xếp lại số hiển thị và mẫu mới không tạo khoảng trống Revision.
- Luồng **Mẫu tiến độ** (`admin-users.html`, `admin-users.js`, `auth-rpc.js`, `functions/src/schedule-templates.js`): Header dùng thứ tự **Mẫu lộ trình → Mẫu Tiến độ → Áp dụng → Tên Mẫu tiến độ → Lưu Mẫu**. `Áp dụng` gọi RPC `activateDefaultScheduleTemplateRevision` để chuyển mẫu hiện hành sang snapshot đã chọn, lưu bền qua reload và không tạo revision/snapshot mới. Bản ghi chính giữ `revision` là số snapshot mới nhất, `activeRevision` là snapshot đang áp dụng và `stateRevision` là phiên khóa tăng sau mỗi lần áp dụng/lưu. API trả `revision` là mẫu đang áp dụng, `latestRevision` là số snapshot mới nhất và `stateRevision` để chặn hai yêu cầu đồng thời cùng báo thành công. Chỉ `Lưu Mẫu` mới tạo phiên bản mới. Áp dụng/lưu/đổi tên/xóa đều yêu cầu xác thực quản trị gần đây.
- So sánh tiến độ dự án (`schedule-manager.js`, `10-tracker.css`, `60-mobile.css`): Tab **So sánh kế hoạch gốc và điều chỉnh** chỉ dùng **Kế hoạch gốc** và **Revision có số lớn nhất** để so sánh; các Revision cũ vẫn được bảo toàn trong dữ liệu nhưng không hiển thị hoặc tham gia kết quả so sánh. Kết quả dùng Gantt theo từng thủ tục, hàng Kế hoạch gốc ở trên và Revision mới nhất ngay bên dưới; nếu chưa có Revision thì chỉ hiển thị Kế hoạch gốc. Tóm tắt chỉ đối chiếu deadline của hai kế hoạch và chỉ ra mốc có/không có thay đổi bằng cả chữ lẫn biểu tượng.
- Baseline & Revision dự án (`tracker.js`, `schedule-manager.js`, `projects.js`, `schedule-templates.js`, `auth-rpc.js`): Dự án mới chỉ nhận **Khung tiến độ mẫu**, không tự tạo Baseline. Popup điều chỉnh tiến độ đặt **Tự đặt lịch** làm lựa chọn mặc định trong dropdown; khi chọn Revision mẫu, backend dùng snapshot bất biến để kiểm tra cấu trúc/dependency và chỉ điền nhanh lịch ban đầu (`seedOnly`), không khóa ngày hoặc thời lượng người dùng nhập. Lịch đã áp dụng được chỉnh sửa tự do và việc Owner đổi mẫu về sau không ghi đè dự án hiện có. Lần lưu lịch đầu xác nhận **Kế hoạch gốc** bất biến; các lần sau tự sinh `R1`, `R2`… với tên tùy chỉnh. Snapshot bao gồm lịch thủ tục và deadline đầu việc canonical, được tạo qua RPC `saveProjectScheduleVersion`, lưu đồng thời trong aggregate và collection bất biến `dlegal_project_schedule_versions`. Nếu lịch đã lưu nhưng RPC phiên bản bị gián đoạn, giao diện nhận biết chênh lệch với phiên bản gần nhất để cho phép hoàn tất lại; backend chặn tạo Revision trùng khi lịch không đổi. Cần theo dõi dài hạn kích thước aggregate `schedule.planVersions` khi dự án có rất nhiều Revision; collection bất biến là nguồn lưu riêng để có thể chuyển sang chỉ giữ metadata trong aggregate khi cần tối ưu.
- Tên Revision tùy chỉnh (`schedule-templates.js`, `governance.js`, `auth-rpc.js`, `admin-users.js`, `admin-governance.js`): Mẫu tiến độ và Mẫu lộ trình giữ số Revision làm khóa hệ thống, đồng thời lưu metadata `revisionName` tùy chọn tối đa 120 ký tự. Giao diện hiển thị thống nhất `R<n> - <tên>`, cho phép đặt tên khi tạo revision mới và đổi/xóa tên của revision đã có qua RPC riêng mà không sinh revision mới hoặc thay đổi nội dung snapshot. Dữ liệu cũ không có `revisionName` tiếp tục hiển thị `R<n>`.
- Sơ đồ quy trình đầu tư (`flowchart.html`): Đã hoàn thiện toàn diện giao diện Sidebar: (1) Loại bỏ các hộp thẻ bao quanh riêng biệt ở cả 2 tab Quy định thời gian từng bước và Từ viết tắt, chuyển sang dạng danh sách phẳng tinh gọn ngăn cách bằng đường kẻ nét đứt tinh tế; (2) Bổ sung đường line kẻ ngang phía trên đầu mục cha "Quy định thời gian từng bước thủ tục" để phân định rõ ràng phân cấp nội dung; (3) Căn lề trái chuẩn xác tuyệt đối các dòng phụ tiếng Anh/Trung với chữ tiếng Việt phía trên; (4) Cắt gọn khoảng trắng thừa ở chân trang SVG.
- Điều hướng & Deep Linking (`core.js`, `tracker.js`, `ui-state.js`): (1) Đã sửa lỗi F5 mất URL deep link (bảo toàn param `project`, `step`, `item` trong quá trình Firebase load dữ liệu bất đồng bộ trước khi khôi phục); (2) Đã sửa lỗi bấm Logo/Header Brand ("Thông tin pháp lý dự án đầu tư xây dựng"), tab bar hoặc nút "Tổng quan dự án" không quay về trang chủ Dashboard (hệ thống dọn sạch tham số URL và hiển thị ngay Dashboard view thay vì gọi lặp hàm khôi phục dự án cũ).
- Drawer KCN/CCN (`internal-data.js`, `90-internal-directory.css`): (1) Đồng bộ kích thước chiều cao chuẩn (`--control-height-md: 38px`) cho tất cả các control (Tên KCN/CCN, Tỉnh/thành, Link SharePoint, Nút mở link, Nút chọn tệp) và chiều cao card thẻ liên quan (`min-height: 48px`); (2) Đồng bộ khoảng cách tại tất cả các vị trí phân vùng theo nhịp 8px (`var(--space-2)`) và line kẻ 1px phân cách; (3) Bổ sung line ngang phân cách rõ ràng ngay phía dưới tiêu đề "Hồ sơ & Tài liệu quy hoạch".
- Logo dự án (`tracker.js`, `firebase-sync.js`, `storage-client.mjs`): Sau khi tải ảnh bất đồng bộ phải tìm lại dự án hiện hành theo `projectId`, ưu tiên lưu Firebase `downloadUrl`, không lưu trùng preview `dataUrl`, và bắt buộc kiểm tra kết quả đồng bộ media trước khi báo thành công. Descriptor logo FRT2 đã được phục hồi qua Auth RPC ở revision `143`; kiểm tra trực tiếp Production xác nhận ảnh tải thành công với kích thước tự nhiên `198×198`.
- Gantt tổng quan (`tracker.js`, `10-tracker.css`): Bảng **Tiến độ tổng quan theo thời gian** vẽ đường nối phụ thuộc giữa các thanh thủ tục từ snapshot `project.schedule.tasks`, hỗ trợ đúng điểm đầu/cuối của bốn loại `FS`, `SS`, `FF`, `SF`. Lớp SVG chỉ hiển thị các liên kết có cả hai thủ tục trong tám hàng đang xem, không chặn thao tác trên thanh và không thay đổi bố cục Desktop/Mobile hiện hữu.
- Lưu Mẫu tiến độ (`admin-users.html`, `admin-users.js`, `auth-client.mjs`): RPC vẫn yêu cầu phiên xác thực gần đây; khi quá 10 phút, giao diện hiển thị đúng lỗi ở ngay đầu vùng chỉnh sửa, mở ô nhập mật khẩu và tự tiếp tục lưu sau khi xác thực lại. Thông báo nghiệp vụ an toàn từ Auth RPC không còn bị đổi thành lỗi chung. Kiểm thử bao phủ lưu → database → tải lại → Revision và bản nháp mới.
- Xem biểu mẫu DOCX (`library.js`, `internal-data.js`, `vercel.json`): Trên Production, **Mở biểu mẫu** dùng Microsoft Office Viewer với chính tệp DOCX nguồn của nút **Tải file**. Mỗi biểu mẫu lưu `contentVersion` bằng SHA-256 của tệp nguồn; URL xem dùng đường dẫn bất biến `/_document-preview/<SHA-256>/Tai_lieu_phap_ly_du_an/...` rồi được Vercel rewrite về đúng tệp nguồn. Không dùng query `?v=` để phá cache vì Office Viewer có thể bỏ qua query và giữ bản render cũ. Nút tải vẫn dùng đường dẫn DOCX chuẩn, không tạo bản chuyển đổi thứ hai. Localhost vẫn dùng Mammoth làm phương án xem nội bộ. Kiểm thử parity bắt buộc đối chiếu SHA-256 thực tế, đường dẫn xem có hash và URL tải của toàn bộ 18 biểu mẫu trong `INTERNAL_TEMPLATE_FILES`.
- Cập nhật chuẩn Skill & Rules (`AGENTS.md`, `ui-consistency-rules.md`, `dlegal-ui-consistency`): Đã chuẩn hóa thành quy tắc bắt buộc áp dụng vĩnh viễn cho mọi session khi thêm/sửa giao diện: (1) Chiều cao chuẩn form controls & nút trên cùng hàng bắt buộc `--control-height-md: 38px`; (2) Dải tiêu đề phân vùng có line trên/dưới bắt buộc dùng `.section-header` padding `6px 0`, margin `2px 0`; (3) Nút hành động con (+ Thêm liên hệ, + Thêm tài liệu, + Thêm hồ sơ) bắt buộc dùng chung style `.btn.btn-outline`; (4) Nhịp dọc form 8px/12px/16px và thẻ danh sách `min-height: 48px`.


## 1. Cách bắt đầu session mới

Đọc file này trước, sau đó chạy:

```text
git status --short --branch
git log -15 --oneline
```

Git là nguồn chuẩn cho commit mới nhất. Không dò lại toàn bộ repo nếu bản đồ bên dưới đã xác định đúng phân hệ.

## 2. Kiến trúc nhanh

Ứng dụng là webapp HTML/CSS/JavaScript, backend gồm Vercel Functions và Firebase.

| Phạm vi | File chính |
|---|---|
| Shell ứng dụng | `app.html`, `assets/js/core.js` |
| Dashboard, dự án, Gantt, đầu việc | `assets/js/tracker.js`, `assets/css/10-tracker.css` |
| Lịch và deadline | `assets/js/schedule-engine.js`, `assets/js/schedule-manager.js` |
| Thư viện văn bản | `assets/js/library.js`, `assets/css/20-library.css` |
| Quy trình đầu tư | `assets/js/roadmap.js`, `assets/css/30-roadmap.css` |
| Chi tiết đầu việc/check-in/hồ sơ | `assets/css/90-project-workflow.css`, logic trong `tracker.js` |
| Dữ liệu nội bộ/danh bạ | `assets/js/internal-data.js`, `assets/css/90-internal-directory.css` |
| AI BOT | `assets/js/chatbot.js`, `api/chat.js`, `assets/js/app-intelligence.js` |
| Firebase đồng bộ | `assets/js/firebase-sync.js`, `firestore.rules`, `storage.rules` |
| Đăng nhập/phiên | `assets/js/auth-client.mjs`, `assets/js/auth-ui.js`, `api/auth-rpc.js` |
| Quản trị user/quyền | `admin-users.html`, `assets/js/admin-users.js` |
| Quản trị nâng cao/cảnh báo | `assets/js/admin-governance.js`, `functions/src/governance.js`, `functions/src/notifications.js`, `api/notification-cron.js` |
| Báo cáo dự án | logic xuất báo cáo trong `tracker.js`, CSS print |
| API bảo trì tệp | `api/project-file-maintenance.js`, `api/_project-file-maintenance.js` |

CSS tải theo thứ tự trong `app.html`; xem hợp đồng tại:
`.agents/skills/dlegal-ui-consistency/references/ui-contract.md`.

## 3. Trạng thái tính năng hiện tại

### Dự án và tiến độ

- Tạo dự án có Chủ đầu tư, quy mô, KCN, tỉnh/thành, nhóm, cấp công trình và ảnh phối cảnh.
- Danh mục KCN/CCN dùng collection `dlegal_industrial_zones`, chỉ Vercel Auth RPC được đọc/ghi (`saveIndustrialZone` và `setIndustrialZoneStatus` dùng `recentAuth: false` đồng bộ `saveOrganization`, không chặn phiên làm việc thông thường của Admin/Owner có quyền `master_data.manage`). `master_data.manage` là quyền mặc định của Owner/Admin để quản lý danh mục; Editor/Moderator có thể chọn tên đã duyệt hoặc gửi tên tự gõ vào hàng `pending`. ID danh mục ổn định, sửa tên chuẩn sẽ đồng bộ dự án liên kết theo ID hoặc tên cũ cùng tỉnh trong transaction. Danh mục được quản lý tại tab **Danh mục KCN/CCN** bên trong **Dữ liệu nội bộ** với giao diện Drawer trượt từ cạnh phải (đồng bộ Drawer đối tác), trường tên đổi thành **Tên KCN/ CCN**, trường Tỉnh/thành chọn dropdown 63 tỉnh/thành có sẵn (không phải gõ lại); danh sách hồ sơ quy hoạch hiển thị dạng form phẳng, các trường căn mép trái thẳng hàng tuyệt đối (bỏ dạng thẻ bo viền riêng biệt), có đường line phân định rõ nét giữa các mục hồ sơ, mặc định hiển thị 2 hồ sơ cốt lõi (**Quy định quản lý KCN/CCN** và **Bản đồ quy hoạch 1/2000**), nút **`+ Thêm hồ sơ`** được bố trí ở góc trái Footer cho phép thêm động không giới hạn các hồ sơ bổ sung (tên tùy chỉnh, link SharePoint, nút "Mở link" tức thì và nút "Chọn tệp" đa ngữ); Thẻ KCN/CCN ngoài danh sách được thiết kế cấu trúc chuẩn chỉ, phân vùng rõ ràng (Icon thương hiệu 44x44px, Loại hình, Tên chuẩn, Badge trạng thái, Subinfo Tỉnh/Dự án/Revision, Section Hồ sơ & Link SharePoint, Section Tệp đính kèm & Quy định, Footer tinh gọn chỉ hiển thị tóm tắt chỉ số), hỗ trợ click trực tiếp vào thẻ để mở drawer chỉnh sửa (đồng bộ hoàn toàn tương tác Thẻ Đối tác), padding 18x20px và chiều cao tối thiểu 310px đồng bộ hoàn hảo với Thẻ Đối tác; ẩn là soft-delete và không làm hỏng liên kết cũ. `scripts/import-industrial-zones.js` nhập CSV UTF-8 theo `--dry-run`/`--apply --firebase-cli-auth`; file `data/industrial-zones-baseline.template.csv` chỉ là mẫu, không phải baseline 400+ đã được phê duyệt.
- Dashboard có ma trận tiến độ, Gantt, điểm nghẽn, lịch sắp tới và “Công việc của tôi”.
- Hỗ trợ định tuyến trạng thái URL chi tiết (Deep Linking / State Routing) qua History API: Khi click chọn dự án, chuyển bước thủ tục hoặc mở drawer chi tiết đầu việc, URL tự động đồng bộ (ví dụ: `?project=<id>&step=<stepId>&item=<itemIndex>&drawerTab=<tab>`). Khi người dùng F5 hoặc chia sẻ link trực tiếp, ứng dụng tự động khôi phục chính xác dự án, bước thủ tục và drawer đầu việc đang mở thay vì bị quay về trang chủ dashboard. Khi đóng drawer hoặc bấm quay lại dashboard, URL tự động cập nhật về trạng thái sạch tương ứng.
- Ô phần trăm thủ tục trong bảng tiến độ và ma trận mở thẳng đúng dự án, đúng bước thủ tục; không thêm control mới vào giao diện.
- Sidebar và chiều cao dashboard đã được ổn định giữa các tab.
- Có thể tùy chỉnh thêm/bớt bước thủ tục theo từng dự án.
- Owner/Admin có quyền quản lý Mẫu tiến độ có thể thêm tối đa 12 thủ tục bổ sung vào mẫu (mã nội bộ 10–99; mã 9 dành cho checklist thi công cũ), tên và thời lượng tham khảo. Sau khi lưu mẫu, dự án tạo mới nhận bản sao `workflowStepIds`, `customWorkflowSteps` và lịch gợi ý độc lập; dự án đã có không bị thay đổi.
- Popup **Tùy chỉnh thủ tục** có hai tab: **Điều chỉnh giấy phép** vẫn tạo đợt `amendment_N` độc lập; **Giấy phép cấp mới lần đầu** lưu các bước đang áp dụng trong `workflowStepIds`. Bỏ chọn chỉ ẩn bước khỏi luồng hiện hành, không xóa đầu việc, revision, hồ sơ, comment, lịch hoặc đợt điều chỉnh; chọn lại sẽ khôi phục dữ liệu.
- Deadline đầu việc bị giới hạn trong khoảng thời gian thủ tục.
- Xuất báo cáo riêng từng dự án, có Gantt và bảng chi tiết đầu việc.

### Đầu việc và check-in

- Giao trách nhiệm ở cấp đầu việc; hỗ trợ nhiều người phụ trách.
- Cảnh báo trước hạn/quá hạn chạy mỗi ngày, ghi thông báo nội bộ theo từng đầu việc và tự gửi cho tất cả người phụ trách đang được giao. Deadline riêng của đầu việc được ưu tiên; nếu chưa có projection riêng, hệ thống dùng deadline thủ tục của dự án. Không có danh sách người nhận thủ công; đầu việc chưa phân công không gửi cảnh báo.
- Có check-in nhanh và check-in đầy đủ, revision, file, kết quả cuối cùng, comment và audit log.
- Ngày hoàn thành thực tế trong Check-in hiển thị và nhập theo `dd/mm/yyyy`; trước khi lưu vẫn được chuẩn hóa thành `yyyy-mm-dd`.
- Đầu vào, kết quả, văn bản đến/đi hỗ trợ file và link SharePoint.
- Hoàn thành đầu việc được gắn với kết quả cuối cùng.
- Mỗi lần điều chỉnh thủ tục có đầu việc, phân công, lịch và comment tách biệt bằng hậu tố `__amendment_N`; dữ liệu cũ chưa tách lần được đọc tương thích rồi copy-on-write khi sửa.
- API comment chấp nhận `iterationId` tùy chọn; `initial`/`original` tiếp tục dùng khóa bước cũ, còn `amendment_N` phải tồn tại trong dự án.
- Chi tiết dự án gộp **Kết quả thủ tục**, **Lịch sử kế hoạch & thực tế** và **Nhật ký hoạt động** trong một section có tab, mặc định mở Kết quả. Bảng Kết quả chỉ hiển thị **một kết quả chốt** cho từng thủ tục/đợt; lịch sử `final_result` chi tiết vẫn được bảo toàn trong drawer đầu việc. Ba hạng mục theo dõi độc lập — nghiệm thu hoàn thành đưa vào sử dụng, nghiệm thu PCCC và chạy thử môi trường — lưu một kết quả trực tiếp theo dự án/hạng mục qua collection `dlegal_project_acceptance_results`; chỉ người có `project.update` toàn workspace hoặc theo đúng dự án được tải/lưu. Tệp dùng upload và URL tải có chữ ký, bị khóa path `private/projects/{projectId}/acceptance-results/{itemId}/{fileId}` và không công khai Storage path. Tab Nhật ký chỉ tổng hợp event audit của đầu việc thuộc đúng dự án (giao việc, cập nhật, check-in, hồ sơ…), không đọc Nhật ký hệ thống; có cache theo dự án và chặn phản hồi tải chậm của dự án cũ ghi đè dự án đang mở.

### Thư viện và quy trình pháp lý

- Thư viện chứa dữ liệu văn bản và file biểu mẫu, có lọc và tra cứu.
- Biểu mẫu được nhóm theo thủ tục.
- Mobile Thư viện dùng card chuyên dụng: tiêu đề/số hiệu, nhãn phân loại, tóm tắt, căn cứ, ngày và nút mở.
- Quy trình đầu tư dùng STT phân cấp kiểu `I`, `1`, `1.1`, `1.1.1`; cột STT căn giữa, số con giảm độ nổi.

### Người dùng và quyền

- Firebase Authentication cho email công ty.
- Owner quản trị user, mật khẩu khởi tạo, vai trò, kích hoạt user và thu hồi phiên.
- Owner/Admin có thể thêm, thay hoặc bỏ Avatar của người dùng trong phạm vi vai trò được phép quản lý; ảnh đi qua Auth RPC, được kiểm tra WebP đã tối ưu và ghi audit. Firestore client vẫn chỉ cho người dùng tự quản lý ảnh của chính mình.
- User đăng nhập lần đầu được kích hoạt; Owner cũng có thể kích hoạt thủ công.
- Quyền vai trò có thể cấu hình trong trang quản trị, gồm tạo/xóa dự án, thư viện, đối tác và các thao tác quản lý khác.

### Dữ liệu nội bộ

- Danh sách đối tác/cơ quan có hồ sơ năng lực, tệp đính kèm, người liên hệ và liên kết dự án.
- Nhóm tổ chức hiện dùng: Cơ quan chính quyền, Tư vấn thẩm tra, Tư vấn thiết kế, Khảo sát địa chất, Tư vấn môi trường/IRC/ERC.
- Mã chứng chỉ năng lực dùng trường `certificateCode`; dữ liệu cũ vẫn được đọc dự phòng từ hồ sơ năng lực.
- Sổ đăng ký rủi ro đã bị loại bỏ hoàn toàn.

### AI BOT

- Provider Production: NVIDIA NIM, model mặc định `z-ai/glm-5.2`.
- Biến chính: `NVIDIA_API_KEY`, `NVIDIA_API_URL`, `NVIDIA_AI_MODEL`; vẫn tương thích tên cũ `Z_AI_API_KEY` và `Z_AI_MODEL`. Giá trị model kế thừa chỉ hợp lệ khi do môi trường triển khai tin cậy cấu hình; nếu NVIDIA NIM trả chậm/lỗi, không được coi dịch nội dung động là sẵn sàng.
- Web research dùng `TAVILY_API_KEY`.
- API đã có auth, truy xuất dữ liệu ứng dụng, thư viện văn bản và nguồn pháp lý.
- Đây vẫn là khu vực cần live test kỹ về độ chính xác, thời gian phản hồi và việc gửi đúng tài liệu; không chỉ dựa vào unit test.

## 4. Quyết định thiết kế đã chốt

- Font UI và báo cáo xuất dùng cùng một chuẩn: Inter với fallback Segoe UI/Arial; font nhận diện cũng trỏ về `--font-ui`.
- Typography chỉ dùng token trong `00-design-tokens.css`.
- Mobile không đổi cỡ chữ; chỉ đổi bố cục.
- Table desktop phải nằm gọn trong section; trên mobile ưu tiên card khi bảng có quá nhiều cột.
- Tab, sidebar và khung cha không được nhảy khi chuyển trạng thái.
- Bảng tiến độ dự án trên desktop luôn giữ năm hàng hiển thị cho mỗi trang; trang cuối dùng hàng trống, không kéo giãn các dự án còn lại.
- Lưới biểu mẫu desktop luôn giữ năm cột đồng đều; chỉ giảm số cột theo breakpoint màn hình.
- Tiêu đề trong thẻ biểu mẫu luôn ưu tiên dùng hết chiều ngang thực tế của thẻ; không áp dụng `text-wrap: balance` vì quy tắc này tạo khoảng trắng giả và xuống dòng sớm.
- Biểu đồ tiến độ bước thủ tục dạng Donut Progress Circle (`44px` x `44px`) thay thế cho vòng tròn số thứ tự cũ và loại bỏ thanh tiến độ ngang dài.
- Trạng thái `Chờ xử lý` sử dụng vòng tròn số thứ tự màu xám solid `#8fa0b0`, chữ trắng `#ffffff` và thẻ badge màu xám `#64748b` chuẩn.
- Modal `projectWorkflowStepsModal` (Điều chỉnh Giấy phép thủ tục) tách 2 hàng ghi chú, có tùy chọn `Chọn tất cả` (Check All) và danh sách kẻ ngang. Loạt icon xoay và nút đóng ở đầu modal được bỏ để đẩy tiêu đề sát lên trên.
- Thẻ Danh sách đầu việc mở rộng phủ 100% full chiều rộng section bên phải, loại bỏ hoàn toàn các viền bo ô thẻ lồng nhau và lề thụt dư thừa.
- Nút `+ Thêm đầu việc` trực tiếp mở Popup để thêm đầu việc tùy chỉnh mới, cho phép nhập Tên đầu việc (bắt buộc) cùng tùy chọn điền nhanh Người phụ trách và Deadline.
- Không hiển thị control thừa; nút không có quyền phải ẩn, không chỉ disable.
- Người phụ trách và người thụ lý là cùng một khái niệm trong giao diện.

## 5. Bộ test theo phân hệ

| Phân hệ | Lệnh chính |
|---|---|
| UI | `npm run test:ui-design` |
| Thư viện | `npm run test:document-catalog` |
| AI BOT | `npm run test:app-intelligence`, `npm run test:chat-api` |
| Auth | `npm run test:auth-ui`, `npm run test:api-auth`, `npm run test:auth-rpc` |
| Quản trị nâng cao | `npm run test:governance-ui`, `npm --prefix functions test` |
| Tổng quan/đầu việc | `node scripts/test-project-overview-workflow.js` |
| Quy trình | `npm run test:roadmap-ui`, `npm run test:roadmap-legal`, `npm run test:roadmap-localization` |
| Firebase | dùng test Rules/Storage/Sync tương ứng trong `package.json` |

Mọi thay đổi text phải kiểm tra UTF-8. Mọi thay đổi phải chạy `git diff --check`.

## 6. Biến môi trường và dịch vụ

Không ghi secret vào repo. Danh sách tên biến nằm trong `.env.example`.

- Vercel: Production và Preview.
- Firebase project: `dlegal-7678-c7a28`.
- GitHub: `wing949/dLegal`.
- Domain chính: `legal.dacvn.top`.

### Quy tắc phát hành thường trực

- Sau mỗi thay đổi sản phẩm đã hoàn tất và đạt test: commit đúng phạm vi, push, tạo PR, merge `main`, triển khai Vercel Production và live test `https://legal.dacvn.top/app`.
- Không hỏi lại cho các bước GitHub/Vercel thông thường. Chỉ cần xác nhận riêng nếu có xóa dữ liệu thực, thay đổi quyền truy cập, cấu hình bí mật hoặc tác động ngoài phạm vi repo.

## 7. Các thay đổi gần đây

- 25/08/2026: sửa triệt để luồng **Lưu Mẫu tiến độ** bị đứng ở Revision 0. Nguyên nhân là `saveDefaultScheduleTemplate` yêu cầu `recentAuth` trong 10 phút, nhưng client làm mất thông báo `failed-precondition`, còn tab Mẫu tiến độ không có thao tác xác thực lại và đặt alert dưới toàn bộ Gantt. Client nay giữ thông báo nghiệp vụ an toàn từ RPC, alert được đưa lên ngay dưới toolbar, có vùng **Xác thực và lưu**; sau khi mật khẩu hợp lệ, bản nháp tự gửi lại đúng một lần, cập nhật revision hiện hành, danh sách lịch sử và vẫn còn sau khi tải lại. Bổ sung kiểm thử runtime cho Save → re-auth → Save → Reload và kiểm thử backend cho bản ghi chính + snapshot revision bất biến.

- 19/08/2026: nâng cấp trình đọc biểu mẫu **DOCX Previewer** trực tiếp trong trình duyệt bằng engine `mammoth.browser.min.js`:
  1. Loại bỏ hoàn toàn sự phụ thuộc vào iframe bên thứ ba của Microsoft Office Live Viewer (`view.officeapps.live.com` vốn hay bị lỗi kết nối hoặc không truy cập được localhost).
  2. Tích hợp `mammoth.browser.min.js` vào `assets/js/vendor/` và cập nhật `renderViewerFrame` / `loadDocxViewer` trong `assets/js/library.js`.
  3. Bổ sung giao diện tờ giấy in A4 (`.docx-viewer-page`), typography chuẩn thiết kế DLegal (`var(--font-ui)`).
  4. Đưa 2 nút tác vụ **Tải file (.docx)** (`.viewer-action-btn`) và **In biểu mẫu** (`.secondary-action`) lên góc trên bên phải thanh tiêu đề Header của Modal (nằm cạnh nút đóng `X`), giữ nội dung bên dưới thông thoáng và chuyên nghiệp.
  5. Cache-buster: `library.js?v=20260819-08`, `20-library.css?v=20260819-06`, `tracker.js?v=20260819-05`, `internal-data.js?v=20260819-03`.

- 19/08/2026: bổ sung biểu mẫu **Thông báo khởi công xây dựng hạng mục công trình, công trình xây dựng** theo **Phụ lục V Nghị định 207/2026/NĐ-CP** (`ND_207_2026_PLV_Thong_bao_khoi_cong_xay_dung_cong_trinh.docx`):
  1. Thêm vào danh mục **Biểu mẫu nội bộ** (`assets/js/internal-data.js`) thuộc nhóm thủ tục *5. Giấy phép xây dựng/ Thông báo khởi công*, hỗ trợ mở xem trực tuyến và tải file `.docx`.
  2. Gắn biểu mẫu tham chiếu (`templateRef: "Phụ lục V"`, `legalRef: "Nghị định 207/2026/NĐ-CP"`) vào đầu việc **"Thông báo khởi công gửi cơ quan thẩm quyền"** (bước 8) trong `assets/js/data/project-workflow-catalog.js` và `assets/js/tracker.js`. Cache-buster: `internal-data.js?v=20260819-02`, `tracker.js?v=20260819-04`, `project-workflow-catalog.js?v=20260819-02`.

- 19/08/2026: sửa lỗi kế thừa kiểu chữ ở ô nhập **Khu công nghiệp** (`.industrial-zone-autocomplete` trong `assets/css/10-tracker.css`): loại trừ `.industrial-zone-autocomplete` khỏi selector nhãn trường `.project-edit-field > span` và `.tracker-create-field > span`, thiết lập rõ `font-weight: var(--font-weight-regular)` (400) và `font-size: var(--font-size-base)` (14px) cho ô nhập KCN trong popup Chỉnh sửa / Khởi tạo dự án để văn bản không bị in đậm nhầm như nhãn tiêu đề. Cache-buster: `10-tracker.css?v=20260819-02`.

- 19/08/2026: chuẩn hóa typography bảng **Danh sách đầu việc** (`.pwi-work-table` trong `assets/css/90-project-workflow.css`): nâng cỡ chữ **Tiêu đề các cột trong Header `<thead>`** (`STT`, `Đầu việc`, `Người phụ trách`, `Trạng thái`, `Revision`, `Deadline`, `Check-in`) và **Cột Số thứ tự STT** từ `11px` (`--font-size-xs`) lên **`12px`** (`--font-size-sm`), giữ nguyên độ đậm **Bold 700** (`--font-weight-bold`). Cache-buster: `90-project-workflow.css?v=20260819-03`.

- 19/08/2026: tối ưu hóa giao diện Dark Mode cho **Sơ đồ khối quy trình pháp lý đầu tư (Flowchart)**: làm mờ nhẹ các đường gióng ngang (`#timelineGrid line`) và đường phân chia làn dọc (`.lane-divider`) từ màu trắng cứng `#e2e8f0`/`#cbd5e1` sang lớp mờ bán trong suốt `rgba(255, 255, 255, 0.08)` / `rgba(255, 255, 255, 0.12)`, giúp giao diện tối dịu mắt, tinh tế và không bị chói line. Đồng thời đồng bộ màu sắc nhãn tuần, khối điều kiện rẽ nhánh và thẻ mốc son trên nền tối.

- 19/08/2026: chuẩn hóa trục tiến độ **Sơ đồ khối quy trình pháp lý đầu tư (Flowchart)**: giữ nguyên các tuần cố định chuẩn luật định **`W1 ➔ W28`** (đến mốc cấp Giấy phép xây dựng); từ sau GPXD, chuyển trục tiến độ và tiêu đề các bước sang biến số thời gian thi công thực tế theo Hợp đồng **`TTC`** (Bước 9: Thời gian thi công) ➔ mốc **`THT`** (Hoàn thành thi công) và các mốc nghiệm thu tương đối **`THT + (2~4 tuần)`** (Bước 10 nghiệm thu PCCC/Môi trường/Sở XD), **`THT + (6~8 tuần)`** (Bước 11 Sổ hồng, Bước 12 Bàn giao & Vận hành thương mại). Bổ sung từ viết tắt `TTC` & `THT` vào Sidebar và đồng bộ tài liệu hướng dẫn.

- 15/08/2026: **Mẫu tiến độ** có dropdown **Nguồn lộ trình** cạnh **Revision mẫu**. Liên kết lưu trường `roadmapRevision`; backend xác thực revision nguồn còn tồn tại và trả kèm đúng snapshot `roadmapTemplate` khi người dùng tạo dự án. Client ưu tiên snapshot này, không tải revision lộ trình hiện hành để ghi đè. Revision lộ trình được bất kỳ Mẫu tiến độ hiện hành hoặc snapshot lịch sử nào sử dụng đều không thể bị xóa; revision `0`/dữ liệu cũ được coi là chưa khóa nguồn và tiếp tục theo revision Mẫu lộ trình hiện hành. Người có `schedule.template.manage` được xem danh sách revision nguồn nhưng không mặc nhiên có quyền sửa Mẫu lộ trình.

- 15/08/2026: danh sách đầu việc trong **Mẫu lộ trình** dùng bảng ngữ nghĩa liên tục (`thead`/`tbody`/`tr`) với đường kẻ ngang và nút thao tác chung của Admin, thay cho các hàng `div` rời. Desktop giữ bảng đầy đủ; ở 900px trở xuống tiêu đề cột ẩn, từng dòng chuyển thành lưới có nhãn trường hiển thị rõ và không tràn ngang.

- 13/08/2026: sửa liên kết **Mẫu Lộ trình** theo đúng mục tiêu Tổng quan dự án. Trình biên tập không còn lấy nhầm catalog đầu việc con của `roadmap.js`/Quy trình đầu tư; dùng catalog chung `assets/js/data/project-workflow-catalog.js` của 8 thủ tục trong `tracker.js`. Revision lộ trình được đọc qua RPC `getDefaultProjectWorkflowTemplate` (chỉ thành viên có quyền tạo dự án), snapshot vào `workflowWorkItems` và `roadmapRevision` khi tạo dự án; `getStepDocuments` ưu tiên snapshot riêng của dự án rồi mới fallback dữ liệu chuẩn. Dữ liệu revision cũ không có `key` được dựng lại từ catalog đúng, không xóa dữ liệu dự án hiện có.

- 12/08/2026: Tab **Quản trị nâng cao** bỏ hai khu vực **Danh mục pháp lý** và **Cơ cấu đội ngũ**. Client không còn render, lưu hoặc giữ bản nháp cho hai cấu hình này; dữ liệu danh mục/phòng ban đã có và phần gợi ý danh mục trong Thư viện vẫn không bị xóa hay thay đổi.

- 12/08/2026: **Quản trị nâng cao** được gom về một card **Cấu hình vận hành**. Tám tab con được thay bằng các card luôn hiển thị; Desktop dùng lưới cố định 2 cột từ 1024px và có tùy chọn 3 cột từ 1600px (chỉ lưu sở thích hiển thị cục bộ), Mobile giữ một cột. Các bản nháp của mọi nhóm được giữ khi đổi bố cục, thao tác cập nhật cục bộ hoặc đổi ngôn ngữ; quyền và RPC hiện hữu không thay đổi.

- 12/08/2026: dọn mã còn sót của các giao diện/chức năng đã ngừng dùng: chế độ Quản lý/Chi tiết cũ, renderer ma trận roadmap legacy, control khởi tạo tiến độ cũ, control lọc/lưu trữ danh bạ đã bỏ, CSS Mindmap/revision mồ côi và các hàm không còn caller. Vẫn giữ các lớp đọc/chuyển đổi dữ liệu legacy và test default-deny của Sổ đăng ký rủi ro để không làm mất dữ liệu hoặc mở lại quyền đã khóa.

- 12/08/2026: chuyển i18n ứng dụng sang catalog tĩnh đóng gói cùng mã nguồn; các trang không còn tải `content-translation.js` hoặc gửi nội dung giao diện sang mô hình AI. Nhãn, nút, tiêu đề, trạng thái, placeholder và mẫu câu có biến số dùng bản dịch đã kiểm thử cho `vi`, `en`, `zh-CN`; đổi ngôn ngữ sẽ dựng lại tab hiện hành. Tên dự án/người dùng, đầu việc do người dùng tạo, hồ sơ, bình luận, tệp, audit và dữ liệu nhập biến động giữ nguyên ngôn ngữ gốc.

- 12/08/2026: `assets/js/i18n-roadmap-catalog.js` chứa bản dịch tĩnh của toàn bộ 502 chuỗi chuẩn cho **Tổng quan dự án** và **Quy trình đầu tư**: tên thủ tục, đầu việc, mô tả, căn cứ pháp lý chuẩn, mindmap, Gantt/flow và bảng chi tiết. Catalog chỉ áp dụng với dữ liệu chuẩn đóng gói; tên dự án, đầu việc tùy chỉnh, file, comment và audit do người dùng tạo vẫn giữ nguyên. `npm run test:roadmap-localization` kiểm tra không sót chuỗi chuẩn ở `en` hoặc `zh-CN`.

- 12/08/2026: bổ sung catalog `assets/js/i18n-project-workflow-catalog.js` riêng cho **Chi tiết dự án**, Lịch sử kế hoạch & thực tế, Kết quả thủ tục và Drawer đầu việc/Check-in. Các câu có số liệu như số hồ sơ/kết quả, phân công, phiên bản kế hoạch, dự báo và audit chuẩn được nội suy bằng key cố định; tên dự án, tên đầu việc, người phụ trách, hồ sơ do người dùng nhập và nội dung audit tự do vẫn giữ nguyên. Nhãn thao tác revision thống nhất là `Check-in R1` (không dùng “for” hoặc “thay”).

- 11/08/2026: triển khai Giai đoạn 1 trong `implementation_plan_adcp.md`: autocomplete KCN/CCN không dấu, ưu tiên tỉnh đã chọn, hàng chờ duyệt cho tên tự do và quản trị danh mục qua Auth RPC có revision/audit. Giai đoạn 2–4 (Roadmap/legal master, cảnh báo/AI, ma trận quyền/audit analytics) chưa triển khai; cần được tách thành các đợt có mô hình dữ liệu và chính sách quyền riêng.
- 11/08/2026: thêm role `moderator` (giữa Admin và Editor). Moderator kế thừa quyền Editor và có permission `work_item.check_in_any` để check-in, mở lại, lưu hồ sơ/tệp thay người phụ trách; không có `work_item.assign`, `schedule.manage`, `member.manage` hoặc `role_policy.manage`. Backend, Auth RPC, Firebase claims, Firestore/Storage Rules và UI cùng dùng policy permission; audit vẫn lưu `actorUid`/`actorName` và không thay người phụ trách. Script `scripts/migrate-admin-check-in-any-policy.js` hỗ trợ `--dry-run`/`--apply` để nâng custom Admin policy đang có `work_item.check_in`.
- 11/08/2026: mở rộng `window.DLegalI18n` cho toàn bộ UI ứng dụng bằng catalog module `assets/js/i18n-app-catalog.js`: lớp map chính xác các nhãn UI sau khi render giúp không phải dồn hoặc sửa hàng loạt chuỗi Việt gốc trong tracker/roadmap/library/internal/chatbot. API `registerCatalog`, `registerTextCatalog` và `tForLocale` kiểm tra đủ key cho `vi`, `en`, `zh-CN`; chỉ chuỗi UI được kiểm soát mới dịch, còn tên dự án, hồ sơ, bình luận, tệp, nội dung pháp luật, audit, import/export và câu trả lời AI giữ nguyên ngôn ngữ gốc. Trên `/app`, bộ chọn ngôn ngữ là icon tròn ngay sau nút sáng/tối; lựa chọn vẫn lưu tại `localStorage` và cập nhật `html[lang]`, title, ARIA/placeholder. Báo cáo dự án luôn song ngữ: tiếng Việt và English (khi UI là Việt) hoặc tiếng Việt và ngôn ngữ UI hiện chọn.
- 11/08/2026: Gantt Mẫu tiến độ desktop dùng nhãn tuần gọn `T1`, `T2`… và tự co các cột vừa section, badge bước luôn thẳng lề trái; side menu quản trị kéo hết viewport dưới header.
- 11/08/2026: header Mẫu tiến độ desktop chỉ giữ tên/revision và tiêu đề để tránh khoảng trống dọc; Gantt xem trước chia mốc, đường lưới theo tuần làm việc và đặt badge Bước trước tên thủ tục trên cùng một hàng.
- 11/08/2026: các control desktop trong thanh Người dùng và Mẫu tiến độ dùng chiều cao compact `36px` như vùng tạo dự án; mobile vẫn giữ tối thiểu `44px` để đảm bảo vùng chạm.
- 11/08/2026: danh sách Người dùng trong Quản trị ưu tiên hiển thị Avatar thật, dự phòng bằng chữ viết tắt. Popup quản lý người dùng cho Owner/Admin chọn, xem trước, lưu hoặc bỏ ảnh cho đúng nhóm vai trò được phép quản lý; cập nhật/xóa Avatar đều yêu cầu xác thực quản trị gần đây và được audit.
- 11/08/2026: tạo dự án luôn nhận bản sao **Mẫu tiến độ mặc định**, lấy ngày hiện tại làm mốc Bước 2 và không còn lựa chọn khởi tạo tiến độ trong biểu mẫu. Khi sửa lịch CP lần đầu ở Bước 1 hoặc 2, người dùng chọn áp dụng mẫu cho các thủ tục còn lại hoặc tự đặt lịch; lựa chọn áp dụng tạo và xác nhận đề xuất riêng, chỉ chạy sau khi bước mốc đã lưu, hỗ trợ cả khi Admin đổi bước neo/liên kết của mẫu. RPC chấp nhận đề xuất đồng thời cập nhật lịch thủ tục canonical để lần đồng bộ đầu việc không khôi phục ngày cũ; deadline đầu việc đặt riêng vẫn được giữ để người dùng điều chỉnh tiếp. Trang quản trị chuyển sang menu trái Người dùng/Quyền vai trò/Mẫu tiến độ; Gantt mẫu hiển thị đường phụ thuộc theo tọa độ hàng thực tế.
- 11/08/2026: nút **Thêm bước thủ tục** trong Mẫu tiến độ mở biểu mẫu nhập tên/thời lượng, thêm thủ tục vào bản nháp rồi yêu cầu lưu mẫu kèm lý do. Dữ liệu custom được backend kiểm tra chặt chẽ và được sao chép vào dự án tạo sau đó; không tạo hoặc sửa ngầm thủ tục của dự án cũ.
- 10/08/2026: popup Tùy chỉnh thủ tục được tách thành tab Điều chỉnh giấy phép và Giấy phép cấp mới lần đầu. Dự án có thể chỉ áp dụng các bước được chọn; dự án cũ và dự án mới vẫn mặc định đủ 8 bước khi chưa có cấu hình riêng.
- 10/08/2026: thêm tổng hợp Kết quả thủ tục theo đợt; có cache theo dự án, trạng thái tải/lỗi/thử lại, chống phản hồi chậm ghi đè dự án khác, mở đúng đầu việc nguồn hoặc báo khi nguồn đã xóa. Cache stylesheet quy trình cũng đã được làm mới để ô ngày Check-in hiển thị `dd/mm/yyyy` thay vì định dạng locale của trình duyệt.
- 10/08/2026: thêm một **Mẫu tiến độ mặc định** tại Quản trị hệ thống. Owner luôn có quyền `schedule.template.manage`; Admin có quyền mặc định nhưng Owner có thể thu hồi trong Chính sách quyền. Mẫu `default` và snapshot revision chỉ đọc/ghi qua Auth RPC (`getDefaultScheduleTemplate`, `saveDefaultScheduleTemplate`), Firestore client bị chặn trực tiếp. Tạo dự án cho chọn áp dụng mẫu (nhập ngày mốc neo và lưu bản sao độc lập + **Kế hoạch ban đầu**) hoặc tự lập kế hoạch không có ngày. Mẫu dùng FS/SS/FF/SF, trễ 0–365 ngày làm việc; lịch dự án cũ không bị sửa. Trong Lịch sử kế hoạch & thực tế, đề xuất từ mẫu/dự báo trễ chỉ là bản nháp; chỉ RPC `acceptProjectScheduleProposal` được phép chấp nhận với quyền `schedule.manage`, revision hiện hành và lý do 5–500 ký tự. Lưu aggregate chung không thể giả chấp nhận đề xuất hoặc sửa trường kế hoạch khi thiếu quyền quản lý lịch.
- Audit ổn định 10/08/2026: sửa phân tách lần điều chỉnh cho đầu việc/lịch/comment, lỗi upload ảnh dự án, file check-in bị bỏ qua, phân công batch báo thành công sai, xóa đầu việc làm lệch trạng thái/comment, dữ liệu chứng chỉ nội bộ và lỗi dev server với URL hỏng.
- Storage Rules hiện bắt buộc thành viên đang active theo hồ sơ Firestore, quyền hiện hành theo role trong hồ sơ, metadata dự án hợp lệ và giới hạn đúng loại/kích thước tệp.
- PR #99–#102: cây Quy trình đầu tư, phân cấp số, căn chỉnh STT và cuộn trang.
- PR #103: thay native select dashboard gây tràn.
- PR #104: chuẩn hóa thang typography trang dự án.
- PR #105: nhiều người phụ trách cho một đầu việc.
- PR #106: Owner kích hoạt user chờ.
- PR #107–#108: đồng bộ typography toolbar và tiêu đề Gantt.
- PR #109–#111: thiết kế lại card Thư viện văn bản mobile và căn nhãn phân loại.
- Bản kế tiếp: chuẩn hóa chiều rộng card biểu mẫu giữa mọi nhóm thủ tục; nhóm thiếu card vẫn giữ các ô trống thay vì kéo giãn card còn lại.

- 12/08/2026: hoàn tất các giai đoạn ADCP còn lại. Governance vận hành qua Auth RPC và collection riêng: roadmap/taxonomy, cảnh báo deadline idempotent theo đầu việc, AI prompt/model/RAG, phòng ban có Trưởng phòng và Phó phòng, quyền Editor theo từng dự án, audit có IP/request ID và analytics điểm nghẽn. Tệp biểu mẫu/RAG của Governance dùng signed upload URL 10 phút rồi xác nhận lại metadata ở backend; không nạp Firebase compat trong Admin. Mobile biến bảng roadmap thành các biểu mẫu dọc để không mất trường hoặc tạo cuộn ngang.
- 12/08/2026: audit lại toàn bộ Governance sau ADCP: mẫu cảnh báo đã tắt không còn rơi về mẫu mặc định, analytics tổng hợp toàn bộ dự án thay vì 20 hàng hiển thị, model AI bị giới hạn theo `NVIDIA_NIM_ALLOWED_MODELS`, tài nguyên roadmap/RAG có metadata tải xuống an toàn và upload RAG chỉ nhận TXT/DOCX/XLSX. UI dùng biểu mẫu gọn, bộ chọn tệp tùy biến, trạng thái tải/lỗi/rỗng, chống gửi lặp và giữ bản nháp khi chuyển tab/ngôn ngữ; cả 8 tab không tràn ngang ở 390 px và mọi vùng chạm đạt tối thiểu 44 px.
- 14/08/2026: căn chỉnh Mẫu tiến độ bằng một nguồn chiều cao hàng chung cho lưới thủ tục và Gantt; header danh sách/Gantt dùng cùng mốc 42 px, các control Revision/Lý do/Lưu mẫu/Làm mới căn cùng đáy. Fixture `scripts/fixtures/schedule-template-alignment.html` dùng để kiểm tra 1920/1366/390/360 px.
- 12/08/2026: sửa cảnh báo deadline: client subscribe thông báo ngay khi có quyền đọc workspace, thay vì chỉ sau khi vừa tạo dự án. Cảnh báo luôn đến người phụ trách của đầu việc; danh sách người nhận quá hạn thủ công đã loại bỏ. Khi đầu việc chưa có deadline projection riêng, cron dùng deadline của thủ tục trong trạng thái dự án, nên giao việc sau khi đã lập lịch vẫn nhận cảnh báo.
- 12/08/2026: **Danh mục pháp lý** nay chỉ quản lý Loại văn bản và Lĩnh vực. Thư viện văn bản của người dùng đọc qua Auth RPC `getLegalTaxonomy` để hiện gợi ý khi thêm văn bản, nhưng vẫn cho nhập tự do. Trạng thái vòng đời `draft`/`active`/`archived` là mã hệ thống cố định, không còn là danh mục nhập tay. Vùng chọn tệp, nút icon và công tắc bật/tắt trong Quản trị nâng cao đã đồng bộ với control của ứng dụng.

Baseline ngay trước đợt audit này: `ff706fd`. Dùng `git log` để lấy trạng thái mới hơn.

## 8. Rủi ro và nguyên tắc tiếp tục

- `tracker.js` rất lớn; luôn tìm đúng hàm/component trước khi sửa.
- CSS nhiều lớp; kiểm tra specificity và thứ tự tải trước khi thêm override.
- Không chạm `.codex-mockups/` nếu không thuộc yêu cầu.
- Không tuyên bố Production đã đúng nếu chưa kiểm tra deployment Ready và live test domain chính.
- Với AI BOT, phải test câu hỏi dữ liệu ứng dụng, tư vấn pháp lý và yêu cầu tải văn bản như ba nhóm riêng.
- Storage Rules xác thực `metadata.projectId` qua marker active nhưng chưa thể chứng minh thư mục dạng `Code_ShortName` thuộc đúng project vì marker hiện chưa lưu ánh xạ thư mục; không khóa thư mục theo ID cho tới khi schema marker được mở rộng.

## 9. Cách cập nhật file này

Chỉ cập nhật khi có thay đổi ảnh hưởng session sau:

- kiến trúc hoặc file sở hữu phân hệ;
- schema/dữ liệu/quyền;
- workflow người dùng;
- biến môi trường hoặc dịch vụ;
- quyết định UI dùng chung;
- tính năng lớn đã merge;
- blocker/rủi ro Production.

Không cần ghi từng chỉnh sửa 1–2 px. Thêm một dòng vào “Các thay đổi gần đây”, cập nhật trạng thái tính năng liên quan và ghi baseline trước commit tài liệu.

## 10. Tái thiết kế UI Quản trị Nâng cao (12/08/2026)

- Đã tái cấu trúc phẳng giao diện Quản trị Nâng cao (`assets/js/admin-governance.js` & `assets/css/auth-portal.css`) theo đúng mẫu preview đã duyệt [preview-admin-advanced.html](file:///c:/Users/TVCHUONG/Desktop/AI/01_Legal/preview-admin-advanced.html):
  1. Nút `Lưu tất cả` chính được đưa lên thanh Banner Header; tất cả các nút bấm con phụ (*Lưu lộ trình*, *Lưu cảnh báo*, *Lưu cấu hình AI*, *Cấp quyền*) được chuyển sang style trung tính nền trắng (`auth-button-secondary`).
  2. Nút `+ Thêm nhánh` đưa lên Card Header của Lộ trình & Biểu mẫu pháp lý.
  3. Cột Phải được gộp 3 khối (*Cảnh báo thời hạn*, *Cấu hình AI và tri thức nội bộ*, *Truy cập theo dự án*) vào chung 1 thẻ Section Card duy nhất.
  4. Cấp quyền riêng dự án mở rộng đủ 3 ô điều hướng: Dự án, Thành viên, Quyền vai trò (`Chỉnh sửa - Editor` / `Chỉ xem - Viewer`).
  5. Ô chọn tệp biểu mẫu được thiết kế chuẩn khung nét đứt 1 hàng ngang với nút pill `Chọn tệp`, nhãn `Chưa chọn tệp`, và ghi chú định dạng.
  6. Nhật ký hệ thống nằm trải rộng full 2 cột ở dưới cùng.

## 11. Chuẩn hóa & Hoàn thiện Hệ thống Đa ngôn ngữ (12/08/2026)

- Đã kiểm tra và hoàn thiện đầy đủ hệ thống đa ngôn ngữ 3 ngôn ngữ (**Tiếng Việt - `vi`**, **English - `en`**, **简体中文 - `zh-CN`**):
  1. **Catalog Tĩnh (Client i18n)**: Mọi nhãn UI, bảng biểu, thanh điều hướng, nút bấm, modal, badge trạng thái và thông báo hệ thống được phân tách theo 5 tệp catalog (`i18n.js`, `i18n-app-catalog.js`, `i18n-project-workflow-catalog.js`, `i18n-roadmap-catalog.js`, `i18n-governance-catalog.js`). Mọi key i18n mới của Quản trị Nâng cao (`governance.rightMerged`, `governance.saveAll`, `governance.saveAllSuccess`, `governance.saveAllNotice`) đã được bổ sung đầy đủ bản dịch tiếng Anh và tiếng Trung.
  2. **AI Content Translation (Dịch Dữ liệu Động)**: Mọi dữ liệu văn bản do người dùng tạo (tên dự án, ghi chú, trao đổi, kết quả thủ tục) được dịch tự động qua bộ quét DOM `assets/js/content-translation.js` kết hợp Vercel Function `/api/content-translation`.
  3. **Bộ Kiểm thử**: Chạy `node scripts/test-i18n.js` và `node scripts/test-roadmap-localization.js` (**PASS 100%**) đảm bảo không có key nào bị thiếu hoặc lệch ngôn ngữ giữa 3 phiên bản `vi`, `en`, và `zh-CN`.

## 12. Rà soát & Khắc phục Toàn bộ Chuỗi Tiếng Việt Cứng khi Đổi Ngôn ngữ (12/08/2026)

- Đã rà soát và chuyển đổi 100% các chuỗi Tiếng Việt cứng phát hiện được trong UI Chi tiết dự án, Chi tiết đầu việc và Modal Tùy chỉnh thủ tục (`assets/js/tracker.js`, `assets/js/roadmap.js`) sang các hàm i18n (`projectWorkflowText(...)` / `tr(...)`):
  1. **Thanh nút bấm thao tác trên cùng Chi tiết dự án**: Quay lại tổng quan (`Back to overview` / `返回概览`), Chỉnh sửa thông tin (`Edit information` / `编辑信息`), Xuất báo cáo (`Export report` / `导出报告`), Xóa dự án (`Delete project` / `删除项目`).
  2. **Modal Tùy chỉnh thủ tục**: `Tùy chỉnh thủ tục`, `Điều chỉnh giấy phép`, `Giấy phép cấp mới lần đầu`, các nhãn mô tả, badge trạng thái `Đang áp dụng cho dự án` / `Không áp dụng trong luồng hiện hành`, nút `Cập nhật thủ tục cấp mới` và `+ Thêm đợt điều chỉnh`.
  3. **Khung Căn cứ & biểu mẫu & Hồ sơ tham chiếu**: Nhãn `Hồ sơ tham chiếu`, `Căn cứ & biểu mẫu`, `Biểu mẫu`, `Căn cứ`, `Ghi chú`, nút `Tải` (`Download` / `下载`).
  4. **Modal Điều chỉnh Tiến độ của thủ tục pháp lý**: Tiêu đề và phụ đề `Tiến độ dự án`, dropdown `Revision tiến độ` đặt `Tự đặt lịch` làm lựa chọn mặc định, cùng một nút `Áp dụng`; chọn Revision số sẽ áp dụng mẫu chuẩn, còn `Tự đặt lịch` sẽ lưu lịch nhập tay.
- Đã đăng ký bổ sung và đồng bộ toàn bộ key catalog tương ứng trên 3 ngôn ngữ (`vi`, `en`, `zh-CN`) trong `assets/js/i18n-project-workflow-catalog.js`, `assets/js/i18n-roadmap-catalog.js` và `assets/js/i18n-app-catalog.js`.
- Đã chạy thành công 100% bộ test hợp đồng:
  - `node scripts/test-i18n.js` (**PASS**)
  - `node scripts/test-roadmap-localization.js` (**PASS**)
  - `node scripts/test-auth-ui-contract.js` (**PASS**)
  - `node scripts/test-ui-design-system.js` (**PASS**)
  - `node scripts/test-governance-ui-contract.js` (**PASS**)

## 13. Tối ưu Bố cục Khung Tiến độ Đầu việc & Thông báo 1 Hàng Ngang (12/08/2026)

- Đã sắp xếp lại toàn bộ thẻ **Kế hoạch đầu việc** (`.pwi-schedule-summary` trong `assets/js/tracker.js` & `assets/css/90-project-workflow.css`) và thẻ cảnh báo **Check-in thay** (`.pwi-inline-notice`) nằm gọn trên **1 hàng ngang duy nhất**:
  1. Loại bỏ title block thừa `TIẾN ĐỘ / Kế hoạch đầu việc`.
  2. 3 chỉ số tiến độ (`BẮT ĐẦU ĐẦU VIỆC`, `THỜI LƯỢNG ĐẦU VIỆC`, `DEADLINE ĐẦU VIỆC`) xếp trải đều bên trái với các vạch ngăn dọc tinh tế.
  3. Cụm nút thao tác `[Sửa kế hoạch]` và badge trạng thái (`Trễ 25 ngày`) nằm cùng hàng ngang ở góc phải ngoài cùng.
  4. Thẻ cảnh báo hồng/đỏ đổi nhãn tiêu đề thành `Check-in thay:` (Tiếng Anh: `Delegated check-in:`, Tiếng Trung: `代签到:`), thu gọn độ cao và ép hiển thị trên 1 hàng ngang duy nhất.
- Đã chạy thành công 100% các bộ test UI & Design System (`node scripts/test-ui-design-system.js`, `node scripts/test-i18n.js`, `node scripts/test-auth-ui-contract.js`, `node scripts/test-governance-ui-contract.js`).

## 14. Tối ưu Hiển thị Nút Ngôn ngữ, Canh giữa Tiêu đề Dự án & Ô Chọn tệp Chuẩn (12/08/2026)

- **Cải tiến nút chọn ngôn ngữ (Header)**:
  1. Loại bỏ việc ẩn chữ offscreen trên giao diện app; nút chuyển đổi ngôn ngữ trên thanh header giờ đây hiển thị rõ mã ngôn ngữ **`VI`**, **`EN`**, hoặc **`CN`** dạng pill rõ ràng, đẹp mắt.
  2. Đồng bộ mã hiển thị tiếng Trung thành `CN` thay vì `中`.
- **Canh giữa tiêu đề cột Dự án**:
  1. Thêm `text-align: center` cho ô tiêu đề `Dự án` (`th.project-col`) trên bảng tổng quan tiến độ các dự án (`.tracker-chart-progress-table`).
- **Chuẩn hóa ô Chọn tệp 1 hàng ngang đồng bộ như Hình 4**:
  1. Chuyển đổi toàn bộ ô chọn tệp trong form Check-in, form Ghi nhận kết quả và form Mở lại/Chỉnh sửa đầu việc sang control chuẩn `.tracker-file-input-control`.
  2. Ô chọn tệp hiển thị viền nét đứt tinh tế, nút pill `Chọn tệp` / `Chọn các tệp` màu xanh lá/dương, và nhãn hiển thị tên tệp / `Chưa chọn tệp` tự động đa ngôn ngữ (`VI` / `EN` / `CN`).
- Đã kiểm tra và vượt qua 100% các bộ test UI & i18n (`node scripts/test-ui-design-system.js`, `node scripts/test-i18n.js`).

## 15. Đồng bộ Bố cục Quản trị Nâng cao Khớp 100% Mẫu preview-admin-advanced.html (12/08/2026)

- Đã rà soát và khắc phục 100% các điểm lệch bố cục giữa Production và bản mẫu thiết kế `preview-admin-advanced.html`:
  1. **Khắc phục trùng lặp nút "Tải nhật ký"**: Sửa logic trong `renderAudit()` (`assets/js/admin-governance.js`), chỉ tạo section header đơn khi ở chế độ xem riêng lẻ; khi ghép trong nhóm 2 cột, section card cha chịu trách nhiệm tạo header duy nhất.
  2. **Xóa bỏ khoảng trắng khổng lồ ở cột trái**: Cập nhật CSS `.admin-governance-section-list` với `align-items: start;` trong `assets/css/auth-portal.css`, giữ cho 2 cột thẻ hiển thị độ cao tự nhiên theo nội dung mà không bị kéo dãn tạo khoảng trống thừa bên dưới.
  3. **Khắc phục thanh cuộn ngang trên bảng Lộ trình**: Tối ưu lại `min-width: 0; width: 100%;` và phân bổ tỉ lệ 4 cột (`MÃ`: 65px, `NHÁNH CHA`: 135px, `TÊN LỘ TRÌNH`: auto, `BIỂU MẪU`: 140px), đảm bảo bảng lộ trình CP1-CP8 nằm vừa vặn hoàn hảo trong cột 1.3fr mà không sinh cuộn ngang ở mọi màn hình desktop (1366px-1920px).
  4. **Thu gọn phân khu mẫu nội dung thông báo**: Đưa phần chỉnh sửa tiêu đề/nội dung chi tiết của mẫu thông báo vào khung `<details>` thu gọn tinh tế `Mẫu nội dung thông báo (Nâng cao)`, giúp giữ diện tích cột phải gọn gàng, phẳng và chuẩn mực đúng tinh thần bản preview.
  5. **Mở rộng chiều ngang cột Lộ trình lên 1.6fr & dành 225px cho cột Biểu mẫu**: Giúp ô Biểu mẫu hiển thị đầy đủ nhãn `"Chưa có tệp"` cùng 4 nút thao tác (`↑`, `↓`, `✏️`, `🗑️`) thoải mái, không bị thiếu không gian hay ngắt chữ.
  6. **Đồng bộ chiều cao toàn bộ ô nhập (32px)**: Đã đưa 100% các ô nhập text, select, dropdown trong bảng Lộ trình và các form cấu hình về độ cao đồng nhất **`32px`** (bằng với độ cao các nút bấm action *Lưu lộ trình*, *Lưu cảnh báo*, *Lưu cấu hình AI*).
  7. **Loại bỏ nhãn "Chưa có tệp" thừa**: Xóa bỏ dòng trạng thái rỗng trùng lặp trong phân khu *Tài liệu tri thức nội bộ*, giúp ô chọn tệp nằm sát ngay dưới tiêu đề.
  8. **Cân bằng chiều cao hiển thị (32px) & chữ 12px**: Đã đưa nút bấm và các ô nhập/dropdown (`CP1-CP8`, `Nhánh gốc`, `Tên lộ trình`, `Mốc áp dụng`) về độ cao hiển thị **`32px`** trùng khớp tuyệt đối, đồng thời cập nhật cỡ chữ bảng Lộ trình lên **`12px`** (`var(--font-size-sm)`).
  9. **Loại bỏ đường phân cách cột thừa**: Gộp trạng thái biểu mẫu ("Chưa có tệp") và cụm 4 nút thao tác (`↑`, `↓`, `✏️`, `🗑️`) về chung **1 cột BIỂU MẪU duy nhất** (chuẩn 4 cột như `preview-admin-advanced.html`), xóa bỏ hoàn toàn cột thứ 5 cùng đường gạch phân cách dư thừa.
  10. **Cân bằng tỉ lệ 2 cột (50% / 50%)**: Cấu hình 2 cột chính của giao diện về tỉ lệ bằng nhau `grid-template-columns: repeat(2, minmax(0, 1fr));`, giúp ô nhập Tên lộ trình co hẹp vừa vặn, phẳng đẹp.
  11. **Xóa đường kẻ ngang hàng & tối ưu nhãn "Chưa có tệp"**: Loại bỏ hoàn toàn đường kẻ ngang phân cách giữa các hàng (`border-bottom: none;`) và thu gọn nút icon thao tác (`26px`), dành trọn không gian cho nhãn `"Chưa có tệp"` hiển thị đầy đủ 100%.
  12. **Tối ưu Cột 2 phẳng & gọn**: Loại bỏ khung thu gọn `<details>`, mở trực tiếp phân khu *Mẫu nội dung thông báo* và đặt 2 mẫu *"Nhắc đầu việc sắp đến hạn"* & *"Đầu việc quá hạn"* nằm **song song trên cùng 1 hàng ngang** (2-column layout), giúp giao diện cột 2 siêu gọn gàng, phẳng và chuẩn mượt theo `preview-admin-advanced.html`.
  13. **Header bảng Lộ trình phẳng trong suốt (Chuẩn Hình 2)**: Chuyển background của hàng tiêu đề bảng (`MÃ`, `NHÁNH CHA`, `TÊN LỘ TRÌNH`, `BIỂU MẪU`) về `background: transparent !important;`, giúp tiêu đề đồng màu nền trắng phẳng với khung card.
  14. **Tăng width cột Nhánh cha (+50%)**: Tăng chiều rộng cột *Nhánh cha* lên **`155px`** (từ `105px`) và co hẹp tương ứng cột *Tên lộ trình* (`334px`), giúp ô dropdown chọn nhánh cha hiển thị cực kỳ thoải mái và rõ ràng.
  15. **Tooltip (i) bên cạnh Cảnh báo thời hạn**: Loại bỏ khung thông báo xanh rườm rà, thay bằng biểu tượng thông tin `(i)` (`.admin-governance-info-tooltip`) nằm ngay bên cạnh tiêu đề *"Cảnh báo thời hạn"*, rê chuột hiển thị đầy đủ thông điệp hướng dẫn tự động.
  16. **Icon thẳng hàng dọc 100%**: Căn thẳng hàng dọc tuyệt đối giữa icon tiêu đề chính phía trên và các icon sub-block phía dưới (*Cái chuông*, *Cây đũa thần*, *Khiên bảo vệ*) với cùng padding-left `14px` và kích thước chuẩn `28px x 28px`.
  17. **Tách "Truy cập theo dự án" sang Cột 1**: Chuyển phân khu *Truy cập theo dự án* sang nằm trong **Cột 1** (sát bên dưới phân khu Lộ trình & biểu mẫu pháp lý), giúp bố cục 2 cột đạt trạng thái cân bằng tuyệt đối về chiều cao và độ thẩm mỹ.
  18. **Thu gọn khoảng cách dãn hàng (High-density Spacing)**: Loại bỏ các thẻ `<header>` rỗng ẩn làm thưa dãn dòng, nén khoảng cách giữa tiêu đề phụ và ô nhập về `4px`, nén khoảng cách giữa các sub-block về `6px` chuẩn mượt theo `preview-admin-advanced.html`.
  19. **Bỏ chữ "QUẢN TRỊ NÂNG CAO"**: Xóa bỏ nhãn eyebrow trên đầu trang, giữ lại tiêu đề *Cấu hình vận hành* phẳng gọn.
  20. **Tooltip (i) nằm cùng hàng**: Căn biểu tượng `(i)` nằm inline ngang cùng hàng bên phải tiêu đề *Cảnh báo thời hạn*, dùng style icon `#94a3b8` đồng bộ hệ thống.
  21. **3 trường AI trên 1 hàng ngang**: Đưa *Phong cách trả lời*, *Mô hình AI* và *Chỉ dẫn hệ thống bổ sung* về chung 1 hàng 3 cột (`1fr 1fr 1.3fr`).
  22. **Gộp chọn tệp & lưu AI trên 1 hàng ngang**: Gộp khung chọn tệp tri thức, ô nhập Lý do cập nhật và nút *Lưu cấu hình AI* nằm trên **1 hàng ngang duy nhất**.
  23. **Xóa line phân cách Nhật ký hệ thống**: Loại bỏ đường kẻ ngang thừa (`border-top: none`) phía trên danh sách nhật ký hệ thống.
- Đã chạy thành công bộ test UI & Design System (`npm run test:ui-design` - **PASS 100%**).

## 16. Rà soát trang Quản trị người dùng (13/08/2026)

- Loại bỏ hoàn toàn Auth RPC/backend `resetMemberMfa` đã không còn giao diện sử dụng; giữ các trường MFA lịch sử trong dữ liệu để tương thích nhưng không còn công bố thao tác quản trị đã bị bỏ.
- `loadMembers()` và bootstrap phiên quản trị có token chống race: phản hồi của phiên cũ hoặc yêu cầu tải cũ không được ghi đè danh sách/ngữ cảnh của phiên hiện tại.
- Luồng nhập CSV giữ hộp thoại khi backend trả về dòng lỗi, hiển thị email/dòng và nguyên nhân ngay trong giao diện; không còn trỏ tới “báo cáo tác vụ” không tồn tại.
- Đổi nhãn `Gửi email đặt lại mật khẩu` thành `Gửi lại email kích hoạt` đúng với RPC `resendSetupEmail`.
- `Tài liệu tri thức nội bộ` là nguồn RAG tùy chọn, có quyền và phiên bản riêng trong Governance; không thay thế corpus pháp lý đã build từ repo và không tự động đọc toàn bộ mã nguồn.

## 17. Chuẩn hóa divider và typography Quản trị nâng cao (13/08/2026)

- Gỡ đường phân cách lồng nhau trong các nhóm **Truy cập theo dự án** và **Cấu hình AI & tri thức nội bộ**; mỗi nhóm chỉ còn một đường kẻ ở cấp sub-block, tránh chỗ đậm chỗ nhạt.
- Đồng bộ cỡ chữ bằng design token: control dùng `compact` 13px với line-height chặt, nhãn dùng `sm` 12px, tiêu đề phân khu dùng `base` 14px; phần mô tả dùng cùng nhịp dòng để không bị rời rạc.
- Bổ sung contract test cho divider và typography trong `scripts/test-governance-ui-contract.js`. Đã kiểm tra giao diện ở desktop 1750px và mobile 390px, không phát sinh cuộn ngang.

## 18. Cân bằng khối Tri thức nội bộ và mẫu thông báo (13/08/2026)

- Bỏ khoảng trống dành cho danh sách tài liệu tri thức khi danh sách rỗng; tiêu đề `Tài liệu tri thức nội bộ` dùng spacing gọn, không còn margin inline dư thừa.
- Trên desktop, ô nội dung hai mẫu thông báo được nâng lên 115px để cột Cảnh báo/AI cân bằng chiều cao với cột Lộ trình/Truy cập theo dự án. Mobile giữ nguyên cách xếp dọc và không nhận thay đổi chiều cao desktop.

## 19. Revision Mẫu tiến độ và Mẫu lộ trình (13/08/2026)

- Trang quản trị gộp thành tab **Mẫu tiến độ / Lộ trình**, có hai tab con **Mẫu tiến độ** và **Mẫu lộ trình**. Lộ trình không còn hiển thị trùng trong thẻ Quản trị nâng cao khi người dùng có quyền quản lý Mẫu tiến độ; thẻ Quản trị nâng cao vẫn giữ các cấu hình vận hành còn lại.
- Mỗi lần lưu Mẫu tiến độ tạo snapshot bất biến trong `dlegal_schedule_templates/default/revisions/{revision}`; mỗi lần lưu Lộ trình tạo snapshot trong `dlegal_governance_settings/roadmap/revisions/{revision}`. Dropdown revision cho phép xem, áp dụng lại thành một revision mới và xóa revision cũ.
- Revision hiện hành không thể xóa. Xóa chỉ gỡ snapshot lịch sử, không ảnh hưởng dự án đã tạo vì dự án đã nhận bản sao độc lập. Các RPC mới đều yêu cầu quyền quản lý tương ứng và ghi audit khi xóa.
- Mẫu lộ trình hiện hiển thị toàn bộ đầu việc chuẩn đang có trong `assets/js/data/roadmap-steps.js` dưới từng thủ tục (bao gồm đầu việc con, căn cứ pháp lý và phạm vi KCN/CCN). Owner/Admin có thể sửa tên, căn cứ, phạm vi, bật/tắt, thêm hoặc xóa đầu việc; dữ liệu được lưu cùng revision roadmap qua `saveRoadmap` và backend giới hạn kích thước/ID/chu trình.
- UI lộ trình không còn biên tập “Nhánh cha” cho thủ tục; quan hệ cha/con chỉ dùng trong danh sách đầu việc. Các trường `parentId` cũ của thủ tục vẫn được giữ khi lưu để không phá dữ liệu lịch sử.

## 20. Gom Cấu hình AI với Truy cập theo dự án (13/08/2026)

- Khối **Cấu hình AI và tri thức nội bộ** được đưa về cùng card với **Truy cập theo dự án** ở cột trái để hai nhóm quyền và ngữ cảnh quản trị nằm cùng một khu vực.
- Cột phải chỉ còn **Cảnh báo thời hạn**, tránh tiêu đề AI xuất hiện ở hai nơi và giúp phân khu rõ ràng hơn.
- Lưới Governance desktop dùng `align-items: stretch` để hai card trái/phải có cùng chiều cao; breakpoint mobile vẫn giữ bố cục một cột và không thay đổi typography.
- RPC đọc Mẫu tiến độ trả thêm `roadmapRevision` và `roadmapCurrentRevision`, giúp nhận biết mẫu đang dùng lộ trình nào và cảnh báo khi lộ trình hiện tại đã đổi revision.
- Giao diện Mẫu tiến độ hiển thị nhãn **Lộ trình nguồn: Revision N · Đang áp dụng** hoặc trạng thái revision cũ/chưa liên kết.
- Bảng cấu hình và Gantt dùng chung một khung kiểu Microsoft Project; Gantt không lặp lại cột tên thủ tục, timeline chiếm toàn bộ cột phải và hàng được căn theo cùng biến chiều cao.

## 24. Chuyển Danh mục KCN/CCN vào Dữ liệu nội bộ (13/08/2026)

- Gỡ tab, panel và dialog **Danh mục KCN/CCN** cũ khỏi `admin-users.html` và client quản trị; không còn hai nơi chỉnh sửa cùng một danh mục.
- Dữ liệu nội bộ có tab con **Danh mục KCN/CCN**, dùng lại RPC `listIndustrialZones`, `saveIndustrialZone` và `setIndustrialZoneStatus` với quyền `master_data.manage`. Có tìm kiếm, lọc trạng thái, thêm/sửa, duyệt, ẩn/khôi phục và chống ghi đè khi tải lại chậm.
- Mỗi danh mục hiển thị khu vực **Quy định quản lý KCN/CCN**. Tệp được tải qua luồng `uploadSharedResource` ở scope `internal`, gắn `stage: KCN/CCN`, `group: zone.id` và loại tài liệu riêng; tài liệu được mở bằng URL có chữ ký và không bị trộn vào danh sách biểu mẫu nội bộ chung.
- Không tạo schema hoặc API ghi mới cho danh mục; chỉ bổ sung client store cho hai RPC đã có. Dữ liệu dự án cũ vẫn liên kết theo ID danh mục và không bị xóa khi ẩn.

## 25. Gỡ Lộ trình khỏi Quản trị nâng cao (13/08/2026)

- Card **Lộ trình và biểu mẫu pháp lý** không còn được render trong **Quản trị nâng cao**; khu vực này chỉ giữ các cấu hình vận hành còn lại.
- Trình biên tập Lộ trình vẫn được giữ trong tab **Mẫu tiến độ / Lộ trình** và tiếp tục dùng `openRoadmapEditor` cho panel chuyên dụng, nên không ảnh hưởng dữ liệu, revision hoặc thao tác lưu mẫu.

## 26. Thu gọn nhãn thao tác Mẫu tiến độ (13/08/2026)

- Nhãn **Revision mẫu** và **Lý do cập nhật** trong thanh đầu trang được xếp phía trên ô điều khiển tương ứng để dễ đọc và không bị dồn ngang.
- Nút **Áp dụng revision** đổi thành **Áp dụng**; nút **Lưu mẫu tiến độ** đổi thành **Lưu mẫu**. Bản dịch tĩnh `vi`/`en`/`zh-CN` được cập nhật đồng bộ.
- Chỉ thay đổi bố cục thanh thao tác; tỷ lệ Danh sách thủ tục/Gantt và bố cục mobile giữ nguyên.

## 27. Tự suy luận thủ tục khi khởi tạo dự án (14/08/2026)

- Form **Khởi tạo dự án mới** nhận thêm diện tích đất (ha), nhóm công trình, nhánh quy hoạch, đánh giá GPXD, tình trạng quy hoạch cấp trên và mô hình một chủ đầu tư.
- Bộ suy luận dùng chung tại `assets/js/data/project-requirements.js` được gọi ở client và backend. Với dữ liệu đủ, hệ thống đề xuất **Quy hoạch tổng mặt bằng** hoặc **Quy hoạch chi tiết xây dựng 1/500**; nếu thiếu dữ liệu thì giữ nhánh hiện hữu và yêu cầu rà soát.
- Bước GPXD chỉ bị loại khỏi lộ trình khi người dùng chọn **Đã xác nhận miễn GPXD**. Mặc định và lựa chọn “có dấu hiệu miễn” vẫn giữ bước để tránh kết luận pháp lý tự động khi chưa có căn cứ.
- Dự án mới lưu `workflowRequirementProfile`, `workflowStepOverrides` và các đầu vào chuẩn hóa; backend kiểm tra lộ trình nhận được khớp quyết định trước khi ghi Firestore. Dự án cũ không có các trường này vẫn được đọc tương thích.
- Preview form đã kiểm tra không tràn tại 1366px, 390px và 360px; test chính: `functions/test/project-requirements.test.js`, `npm run test:ui-design`, `npm run test:i18n`.

## 28. Thu gọn giao diện quản trị mobile (14/08/2026)

- Panel Người dùng trên mobile hiển thị ba thẻ thống kê trên cùng một hàng; nhóm tìm kiếm/bộ lọc và nhóm thao tác chia thành hai hàng, mỗi hàng ba ô, không ảnh hưởng bố cục Desktop.
- Thanh Revision của Lộ trình trên mobile gom ô chọn revision, áp dụng, xóa và thêm thủ tục về một hàng nút gọn; nút biểu tượng vẫn có `aria-label`/tooltip đầy đủ.
- Các dòng CP của Lộ trình xếp Mã và Tên lộ trình cùng hàng, Thao tác ở hàng kế tiếp; các lưới Governance dài, mẫu thông báo và quyền theo dự án tiếp tục xếp dọc ở 390/360px.
- Mẫu tiến độ mobile có vùng điều khiển phụ thuộc riêng, không còn làm select rơi vào cột checkbox rộng 28px; Gantt chỉ cuộn bên trong panel khi timeline cần chiều rộng tối thiểu.
- Kiểm tra fixture tại 390px và 360px không có horizontal overflow; Desktop 1280/1366/1920 giữ nguyên selector ngoài breakpoint mobile.

## 29. Sửa Mẫu tiến độ mobile (14/08/2026)

- Header **Mẫu tiến độ** trên mobile tự co theo nội dung; Revision, Áp dụng, Xóa revision, Lý do cập nhật, Lưu mẫu và Làm mới không còn tạo khoảng trống dọc lớn, các nút thao tác nằm lưới hai cột.
- Dòng phụ thuộc dùng kích thước cột theo số control thực tế: dòng có 3 control không chừa cột thao tác giả, dòng có nút thêm/xóa vẫn giữ vùng chạm riêng. Điều này sửa lỗi select tiền nhiệm bị co còn vài pixel ở 360px.
- Phạm vi chỉ nằm trong `@media (max-width: 620px)`; cấu hình desktop và tỷ lệ layout Gantt desktop không đổi.

## 30. Chừa không gian cho phân quyền dự án (15/08/2026)

- Trên desktop, card ghép **Truy cập theo dự án** và **Cấu hình AI** dùng flex column; khối AI được ghim xuống đáy, để khoảng giữa dành cho danh sách phân quyền dự án mở rộng.
- Mobile giữ bố cục một cột tự nhiên; không thay đổi typography hoặc chiều rộng giao diện.

## 31. Tự phân loại thủ tục khi tạo dự án (15/08/2026)

- Form tạo dự án không còn yêu cầu người dùng chọn nhánh quy hoạch, đánh giá GPXD, tình trạng quy hoạch cấp trên hoặc mô hình số chủ đầu tư.
- Client chỉ gửi dữ liệu nghiệp vụ cần thiết; bộ suy luận ở backend tự xác định lộ trình và kiểm tra lại danh sách thủ tục trước khi ghi dự án.
- Khi thiếu dữ liệu, hệ thống mặc định dự án đã có quy hoạch phân khu phù hợp và do một chủ đầu tư thực hiện; các giá trị cũ `no`/`unknown` vẫn được đọc tương thích khi có trong dữ liệu lịch sử.
- Quy mô hiện có được dùng để suy ra diện tích khi cần; kết quả suy luận chỉ được dùng nội bộ để tạo dự án và kiểm tra ở backend.
- Form không hiển thị thẻ “Thủ tục dự kiến”, tránh tạo cảm giác người dùng phải xác nhận một danh sách thủ công.
- Form dùng trường **Quy mô** hiện có để suy ra diện tích khi cần; không lặp lại trường diện tích đất và không hiển thị dropdown nhóm công trình. Backend mặc định nhóm `industrial`, phù hợp phạm vi dự án công nghiệp/FDI; dữ liệu cũ có nhóm cụ thể vẫn được giữ.

## 32. Thu gọn popup tài khoản và đổi nhãn quản trị (15/08/2026)

- Khối ảnh đại diện trong popup tài khoản dùng khoảng đệm, khoảng cách và nút compact hơn; trạng thái trống không còn giữ khoảng không thừa.
- Liên kết trong popup đổi thành “Quản trị hệ thống”; URL và quyền truy cập không thay đổi.

## 33. Danh sách phân quyền dự án có vùng cuộn (15/08/2026)

- Trong Quản trị nâng cao, danh sách quyền theo dự án ở cột trái được giới hạn theo vùng hiển thị; nhiều bản ghi sẽ cuộn nội bộ thay vì kéo giãn toàn bộ thẻ.
- Đường phân cách được đặt ngay trước Cấu hình AI; bố cục mobile giữ nguyên cách xếp dọc và không thay đổi typography.

## 34. Bỏ tiêu đề cảnh báo thời hạn bị lặp (15/08/2026)

- Card **Cảnh báo thời hạn** chỉ giữ tiêu đề trong phân khu cấu hình có chú giải tự động; tiêu đề cấp card phía trên đã được bỏ để không lặp thông tin.
- Các trường nhắc trước hạn, lặp cảnh báo, mẫu nội dung, công tắc bật/tắt và luồng lưu cấu hình không thay đổi; mobile vẫn dùng cùng một phân khu.

## 35. Liên kết mặc định Mẫu tiến độ – Mẫu lộ trình và danh sách dòng (15/08/2026)

- Mẫu tiến độ luôn hiển thị revision Mẫu lộ trình nguồn. Với dữ liệu lịch sử chưa có `roadmapRevision`, giao diện tự dùng `roadmapCurrentRevision` của Mẫu lộ trình mặc định thay vì báo “Chưa liên kết”. Khi nguồn đã cũ, vẫn hiển thị đồng thời revision nguồn và revision hiện hành để tránh hiểu nhầm.
- Danh sách đầu việc trong Lộ trình và biểu mẫu pháp lý chuyển sang các dòng có đường phân cách ngang, không tạo cảm giác mỗi đầu việc là một thẻ riêng; bố cục responsive và trường dữ liệu không đổi.
- Nút mũi tên, mô tả và xóa ở cột thao tác dùng đúng `admin-icon-button` nên đồng bộ kích thước, viền và vùng bấm với các nút biểu tượng khác của Admin.

## 36. Làm rõ nguồn lộ trình và hoàn thiện hiển thị dòng (15/08/2026)

- Nhãn nguồn được đưa thành badge riêng bên dưới mô tả của Mẫu tiến độ, hiển thị rõ trường hợp tự động dùng Mẫu lộ trình mặc định và revision đang áp dụng.
- Khi Mẫu tiến độ tham chiếu revision cũ, badge chuyển sang trạng thái cảnh báo để người quản trị nhận biết trước khi lưu hoặc áp dụng.
- Phần chi tiết đầu việc trong Mẫu lộ trình dùng nền chung và các dòng ngang liên tục; nút thao tác desktop tăng về kích thước chuẩn của Admin, còn breakpoint mobile vẫn giữ vùng bấm 44px.
- Tăng phiên bản cache của stylesheet và entry module Admin để trình duyệt không giữ giao diện cũ sau khi triển khai.

## 37. Chuẩn hóa Design System và các luồng UI ưu tiên (17/08/2026)

- Xây dựng lớp Component Primitives chuẩn dùng chung trong `assets/css/00-base.css`:
  - Bộ 5 class nút bấm chuẩn (`.btn.btn-primary`, `.btn.btn-secondary`, `.btn.btn-outline`, `.btn.btn-danger`, `.btn-icon`).
  - Hệ thống đường phân cách chuẩn (`.section-divider`, `.toolbar-separator`).
  - Card, Form Group, Badge trạng thái và Modal chuẩn theo Design Tokens.
- Đưa radius, chiều cao control, khoảng cách, z-index và các màu ngữ nghĩa dùng chung về token. Những màu trạng thái/chuyên biệt còn lại tiếp tục được giữ tại stylesheet sở hữu component để tránh thay đổi nhận diện hoặc gây regression ngoài phạm vi.
- Chuẩn hóa Cổng Quản trị nâng cao bằng primitive thuộc chính Admin (`.auth-button`, `.auth-button-primary`, `.auth-button-danger`, `.admin-icon-button`); không dùng class `.btn` chỉ được tải trong ứng dụng chính. Khung upload `#dbeafe` viết cứng đã được thay bằng token.
- Chuẩn hóa Cổng Đăng nhập: Áp dụng hiệu ứng kính mờ `backdrop-filter: blur(12px)` và nút ngôn ngữ dạng viên thuốc bo tròn.
- Cập nhật bộ test tự động `scripts/test-ui-design-system.js` để bảo vệ typography, radius, focus, transition và các component primitive chuẩn.
- Thư viện văn bản mobile phân trang 12 dòng/trang; tóm tắt, nút Trước/Sau, chỉ báo trang và nhãn hỗ trợ đổi theo locale. Các click-target giả được chuyển thành button/link có ngữ nghĩa; trạng thái tải của “Công việc của tôi” chống dữ liệu cũ ghi đè.
- URL tab/filter được chuẩn hóa qua `assets/js/ui-state.js`: chuyển tab tạo history entry để Back/Forward khôi phục đúng tab; thay đổi bộ lọc dùng `replaceState` để giữ deep-link mà không làm đầy lịch sử trình duyệt.
- Nội dung động Mẫu tiến độ Admin được dựng lại khi đổi ngôn ngữ; tiêu đề cột, tên 8 thủ tục, chú giải, tooltip, lỗi và thông báo thao tác revision đều đi qua catalog.
- Modal primitive dùng `--z-modal`, không còn nằm dưới drawer/dialog; cache key của Roadmap, Thư viện, catalog và module Admin được tăng cùng thay đổi sản xuất.
- Revision Mẫu lộ trình đang được Mẫu tiến độ hiện hành hoặc snapshot Mẫu tiến độ lịch sử tham chiếu không thể bị xóa; dữ liệu cũ có `roadmapRevision: 0` tự theo revision Mẫu lộ trình hiện hành.

## 38. Vai trò theo dự án là quyền cộng thêm, không thay quyền workspace (17/08/2026)

- Trong **Truy cập theo dự án**, Owner/Admin chỉ có thể cấp ba vai trò phạm vi dự án: **Theo dõi** (`viewer`), **Chuyên viên** (`editor`) và **Điều phối** (`moderator`). Owner/Admin vẫn chỉ được gán tại workspace.
- Vai trò dự án lấy quyền từ Chính sách quyền cùng tên nhưng backend chỉ cho dùng tập quyền có thể giới hạn theo một dự án: cập nhật dự án, giao đầu việc, check-in/check-in thay và quản lý lịch. Các quyền quản trị thành viên, chính sách vai trò, dữ liệu chung, tạo/xóa dự án và quản trị workspace không thể phát sinh từ grant dự án.
- Quyền workspace đang có luôn được giữ nguyên. Grant dự án chỉ cộng thêm quyền cho đúng `projectId`; không hạ quyền, không ghi đè vai trò chung và không có hiệu lực với dự án khác.
- Các RPC check-in, hồ sơ/kết quả, xác nhận tệp, giao đầu việc, lưu lịch và chấp nhận đề xuất lịch đều kiểm tra lại quyền scoped trong transaction. Client nhận danh sách quyền đã lọc theo phạm vi để chỉ hiển thị thao tác hợp lệ; backend vẫn là nguồn quyết định cuối cùng.

## 39. Gộp Kết quả, Kế hoạch và Nhật ký hoạt động (22/08/2026)

- Chi tiết dự án dùng một section chung với ba tab: **Kết quả thủ tục** (mặc định), **Lịch sử kế hoạch & thực tế** và **Nhật ký hoạt động**. Luồng lịch, bản nháp, đề xuất và lịch sử kế hoạch cũ không đổi; chỉ được đưa vào tab thứ hai.
- Kết quả thủ tục đổi từ disclosure card sang bảng theo pattern của đầu việc/Thư viện văn bản. Bảng luôn hiển thị mọi thủ tục và đợt đang áp dụng, các đợt/hồ sơ lịch sử còn lại, cùng trạng thái rõ ràng **Chưa có kết quả** cho từng dòng chưa có hồ sơ `final_result`.
- Bảng bổ sung ba hạng mục chỉ theo dõi kết quả nghiệm thu: **Nghiệm thu hoàn thành công trình đưa vào sử dụng**, **Nghiệm thu PCCC** và **Chạy thử môi trường**. Chúng được tách rõ là hạng mục chưa có đầu việc nguồn, nên không tự tạo đầu việc hay thay đổi lộ trình/Gantt hiện có.
- Tệp kết quả và liên kết SharePoint tiếp tục dùng luồng tải có chữ ký; với đầu việc còn tồn tại, nút **Mở đầu việc** vẫn điều hướng đúng thủ tục/đợt. Đầu việc/đợt đã xóa vẫn giữ hồ sơ để tải và báo rõ không còn vị trí nguồn.
- Tab Nhật ký hoạt động đọc `events` của các `projectWorkItems` đang thuộc đúng dự án, nhóm theo thời điểm và hiển thị diễn giải, người thao tác cùng đầu việc liên quan. Trạng thái tải, rỗng, lỗi/thử lại và chống race khi đổi dự án đều được xử lý tại client; backend vẫn kiểm tra quyền đọc đầu việc hiện có.

## 40. Cẩm nang phê duyệt pháp lý từ workbook nguồn (17/08/2026)

- Trong **Dữ liệu nội bộ**, tab **Pháp lý Chủ đầu tư** (trước đây là **Hướng dẫn pháp lý**) chỉ hiển thị sơ đồ khối quy trình, lấy đúng ảnh sơ đồ gốc từ workbook đã được chọn theo ngôn ngữ ứng dụng: Việt–Anh mặc định và Việt–Trung khi chọn tiếng Trung.
- Nút **Mở workbook** mở tệp Excel đầy đủ trong cửa sổ riêng qua Office Online; URL luôn trỏ tệp tĩnh ở Production để Office Online có thể truy cập. Nút **Tải workbook** tải nguyên file Excel nguồn tương ứng.
- `scripts/build-project-statutory-approval-guide.js` là nguồn tạo duy nhất cho catalog, hai bản sao workbook và hai ảnh sơ đồ. Không sửa thủ công `assets/js/data/project-statutory-approval-guides.js`, `assets/downloads/` hoặc `assets/images/project-statutory-approval-flowchart-*.png`; chạy script rồi dùng `--check` để xác minh nguồn không bị lệch.

## 41. Tối ưu bố cục Bảng Mẫu Lộ trình & Biểu mẫu pháp lý (17/08/2026)

- Cụm thẻ thao tác thủ tục mở rộng (`.admin-roadmap-parent-row-actions`) căn lề trái (`justify-content: flex-start !important;`, `align-items: flex-start;`), đặt ngay ngắn dưới mã thủ tục (CP1–CP8).
- Tỷ lệ các cột trên Desktop được tinh chỉnh:
  - Cột **Tên lộ trình**: Mở rộng 370px, cho phép cụm thẻ thao tác hiển thị trọn vẹn trên cùng 1 hàng.
  - Cột **Biểu mẫu / Tệp**: Mở rộng từ 200px lên 290px và bật `flex-wrap: nowrap;` để các nhãn trạng thái và nút *Thêm tệp*, *Thay tệp* hiển thị trên cùng 1 hàng.
  - Cột **Căn cứ pháp lý**: Điều chỉnh về 14% để nhường không gian cho cột Biểu mẫu / Tệp mà vẫn hiển thị đầy đủ văn bản căn cứ.
- **Giao diện Mobile**:
  - Khắc phục lỗi tràn viền phải trên các dòng card đầu việc con trong `@media (max-width: 900px)`.
  - Cập nhật selector `table.admin-roadmap-work-items-table tr.is-expanded > td.admin-roadmap-parent-cell` để card header thủ tục mở rộng full-width (`grid-column: 1 / -1;`).
  - `.admin-roadmap-work-item-files` trên mobile được bật `flex-wrap: wrap !important;` với `min-width: 0;` và `box-sizing: border-box;`, các nút bấm tự động xuống hàng khi hẹp mà không gây horizontal overflow.

## 42. Đồng bộ giao diện Nút bấm Cổng Quản trị (17/08/2026)

- Chuẩn hóa nút Đăng xuất topbar (`.admin-signout-btn`) và nút thao tác 3 chấm trên danh sách người dùng (`.admin-icon-button`):
  - Đồng bộ `border: 1px solid var(--auth-border);`, `border-radius: var(--radius-control);` (khớp với nút *Về ứng dụng* và design system DLegal).
  - Áp dụng nền `var(--auth-surface)` sắc nét, loại bỏ khung viền vuông mặc định của trình duyệt.
  - Thêm hiệu ứng hover/active mượt mà (`--auth-blue-soft` cho nút thao tác và `--auth-danger` dịu nhẹ cho nút Đăng xuất).

## 43. Loại bỏ cột Căn cứ pháp lý, mở rộng cột Biểu mẫu / Tệp trong Mẫu lộ trình (17/08/2026)

- Loại bỏ cột **Căn cứ pháp lý (nếu có)** khỏi Bảng Mẫu Lộ trình & Biểu mẫu pháp lý (`admin-governance.js`), chuyển bảng thành cấu trúc 6 cột chuẩn:
  1. `MÃ` (52px)
  2. `TÊN LỘ TRÌNH` (370px)
  3. `STT` (50px)
  4. `TÊN ĐẦU VIỆC` (auto)
  5. `BIỂU MẪU / TỆP` (Mở rộng lên 440px)
  6. `THAO TÁC` (78px)
- Dữ liệu `legalBasis` vẫn được lưu trữ và bảo toàn an toàn trong dataset (`roadmapWorkItemLegalBasis`) khi đọc/lưu cấu hình quản trị.
- Cập nhật responsive mobile (@media max-width: 900px) khớp 4 hàng lưới card: hàng 1 (STT + Thao tác), hàng 2 (Tên đầu việc), hàng 3 (Biểu mẫu / Tệp).
- Tăng cache-buster `auth-portal.css?v=20260817-34` trên `admin-users.html`.

## 44. Popup cập nhật kết quả và disclosure Kết quả thủ tục (17/08/2026)

- **Kết quả thủ tục** trong chi tiết dự án giữ tab mặc định nhưng phần nội dung được thu gọn mặc định bằng disclosure ngữ nghĩa. Tiêu đề, mô tả, số lượng kết quả và chevron vẫn hiển thị; người dùng mở bằng chuột hoặc bàn phím khi cần xem bảng.
- Popup **Cập nhật kết quả nghiệm thu** có modifier riêng, rộng 640px trên desktop và một cột trên mobile; không còn kế thừa khung *Thêm đầu việc* hẹp. Các trường, khoảng cách, focus và action dùng token/form pattern của ứng dụng.
- Bộ chọn tệp trong popup tái dùng `tracker-file-input-control` thay vì input native. Nhãn nút và trạng thái chưa chọn tệp lấy qua catalog i18n (`file.chooseMultiple`, `file.noneChosen`), nên đổi đúng theo ngôn ngữ ứng dụng.
- Tăng cache-buster `10-tracker.css`, `60-mobile.css` và `tracker.js` trên `app.html` để client nhận popup và disclosure mới.

## 45. Đồng nhất nút thao tác trong bảng Kết quả thủ tục (17/08/2026)

- Nút **Mở đầu việc** và **Cập nhật kết quả** dùng chung `.project-result-source-button`, chiếm toàn bộ bề rộng ô **Thao tác**, căn giữa nội dung và tính cả padding trong kích thước. Vì vậy các nhãn tiếng Việt/Anh/Trung vẫn thẳng hàng theo cùng một thẻ nút.
- Tăng cache-buster `10-tracker.css` lên `20260817-04`; không thay đổi cột, dữ liệu kết quả hoặc quyền thao tác.

## 46. Chuẩn hóa ngày Lịch sắp tới và hướng dẫn KCN/CCN (17/08/2026)

- Các ô ngày trong **Lịch sắp tới** dùng một nhãn duy nhất theo dạng `ngày/tháng` không thêm số 0 ở đầu, ví dụ `27/8`; trạng thái màu, liên kết mở dự án và kích thước tile không thay đổi.
- Popup **Chỉnh sửa thông tin dự án** đưa hướng dẫn KCN/CCN vào placeholder của ô nhập, bỏ dòng chú thích lặp bên dưới. Placeholder dùng catalog dịch chung để đổi đúng theo ngôn ngữ hiện tại, còn cơ chế autocomplete và dữ liệu đã lưu giữ nguyên.
- Tăng cache-buster `assets/css/10-tracker.css` lên `20260817-05` và `assets/js/tracker.js` lên `20260817-09` trong `app.html`.

## 47. Chuẩn hóa ngày Lịch sắp tới trong biểu đồ (18/08/2026)

- Renderer **Lịch sắp tới** trong tùy chọn biểu đồ dùng cùng định dạng số `ngày/tháng` với danh sách lịch chính, ví dụ `27/8`; không còn tách tháng thành dòng `THÁNG 8`.
- Trạng thái không có ngày dùng `--/--`, giữ nguyên kích thước thẻ, màu trạng thái, liên kết mở dự án và bố cục mobile.
- Tăng cache-buster `assets/js/tracker.js` lên `20260818-01` để client nhận renderer mới.

## 48. Cập nhật Cẩm nang pháp lý Chủ đầu tư (18/08/2026)

- Đồng bộ lại hai workbook nguồn `2026_PROJECT_STATUTORY_APPROVAL_MASTER_GUIDE_VN_EN.xlsx` và `2026_PROJECT_STATUTORY_APPROVAL_MASTER_GUIDE_VN_CN.xlsx` từ thư mục tài liệu tổng hợp. Bản tải xuống trong `assets/downloads/` hiện khớp byte với nguồn.
- Chạy lại bộ sinh tài nguyên để cập nhật catalog sheet và hai ảnh sơ đồ khối trong `assets/images/`; ảnh hiển thị hiện lấy từ `image1.png` của từng workbook mới, không dùng bản cũ còn cache.
- Đổi tab **Hướng dẫn pháp lý** thành **Pháp lý Chủ đầu tư**; nhãn kicker và tiêu đề cũng được cập nhật, kèm bản dịch English/中文 (`Investor legal`, `投资方法律`).
- Tăng cache-buster catalog workbook trong `app.html` lên `20260818-01`.
- Tăng cache-buster catalog giao diện `i18n-app-catalog.js` trong `app.html` lên `20260818-01` để nhãn tab mới không bị trình duyệt giữ bản cũ.
- Kiểm thử bảo vệ đồng bộ nguồn/tài nguyên: `node scripts/build-project-statutory-approval-guide.js --check`, `npm run test:internal-data`, `npm run test:i18n`, `npm run test:ui-design`, `node scripts/test-ui-state.js` đều đạt; đã kiểm tra trực tiếp localhost ở English và 中文, đúng workbook VN–Anh/VN–Trung và sơ đồ mới.

## 49. Owner/Admin thay workbook Pháp lý Chủ đầu tư (18/08/2026)

- Trong tab **Dữ liệu nội bộ → Pháp lý Chủ đầu tư**, Owner và Admin có quyền `internal_data.upload` thấy khu vực **Quản lý workbook** để chọn phiên bản Việt–Anh hoặc Việt–Trung và thay tệp `.xlsx` tối đa 50 MB; người dùng thường không thấy thao tác này.
- File được lưu qua `dlegal_shared_resources` với nhóm riêng `statutory-guide-en` hoặc `statutory-guide-zh`. Bản tải mới nhất của từng ngôn ngữ là bản đang áp dụng; các bản cũ vẫn giữ trong lịch sử tài nguyên, không xóa âm thầm.
- Mở hoặc tải workbook quản trị dùng RPC cấp URL ký ngắn hạn, không đưa đường dẫn Storage vào giao diện. Nếu chưa có bản quản trị, ứng dụng tiếp tục dùng workbook tĩnh trong `assets/downloads/` và sơ đồ khối đi kèm.
- Backend chỉ chốt metadata workbook Pháp lý Chủ đầu tư cho actor có role `owner` hoặc `admin`; quyền `internal_data.upload` vẫn được kiểm tra để không mở rộng quyền upload tài liệu nội bộ khác.
- Đã bổ sung kiểm thử frontend/backend, kiểm tra i18n, UI design-system, cú pháp và toàn bộ test Functions; cache-buster `internal-data.js` và `90-internal-directory.css` là `20260818-01`.

## 50. Gộp thao tác thay workbook vào hàng tiêu đề (18/08/2026)


## 51. Bổ sung bản dịch tab Đối tác & cơ quan (18/08/2026)

- Tab **Đối tác & cơ quan** trong **Dữ liệu nội bộ** đã được thêm vào catalog dịch chung: `Partners & agencies` và `合作伙伴与机构`; tiếng Việt giữ nguyên.
- Tăng cache-buster `i18n-app-catalog.js` lên `20260818-02` để bản dịch mới được tải ngay sau khi đổi ngôn ngữ.

- Trong tab **Dữ liệu nội bộ → Pháp lý Chủ đầu tư**, bộ chọn bản ngôn ngữ, chọn workbook và nút **Thay workbook** được đặt cùng hàng với **Mở workbook** và **Tải workbook**; card tiêu đề **Quản lý workbook** riêng đã bỏ để giảm khoảng trống và tránh lặp nội dung.
- Các control quản trị vẫn chỉ được dựng khi actor là Owner/Admin có `internal_data.upload`; người dùng khác chỉ thấy thông tin workbook và hai thao tác mở/tải như trước.
- Desktop rộng từ 1201px giữ toàn bộ thao tác workbook trên một hàng kể cả khi đang dùng English/中文; tiêu đề co giãn bằng flex thay vì đẩy control xuống dòng. Bộ chọn tệp quản trị dùng control DLegal có nhãn bản địa hóa theo ngôn ngữ (`Chọn tệp`/`Chưa chọn tệp`, `Choose file`/`No file chosen`, tiếng Trung tương ứng), nhưng vẫn giữ input tệp thật phía sau để không đổi luồng upload. Desktop hẹp hơn vẫn xuống dòng có kiểm soát, mobile xếp thành một cột, không thay đổi typography hoặc gây tràn ngang. Dropdown bản ngôn ngữ dùng cùng border/radius/chiều cao control với các ô chọn khác. Cache-buster `internal-data.js` là `20260818-03`, `90-internal-directory.css` là `20260818-05`.

## 52. Hai biểu mẫu Word cho Pháp lý Chủ đầu tư (18/08/2026)

- Tab **Dữ liệu nội bộ → Pháp lý Chủ đầu tư** thay phần sơ đồ khối đang nhúng bằng bố cục hai cột: **Đề nghị Chủ đầu tư cung cấp hồ sơ** và **Chủ đầu tư ký tên, đóng dấu**. Mỗi cột nhúng bản Word qua Office Viewer, có nút **Mở tệp** và **Tải tệp**; khi bản xem trước không tải được vẫn có liên kết mở riêng.
- Bốn tệp Word được sinh/copy duy nhất bởi `scripts/build-project-statutory-approval-guide.js` từ thư mục tài liệu tổng hợp và được kiểm tra byte bằng `--check`:
  - `FDI_MEMO_01_DE_NGHI_CDT_CUNG_CAP_HO_SO_VN_EN.docx`
  - `FDI_MEMO_01_DE_NGHI_CDT_CUNG_CAP_HO_SO_VN_CN.docx`
  - `FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_EN.docx`
  - `FDI_MEMO_02_DE_NGHI_CDT_KY_TEN_DONG_DAU_VN_CN.docx`
- Cột **Chủ đầu tư ký tên, đóng dấu** có disclosure checklist tám thủ tục CP1–CP8. Mặc định chọn đủ tám mục; lựa chọn được lưu ở localStorage, cập nhật ngay bảng thống kê và chỉ hiển thị các mục đang chọn. Không ảnh hưởng dữ liệu quy trình, lịch hoặc quyền dự án.
- Ngôn ngữ Việt/Anh dùng cặp `VN_EN`; khi ứng dụng ở tiếng Trung dùng cặp `VN_CN`. Tiêu đề, mô tả, nút, trạng thái rỗng, tiêu đề bảng và tên thủ tục đều đi qua catalog i18n.
- Tài nguyên sinh mới: catalog schema 2 và bốn Word trong `assets/downloads/`. Cache-buster: `90-internal-directory.css?v=20260818-06`, `i18n-app-catalog.js?v=20260818-03`, `project-statutory-approval-guides.js?v=20260818-02`, `internal-data.js?v=20260818-04`.
- Kiểm thử: build/check nguồn Word, `test-internal-statutory-guide`, `test-internal-data`, `test:i18n`, `test:ui-design`, `test:document-catalog`, `test:internal-industrial-zones`, roadmap UI/legal/localization và workflow tổng quan dự án đều đạt.

## 53. Thay workbook Pháp lý Chủ đầu tư bằng tải có ký và revision tin cậy (18/08/2026)

- Luồng **Thay workbook** không còn ghi trực tiếp từ trình duyệt vào Firebase Storage. Client yêu cầu URL tải có ký qua `createSharedResourceUploadUrl`, tải tệp bằng `PUT`, rồi gọi `finalizeSharedResourceSignedUpload`; do đó metadata, quyền và việc chốt tệp đều được backend kiểm tra trước khi bản mới xuất hiện.
- Workbook quản trị có revision tăng riêng theo từng bản ngôn ngữ (`statutory-guide-en`, `statutory-guide-zh`). Revision được cấp nguyên tử ở backend bằng counter `dlegal_shared_resource_revisions`; cùng lúc hai lần thay sẽ không trùng revision. Bản áp dụng được chọn theo revision cao nhất, rồi mới dùng thời điểm tải làm tiêu chí phụ cho dữ liệu cũ.
- Giao diện hiển thị **Phiên bản N** cạnh tên workbook. Tên tệp người dùng tải lên được giữ nguyên để tránh làm sai định danh tệp hoặc link tải; số revision là metadata tin cậy do backend tăng sau mỗi lần thay thành công.
- Trạng thái tải/lỗi được tách thành hàng riêng dưới cụm hành động. Vì vậy thông báo dài không còn đè lên bộ chọn tệp hoặc nút **Thay workbook**; desktop rộng giữ các control trên một hàng, còn màn hẹp/mobile vẫn xuống dòng có kiểm soát.
- Cache-buster hiện hành: `firebase-sync.js?v=20260818-07`, `internal-data.js?v=20260818-05`, `90-internal-directory.css?v=20260818-07`, `i18n-app-catalog.js?v=20260818-04`.
- Kiểm thử: `npm run test:firebase-sync`, `npm run test:internal-data`, `node --test functions/test/shared-resources.test.js`, `npm run test:functions`, `npm run check:functions`, `npm run test:auth-rpc`, `npm run test:i18n`, `npm run test:ui-design`, `npm run test:ui-state`, `node scripts/test-project-overview-workflow.js`, `npm run test:document-catalog`, `npm run test:internal-industrial-zones`, `npm run test:project-create-assignment` và `node scripts/build-project-statutory-approval-guide.js --check` đều đạt.
- Phát hành: commit `905d483` đã được deploy Production qua Vercel (deployment `dpl_BfbC2HuHrofk6MTKtqB4JDU8yHgf`, trạng thái `Ready`). Kiểm tra không đăng nhập tại `https://legal.dacvn.top/app` trả HTTP 200 và nạp đúng bốn cache-buster mới; endpoint tải có ký trả 401 khi không có phiên, xác nhận API đã được phát hành nhưng vẫn giữ hàng rào xác thực.

## 54. Checklist tạo Word ký, đóng dấu theo thủ tục (18/08/2026)

- Trong **Dữ liệu nội bộ → Pháp lý Chủ đầu tư**, hai thẻ Word không còn hiển thị nhãn lặp **Việt – Anh/Việt – Trung**. Hai cột được căn cùng mép trên; mỗi khung xem giữ tỷ lệ một trang A4 (`210/297`) để không tạo cảm giác hai thành phần khác phong cách.
- Checklist **Các bước cần CĐT ký, đóng dấu** đã chuyển thành dropdown ngay cạnh nút **Mở tệp/Tải tệp** của tài liệu ký, đóng dấu. Bảng thống kê đầu mục cũ đã bỏ hoàn toàn.
- Thay đổi checklist không còn chỉ lọc giao diện: ứng dụng nạp lại bản Word riêng qua `api/investor-signature-document.js`. API tạo `.docx` tạm thời từ bản Word nguồn, chỉ giữ các nhóm nội dung đúng CP đã chọn; URL xem Office Online và URL tải đều cùng trỏ tới chính bản đã lọc.
- Bản Word nguồn hiện có các nhóm văn bản chuẩn cho CP1–CP8. Khi checklist đổi, API trả một bản Word chỉ giữ các nhóm đã chọn; không dùng lại bản xem cố định.
- Vercel đóng gói hai Word ký, đóng dấu nguồn qua `vercel.json`; cache-buster hiện hành: `90-internal-directory.css?v=20260818-08`, `i18n-app-catalog.js?v=20260818-05`, `internal-data.js?v=20260818-06`.
- Kiểm thử: `node scripts/build-project-statutory-approval-guide.js --check`, `npm run test:internal-data`, `npm run test:ui-design`, `npm run test:ui-state`, `npm run test:i18n`, kiểm tra cú pháp JavaScript. Kiểm tra giao diện localhost tại 1920/1366/390/360 xác nhận không tràn ngang; dropdown CP4 cập nhật URL xem/tải về cùng tài liệu đã lọc CP4.

## 55. Bổ sung và hiệu chỉnh checklist CĐT ký, đóng dấu (18/08/2026)

- Bổ sung nhóm **CP3 — Đấu nối hạ tầng** vào hai Word nguồn Việt–Anh và Việt–Trung. Khi chỉ chọn CP3, API lọc trả đúng văn bản đề nghị thỏa thuận/đấu nối, tổng mặt bằng, điểm đấu nối và nhu cầu sử dụng hạ tầng; không còn tài liệu rỗng.
- Rà soát CP6 và CP8 theo nguồn pháp lý chính thức: CP6 chỉ còn hồ sơ thiết kế sau phê duyệt, quyết định/kết quả thẩm định khi áp dụng; CP8 tách hồ sơ GPXD và thông báo khởi công theo điều kiện áp dụng. Bỏ hợp đồng QLDA/TVGS/thiết kế, hợp đồng tổng thầu, kế hoạch HSE/PCCC và số lượng bộ hồ sơ cố định khỏi checklist pháp lý chung.
- `scripts/update-investor-signature-documents.js` là phép cập nhật idempotent cho hai Word nguồn; luôn chạy `node scripts/build-project-statutory-approval-guide.js` ngay sau đó để đồng bộ bản phát hành trong `assets/downloads/`, rồi xác minh bằng `--check`.
- Cụm **Bước cần ký** và nút **Tải tệp** dùng chung `--control-height-sm`; cache-buster `90-internal-directory.css` là `20260818-09`.
- Hồ sơ rà soát và nguồn kiểm chứng lưu tại `legal_research_investor_signature_checklist/`.

## 56. Hoàn thiện CP1 và luồng tải Word ký, đóng dấu (18/08/2026)

- Bổ sung nhóm **CP1 — Giấy tờ pháp lý của CĐT** vào hai Word nguồn Việt–Anh và Việt–Trung: hồ sơ pháp nhân/người đại diện, hồ sơ IRC/ERC và thỏa thuận thuê đất/thuê lại đất hoặc thuê hạ tầng theo trường hợp áp dụng. API matcher nhận diện CP1, vì vậy chọn riêng CP1 không còn tạo một tài liệu chỉ có khung bảng.
- `getInternalStatutorySignatureDocumentUrl` luôn kèm phiên bản nội dung. URL mới buộc Office Online tải lại tài liệu sau mỗi lần phát hành, tránh tái sử dụng bản xem trước cũ theo cùng checklist.
- Nút **Tải tệp** gửi `download=1`; API phản hồi `Content-Disposition: attachment` với tên `.docx` đúng checklist. Local dev server cũng chuyển tiếp `/api/investor-signature-document`, nên localhost không trả route văn bản/404 thay vì DOCX.
- Cache-buster hiện hành: `internal-data.js?v=20260818-07`. Kiểm thử hồi quy: `test-auth-assets`, `test-investor-signature-document`, `test-internal-statutory-guide`.

## 57. Chuẩn hóa kiểu chữ song ngữ trong Word ký, đóng dấu (18/08/2026)

- API sinh Word ký, đóng dấu chuẩn hóa trực tiếp từng run trong bảng hồ sơ sau khi lọc theo CP: tiếng Việt luôn chữ thường màu đen; tiếng Anh/Trung in nghiêng, màu nhạt `#7F7F7F`.
- Các dòng nguồn đang gộp hai ngôn ngữ trong cùng một run được tách an toàn tại dấu phẩy trước phần tiếng Anh/Trung, nên phần dịch không còn bị hiển thị theo kiểu chữ tiếng Việt.
- Không chỉnh nội dung pháp lý, hàng/cột bảng hay bố cục Word nguồn; chỉ thay kiểu chữ trong tệp `.docx` trả về từ API. Phiên bản URL tài liệu tăng `20260818-03` và cache-buster `internal-data.js` tăng `20260818-09` để Office Online không dùng bản xem trước cũ.
- Hồi quy kiểm tra CP1 tiếng Việt–Anh và Việt–Trung, gồm cả run song ngữ đã tách, bảo vệ màu/chữ nghiêng, MIME và tên tệp tải `.docx`.
- Đã phát hành Production qua Vercel (deployment `dpl_HCS2knXbTxSv6J8aPBtFXYvDC639`); endpoint tải có nhiều bước trả đúng DOCX (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`) và tên tệp `.docx` theo checklist.

## 58. Đồng bộ chiều cao thẻ KCN/CCN với thẻ Đối tác (18/08/2026)

- Thẻ **Danh mục KCN/CCN** không còn bị ép `min-height: 310px` hoặc kéo giãn các vùng nội dung bằng flex; chiều cao trở về tự nhiên theo nội dung, cùng nhịp khoảng cách với thẻ **Đối tác, cơ quan**.
- Giữ nguyên lưới 3 cột Desktop, lưới 1 cột Mobile, hành vi mở Drawer và toàn bộ dữ liệu hồ sơ/liên kết.
- Cache-buster `90-internal-directory.css` tăng lên `20260818-13`.

## 59. Bỏ gạch chân ở nút thao tác Pháp lý Chủ đầu tư (18/08/2026)

- Các nút **Mở workbook**, **Tải workbook**, **Mở tệp** và **Tải tệp** dùng thẻ liên kết nhưng hiển thị theo kiểu nút; lớp dùng chung `.internal-directory-btn` đã đặt `text-decoration: none` để không còn nhận gạch chân mặc định của trình duyệt.
- Giữ nguyên màu, kích thước, trạng thái hover/focus và hành vi mở/tải tài liệu; chỉ thay đổi hiển thị chữ trong nhóm nút thao tác.
- Cache-buster `90-internal-directory.css` tăng lên `20260818-14`; bổ sung assertion trong `test-internal-statutory-guide.js`.

## 60. Thông báo hệ thống trên Desktop cho cảnh báo deadline (18/08/2026)

- Cảnh báo deadline mới từ subscription Firestore hiện có thể hiển thị bằng system notification của trình duyệt/Windows qua `assets/js/desktop-notifications.js`; người dùng phải bấm **Bật thông báo trên máy tính** trong panel chuông để cấp quyền.
- Popup có tiêu đề cảnh báo, nội dung deadline, icon DLegal, chống lặp cùng một notification giữa các tab bằng `localStorage`, và khi bấm sẽ đưa cửa sổ về đúng dự án. Panel chuông/toast vẫn là fallback khi trình duyệt không hỗ trợ hoặc quyền bị từ chối.
- Bản mobile không tràn ngang: control xin quyền xếp dọc ở 390/360px; Desktop giữ bố cục gọn. Tính năng hiện hoạt động khi ứng dụng hoặc trình duyệt còn mở, kể cả cửa sổ được thu nhỏ; push khi đóng hoàn toàn trình duyệt vẫn cần FCM service worker/VAPID riêng.
- Cache-buster: `desktop-notifications.js?v=20260818-01`, `i18n-app-catalog.js?v=20260818-06`, `00-base.css?v=20260818-01`, `60-mobile.css?v=20260818-01`. Test mới: `npm run test:desktop-notifications`.

## 61. Vòng đời lưu trữ dự án (18/08/2026)

- Dashboard có bộ lọc vòng đời **Đang theo dõi / Kho lưu trữ / Tất cả vòng đời**. Mặc định chỉ hiển thị dự án đang theo dõi; các KPI, cảnh báo, lịch sắp tới, thẻ sức khỏe và Việc của tôi cũng bỏ qua dự án đã lưu trữ để giảm nhiễu.
- Lưu trữ/khôi phục dùng RPC `archiveProject` với optimistic revision và lý do bắt buộc. Quyền dùng lại `project.delete` hiện hữu để Owner/Admin và custom policy đang có quyền xóa không bị mất quyền; Editor/Viewer không được gọi thao tác này.
- Khi lưu trữ, aggregate giữ nguyên toàn bộ dữ liệu dự án nhưng ghi `lifecycleStatus`, người thực hiện, thời điểm và lý do; marker hoạt động bị xóa trong cùng transaction để Storage và các mutation đầu việc trở thành chỉ đọc. Khôi phục tạo lại marker và tăng revision. `saveProjects` chặn sửa trạng thái hoặc sửa trực tiếp dự án trong kho.
- UI hàng dự án và toolbar chi tiết có nút icon lưu trữ/khôi phục; kho vẫn xem được báo cáo và dữ liệu nhưng ẩn chỉnh sửa lịch, cấu hình thủ tục, phân công và check-in. Nhãn mới có đủ `vi`, `en`, `zh-CN` trong `i18n-app-catalog.js`.
- Cache-buster hiện hành: `10-tracker.css?v=20260818-06`, `60-mobile.css?v=20260818-02`, `firebase-sync.js?v=20260818-08`, `i18n-app-catalog.js?v=20260818-07`, `tracker.js?v=20260818-02`.
- Phát hành: commit `9cc8b14` đã push lên `main` và deploy Production qua Vercel (`dpl_8ihxYjYWhQwYvRLF8rmxfDxJXxHG`, trạng thái `Ready`). Kiểm tra live không đăng nhập nạp đúng HTML/runtime mới; RPC `archiveProject` trả `401` khi thiếu phiên.

## 62. Đồng bộ typography thẻ Việc của tôi (18/08/2026)

- Bốn thẻ KPI trong tab **Công việc của tôi** dùng cùng token chữ với thẻ KPI **Tổng quan dự án**: nhãn/chú thích `--font-size-sm` và số liệu `--font-size-giant`. Trước đó nhóm thẻ cá nhân dùng `--font-size-label` và `--font-size-xl`, khiến chữ nhỏ hơn dù cùng loại thông tin.
- Chỉ thay đổi typography tại stylesheet sở hữu Dashboard; không đổi cấu trúc, khoảng cách, lưới hoặc quy tắc responsive trong `60-mobile.css`. Cache-buster `10-tracker.css` tăng lên `20260818-07`.

## 63. Không chồng nút khi thêm tệp vào đầu việc lộ trình (18/08/2026)

- Ô **Biểu mẫu / Tệp** trong **Mẫu lộ trình** cho trạng thái tệp chờ áp dụng chiếm một dòng riêng; các nút **Áp dụng**, **Bỏ tệp**, **Thêm tệp** và **Thay tệp** được phép wrap trong chính cột này. Điều này ngăn nhãn trạng thái dài tràn sang cột **Thao tác** và chồng lên switch/xóa.
- Chỉ sửa stylesheet quản trị sở hữu bảng và giữ nguyên bố cục mobile đã có. Cache-buster `auth-portal.css` tăng lên `20260818-35`.

## 64. Tối giản thẻ và lọc tỉnh/thành KCN/CCN (18/08/2026)

- Bỏ bộ lọc trạng thái ở **Danh mục KCN/CCN**, thay bằng bộ lọc tỉnh/thành được sinh từ danh mục đang tải; tìm kiếm tên/tỉnh/thành vẫn giữ nguyên.
- Đưa tóm tắt số **liên kết SharePoint** và **tệp đính kèm** lên ngay dưới thông tin địa điểm thành hai hàng riêng; bỏ phần tóm tắt lặp ở chân thẻ. Đổi nhãn nhóm thành **Liên kết SharePoint** và **Tệp đính kèm**.
- Thẻ KCN/CCN dùng padding và khoảng cách token compact hơn, giữ lưới Desktop/Mobile và các vùng mở chi tiết. Cache-buster: `90-internal-directory.css?v=20260818-16`, `internal-data.js?v=20260818-14`.

## 65. Làm phẳng cụm thông tin thẻ KCN/CCN (18/08/2026)

- Bỏ badge trạng thái ở đầu thẻ; trạng thái **Đã duyệt/Chờ duyệt/Đã ẩn** được đưa vào cụm tóm tắt cùng số liên kết SharePoint và tệp đính kèm.
- Bỏ các đường kẻ ngang bên trong thẻ để cụm thông tin liền mạch, giữ khoảng cách compact bằng design token và không thay đổi lưới Desktop/Mobile.
- Cache-buster: `90-internal-directory.css?v=20260818-17`, `internal-data.js?v=20260818-15`.

## 66. Đặt tóm tắt lên đầu thẻ KCN/CCN (18/08/2026)

- Hai thông tin **liên kết SharePoint** và **tệp đính kèm** được đưa lên góc phải phần tiêu đề, xếp thành hai hàng; chữ trạng thái **Đã duyệt** không hiển thị trong thẻ.
- Khôi phục các line phân cách nội dung; chỉ bỏ line ở đáy thẻ để tránh đường kẻ dư thừa.
- Cache-buster: `90-internal-directory.css?v=20260818-18`, `internal-data.js?v=20260818-16`.

## 67. Tạo khoảng hở trước line giữa các vùng KCN/CCN (18/08/2026)

- Vùng liên kết SharePoint có thêm một nhịp đệm compact trước line phân cách, tránh nút **Quy định quản lý** chạm line bên dưới.
- Chỉ thay đổi khoảng cách của card KCN/CCN; không thay đổi typography hoặc lưới responsive. Cache-buster: `90-internal-directory.css?v=20260818-19`.

## 68. Bổ sung icon cho nhóm liên kết KCN/CCN (18/08/2026)

- Nhãn **Liên kết SharePoint** trong phần nội dung thẻ có icon liên kết riêng đứng trước, đồng bộ với dòng tóm tắt ở đầu thẻ.
- Cache-buster: `internal-data.js?v=20260818-17`.

## 69. Căn lưới phần đầu thẻ KCN/CCN (18/08/2026)

- Phần đầu thẻ dùng ba cột rõ ràng cho icon, tên KCN/CCN và cụm hai dòng liên kết/tệp, tránh chồng chữ ở mobile.
- Cache-buster: `90-internal-directory.css?v=20260818-20`.

## 70. Nâng nút tài liệu trong thẻ KCN/CCN (18/08/2026)

- Nút **Quy định quản lý** được nâng lên 25% chiều cao của chính nút để tránh chạm line bên dưới, giữ vùng click và bố cục card ổn định.
- Cache-buster: `90-internal-directory.css?v=20260818-22`.

## 71. Bỏ tổng số và tăng mật độ lưới KCN/CCN (18/08/2026)

- Bỏ hoàn toàn phần **Tổng cộng**; số lượng vẫn nằm trong tiêu đề từng hàng Liên kết SharePoint/Tệp đính kèm.
- Desktop hiển thị bốn thẻ KCN/CCN trên một hàng; breakpoint `1200px` chuyển về hai cột và mobile vẫn một cột.
- Cache-buster: `90-internal-directory.css?v=20260818-24`, `internal-data.js?v=20260818-18`.

## 72. Cân khoảng cách line trong thẻ KCN/CCN (18/08/2026)

- Các vùng nội dung dùng cùng padding trên/dưới; nút **Quy định quản lý** không còn bị dịch âm 25%, giúp tiêu đề và line hai phía cân nhau.
- Cache-buster: `90-internal-directory.css?v=20260818-25`.

## 73. Đồng bộ style thẻ biểu mẫu nội bộ (18/08/2026)

- Thẻ **Biểu mẫu** dùng cùng ngôn ngữ thị giác với thẻ Đối tác và Danh mục KCN: nền trắng, viền theo token, bo góc, bóng nhẹ, khoảng cách lưới 12px và hover/focus rõ ràng.
- Giữ nguyên mật độ 5 cột trên desktop, các breakpoint hiện có và chiều cao cố định 154px; không đổi dữ liệu hoặc nội dung biểu mẫu.
- Cache-buster: `20-library.css?v=20260818-02`.

## 74. Phân vùng line trong thẻ biểu mẫu nội bộ (18/08/2026)

- Nhãn tài liệu và tiêu đề biểu mẫu có line phân cách riêng; nhóm nút thao tác có khoảng đệm phía trên để giữ bố cục cân với thẻ Đối tác/KCN.
- Giữ nguyên chiều cao thẻ, số cột Desktop và các breakpoint responsive. Cache-buster: `20-library.css?v=20260818-03`.

## 75. Viết tắt nguồn văn bản trên thẻ biểu mẫu (18/08/2026)

- Chỉ nhãn hiển thị trên pill nguồn được rút gọn: **Thông tư** thành **TT**, **Nghị định** thành **NĐ**; thuộc tính `title`, dữ liệu gốc, bộ lọc và nội dung mở tài liệu vẫn giữ nguyên.
- Cache-buster: `internal-data.js?v=20260818-19`.

## 76. Bổ sung tab Sơ đồ khối cho Quy trình đầu tư (18/08/2026)

- Thêm nút **Sơ đồ khối** cạnh **Mindmap Tổng thể** trong khối Quy trình đầu tư; nút mở `docs/investment_process_flowchart.html` ở tab mới.
- Desktop giữ hai thao tác trên cùng một hàng; mobile dùng hai cột cân nhau và vẫn giữ vùng chạm ổn định.
- Bổ sung bản dịch nút trong catalog dùng chung. Cache-buster: `tracker.js?v=20260818-03`, `30-roadmap.css?v=20260818-02`, `60-mobile.css?v=20260818-03`, `i18n-app-catalog.js?v=20260818-08`.

## 77. Bỏ gạch chân nút Sơ đồ khối (18/08/2026)

- Nút **Sơ đồ khối** dùng cùng kiểu liên kết không gạch chân với **Mindmap Tổng thể**; chỉ thay đổi style của hai nút công cụ trong header Quy trình.
- Cache-buster: `30-roadmap.css?v=20260818-03`.

## 78. Đồng bộ UI Mẫu lộ trình với màn hình chi tiết dự án (19/08/2026)

- Mẫu **Lộ trình và biểu mẫu pháp lý** giữ nguyên toàn bộ dữ liệu, revision, thao tác mở rộng/thu gọn, thêm/xóa đầu việc và luồng tệp; chỉ bổ sung scope trình bày `admin-roadmap-view`.
- Khu vực này dùng nhịp thẻ trắng, viền/bo góc/bóng theo token, thanh revision và thanh lưu tách rõ, bảng có header xanh nhạt, line ngang liên tục và trạng thái mở rộng xanh nhẹ để đồng bộ với màn hình chi tiết dự án.
- Desktop giữ các ô chỉnh sửa trong bảng; mobile vẫn dùng dạng hàng xếp dọc hiện có, đồng thời loại bỏ tràn ngang ở nhóm nút revision. Cache-buster `admin-governance.js?v=20260817-14`, `auth-portal.css?v=20260818-36`.

## 79. Căn chỉnh bảng Mẫu lộ trình và cột biểu mẫu/tệp (19/08/2026)

- Cột **Biểu mẫu / Tệp** trên Desktop có chiều rộng 340px; nhóm nút thêm/thay tệp được phép xuống dòng khi cần và không còn thanh cuộn ngang nội bộ.
- Tên đầu việc dùng ô nhập nhiều dòng tự co giãn; trên Desktop hiển thị phẳng như một ô bảng, khi focus vẫn giữ viền nhập liệu rõ ràng. Mobile giữ kiểu ô nhập có viền và chiều cao chạm tối thiểu.
- Header **Các thủ tục** ở cột trái và header bảng đầu việc ở cột phải cùng cao 48px trên Desktop để các đường line thẳng hàng; bố cục Mobile hiện có được giữ nguyên.
- Tên thủ tục, số đầu việc và cụm nút thao tác nằm trong cùng một hàng logic; cụm nút được neo xuống cùng nhịp với số đầu việc, bỏ line/nền phụ giữa phần tiêu đề và metadata để mỗi thủ tục đọc như một đơn vị duy nhất. Mobile vẫn cho phép cụm nút xuống hàng khi thiếu không gian.
- Nút **Thêm đầu việc** dùng icon và nhãn trong cùng một nút, tránh icon bị tách khỏi vùng click.
- Kiểm tra trực tiếp local tại 1920/1366/1280/390/360px: không tràn ngang; Desktop header 48px bằng nhau; cột tệp không có scroll; Mobile vẫn xếp dọc.
- Cache-buster: `admin-governance.js?v=20260817-19`, `auth-portal.css?v=20260818-43`, `admin-users-entry.mjs?v=20260817-10`.

## 80. Bỏ thẻ bao ngoài dư thừa của Mẫu lộ trình (19/08/2026)

- Khung `admin-schedule-template-card` chỉ còn làm vùng chứa layout, không còn nền trắng, viền, bo góc hoặc bóng riêng; các section con (header, revision, danh sách thủ tục và bảng đầu việc) vẫn giữ surface/line theo design system.
- Không thay đổi logic revision, dữ liệu thủ tục/đầu việc, tệp biểu mẫu, thao tác chọn tab hoặc responsive mobile; thay đổi chỉ áp dụng ở lớp visual của khung ngoài.
- Cache-buster: `auth-portal.css?v=20260818-44`.

## 81. Tách rõ tên thủ tục và metadata/thao tác trong tab (19/08/2026)

- Mỗi tab thủ tục dùng hai hàng trong cùng một vùng: hàng trên là số thứ tự + tên thủ tục; hàng dưới là số đầu việc và cụm bút/lên/xuống/xóa/thêm.
- Trạng thái đang chọn phủ toàn bộ vùng hai hàng, không còn nền trắng tách riêng giữa tên và cụm nút; chỉ còn một line ở đáy của cả thủ tục.
- Nút icon dùng kích thước Admin chuẩn `34px`; mobile giữ cùng thứ tự hai hàng và vùng chạm responsive, không tạo tràn ngang.

## 82. Căn lề và tỷ lệ cột Mẫu lộ trình (19/08/2026)

- Bỏ lề ngang lặp lại trong `.admin-roadmap-template-root` để phần **Mẫu lộ trình** dùng cùng mép nội dung với các trang **Người dùng** và **Quyền vai trò**.
- Cột danh sách thủ tục trên Desktop thu gọn còn tỷ lệ 27/73 (tối thiểu 250px), nhường không gian cho bảng đầu việc và nhóm **Biểu mẫu / Tệp**; breakpoint Mobile vẫn chuyển về một cột như trước.
- Tăng cache-buster `auth-portal.css` để trình duyệt không giữ lại bố cục cũ.

## 83. Đồng bộ khoảng cách hai tab Mẫu tiến độ / Mẫu lộ trình (19/08/2026)

- Trên Desktop, bỏ lớp card/padding ngang dư thừa quanh `admin-roadmap-view`; phần tiêu đề, danh sách thủ tục và bảng đầu việc dùng chung mép nội dung của workspace như các tab Người dùng và Quyền vai trò.
- Trên Desktop, `#scheduleTemplateEditor` và header/subtab của Mẫu tiến độ cũng bỏ inset ngang lặp lại để Gantt và danh sách thủ tục thẳng hàng với Mẫu lộ trình.
- Chỉ thay đổi lớp trình bày Desktop; breakpoint Mobile giữ nguyên padding, card và bố cục một cột hiện có.
- Cache-buster: `auth-portal.css?v=20260819-02`.

## 84. Làm phẳng header Mẫu lộ trình (19/08/2026)

- Gỡ lớp thẻ nền xanh lớn bao quanh header của tab Mẫu lộ trình; giữ nguyên tiêu đề **Lộ trình và biểu mẫu pháp lý** và phần mô tả.
- Tiêu đề/mô tả và các control Revision, Áp dụng, Xóa revision, Thêm thủ tục nằm trong một header phẳng, có một đường phân cách duy nhất, đồng bộ với Mẫu tiến độ.
- Mobile dùng header xếp dọc, không thay đổi breakpoint hay kích thước typography hiện có.
- Cache-buster: `auth-portal.css?v=20260819-03`.

## 85. Chuẩn hóa design language User/Admin (19/08/2026)

- Củng cố token dùng chung cho icon (`14/16px`), semantic state (`primary/success/warning/danger/info`), motion (`160/200ms`) và keyboard focus. Card dùng `6px`/`shadow-sm`, toast/overlay dùng `shadow-md`; không thay đổi business logic, API, data flow hoặc dữ liệu.
- Đồng bộ active state sidebar User với Admin, control desktop `38px`, touch target Auth/Admin mobile `44px`, icon trong button và language picker dạng tròn cạnh theme control. Focus ring của User, Dữ liệu nội bộ và Chi tiết dự án dùng token thống nhất.
- 404 dùng lại Auth Portal, có bộ chọn locale và title/html lang theo i18n. Cache-buster: `00-design-tokens.css?v=20260819-01`, `00-base.css?v=20260819-01`, `10-tracker.css?v=20260819-01`, `90-project-workflow.css?v=20260819-01`, `90-internal-directory.css?v=20260819-01`, `auth-portal.css?v=20260819-05`, `i18n.js?v=20260819-01`.
- Mindmap được giữ nguyên nội dung và hành vi mở sơ đồ gốc theo yêu cầu chủ sản phẩm; không có thay đổi UI Mindmap trong commit chuẩn hóa này.
- Báo cáo đầy đủ tại `docs/UI_UX_AUDIT_20260819.md`; đã kiểm tra local ở 1920/1366/390/360px, không có tràn ngang ở các shell/form/canvas được rà soát.
- Phát hành: `feca356` chuẩn hóa UI đã được Git Integration phát hành; `588e4e3` hoàn tác riêng `mindmap.html`. Live check `https://legal.dacvn.top/app` trả HTTP 200 và tải `00-design-tokens.css?v=20260819-01`, `00-base.css?v=20260819-01`; `https://legal.dacvn.top/mindmap.html` không còn cấu hình Mindmap mới. Vercel CLI local hiện không có quyền deploy, nhưng Git Integration đã phát hành đúng commit sau khi push.
- Tên trong danh sách đầu việc của Chi tiết dự án dùng `--font-weight-regular`; chỉ thay đổi khả năng đọc của nội dung hàng, không đổi header, action, status hoặc logic. Cache-buster: `90-project-workflow.css?v=20260819-02`.

## 86. Làm phẳng bảng chi tiết Quy trình đầu tư (19/08/2026)

- Chi tiết từng Bước không còn dùng đồng thời khung `legal-work-matrix` và lưới bảng dày. Khung ngoài được làm phẳng; chỉ `roadmap-step-table-surface` là surface dữ liệu có viền, bo góc và `shadow-sm`, cùng nhịp với Thư viện văn bản.
- Cột STT giữ `64px` để STT phân cấp sâu như `1.7.1.1.1` không lấn sang nội dung đầu việc; hàng dùng line ngang, giữ line dọc mảnh phân định rõ **STT / Đầu việc pháp lý / Căn cứ pháp lý**. Không thay đổi dữ liệu, số thứ tự phân cấp, thao tác thu gọn/mở rộng hoặc cuộn ngang trên mobile.
- Cache-buster: `30-roadmap.css?v=20260819-04`, `roadmap.js?v=20260819-02`.

## 87. Khôi phục popup Thư viện và text Lĩnh vực (19/08/2026)

- Hàng văn bản pháp lý trong bảng **Thư viện văn bản** khôi phục hành vi mở popup thông tin khi bấm vào hàng; hàng vẫn có thể nhận focus và mở bằng `Enter`/`Space`. Nút **Mở văn bản** giữ hành vi mở tệp hoặc popup như trước và chặn propagation, nên không bị thay đổi luồng mở tệp.
- Không dùng `role="button"` cho cả hàng vì bên trong đã có nút **Mở văn bản**; giữ ngữ nghĩa bảng và tránh lồng vùng tương tác. Regression được bảo vệ bởi `scripts/test-ui-state.js`: kiểm tra click, keyboard handler và cấm quay về `library-field-badge`.
- Cột **Lĩnh vực** dùng `.library-field-text`: text thường `13px/400`, không viền, không nền, không uppercase. Áp dụng đồng nhất cho văn bản pháp lý và tài liệu được tải lên; mobile đã dùng nội dung text trong thẻ riêng nên không đổi bố cục.
- Cache-buster: `20-library.css?v=20260819-04`, `library.js?v=20260819-06`.

## 88. Bổ sung thông tin liên quan trong drawer KCN/CCN (19/08/2026)

- Drawer **Chỉnh sửa KCN/CCN** nhóm Tên KCN/CCN và Tỉnh/thành trên cùng một hàng; bên dưới phần hồ sơ có ba danh sách chỉ-đọc: **Dự án liên kết**, **Liên kết SharePoint** và **Tệp đính kèm**. Khi tạo danh mục mới, vùng này được ẩn để không tạo khoảng trống rỗng.
- Danh sách dự án dùng `industrialZoneId`, đồng thời đối sánh tên/alias và tỉnh cho dữ liệu cũ; bấm dự án đóng drawer và mở chi tiết dự án. SharePoint và tệp dùng đúng nguồn dữ liệu đang hiển thị trên thẻ KCN/CCN; không đổi API, schema hoặc luồng lưu.
- Cache-buster: `90-internal-directory.css?v=20260819-02`, `internal-data.js?v=20260819-01`. Regression: `test-internal-industrial-zones-ui` kiểm thử cả nguồn dữ liệu dự án/link và hợp đồng UI drawer.
- Phát hành: `64abef8` đã push `main`; Git Integration đã trả HTML và hai asset mới trên `https://legal.dacvn.top/app` với HTTP 200. Phiên Production không đăng nhập giữ đúng Auth Gate.

## 89. Liên kết tổ chức tham gia từ Kết quả đầu việc (19/08/2026)

- Dropdown **Cơ quan/đối tác** hiện có trong hồ sơ Văn bản/Kết quả là nguồn liên kết duy nhất. Chọn tổ chức tại đây giữ `counterpartyOrganizationId`; Vercel Auth RPC dùng Firebase Admin tự thêm `projectId` duy nhất vào `projectIds` của tổ chức trong cùng transaction.
- Áp dụng đồng nhất cho cơ quan, Tư vấn thẩm tra, Tư vấn thiết kế, Tư vấn môi trường/IRC/ERC, Khảo sát địa chất và **Tư vấn PCCC**. Không thêm dropdown vào Check-in hoặc Kết quả để tránh hai nguồn dữ liệu cho cùng quan hệ.
- Backend Vercel Auth RPC chấp nhận enum `pccc_consultant` và ghi Firebase Firestore; UI danh bạ và dropdown đầu việc hiển thị nhãn/icon tương ứng. Drawer danh bạ đổi tên tổng hợp thành **Dự án đã tham gia**, không tách trạng thái đang/đã hoàn thành.
- Cache-buster: `tracker.js?v=20260819-05`, `internal-data.js?v=20260819-03`. Test: `node --test test/organizations.test.js test/work-item-documents.test.js`, `npm run test:internal-data`, `npm run test:ui-state`, `npm run test:ui-design`, UTF-8 và `git diff --check` đều qua. Full Functions suite còn dừng ở test schedule-template có sẵn ngoài phạm vi, do dữ liệu lộ trình đang thay đổi.
- Phát hành: các commit `37bb7fa`, `fd36077` và `24b69fb` đã push `main`; Git Integration đã phát hành `https://legal.dacvn.top/app` với HTTP 200, nạp đúng hai cache-buster trên. `GET /api/auth-rpc` trả 405 như thiết kế của endpoint POST có xác thực.

## 90. Gom control hồ sơ trong drawer KCN/CCN (19/08/2026)

- Mỗi hồ sơ quy hoạch trong drawer **Chỉnh sửa KCN/CCN** dùng một hàng điều khiển gọn: ô Link SharePoint co giãn, icon mở link có `title`/`aria-label`, và control chọn tệp viền nét đứt đồng bộ với hệ tải tệp DLegal. Áp dụng cho cả hai hồ sơ lõi và các hồ sơ được thêm động.
- Chọn tệp không tạo thêm hàng tên tệp: nhãn trên control đổi thành tên tệp hoặc số tệp đã chọn, có ellipsis, tooltip và thông báo `aria-live`. Không đổi payload, luồng upload, danh sách loại tệp hoặc thao tác lưu KCN/CCN.
- Responsive giữ hai control cùng một hàng. Đã kiểm tra trực quan local tại `1366px`, `390px` và `360px`: không tràn ngang, hai control cùng trục; tại `360px`, URL còn `149px`, control tệp `114px` và toàn hàng vẫn vừa. Cache-buster: `90-internal-directory.css?v=20260819-03`, `internal-data.js?v=20260819-04`.
- Regression: `test:internal-industrial-zones`, `test:internal-data`, `test:industrial-zones-mobile`, `test:ui-state`, `test:ui-design`, UTF-8 và `git diff --check`.

## 91. Thu gọn nhịp dọc drawer KCN/CCN (20/08/2026)

- Drawer **Chỉnh sửa KCN/CCN** giảm khoảng hở cộng dồn giữa hàng nhận diện, line phân cách, tiêu đề hồ sơ, hai hồ sơ quy hoạch và ba vùng thông tin liên quan. Mọi khoảng cách dùng token `4/8/16px`; line phân cách vẫn giữ nguyên để cấu trúc dễ quét.
- Footer vẫn neo cuối drawer để thao tác Lưu/Hủy luôn sẵn có; không đổi typography, vùng chọn tệp/link, dữ liệu, upload hay hành vi lưu. Cache-buster: `90-internal-directory.css?v=20260820-01`.

## 92. Công cụ dọn dữ liệu trước phát hành (22/08/2026)

- Thêm `scripts/purge-release-project-data.js`: mặc định chỉ kiểm tra; chỉ thực hiện xóa khi có đồng thời `--firebase-cli-auth --purge-audit --apply`. Công cụ xác thực bằng Firebase CLI, chặn ngay khi một tombstone trùng dự án hoạt động, chỉ xóa Storage khi metadata `projectId` hoặc đường dẫn legacy trùng đúng mã dự án.
- Phạm vi dọn: dự án lưu trữ, tombstone dự án đã xóa, work item/schedule/kế hoạch/access/notification/kết quả chấp nhận liên quan, hồ sơ con `documents`/`revisions`, active marker liên quan, tệp Storage liên quan và toàn bộ `dlegal_access_audit`. Không có API mới hay thay đổi giao diện.
- Đã chạy thật trước phát hành: xóa 19 dự án đã xóa, 662 bản ghi phạm vi dự án, 8 hồ sơ con, 8 tệp Storage và 261 nhật ký hệ thống. Kiểm tra sau xóa: không còn project archive, tombstone, audit event, bản ghi/tệp còn dư theo các mã mục tiêu. Tại thời điểm kiểm tra độc lập, aggregate không có dự án hoạt động (0); công cụ không xóa dự án hoạt động.
- Regression: `npm run test:release-purge`, `node --check scripts/purge-release-project-data.js`; cần chạy dry-run trước mọi lần dùng lại.

## 93. Chọn KCN/CCN có sẵn khi khởi tạo hoặc sửa dự án (22/08/2026)

- Chọn một gợi ý KCN/CCN trong form dự án luôn giữ `industrialZoneId`, tên chuẩn và tự đồng bộ Tỉnh/thành theo đúng danh mục đã chọn. Vì vậy luồng lưu nhận diện đây là liên kết đến danh mục hiện có, không tạo thêm thẻ KCN/CCN đề xuất trùng tên.
- Nếu người dùng chủ động đổi Tỉnh/thành sau khi đã chọn, liên kết danh mục được gỡ như trước để đây trở thành trường hợp nhập KCN/CCN mới có chủ đích và vẫn đi qua quy trình đề xuất/phê duyệt hiện hữu.
- Regression: `test-project-overview-workflow` kiểm tra cả dữ liệu liên kết và bảo đảm không gọi API tạo đề xuất cho lựa chọn có `industrialZoneId`. Cache-buster: `tracker.js?v=20260822-02`.

## 94. Vòng đời KCN/CCN và đối tác trước phát hành (22/08/2026)

- Đã xóa cứng bản ghi KCN/CCN trùng `iz_fba0057967595e56d030` sau khi xác minh không có dự án liên kết; giữ bản chuẩn `iz_880d4f3d308004191874` tại Tỉnh Quảng Ngãi. Thao tác xóa cứng này chỉ áp dụng cho dữ liệu trùng trước phát hành, không trở thành chức năng giao diện.
- Drawer KCN/CCN có nút **Ẩn khỏi danh mục** / **Khôi phục** dùng API hiện có `setIndustrialZoneStatus` với `expectedRevision`. Bản ghi ẩn không xuất hiện trong gợi ý tạo dự án mới, nhưng dữ liệu và liên kết của dự án cũ không bị thay đổi. Người có quyền `master_data.manage` vẫn thấy bản ghi ẩn trong Dữ liệu nội bộ để khôi phục.
- Drawer Đối tác & cơ quan có nút **Lưu trữ** / **Khôi phục** dùng API hiện có `archiveOrganization` với `expectedRevision`. Hồ sơ, tệp, danh sách dự án liên quan và snapshot lịch sử được giữ nguyên; người không có quyền `organization.archive` không thấy bản ghi đã lưu trữ, còn người có quyền vẫn thấy để khôi phục.
- Các nút vòng đời chỉ hiển thị cho Owner/Admin hoặc vai trò được cấp đúng quyền tương ứng. Không bổ sung API xóa cứng và không thay đổi quyền người dùng chung.
- Cache-buster: `90-internal-directory.css?v=20260822-01`, `internal-data.js?v=20260822-01`, `tracker.js?v=20260822-03`, `i18n-app-catalog.js?v=20260822-01`.
- Regression: `test:internal-industrial-zones`, `test:internal-data`, `test:ui-design`, `test:i18n`, `test:ui-state`, `test:auth-rpc`, Functions `industrial-zones`, `organizations` và full Functions suite.

## 95. Đồng bộ vị trí số dự án liên kết trên thẻ Đối tác & cơ quan (22/08/2026)

- Số **Dự án liên kết** được chuyển lên hàng thông tin nhận diện, nằm cùng Tỉnh/thành và Mã HĐXD, đồng bộ với cách trình bày trên thẻ Danh mục KCN/CCN.
- Bỏ thống kê **DỰ ÁN** bị lặp ở vùng chỉ số phía dưới; vùng này chỉ còn Hồ sơ và Liên hệ. Không đổi nguồn dữ liệu, liên kết dự án hoặc thao tác mở drawer.
- Đã kiểm tra local ở 1920/1366/390/360px: thông tin hiển thị đầy đủ, tự xuống hàng trên mobile và không tạo tràn ngang. Cache-buster: `internal-data.js?v=20260822-02`.
- Regression: `test:internal-data`, `test:ui-design`, `test:ui-state`, `test-project-overview-workflow`, kiểm tra cú pháp, UTF-8/mojibake và `git diff --check`.

## 96. Check-in hỗ trợ nhiều Link SharePoint và nhiều tệp (25/08/2026)

- Biểu mẫu **Check-in** có bốn câu cập nhật mẫu trên cùng một hàng, không hiển thị nhãn “Chọn nhanh”; thao tác chỉ điền nội dung vào ô ghi chú và người dùng vẫn có thể sửa trước khi gửi. Mobile giữ một hàng cuộn có chủ ý để không thu nhỏ chữ.
- Hàng **Revision hiện hành** đồng thời là nút thu gọn/mở rộng của toàn biểu mẫu; đã bỏ dòng tiêu đề phụ “Ghi chú và file (nếu có)”. Revision chưa check-in chỉ hiển thị mã ngắn như `R1`, không ghép thêm chữ “dự kiến”.
- Mỗi revision nhận tối đa **10 Link SharePoint**. Tiêu đề **LIÊN KẾT SHAREPOINT** nằm riêng phía trên theo cùng style với nhãn File hoàn thành; mỗi hàng bên dưới chỉ gồm ô URL, dấu `+` và nút xóa, không còn thẻ bao nền xanh hoặc lặp tiêu đề. Owner/người thực hiện có thể thêm hoặc xóa từng hàng; URL bắt buộc dùng HTTPS và hostname thực thuộc `*.sharepoint.com`. Client, Auth RPC và backend cùng giữ schema hẹp, chuẩn hóa, loại trùng và chặn hostname giả mạo.
- Mỗi revision nhận tối đa **10 tệp tải trực tiếp lên Firebase**, tối đa **50 MB/tệp** và **100 MB tổng cộng**. Kiểm tra số lượng/tổng dung lượng được thực hiện trước upload ở client và kiểm tra lại descriptor ở backend. Luồng check-in nhanh không nhận tệp hoặc Link SharePoint.
- Dòng khuyến cáo không dùng icon, hiển thị gọn: “Khuyến cáo: Ưu tiên dùng Link SharePoint…” và “Tải lên tối đa 10 tệp, 50 MB/tệp.” Giới hạn bảo vệ tổng 100 MB/revision vẫn được client/backend thực thi. Desktop giữ hàng Ngày/Tệp/Check-in thẳng đáy; mobile xếp từng control theo một cột và dùng vùng chạm tối thiểu `44px`. Lịch sử revision hiển thị toàn bộ Link SharePoint mới và vẫn đọc tương thích field đơn của dữ liệu cũ.
- Schema revision bổ sung `sharePointUrls`; dữ liệu vẫn được ghi qua Auth RPC và revision vẫn bất biến. Cache-buster: `90-project-workflow.css?v=20260825-02`, `i18n-project-workflow-catalog.js?v=20260825-02`, `firebase-sync.js?v=20260825-02`, `tracker.js?v=20260825-04`.
- Live test local tại `1920×1080`, `1366×768`, `390×844` và `360×800`: không tràn ngang drawer, desktop giữ bốn câu mẫu trên một hàng, mobile giữ một hàng cuộn có chủ ý, các control chính đạt `38px/44px`. Hàng Revision thu gọn/mở lại đúng; focus dùng token `--focus-outline` và có regression test chặn token không tồn tại.

## 97. Chống chồng lấn header Mẫu tiến độ trên Laptop (25/08/2026)

- Header **Mẫu tiến độ** không còn dùng bố cục một hàng khi vùng làm việc Desktop bị thu hẹp bởi sidebar. Trong khoảng `901–1535px`, phần nhận diện mẫu nằm trên một hàng riêng và toàn bộ Revision/Nguồn lộ trình/Lý do/nút thao tác nằm gọn phía dưới; Desktop rộng từ `1536px` giữ bố cục ngang hiện có, Mobile giữ nguyên bố cục riêng.
- Fixture kiểm thử nay mô phỏng đúng shell quản trị có sidebar và đủ trường **Nguồn lộ trình**. Regression Playwright đo va chạm và tràn ngang tại `1920×1080`, `1366×768`, `1280×720`, `390×844` và `360×800` qua `test:auth-ui`.
- Cache-buster: `auth-portal.css?v=20260825-02`.

## 98. Khung tiến độ mẫu, Baseline và Revision dự án (25/08/2026)

- Khi tạo dự án, `schedule.template` và `schedule.tasks` chỉ là **Khung tiến độ mẫu** để tiếp tục chỉnh sửa; `schedule.planVersions` khởi tạo rỗng. Dữ liệu cũ chỉ có một plan do hệ thống tự sinh từ mẫu (`createdBy: Hệ thống`, lý do bắt đầu bằng `Áp dụng`) cũng không còn bị hiểu là Baseline.
- Popup **Áp dụng tiến độ chuẩn** tải danh sách Revision qua Auth RPC cho người có quyền tạo/quản lý lịch dự án. Khi chọn một Revision, toàn bộ thời lượng, ngày và dependency được tính lại từ chính snapshot đó; cả mốc đang sửa không giữ giá trị 45 ngày cũ. Revision nguồn được lưu tại `schedule.selectedTemplateRevision` và `schedule.template`, không ghi đè mẫu gốc.
- Lần lưu lịch đầu dùng popup **XÁC NHẬN KẾ HOẠCH GỐC**. Sau đó popup **LƯU THAY ĐỔI TIẾN ĐỘ** tự hiển thị `R<n>`, tên tùy chỉnh, số mốc thay đổi/bị ảnh hưởng và ngày lưu. Không còn dùng prompt/confirm gốc của trình duyệt trong luồng lưu lịch thủ tục.
- RPC `saveProjectScheduleVersion` tự đọc lịch hiện hành trên server, tạo snapshot bất biến và chặn tạo Revision trước Baseline hoặc ghi Baseline lần hai. Baseline là version `0`; Revision là version `1..n`, hiển thị `R<n> - <Tên Revision>`. Snapshot được giữ trong aggregate và collection `dlegal_project_schedule_versions`; audit tách `project.schedule_baseline_create` / `project.schedule_revision_create`.
- Desktop dùng control `38px`; Mobile dùng vùng chạm `44px`. Kiểm tra trực tiếp localhost đã đăng nhập tại `1920×1080`, `1366×768`, `390×844`, `360×800`: popup nằm gọn viewport, không tạo tràn ngang và không phát sinh native dialog. Cache-buster: `10-tracker.css?v=20260825-02`, `60-mobile.css?v=20260825-01`, `firebase-sync.js?v=20260825-03`, `schedule-manager.js?v=20260825-01`, `tracker.js?v=20260825-05`.

## 99. Tách Dự án đang thực hiện và Dự án đã thực hiện (25/08/2026)

- Dashboard dự án có ba phạm vi cố định theo thứ tự **Dự án đang thực hiện → Dự án đã thực hiện → Công việc của tôi**. Phạm vi được giữ trong URL/localStorage; mở hoặc tải lại chi tiết dự án lưu trữ vẫn quay đúng về tab **Dự án đã thực hiện**.
- Dữ liệu vòng đời không bị sao chép: dự án `lifecycleStatus: archived` được lọc trực tiếp vào tab **Dự án đã thực hiện**. Lưu trữ chuyển sang tab này; khôi phục đưa về **Dự án đang thực hiện**. Tạo trực tiếp tại tab đã thực hiện dùng luồng tạo dự án hiện có, hoàn tất upload logo/ảnh rồi gọi RPC lưu trữ; quyền được kiểm tra trước để tránh tạo dở dang.
- Bảng **Kết quả thủ tục** dùng lại hộp lưu kết quả trực tiếp hiện có cho mọi thủ tục/đợt. Mã ổn định có dạng `procedure-<stepId>-<iterationId>`; mỗi đầu mục nhận Link SharePoint HTTPS hoặc tối đa 10 tệp, 50 MB/tệp. Kết quả trực tiếp và kết quả từ đầu việc vẫn hiển thị trong cùng bảng; thao tác mở đầu việc nguồn được giữ lại.
- RPC kết quả chấp nhận cả ba hạng mục nghiệm thu cũ và mã kết quả thủ tục mới. Dự án đã lưu trữ vẫn được xem, tải và bổ sung kết quả nếu người dùng có `workspace.access`/`project.update`; dự án đã xóa khỏi aggregate bị chặn. Collection và đường dẫn Storage hiện có được tái sử dụng, không tạo kho dữ liệu song song.
- Backend đối chiếu mã kết quả với đúng thủ tục/lần xử lý đang tồn tại; kết quả lịch sử đã lưu vẫn được phép cập nhật và luôn hiện thành dòng **Đã xóa khỏi quy trình** nếu đợt thủ tục bị bỏ. Giao dịch lưu đọc lại aggregate trong cùng transaction để không thể ghi kết quả sau khi dự án vừa bị xóa.
- Popup kết quả tải lại Revision trực tiếp mới nhất mỗi lần mở và tự nạp lại `stateRevision` khi gặp xung đột. Client chặn quá 10 tệp trước upload; tệp bị thay thế/xung đột được dọn best-effort và sweeper bảo trì nay nhận diện cả `acceptance-results` để xóa object mồ côi an toàn sau 72 giờ.
- Ba tab hỗ trợ phím Arrow/Home/End theo chuẩn tablist. **Công việc của tôi** luôn dùng các dự án đang thực hiện, không đổi số liệu theo tab vòng đời vừa xem.
- Regression bao phủ ba phạm vi dashboard, deep link, tạo dự án đã thực hiện, mã kết quả thủ tục và truy cập kết quả của dự án lưu trữ. Mobile tab dùng vùng chạm token `44px`; Desktop giữ control/tab hiện có. Renderer biểu đồ dùng cùng danh sách vòng đời cho KPI, ma trận, Gantt và **Lịch sắp tới**; tab đã thực hiện trống không còn lấy lịch từ dự án đang thực hiện và dùng đúng thông báo kho lưu trữ trống.
- Cache-buster: `10-tracker.css?v=20260825-04`, `60-mobile.css?v=20260825-04`, `i18n-app-catalog.js?v=20260825-01`, `i18n-project-workflow-catalog.js?v=20260825-04`, `ui-state.js?v=20260825-01`, `core.js?v=20260825-01`, `tracker.js?v=20260825-09`.

## 100. Ma trận 11 kết quả thủ tục của Dự án đã thực hiện (25/08/2026)

- Tab **Dự án đã thực hiện** chỉ còn một bảng: mỗi dự án lưu trữ là một hàng; cột **Mã dự án** nằm trước cột **Dự án**. Cột Dự án hiển thị Tên, Chủ đầu tư, Địa chỉ/Tỉnh thành và Quy mô; 11 cột tiếp theo là đúng 11 thủ tục/kết quả theo danh mục nghiệp vụ hiện hành.
- Desktop dùng `table-layout: fixed`: Mã dự án thu còn `72px`, Dự án giữ `220px`, 11 thủ tục tự chia đều phần còn lại. Không còn thanh cuộn ngang hoặc STT riêng trước tên thủ tục; tên thủ tục canh giữa, hiển thị tối đa hai dòng và có thuộc tính `title` để xem đầy đủ. Bảng không thay đổi state tìm kiếm, lọc, sắp xếp hoặc phân trang của các dashboard hiện có.
- Không render KPI, Tiến độ chung, Vấn đề, Điểm nghẽn, Lịch sắp tới, Gantt hoặc Trung tâm ưu tiên trong phạm vi này. Mobile không ép 13 cột nhỏ vào màn hình: mỗi dự án trở thành một thẻ dọc, 11 kết quả giữ đúng dữ liệu và thao tác hiện có, tên thủ tục tối đa hai dòng và không phát sinh cuộn ngang.
- Trên Desktop, khi vào tab này shell tự thêm `tracker-sidebar-collapsed`: Left Side Menu thu còn 62px, chỉ giữ bốn icon có `title`/`aria-label` và ẩn danh sách dự án con. Rời tab sẽ gỡ class ngay nên menu trở lại bố cục hiện hành; Tablet/Mobile tiếp tục dùng bottom navigation và không bị thay đổi.
- Thanh công cụ đặt bộ lọc theo Mã/Tên/Chủ đầu tư/Địa điểm/Quy mô cùng một hàng với nút **Thêm dự án**. Bộ lọc chỉ tác động trực tiếp lên các hàng dự án đã thực hiện và có empty state riêng khi không khớp; không dùng hoặc ghi đè state lọc của dashboard khác.
- Nút **Thêm dự án** mở drawer bên phải đồng bộ bố cục **Thêm đối tác**. Drawer di chuyển chính `#trackerCreatePanel` vào vùng làm việc, nên dùng đủ Mã dự án, Tên viết tắt, Tên dự án, Chủ đầu tư, Địa chỉ, KCN, Quy mô, Tỉnh/Thành, Nhóm dự án, Cấp công trình, Logo và Ảnh phối cảnh; đóng drawer trả đúng node form về sidebar. Luồng lưu/schema/workflow hiện có được giữ nguyên, sau đó chuyển dự án mới sang trạng thái lưu trữ để xuất hiện thành một hàng mới; không có form nhanh hoặc kho dự án song song.
- Mỗi ô tái sử dụng dữ liệu và popup **Kết quả thủ tục** hiện có, cho phép lưu đồng thời Link SharePoint và tối đa 10 tệp, mở link, tải tệp, thay danh sách tệp hoặc đánh dấu xóa riêng từng tệp. Xóa tệp chỉ được thực hiện khi người dùng bấm **Lưu kết quả**; backend hiện có sẽ dọn object Storage đã bị loại khỏi Revision mới.
- Cache-buster: `10-tracker.css?v=20260825-07`, `60-mobile.css?v=20260825-07`, `tracker.js?v=20260825-13`.

## 101. Tách “Áp dụng” khỏi “Lưu Mẫu” trong Mẫu tiến độ (25/08/2026)

- Đổi nhãn và sắp xếp control theo thứ tự nghiệp vụ: **Mẫu lộ trình**, **Mẫu Tiến độ**, **Áp dụng**, **Tên Mẫu tiến độ**, **Lưu Mẫu**. Không còn hiển thị các nhãn gây nhầm lẫn **Nguồn lộ trình**, **Revision mẫu** hoặc **Tên Revision** trong header Mẫu tiến độ.
- `Áp dụng` và `Lưu Mẫu` dùng hai RPC tách biệt: `activateDefaultScheduleTemplateRevision` chuyển mẫu hiện hành sang snapshot đã chọn nhưng không tạo snapshot mới; `saveDefaultScheduleTemplate` mới tạo revision mới. Vì vậy chọn R1 rồi Áp dụng sẽ hiển thị R1 ngay và vẫn là R1 sau reload.
- Bản ghi chính giữ `revision` là số snapshot nội bộ mới nhất để lần lưu sau không ghi đè lịch sử, đồng thời giữ `activeRevision` là revision đang áp dụng. API trả thêm `latestRevision` để tính tên revision tiếp theo và `stateRevision` để khóa ghi; `stateRevision` tăng sau cả thao tác Áp dụng và Lưu Mẫu. Ví dụ đang có R1–R3, chuyển về R1 rồi Lưu Mẫu vẫn tạo R4.
- `getDefaultScheduleTemplateRevision` vẫn là thao tác chỉ đọc; thao tác áp dụng/lưu/đổi tên/xóa yêu cầu xác thực gần đây. Revision đang áp dụng tiếp tục bị khóa xóa, snapshot lịch sử bất biến và mỗi lần chuyển mẫu được ghi audit `schedule_template.revision_activate`.
- Regression kiểm tra đầy đủ Apply → database → reload UI, không tạo snapshot mới, không lùi bộ đếm và không ghi đè revision cũ. Cache-buster: `i18n-admin-catalog.js?v=20260826-02`, `admin-users-entry.mjs?v=20260826-02`, `admin-users.js?v=20260826-02`.

## 102. Thu gọn Left Side Menu tại Công việc của tôi (25/08/2026)

- Tab **Công việc của tôi** dùng lại đúng trạng thái `tracker-sidebar-collapsed` của **Dự án đã thực hiện** trên Desktop, chỉ giữ icon điều hướng để nhường không gian cho bảng công việc; không tạo class hoặc kiểu sidebar mới.
- Khi quay về **Dự án đang thực hiện**, sidebar được mở lại ngay theo hành vi hiện hành. Tablet/Mobile tiếp tục dùng bố cục responsive sẵn có và không thay đổi typography hoặc cấu trúc điều hướng.
- Cache-buster: `tracker.js?v=20260825-14`.

## 103. Đánh số liên tục các đợt điều chỉnh trong Dự án đã thực hiện (26/08/2026)

- Mã lưu trữ của đợt điều chỉnh vẫn tăng đơn điệu (`amendment_<n>`) để không thể gán nhầm hồ sơ, tệp hoặc lịch sử của một đợt đã xóa cho đợt mới.
- Chỉ trong luồng **Dự án đã thực hiện**, nhãn người dùng thấy được tính lại theo thứ tự các đợt còn thuộc quy trình. Vì vậy nếu xóa một đợt giữa chuỗi rồi thêm mới, tab, popup, tiêu đề kết quả và chip trong ma trận đều hiển thị số liên tục, không còn nhảy số. Nút sửa của ô ma trận luôn mở đợt đang áp dụng, không trỏ nhầm kết quả của đợt đã xóa.
- Kết quả thuộc đợt đã bị bỏ khỏi quy trình vẫn giữ nhãn lịch sử theo mã cũ và trạng thái **Đã xóa khỏi quy trình**, nên không bị gộp nhầm với đợt mới.
- Regression: `test-project-overview-workflow` bảo vệ đồng thời mã nội bộ đơn điệu và nhãn điều chỉnh liên tục. Cache-buster: `tracker.js?v=20260826-06`.

## 104. Đồng bộ Revision trước khi lưu Kết quả thủ tục (26/08/2026)

- Ngay trước khi gửi dữ liệu Kết quả thủ tục, popup đọc lại Revision mới nhất của đúng **Dự án + Thủ tục + Đợt điều chỉnh**, rồi mới lưu. Điều này loại bỏ xung đột giả do popup vừa mở từ cache cũ trong khi dữ liệu máy chủ đã có Revision mới hơn.
- Nội dung, số hiệu, Link SharePoint và tệp người dùng đã chọn không bị ghi đè trong lúc đồng bộ Revision trước khi lưu. Nếu một người khác thật sự cập nhật đúng sau thời điểm đồng bộ, cơ chế chống ghi đè hiện có vẫn chặn và nạp lại bản mới nhất.
- Regression: `test-project-overview-workflow` mô phỏng cache Revision 0 và máy chủ Revision 4, xác minh yêu cầu lưu dùng Revision 4, giữ nội dung/Link đang nhập và hoàn tất thành công. Cache-buster: `tracker.js?v=20260826-07`.

## 105. Bảo toàn đợt điều chỉnh của Dự án đã thực hiện qua tải lại (26/08/2026)

- Thao tác **Thêm đợt điều chỉnh** trong popup Kết quả thủ tục không còn chỉ thay đổi mảng `step_<n>_iterations` trên trình duyệt rồi báo thành công. Nó gọi Auth RPC `addProjectAcceptanceResultIteration`; backend đọc aggregate hiện hành, tạo mã `amendment_<n>` không tái sử dụng, cập nhật danh sách đợt, đợt đang chọn và `step_<n>_iteration_sequence` trong cùng transaction, sau đó tăng revision dữ liệu dự án.
- Client chỉ mở form kết quả của đợt mới và hiển thị thông báo thành công khi nhận lại mutation dự án đã được server xác nhận. Vì vậy dữ liệu sau F5 vẫn chứa đúng đợt vừa tạo; nếu server từ chối hoặc mạng lỗi, không có đợt tạm hoặc thông báo thành công sai.
- Trước khi gọi RPC, client phải có dịch vụ đồng bộ và đồng bộ thành công mọi thay đổi aggregate đang chờ. Nếu dịch vụ chưa sẵn sàng hoặc việc đồng bộ thất bại, thao tác dừng ngay và không được tạo đợt điều chỉnh; điều này ngăn transaction mới ghi đè lên thay đổi cũ chưa kịp lưu.
- Mã nội bộ tiếp tục tăng đơn điệu, còn nhãn **Điều chỉnh 1/2/...** giữ cách đánh số liên tục hiện có. RPC được audit `project_acceptance_result.iteration_add`; schema chỉ nhận `projectId` và `stepId`, đồng thời dùng đúng quyền `project.update` theo workspace/dự án. Quyền theo dự án được kiểm tra lại trong transaction để chặn thay đổi quyền đúng lúc ghi dữ liệu.
- Regression: test backend kiểm tra `Thêm đợt → app_state/revision → tải lại → Lưu kết quả`, chặn mã điều chỉnh không thuộc dự án; test frontend kiểm tra thứ tự `đồng bộ → thêm đợt`, và dừng khi đồng bộ thất bại; test Auth RPC/Firebase Sync kiểm tra schema, quyền, audit và client call. Cache-buster: `firebase-sync.js?v=20260826-08`, `tracker.js?v=20260826-10`.

## 106. Xóa đợt điều chỉnh của Dự án đã thực hiện bằng RPC riêng (26/08/2026)

- Xóa đợt điều chỉnh không còn sửa `step_<n>_iterations` trên trình duyệt rồi gọi lưu aggregate chung. Cách cũ bị backend chặn đúng với dự án đã lưu trữ, để lại thay đổi cục bộ chưa lưu và khiến thao tác **Thêm đợt điều chỉnh** tiếp theo báo “Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa.”
- Auth RPC `removeProjectAcceptanceResultIteration` nay đọc lại aggregate trong transaction, kiểm tra `project.update` ở workspace hoặc theo đúng dự án, chỉ nhận mã `amendment_<n>`, cập nhật danh sách/đợt áp dụng/revision nguyên tử và ghi audit `project_acceptance_result.iteration_remove`. Hồ sơ, Link SharePoint và tệp của đợt đã bỏ được giữ làm dữ liệu lịch sử **Đã xóa khỏi quy trình**.
- Số nội bộ `step_<n>_iteration_sequence` vẫn giữ số lớn nhất từng được cấp. Sau khi xóa, đợt mới không tái sử dụng mã cũ; nhãn **Điều chỉnh 1/2/...** tiếp tục được tính theo các đợt đang còn.
- Thêm hoặc xóa đợt của dự án lưu trữ đều đi thẳng qua RPC chuyên biệt và không gọi đồng bộ aggregate chung vốn bị khóa. Mutation trả về thay thế snapshot cục bộ, nên trạng thái cũ còn sót trong trình duyệt cũng được làm mới từ dữ liệu máy chủ.
- Dự án đang hoạt động vẫn phải đồng bộ aggregate đang chờ trước khi thêm hoặc xóa đợt. Cả hai handler chỉ áp dụng mutation khi server trả rõ `ok: true`; transaction đọc lại trạng thái thành viên, policy vai trò và quyền theo dự án hiện hành để chặn quyền vừa bị thu hồi.
- Regression kiểm tra backend `xóa → tải lại → thêm lại`, cả hai handler không gọi lưu aggregate bị cấm của dự án lưu trữ, cùng contract Auth RPC/Firebase Sync. Cache-buster: `firebase-sync.js?v=20260826-09`, `tracker.js?v=20260826-11`.

## 107. Owner/Admin xóa vĩnh viễn dự án đã xóa (27/08/2026)

- Danh sách **Dự án đã xóa** chỉ mở cho Owner/Admin. Người dùng có thể chọn riêng, chọn hàng loạt và xóa tối đa 25 dự án mỗi lần; thao tác yêu cầu quyền `project.delete`, phiên đăng nhập gần đây và nhập đúng cụm **XÓA VĨNH VIỄN**.
- Auth RPC `permanentlyDeleteProjects` kiểm tra lại dự án không còn trong aggregate hoạt động và vẫn có tombstone trước khi xóa. Mọi collection gắn `projectId` (kể cả `dlegal_file_integrity_findings`), document con của đầu việc/lịch, active marker, audit gắn projectRef và tệp Storage thuộc dự án được dọn.
- Trước thao tác phá hủy, server lưu kế hoạch gồm các document gốc cần xóa vào tombstone. Sau khi hoàn tất, tombstone được đổi nguyên tử thành biên nhận chỉ chứa mã băm; vì vậy request mất kết nối có thể thử lại mà không bỏ sót subcollection hoặc báo sai “không tìm thấy”.
- Tiến trình bảo trì tệp kiểm tra tombstone và biên nhận trong cùng transaction trước khi ghi finding; việc này khóa mọi cảnh báo phát sinh muộn trong lúc purge. Biên nhận cũng chặn tái sử dụng mã dự án đã xóa vĩnh viễn.
- Xóa dùng `recursiveDelete` cho document gốc nên bao phủ cả `events`, `documents`, `revisions` và subcollection phát sinh về sau. Storage được đối chiếu cả đường dẫn `private/projects/<projectId>/` và custom metadata `projectId`; dữ liệu dự án đang hoạt động hoặc dự án không được chọn không bị thay đổi.
- Sau thao tác chỉ ghi audit vận hành không chứa mã/tên dự án, gồm người thực hiện và tổng số bản ghi/tệp đã xóa. Client Firestore không được xóa trực tiếp; toàn bộ luồng đi qua Auth RPC.
- UI dùng component/modal và token DLegal hiện có; Desktop control 38px, Mobile vùng chạm 44px, có trạng thái loading/error/empty, chọn tất cả, tải thêm và xác nhận không thể khôi phục.
- Cache-buster: `10-tracker.css?v=20260827-01`, `firebase-sync.js?v=20260827-01`, `tracker.js?v=20260827-01`.

## 108. Xóa dự án đang thực hiện không bị dự án lưu trữ khác chặn (27/08/2026)

- Luồng **Xóa khỏi danh sách** gọi trực tiếp Auth RPC `deleteProjectWithHistory`; không gọi `flushDLegalProjectChanges()` để lưu lại toàn bộ aggregate ngay trước thao tác xóa.
- Nguyên nhân lỗi cũ: bước flush thừa có thể chứa một dự án đã lưu trữ đang lệch snapshot cục bộ, khiến backend chặn bằng thông báo “Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa.” trước khi yêu cầu xóa dự án đang thực hiện được gửi đi.
- RPC xóa vẫn dùng `expectedRevision`, đọc trạng thái mới nhất trong transaction, tạo tombstone, loại đúng dự án khỏi aggregate và xóa marker hoạt động trong cùng transaction. Vì vậy dữ liệu thay đổi trên thiết bị khác vẫn bị chặn an toàn, còn dự án khác không bị ảnh hưởng.
- Regression kiểm tra khi aggregate flush giả lập trả lỗi do dự án lưu trữ, luồng xóa vẫn không gọi flush và chỉ gọi đúng một lần mutation chuyên biệt. Cache-buster: `tracker.js?v=20260827-03`.

## 109. Chuẩn hóa tên tệp Firebase Storage & Sublink URL Routing lên Production (27/08/2026)

- **Chuẩn hóa 100% tên tệp lưu trữ trên Firebase Storage**:
  - Dùng 100% dấu gạch dưới `_`, không dùng `-` hay khoảng trắng trong tên tệp vật lý.
  - Dấu thời gian thu gọn trực quan `YYMMDD_HHmmss` (ví dụ `260827_093000`), tự động thêm hậu tố chống trùng đè cùng giây `_01`, `_02`.
  - Bộ từ điển viết tắt kỹ thuật & pháp lý (`STANDARDIZED_FILE_ACRONYMS`): `kq`, `chk`, `doc`, `vb`, `bm`, `hsnl`, `logo`, `render`, `b1..b8`, `goc`, `dc1..dcN`, `TMB`, `GPXD`, `BCNCKT`, `DTM`, `PCCC`, `BV_TKCS`, `BV_QH_TMB_1_500`, `GD1`...
  - Tên gốc tiếng Việt có dấu được bảo toàn 100% qua `customMetadata.originalName`.
- **Hệ thống Sublink Clean URL Path-based Routing**:
  - Hỗ trợ đường dẫn sạch: `/app/du-an/:projectId`, `/app/du-an/:projectId/buoc-:stepId`, `/app/du-an-da-thuc-hien`, `/app/cong-viec-cua-toi`, `/app/quy-trinh`, `/app/van-ban`, `/app/du-lieu`.
  - Cập nhật `vercel.json` rewrite: `{"source": "/app/(.*)", "destination": "/app"}` tương thích cấu hình `cleanUrls: true` của Vercel.
- **Triển khai Production**:
  - PR: [#266](https://github.com/wing949/dLegal/pull/266) (Merge commit `fcdaa8f` & `6d99ad7`).
  - Vercel Deployment: `dpl_5zMi8m3i93JocY4YHLTCoAvSWcbm` (`https://legal.dacvn.top`).
  - Live test 12/12 URL endpoint trên Production đều trả về HTTP 200 OK. Cache-buster: `firebase-sync.js?v=20260827-01`, `tracker.js?v=20260827-03`.
## 110. Khắc phục nghẽn hiệu năng & Tích hợp tái xác thực tại chỗ cho Xóa vĩnh viễn dự án (27/08/2026)

- **Khắc phục lỗi kẹt trạng thái nút "Đang xóa" trên Frontend**:
  - Khi Backend trả về lỗi (ví dụ phiên quản trị quá 10 phút cần xác thực lại), khối `catch (error)` trong `confirmPermanentDeleteProjects()` (`assets/js/tracker.js`) nay khôi phục lại nội dung nhãn nút ban đầu (`<i class="fa-solid fa-trash-can"></i> Xóa vĩnh viễn`).
  - Nút bấm và ô nhập không còn bị kẹt ở trạng thái spinner quay mãi kèm chữ "Đang xóa".
- **Tích hợp Panel Tái xác thực mật khẩu trực tiếp tại Modal (`#permanentDeleteReauthPanel`)**:
  - Bổ sung ô nhập mật khẩu và nút **Xác thực** ngay trong `permanentDeleteProjectsModal` khi nhận lỗi phiên xác thực quản trị hết hạn (`api/failed-precondition: Vui lòng xác thực lại...`).
  - Cho phép người dùng nhập mật khẩu để làm mới `auth_time` qua `DLegalAuthClient.reauthenticateWithPassword(password)` và tự động tiếp tục hoàn tất lệnh xóa vĩnh viễn mà không cần đăng xuất hay tải lại trang.
- **Tối ưu hóa hiệu năng quét và xóa tệp Storage ở Backend (`functions/src/deleted-projects.js`)**:
  - `collectProjectStorageFiles`: Lọc nhanh các tệp khớp tiền tố `private/projects/<projectId>/` mà không quét metadata thừa; các tệp cần kiểm tra metadata được truy vấn song song theo từng đợt (chunks 20).
  - `permanentlyDeleteProjects`: Xóa tệp Storage song song theo từng đợt (chunks 25) qua `Promise.all` thay vì xóa tuần tự từng tệp một qua vòng lặp `for...await`, rút ngắn thời gian phản hồi từ hàng chục giây xuống dưới 1 giây và loại bỏ hoàn toàn nguy cơ timeout 60 giây của Vercel Serverless Function.
- **Kiểm thử tự động & Đồng bộ UI**:
  - Bổ sung unit test `testPermanentDeleteReauthenticationAndErrorReset` trong `scripts/test-project-overview-workflow.js` kiểm chứng đầy đủ luồng từ chối recentAuth → hiện panel mật khẩu → khôi phục nhãn nút → nhập sai/đúng mật khẩu → tự động kích hoạt xóa thành công.
  - Cập nhật styling chuẩn `dlegal-ui-consistency` trong `assets/css/10-tracker.css` và `assets/css/60-mobile.css` (chiều cao 38px, focus ring sắc nét, mobile touch 44px).
  - Cache-buster: `10-tracker.css?v=20260827-02`, `60-mobile.css?v=20260827-02`, `tracker.js?v=20260827-04`.
## 111. Khắc phục lỗi Responsive & Chồng lấn Layout Mobile trên màn hình Dự án đã thực hiện (27/08/2026)

- **Nguyên nhân gốc rễ lỗi chồng lấn layout (Overlapping Layout Bug)**:
  - Trên giao diện Desktop, các ô bảng `.tracker-completed-result-matrix th, .tracker-completed-result-matrix td` được áp dụng thuộc tính CSS table `height: 1px` và con `.tracker-completed-result-cell` áp dụng `height: 100%` để tự động kéo giãn đầy đủ chiều cao hàng bảng ma trận.
  - Khi thu nhỏ về kích thước Mobile (`max-width: 768px`), các phần tử được đổi sang `display: block`, nhưng các thuộc tính `height: 1px` và `height: 100%` chưa được ghi đè hoàn toàn (`height: auto`).
  - Hệ quả là chiều cao của từng ô thủ tục bị cố định ở mức 1px, khiến toàn bộ 11 thủ tục bị xếp đè lên nhau trong một khoảng không gian hẹp ~50px, đè lên cả tên dự án và tiêu đề thẻ card.
- **Giải pháp bố cục Card Responsive trên Mobile (`assets/css/60-mobile.css`)**:
  - Ghi đè `height: auto; min-height: auto;` cho `.tracker-completed-result-matrix, tbody, tr, th, td` và `.tracker-completed-result-cell`.
  - Thiết kế lại hàng dự án (`tbody tr`) thành dạng **Thẻ dự án (Card Item)** tách biệt:
    - Phần Header thẻ card: Gom `th.tracker-completed-code-cell` (Mã dự án) và `td.tracker-completed-project-cell` (Tên dự án + Chủ đầu tư) trên nền xanh dịu (`color-mix(in srgb, var(--accent-blue) 6%, var(--panel-bg))`), phân cách với danh sách thủ tục bằng đường kẻ viền chuẩn `1px solid var(--panel-border)`.
    - Phần danh sách thủ tục (`td.tracker-completed-procedure-cell`): Hiển thị tên thủ tục bên trên (`::before` có nhãn `attr(data-label)`, canh lề trái tự nhiên) và dòng kết quả/tài liệu + nút cập nhật kết quả (`+ / bút chì`) co giãn tự động theo nội dung.
    - Hỗ trợ đa dạng trạng thái: Chưa có kết quả, 1 liên kết SharePoint, tệp tải về và nhiều đợt điều chỉnh (Gốc / Điều chỉnh 1..N) mà không bao giờ bị cắt xén hay tràn chiều ngang.
- **Kiểm thử đa thiết bị & Tuân thủ UI Design System**:
  - Đã kiểm tra trực quan tự động bằng Playwright trên các kích thước: iPhone 14 (390x844), Android Compact (360x780), Small Phone (320x568), Tablet (768x1024) và Desktop (1920x1080) $ightarrow$ 100% không tràn ngang (`hasHorizontalOverflow: false`), không chồng lấn (`isOverlapping: false`).
  - Tuyệt đối tuân thủ `dlegal-ui-consistency`: Giao diện Desktop được giữ nguyên 100%, không thay đổi typography trong `60-mobile.css`, dùng đầy đủ token thiết kế (`--panel-bg`, `--panel-border`, `--accent-blue`, `--control-height-touch`).
  - Cache-buster: `60-mobile.css?v=20260827-03`.

## 112. Tối ưu giao diện Mobile: Accordion cho Dự án đã thực hiện & Bố cục Form Sửa thông tin dự án (27/08/2026)

- **Tab "Dự án đã thực hiện" (Accordion Thu gọn / Mở rộng độc lập trên Mobile)**:
  - Mặc định trên Mobile: Mỗi thẻ dự án ở trạng thái **thu gọn** (`is-collapsed`), chỉ hiển thị phần header gồm Mã dự án, Tên dự án, Chủ đầu tư và nút Toggle Chevron (`.tracker-completed-card-toggle`), ẩn toàn bộ 11 ô thủ tục (`display: none;`). Chiều cao thẻ card cực kỳ gọn nhẹ (~60-70px), giúp cuộn và xem danh mục dự án nhanh chóng.
  - Bấm nút Chevron (hoặc toggle): Mở rộng thẻ card (`is-expanded`), hiển thị đầy đủ 11 thủ tục kèm các chip và nút cập nhật kết quả. Bấm lại để thu gọn lại.
  - Mỗi dự án hoạt động hoàn toàn độc lập (`toggleTrackerCompletedCard(button, event)`).
  - Giao diện Desktop / Tablet: Giữ nguyên 100% dạng bảng ma trận 13 cột (`display: table`, `table-cell`), nút toggle được ẩn hoàn toàn (`display: none;`), không gây bất kỳ thay đổi nào lên Desktop.
- **Form "Sửa thông tin dự án" (2 cột trường nhập liệu + Nút thao tác trên cùng 1 hàng trên Mobile)**:
  - Bố cục 2 cột trường dữ liệu: Cấu hình `.project-edit-fields` và `.tracker-completed-detail-drawer .project-edit-fields` trên Mobile thành lưới 2 cột (`grid-template-columns: repeat(2, minmax(0, 1fr)); gap: var(--space-2);`), hiển thị cân đối 2 ô trên mỗi hàng (Mã DA + Tên viết tắt, Tên DA + Chủ đầu tư, Địa chỉ + KCN, Quy mô + Tỉnh/thành, Nhóm DA + Cấp công trình, Logo + Phối cảnh).
  - Nút thao tác phía dưới (`.tracker-completed-detail-actions`): Sắp xếp toàn bộ các nút (`[Khôi phục dự án]`, `[Xóa dự án]`, `[Hủy]`, `[Lưu thay đổi]`) nằm trên **1 hàng duy nhất** (`flex-direction: row; gap: 6px;` kết hợp `display: contents;` trên 2 nhóm con để phân bổ đều các nút). Chiều cao nút đạt chuẩn cảm ứng `44px` (`--control-height-touch`), nhãn văn bản có tooltip đầy đủ và ellipsis chống tràn ngang, đảm bảo vừa vặn trên mọi màn hình từ 320px đến 430px.
- **Kiểm thử tự động & Xác thực UTF-8**:
  - Đã chạy kiểm thử toàn diện: `npm run test:ui-design` (PASS), `npm run test:ui-state` (PASS), `npm run test:roadmap-ui` (PASS), `node scripts/test-project-overview-workflow.js` (PASS), `npm run test:auth-ui` (PASS).
  - Kiểm tra trực quan và đo lường bằng Playwright trên các kích thước: Desktop 1920x1080, Mobile 390x844 (iPhone), 360x780 (Android Compact), 320x568 (Small Phone).
  - Cache-buster: `10-tracker.css?v=20260827-03`, `60-mobile.css?v=20260827-04`, `tracker.js?v=20260827-05`.
  - PR: [#270](https://github.com/wing949/dLegal/pull/270) đã merge vào `main` (`14f6ddb`).
  - Vercel Deployment: `dpl_6FKbC46n1JJmvF7b9Y5ciJJdeJD2` (`https://legal.dacvn.top`).
  - Live test Production `https://legal.dacvn.top/app` (HTTP 200 OK, đã xác thực CSS/JS tải đúng phiên bản mới).

## 113. Tối ưu giao diện Mobile: Thu gọn mặc định phần Khởi tạo dự án mới trên Tab Dự án đang thực hiện (27/08/2026)

- **Thu gọn mặc định thẻ "Khởi tạo dự án mới" trên Mobile (`#trackerCreatePanel`)**:
  - Mặc định trên Mobile: Thẻ "Khởi tạo dự án mới" hiển thị ở trạng thái **thu gọn** (`is-collapsed`), chỉ hiển thị thanh tiêu đề `[+] Khởi tạo dự án mới` kèm nút Toggle Chevron (`.tracker-create-panel-toggle`, $\vee$), ẩn toàn bộ các trường nhập liệu và nút `+ Thêm dự án` (`display: none;`). Chiều cao khối chỉ ~52px giúp người dùng nhìn thấy ngay thanh tab phạm vi (`Dự án đang thực hiện`, `Dự án đã thực hiện`), KPI stats và danh sách dự án mà không bị chiếm nửa màn hình.
  - Bấm nút Chevron hoặc bấm trực tiếp vào thanh tiêu đề: Mở rộng (`is-expanded`), hiển thị đầy đủ các trường nhập liệu 2 cột và nút `+ Thêm dự án`. Nút Chevron xoay 180 độ thành ($\wedge$).
  - Bấm lại: Thu gọn thẻ trở lại trạng thái compact.
  - Xử lý Drawer "Thêm dự án đã thực hiện": Khi mở form tạo dự án bên trong drawer, form tự động gỡ `is-collapsed` để hiển thị đầy đủ các trường nhập liệu; khi đóng drawer hoàn trả về sidebar, form tự động khôi phục lại trạng thái `is-collapsed`.
- **Bảo toàn 100% Giao diện Desktop & Tablet**:
  - Trên Desktop / Tablet: Nút toggle được ẩn hoàn toàn (`display: none;`), form luôn hiển thị mở (`display: grid;`), giữ nguyên 100% bố cục sidebar gốc.
- **Kiểm thử tự động & Xác thực UTF-8**:
  - Đã chạy kiểm thử tự động toàn diện: `npm run test:ui-design` (PASS), `npm run test:ui-state` (PASS), `npm run test:roadmap-ui` (PASS), `node scripts/test-project-overview-workflow.js` (PASS), `npm run test:auth-ui` (PASS), `node scripts/test-project-create-assignment-contract.js` (PASS), `node scripts/test-tracker-collapsed-sidebar.js` (PASS).
  - Kiểm tra trực quan và đo lường bằng Playwright trên iPhone (390px), Android (360px), Small Phone (320px) và Desktop (1920px).
  - Cache-buster: `10-tracker.css?v=20260827-04`, `60-mobile.css?v=20260827-05`, `tracker.js?v=20260827-06`.
  - PR: [#271](https://github.com/wing949/dLegal/pull/271) đã merge vào `main` (`2c3fe04`).
  - Vercel Deployment: `dpl_8MvkBGQE7basBHz9C21fJCbDmbwD` (`https://legal.dacvn.top`).
  - Live test Production `https://legal.dacvn.top/app` (HTTP 200 OK, đã xác thực CSS/JS tải đúng phiên bản mới).

## 114. Rà soát Đa ngôn ngữ (i18n) & Đồng bộ hóa hiển thị toàn hệ thống (Đợt 1: Tab Dự án đã thực hiện & Ma trận kết quả) (27/08/2026)

- **Khắc phục triệt để chuỗi tiếng Việt hardcoded trên Tab "Dự án đã thực hiện" khi đổi ngôn ngữ**:
  - **Ma trận 11 cột thủ tục (`getTrackerCompletedResultColumns`)**: Chuyển đổi định nghĩa cột từ mảng tĩnh `TRACKER_COMPLETED_RESULT_COLUMNS` sang hàm động `getTrackerCompletedResultColumns()` tự động dịch 100% tiêu đề qua `projectWorkflowStaticText()` và `projectWorkflowText()` theo ngôn ngữ hiện hành (English, 简体中文, Tiếng Việt). Cả 8 cột thủ tục đầu tư và 3 cột nghiệm thu công trình (`Nghiệm thu hoàn thành công trình đưa vào sử dụng`, `Nghiệm thu PCCC`, `Chạy thử môi trường`) đều được chuyển ngữ chuẩn xác.
  - **Ô trạng thái & Ghi chú trống (`project-result-empty-note`)**: Dịch `Chưa có kết quả`, `Thêm Link SharePoint hoặc tải tệp.`, `Đang tải`, `Thử lại`, nhãn `Cập nhật kết quả` và `aria-label` chi tiết theo ngôn ngữ được chọn.
  - **Phần đầu trang & Bộ lọc**: Bổ sung `data-i18n` và text catalog cho Kicker (`tracker.completed.kicker`: Completed projects / 已完成项目), Tiêu đề (`tracker.completed.title`: Procedure results by project / 各项目流程结果), Ô tìm kiếm (`data-i18n-placeholder`, `data-i18n-aria-label`), Nút thêm dự án (`data-i18n="tracker.completed.addProject"`), Tiêu đề cột `Mã dự án` / `Dự án`.
  - **Drawer & Hộp thoại chi tiết**: Dịch toàn bộ tiêu đề modal/drawer, nhãn nút thao tác (`Khôi phục dự án`, `Xóa dự án`, `Hủy`, `Lưu thay đổi`), trạng thái collapse/expand (`Thu gọn chi tiết`, `Mở rộng chi tiết`).
  - **Roadmap & Quy trình**: Bổ sung đầy đủ bản dịch cho `Nghị định 207/2026/NĐ-CP`, `Phụ lục V - Thông báo khởi công xây dựng công trình`, `Phụ lục V`, đảm bảo `npm run test:roadmap-localization` pass 100% cho 504 chuỗi chuẩn.
- **Kiểm thử tự động & Xác thực**:
  - `npm run test:i18n`: PASS (100% key parity trên cả 3 locale vi, en, zh-CN).
  - `npm run test:ui-design`: PASS (Tuân thủ typography, design tokens, không lỗi CSS).
  - `npm run test:ui-state`: PASS (Khớp quy tắc cache-busting và URL routing).
  - `npm run test:roadmap-localization`: PASS (504 chuỗi pháp lý và quy trình được chuyển ngữ đầy đủ).
  - `node scripts/test-project-overview-workflow.js`: PASS.
  - `npm run test:auth-ui`: PASS.
  - Unit test 11 cột ma trận qua Playwright và Node VM: 100% không còn sót chuỗi tiếng Việt nào khi chạy ở locale English và 简体中文.
  - Cache-buster: `10-tracker.css?v=20260827-05`, `60-mobile.css?v=20260827-06`, `i18n-app-catalog.js?v=20260827-02`, `i18n-project-workflow-catalog.js?v=20260827-02`, `tracker.js?v=20260827-07`.
  - PR: [#272](https://github.com/wing949/dLegal/pull/272) đã merge vào `main` (`3f66d28`).
  - Vercel Deployment: `dpl_4Da8hC1Cb8Sfa9eMyD96CjswmE5F` (`https://legal.dacvn.top`).
  - Live test Production `https://legal.dacvn.top/app` (HTTP 200 OK, đã xác thực CSS/JS tải đúng phiên bản mới).

## 115. Rà soát Đa ngôn ngữ (i18n) & Responsive Toàn hệ thống (Đợt 2, 3, 4: Dashboard đang thực hiện, Phân hệ Thư viện, Dữ liệu nội bộ, Chatbot, Lịch trình & Modal) (27/08/2026)

- **Đồng bộ hóa 100% Đa ngôn ngữ (Tiếng Việt, English, 简体中文) trên toàn bộ hệ thống**:
  - **Header & Thanh điều hướng chung (`app.html`)**:
    - Chuyển ngữ toàn bộ tiêu đề trang (`app.headerTitle`, `app.headerSubtitle`), nút Home (`app.homeTitle`, `app.homeAria`), ô tìm kiếm toàn cục (`data-i18n-placeholder`, `data-i18n-aria-label`), chuông thông báo (`app.alertTitle`, `app.alertAria`), nút chuyển đổi tổng quan (`app.overviewToggleTitle`, `app.overviewToggleAria`), nút tài khoản (`app.accountTitle`), và nút giao diện sáng/tối (`app.themeToggleTitle`, `app.themeToggleAria`).
    - Tab điều hướng chính (`nav.dashboard`, `nav.workflow`, `nav.library`, `nav.internal`) và sub-nav sidebar.
  - **Phân hệ 1: Dashboard Dự án đang thực hiện (`#trackerPortfolioKpiSection`, `#projectsTable`, `#trackerPortfolioPrioritySection`)**:
    - **6 Thẻ KPI Stats**: `Tổng số dự án` (`tracker.kpi.totalProjects`), `Dự án` (`tracker.kpi.projectUnit`), `Tổng thủ tục` (`tracker.kpi.totalProcedures`), `Thủ tục` (`tracker.kpi.procedureUnit`), `Đã hoàn thành` (`tracker.kpi.completed`), `Đang thực hiện` (`tracker.kpi.inProgress`), `Quá hạn` (`tracker.kpi.overdue`), `Sắp đến hạn (7 ngày)` (`tracker.kpi.dueSoon7`).
    - **Các Panel Phân tích (Analytics Panels)**: `Tình trạng pháp lý dự án` (`tracker.analytics.legalStatus`), `Lịch sắp tới` (`tracker.analytics.upcomingSchedule`), `Điểm nghẽn dự án` (`tracker.analytics.bottlenecks`), `Xem tất cả` (`tracker.analytics.viewAll`), `hồ sơ hoàn thành` (`tracker.analytics.recordsCompleted`).
    - **Bảng Dự án đang thực hiện (`#projectsTable`)**:
      - Tiêu đề danh sách (`tracker.table.title`), nút `Dự án đã xóa` (`tracker.table.deletedProjects`), ô tìm kiếm bảng (`tracker.table.searchPlaceholder`, `tracker.table.searchAria`), bộ lọc trạng thái (`tracker.table.allStatuses`, `tracker.table.onTrack`, `tracker.table.dueSoon`, `tracker.table.overdue`), bộ lọc tỉnh/thành (`tracker.table.allProvinces`), bộ lọc cấp công trình (`tracker.table.allLevels`, `tracker.level.i` $\rightarrow$ `tracker.level.v`), nút xóa lọc (`tracker.table.clearFilters`).
      - 11 Tiêu đề cột thead: `Mã`, `Dự án`, `Cấp công trình`, `Tổng thủ tục`, `Đã hoàn thành`, `Đang thực hiện`, `Quá hạn`, `Sắp đến hạn`, `Tiến độ chung`, `Trạng thái dự án`, `Thao tác`.
      - Thông báo bảng trống (`tracker.table.emptyFiltered`, `tracker.table.emptyDefault`), nhãn trạng thái động (`getStatusText`), nút lưu trữ và nút xóa dự án.
    - **Trung tâm việc ưu tiên (`#trackerPortfolioPrioritySection`)**:
      - Tiêu đề (`tracker.priority.title`), tóm tắt đếm việc (`tracker.priority.summaryCount`), tiêu đề cột `Tình trạng`, `Dự án`, `Việc cần xử lý`, `Hạn xử lý`, `Căn cứ`.
      - Nhãn mức độ khẩn (`Khẩn cấp`, `Cảnh báo`, `Thông tin`), tính toán SLA deadline (`Trễ X ngày`, `Hôm nay`, `Còn X ngày`), nội dung đầu việc fallback.
    - **Thẻ Khởi tạo dự án (`#trackerCreatePanel`)**: Chuyển ngữ toàn bộ nhãn, placeholder, options tỉnh/thành, nhóm A/B/C, cấp I-V, nút tải logo & phối cảnh.
    - **Hộp thoại Xóa & Xóa vĩnh viễn dự án (`#deletedProjectsModal`, `#permanentDeleteProjectsModal`)**: Chuyển ngữ đầy đủ từ tiêu đề, mô tả, tóm tắt lựa chọn, re-auth prompt, nút bấm đến từ khóa xác nhận.
  - **Phân hệ 2: Quy trình đầu tư chuẩn (`#tabRoadmap`)**:
    - Chuyển ngữ tiêu đề hero (`roadmap.hero.title`), mô tả hero (`roadmap.hero.description`), thanh điều hướng sidebar.
  - **Phân hệ 3: Thư viện văn bản pháp lý (`#tabLibrary`)**:
    - Chuyển ngữ tiêu đề, mô tả, nhãn phân trang (`library.pagination.*`), nút tải văn bản, thẻ card mobile và dropdown bộ lọc lĩnh vực / loại văn bản.
  - **Phân hệ 4: Dữ liệu nội bộ (`#tabInternal`)**:
    - Chuyển ngữ tiêu đề hero (`internal.hero.title`), thanh sub-tabs, bộ lọc thủ tục & phụ lục, nút thêm biểu mẫu.
  - **Trợ lý AI Pháp lý & Chatbot (`chatbot.js`, `app-intelligence.js`)**:
    - Tự động gọi `translateDocument()` sau khi render tin nhắn, chuyển ngữ tiến trình suy nghĩ (`Tiến trình suy nghĩ`), nguồn tham khảo (`Nguồn web`, `Thư viện nội bộ`), đánh giá hữu ích (`Hữu ích`, `Chưa đúng`) và trạng thái đang soạn câu trả lời (`Đang suy nghĩ…`).
- **Kiểm thử Responsive & Đa thiết bị**:
  - Đã chạy kiểm thử Playwright tự động trên 6 kích thước màn hình: Desktop (1920px, 1366px), Tablet (768px), Mobile (390px, 360px, 320px).
  - 100% không xảy ra lỗi tràn ngang (`scrollWidth === viewportWidth`), vỡ layout, lệch kích thước form control hay đè chữ khi chuyển đổi giữa Tiếng Việt, English và 简体中文.
- **Kiểm thử tự động & Xác thực UTF-8**:
  - `npm run test:i18n`: PASS (Toàn bộ khóa catalog đồng bộ 100% trên `vi`, `en`, `zh-CN`).
  - `npm run test:ui-design`: PASS (Tuân thủ typography, design tokens, không vi phạm CSS).
  - `npm run test:ui-state`: PASS (State, deep linking và routing ổn định).
  - `npm run test:roadmap-ui` & `npm run test:roadmap-localization`: PASS (504 chuỗi chuẩn).
  - `node scripts/test-project-overview-workflow.js`: PASS.
  - `npm run test:document-catalog`, `npm run test:app-intelligence`, `npm run test:chat-api`, `npm run test:internal-data`, `npm run test:auth-ui`: PASS 100%.
  - Playwright browser test `scratch/test-active-dashboard-i18n-browser.js`: PASS 100% trên cả 3 locale và 6 viewports.
  - Xác thực UTF-8: 100% file đều là UTF-8 hợp lệ, không chứa ký tự mojibake.
  - Cache-buster: `i18n-app-catalog.js?v=20260827-03`, `tracker.js?v=20260827-08`, `chatbot.js?v=20260827-01`.

## 116. Xác thực lại ngay trong form Thêm người dùng (27/08/2026)

- Khi Auth RPC trả `failed-precondition` vì phiên quản trị quá 10 phút, form **Thêm người dùng** giữ nguyên email, họ tên, mật khẩu khởi tạo và vai trò đang nhập, đồng thời mở trường **Mật khẩu hiện tại của bạn** ngay phía trên thông báo lỗi.
- Lần bấm **Thêm người dùng** tiếp theo gọi `reauthenticateWithPassword`, buộc làm mới ID token rồi tự tiếp tục đúng yêu cầu tạo người dùng. Người dùng không phải đăng xuất/đăng nhập lại; mật khẩu xác thực được xóa khỏi DOM sau cả lần xác thực thành công lẫn thất bại và không được gửi trong payload tạo thành viên.
- Vùng xác thực lại mặc định ẩn, chỉ hiện khi backend yêu cầu; đóng bằng nút Hủy, nút X hoặc phím Escape đều xóa mật khẩu hiện tại, hủy logic tác vụ đang chờ bằng operation token và trở về trạng thái ban đầu. Vì vậy xác thực Firebase hoàn tất muộn sau khi đóng form cũng không thể tạo người dùng ngầm. Nhãn, gợi ý và thông báo của vùng xác thực dùng catalog Việt/Anh/Trung.
- Regression runtime kiểm tra đầy đủ lần gọi lỗi → hiện trường mà vẫn giữ nguyên dữ liệu đang nhập → xác thực → tự gọi lại → tạo thành công; đồng thời kiểm tra sai mật khẩu, đóng form khi Firebase còn đang xác thực và payload không chứa mật khẩu hiện tại.
- Cache-buster: `i18n-admin-catalog.js?v=20260827-01`, `admin-users-entry.mjs?v=20260827-01`, `admin-users.js?v=20260827-01`.

## 117. Tách quyền sửa dự án lưu trữ khỏi đồng bộ aggregate và bảo toàn logo (28/08/2026)

- **Nguyên nhân hồi quy**: `saveProjects` trước đây so sánh toàn bộ aggregate bằng `JSON.stringify`. Một dự án lưu trữ không liên quan chỉ cần khác thứ tự thuộc tính hoặc snapshot cục bộ cũ cũng làm thao tác tạo/sửa dự án active bị hiểu nhầm là đang sửa kho lưu trữ. Khi logo đã tải lên Storage nhưng bước lưu metadata gặp xung đột giả, client còn xóa descriptor nên logo Freetex mất khỏi Firestore dù tệp vẫn còn trong Storage.
- **Quyền Owner/Admin đối với dự án lưu trữ**:
  - Form thông tin gửi rõ `archivedProjectIds`; backend chỉ chấp nhận danh sách này từ Owner/Admin.
  - Backend chỉ ghép các trường nhận diện dự án được phép sửa (`code`, tên, chủ đầu tư, địa chỉ, KCN, tỉnh/thành, quy mô, nhóm/cấp công trình). Lộ trình, phân công, comment, lịch sử, trạng thái lưu trữ và dữ liệu nghiệp vụ khác luôn lấy từ bản authoritative trên Firestore.
  - Kết quả thủ tục vẫn dùng RPC chuyên biệt hiện có. Thay logo/ảnh phối cảnh của dự án lưu trữ yêu cầu khôi phục trước để giữ bất biến marker bảo vệ Firebase Storage.
- **Đồng bộ và marker**:
  - Dùng so sánh JSON ổn định theo ngữ nghĩa; backend chỉ kiểm tra envelope/ID trước, thay bản lưu trữ không phải đích thao tác bằng bản authoritative rồi mới validation sâu. Vì vậy cả snapshot archived cũ có workflow lỗi cũng không chặn dự án active/new.
  - Không cho tạo dự án mới trực tiếp ở trạng thái archived qua aggregate chung; archive/restore tiếp tục qua RPC riêng.
  - Mọi marker hiện hữu phải đạt đầy đủ schema canonical (`schemaVersion`, marker ID, project ID, trạng thái, người/thời điểm kích hoạt và source revision); marker thiếu hoặc sai bị chặn.
  - Chỉ lỗi mạng/timeout được coi là tạm thời và không tước quyền đã xác minh, cho phép retry metadata logo trước khi hoàn tất chuyển dự án mới sang tab **Dự án đã thực hiện**. Lỗi quyền, xác thực, validation và xung đột revision đều khóa an toàn; xung đột yêu cầu tải lại.
- **Logo Freetex**: logic URL giờ thử lần lượt `logo`, `logoUrl`, `logo_url`; object legacy chỉ có tên tệp không còn che mất URL hợp lệ. Tệp Storage `private/projects/D2503_FRT2/identity/logo_D2503_FRT2_260828_103230.jpg` được xác định còn tồn tại và sẽ được nối lại vào đúng dự án bằng transaction có kiểm tra project/status/object metadata.

## 118. Chuẩn bị tách dữ liệu dự án schema v2 (31/08/2026)

- Thêm module `functions/src/project-data-split.js` định nghĩa collection `dlegal_projects`, index projection schema v2, canonical lifecycle, mapping lịch/đầu việc/lịch sử/kết quả và giới hạn index 350/450 KB.
- Thêm Auth RPC đọc/ghi chi tiết dự án (`loadProjectIndex`, `loadProjectDetails`, `saveProjectDetails`, `saveProjectWorkItem`, `saveProjectSchedule`, `saveProjectResult`, `loadProjectHistory`). Ghi trực tiếp từ client vào schema v2 vẫn bị Firestore Rules chặn; RPC kiểm tra revision, role và archived.
- `saveProjects` hỗ trợ dual-write khi bật biến triển khai `DLEGAL_PROJECT_DATA_SPLIT_WRITE=true`; `DLEGAL_PROJECT_DATA_SPLIT_CUTOVER=true` mới chuyển `app_state` sang projection index-only. Mặc định cả hai đều tắt để không ảnh hưởng demo hiện tại.
- Script `scripts/migrate-project-data-split.js` idempotent, mặc định dry-run; chỉ dùng `--apply` sau khi đối chiếu dữ liệu và có kế hoạch rollback. Không có dữ liệu Production nào được ghi trong phiên này.
- Script `scripts/verify-project-data-split.js` chỉ đọc để đối chiếu identity/lifecycle, số đầu việc và revision lịch giữa schema v1/v2 trước dual-read/cut-over.
- Migration tạo snapshot nguyên aggregate tại `dlegal_project_split_backups/{sourceRevision}`; `scripts/rollback-project-data-split.js` phục hồi snapshot này (dry-run mặc định) nếu cần quay lại v1.
- Rules đã thêm vùng đọc schema v2 và khóa toàn bộ create/update/delete trực tiếp. Kiểm thử hợp đồng: `npm run test:project-data-split`; kiểm tra cú pháp Functions và Auth RPC đều đạt.

## 119. Backfill schema v2 có kiểm soát (31/08/2026)

- Đã chạy dry-run trên Firebase Production (project `dlegal-7678-c7a28`): 3 dự án, source revision 173, index projection khoảng 2,4 KB; không vượt ngưỡng 350/450 KB.
- Lần backfill đầu tiên được rollback ngay sau khi verifier phát hiện hai vấn đề: khóa document dùng `code` thay vì `id` số ổn định và các work item legacy không được gộp với danh sách item mẫu. Không có dữ liệu người dùng nào bị xóa; snapshot gốc được giữ tại `dlegal_project_split_backups/173`.
- Migration đã được sửa để dùng `project.id` làm canonical key, truy vấn alias `id/code`, gộp trạng thái legacy theo `stepId + itemKey`, giữ liên kết child event/document, và dùng đường dẫn Firestore hợp lệ cho schedule version/baseline.
- Backfill sửa đã tạo đủ 3 project document theo ID số; verifier đọc snapshot backup và báo `mismatchCount=0`. Ba document thử nghiệm theo mã `D250x` đã được xóa có điều kiện bảo vệ đúng `sourceRevision=173`.
- Để bảo vệ bản demo trong khi client/server chưa bật dual-read, `dlegal/app_state` đã được phục hồi về schema v1 revision 173. Schema v2 hiện chỉ tồn tại song song để kiểm tra; `DLEGAL_PROJECT_DATA_SPLIT`, `DLEGAL_PROJECT_DATA_SPLIT_WRITE` và `DLEGAL_PROJECT_DATA_SPLIT_CUTOVER` vẫn tắt. Chưa bật cut-over hoặc xóa dữ liệu legacy.

## 120. Hoàn tất Lô 3–4 và chuẩn bị dual-read schema v2 (31/08/2026)

- Lô 3: snapshot Firestore từ thiết bị khác chỉ re-render toàn bộ khi danh sách hoặc dự án đang mở thay đổi; nếu chỉ dự án khác cập nhật, trạng thái chi tiết/drawer hiện tại được giữ nguyên và chỉ cập nhật thanh chọn dự án.
- Lô 4: project có `id` không phải số nguyên dương an toàn tiếp tục bị loại theo guard hiện hữu, nhưng giờ ghi `console.error` kèm ID thô để truy vết dữ liệu lỗi. Dữ liệu Production đã kiểm tra trước đó không có bản ghi vi phạm.
- Schema v2: client có đường dual-read được bảo vệ bằng feature flag; khi bật, Dashboard đọc index nhẹ, lúc mở chi tiết mới tải `dlegal_projects/{projectId}` và fallback aggregate legacy nếu detail chưa backfill. Response cũ bị chặn bằng token và fingerprint trước khi ghép vào state hiện tại.
- Đã tăng cache-buster `firebase-sync.js?v=20260831-05`, `core.js?v=20260831-04`, `tracker.js?v=20260831-05`. Tại thời điểm hoàn tất Lô 3–4, các cờ schema v2 còn tắt trên Production; chưa cut-over vì các mutator nghiệp vụ (comment, assignment, check-in, schedule, archive/restore) chưa dual-write đầy đủ.
- Kiểm thử Lô 3–4 và dual-read contract: `node scripts/test-project-overview-workflow.js`, `npm run test:firebase-sync`, `npm run test:project-data-split`, `npm run test:project-archive`, `npm run test:ui-state`, `npm run test:ui-design`, `npm run check:functions`, `git diff --check` đều đạt. `npm run verify:project-data-split` không chạy được trong session này do máy không có Application Default Credentials; không có ghi dữ liệu Production phát sinh từ lệnh đó.

## 121. Bật dual-write có kiểm soát cho dữ liệu Demo (31/08/2026)

- Người dùng xác nhận ba dự án hiện tại chỉ là dữ liệu Demo và có thể xóa sau khi hoàn tất ứng dụng. Vì vậy đã bật biến Vercel Production `DLEGAL_PROJECT_DATA_SPLIT_WRITE=true` và redeploy `dpl_CniR1aokLKodQsYfsqw2EbxEN1QZ` trên `https://legal.dacvn.top`.
- Dual-write hiện chỉ áp dụng cho các luồng đi qua `saveProjects`/aggregate; chưa tuyên bố toàn bộ mutation nghiệp vụ đã đồng bộ. Các cờ `DLEGAL_PROJECT_DATA_SPLIT` (dual-read) và `DLEGAL_PROJECT_DATA_SPLIT_CUTOVER` vẫn tắt để không đọc dữ liệu v2 chưa hoàn chỉnh.
- Auth RPC `bootstrapSession` công bố `featureFlags.projectDataSplit` theo biến server; `auth-client.mjs` nhận cờ và đặt `window.DLEGAL_PROJECT_DATA_SPLIT` một cách opt-in, có cache-buster `auth-client.mjs?v=20260831-02`. Khi cần thử dual-read chỉ bật cờ đọc sau khi verification các luồng comment, assignment, check-in, lịch và archive/restore đạt yêu cầu.
- Đã kiểm tra Production ở chế độ chỉ đọc: `dlegal/app_state` schema v1 revision 173 có 3 dự án; 3 document `dlegal_projects/{id}` tồn tại với 54 work item mỗi dự án. Lần chạy verifier trước khi sửa đường đọc nguồn thực tế báo `mismatchCount=3` do verifier chỉ nhận index nhẹ (0/18 item kỳ vọng) thay vì aggregate v1; không có lệnh kiểm tra nào ghi hoặc xóa dữ liệu Production.

## 122. Sửa verifier mismatch và khóa an toàn cut-over (31/08/2026)

- **Nguyên nhân đã xác nhận**: sau khi `app_state` được phục hồi về schema v1, `readProjectIndex()` chỉ trả index nhẹ nên verifier không còn `workflowWorkItems` để dựng tập canonical. Vì vậy verifier so sánh sai 0/18 item với 54 item đã backfill ở schema v2; dữ liệu v2 không bị mất.
- `readProjectIndex(db, { includeSource: true })` nay chỉ trả aggregate nguồn đầy đủ cho caller nội bộ được yêu cầu; mặc định vẫn chỉ trả index nhẹ để không đưa dữ liệu nặng vào Auth RPC/client. Verifier dùng cùng đường dữ liệu canonical với migration và ưu tiên aggregate inline, sau đó mới dùng snapshot backup.
- Chạy lại verifier Production bằng Firebase CLI OAuth (chỉ đọc): `schemaVersion=2`, `sourceRevision=173`, `projectCount=3`, `mismatchCount=0`, `mismatches=[]`.
- `saveProjectsAggregate` nay fail-fast khi `DLEGAL_PROJECT_DATA_SPLIT_CUTOVER=true` nhưng `DLEGAL_PROJECT_DATA_SPLIT_WRITE` chưa bật, tránh chuyển `app_state` sang index-only mà không dual-write dữ liệu chi tiết. Các cờ Production vẫn giữ nguyên: dual-write bật có kiểm soát, dual-read và cut-over tắt.
- Regression tests bổ sung cho đường đọc aggregate legacy và guard cut-over; chưa thực hiện ghi/xóa/migration dữ liệu Production.
- Kiểm thử sau thay đổi: `npm run test:auth-rpc`, `node scripts/test-auth-ui-contract.js` đạt. `node scripts/test-auth-login-resilience.js` vẫn thất bại tại kiểm thử bridge Auth modular/compat (0 thay vì 1), không liên quan đến thay đổi feature flag; cần xử lý riêng trước khi coi bộ auth UI xanh hoàn toàn.

## 123. Thêm readiness gate trước dual-read/cut-over schema v2 (31/08/2026)

- Đã tái hiện bằng test rằng chỉ có cờ read hoặc dual-write không đủ để an toàn chuyển schema: các mutation comment, assignment, check-in, lịch, archive/restore và kết quả vẫn còn đường ghi legacy riêng.
- Thêm `isProjectDataSplitReady()` trong `functions/src/project-data-split.js`. Readiness chỉ `true` khi `DLEGAL_PROJECT_DATA_SPLIT_WRITE` đã bật **và** operator đặt rõ `DLEGAL_PROJECT_DATA_SPLIT_READY=true`; readiness không tự bật dual-read/cut-over.
- `bootstrapSession`/activation session chỉ công bố `featureFlags.projectDataSplit=true` khi cả cờ đọc và readiness đều đạt. Vì vậy client không thể tự đọc v2 khi server chưa xác nhận parity.
- `saveProjectsAggregate` từ chối ngay cut-over nếu thiếu readiness, kể cả khi ai đó đặt nhầm `DLEGAL_PROJECT_DATA_SPLIT_CUTOVER=true`.
- Cut-over còn bị chặn nếu `DLEGAL_PROJECT_DATA_SPLIT` chưa bật; không thể chuyển `app_state` sang index-only trong khi client vẫn đọc schema v1.
- Production chưa bật `DLEGAL_PROJECT_DATA_SPLIT`, `DLEGAL_PROJECT_DATA_SPLIT_CUTOVER` hoặc `DLEGAL_PROJECT_DATA_SPLIT_READY`; chỉ dual-write aggregate hiện vẫn giữ nguyên. Không có ghi/xóa dữ liệu Production trong bước này.
- Regression đã đạt: `npm run test:project-data-split`, `node --test functions/test/projects.test.js`, `npm run test:auth-rpc`, `npm run test:auth-core`, `node scripts/test-project-overview-workflow.js`, `npm run test:firebase-sync`, `npm run test:project-archive`, `npm run test:ui-state`, `npm run test:ui-design`, `npm run test:firestore-rules`, `npm run test:storage-rules`, `npm run check:functions`.

## 124. Bảo vệ deadline draft và deep link theo Scope (03/09/2026)

- `selectProject()` và nút chuyển thủ tục dùng chung guard `confirmProjectScheduleDraftBeforeNavigation()`. Khi đang Sửa lịch có thay đổi chưa lưu, Hủy giữ nguyên thủ tục/chế độ và dữ liệu; Xác nhận bỏ chỉ xóa draft của step cũ rồi mới điều hướng. Chuyển project cũng được bảo vệ, còn thao tác render lại cùng step không hỏi lại.
- Nút quay lại Dashboard và nhánh Back trình duyệt trong `core.js` đều gọi guard trước khi dọn detail; nếu người dùng Hủy thì URL/lifecycle hiện tại được giữ lại. Khi rời Dashboard thành công, drawer và deadline-edit state cũ được đóng/xóa.
- `restoreTrackerStateFromUrl()` xác thực step và item theo project trước khi mở drawer. Deep link sai step được chuyển về step hợp lệ gần nhất; deep link item sai được đóng drawer và dọn item. Cả hai trường hợp đều giữ project, scope và hiển thị toast; project không tồn tại tiếp tục dùng luồng dọn URL hiện có.
- `buildUiStateUrl()` giữ `scope=mine` hoặc `scope=completed` trên URL chi tiết dự án. Chỉ khi chuyển sang dashboard scope mà không có project tường minh mới xóa project khỏi URL, nên reload/chia sẻ từ **Công việc của tôi** hoặc **Dự án đã thực hiện** không mất ngữ cảnh.
- Cache-buster: `ui-state.js?v=20260903-01`, `core.js?v=20260903-01`, `tracker.js?v=20260903-03`.
- Kiểm thử đạt: `npm run test:ui-state`, `node scripts/test-project-overview-workflow.js`, `npm run test:firebase-sync`, `npm run test:project-data-split`, `npm run test:ui-design`, `npm run check:functions`, `git diff --check`. Dual-read/cut-over Schema v2 không thay đổi.

## 125. Crosscheck Audit Project Overview Pipeline 03/09/2026 và xử lý các lỗi tái hiện được

- Đối chiếu báo cáo `docs/AUDIT_PROJECT_OVERVIEW_PIPELINE_2026-09-03.md` với code, contract test và transaction flow hiện tại. Không coi các mô tả trong báo cáo là bằng chứng nếu không tái hiện được.
- **Đã sửa:** RPC ký URL tải tệp đầu việc nhận actor đã xác thực và yêu cầu `workspace.access` trước khi đọc Storage; đây là lớp bảo vệ bổ sung. Chính sách hiện tại cho phép thành viên workspace đọc dữ liệu các dự án, vì vậy tuyên bố IDOR theo project-scoped grant trong audit chưa đủ bằng chứng để kết luận rằng người xem hợp lệ bị đọc vượt chính sách.
- **Đã sửa:** lưu tùy chỉnh thủ tục/đợt điều chỉnh chờ `flushDLegalProjectChanges()` trước khi đóng modal hoặc chuyển bước, nên reload ngay sau thao tác không bỏ mất thay đổi.
- **Đã sửa:** quyền quản lý lịch truyền tường minh `project.id`; Gantt dùng cùng một phép nội suy theo period cho ngày/tuần/tháng và clip thanh vào vùng hiển thị. Audit nêu out-of-bounds không tái hiện với range hiện tại vì range được dựng từ toàn bộ ngày, nhưng lớp clip vẫn được giữ để bảo vệ dữ liệu bất thường.
- **Đã sửa:** xóa đợt điều chỉnh dọn document kết quả ở cả collection legacy và Schema v2, đồng thời xóa các object Storage hợp lệ theo generation. Cleanup không xóa path tùy ý và bookkeeping được cô lập theo từng lần retry transaction.
- **Đã gia cố:** dọn Storage sau khi transaction đã commit có tối đa 3 lần thử lại cho lỗi tạm thời; nếu vẫn thất bại, RPC trả `cleanupPendingCount` và ghi cảnh báo để không che giấu orphan còn lại. Document Firestore vẫn không bị rollback giả.
- **Đã gia cố:** giao diện xóa đợt điều chỉnh hiển thị cảnh báo nếu `cleanupPendingCount > 0`; mã audit vận hành cũng ghi lại số tệp đang chờ dọn để có thể theo dõi/retry ở hạ tầng.
- **Đã gia cố:** tọa độ Gantt dùng khoảng thời gian nửa mở `[start, end + 1 ngày)`, giúp đường đánh dấu ngày hiện tại không rơi sang cột kế tiếp ở thang đo ngày.
- **Đã sửa:** input logo/ảnh phối cảnh của dự án archived bị disable ngay khi mở modal; ngưỡng `snapToProjectWorkingDay` trên client đồng bộ với backend (`3660`).
- **Không sửa có chủ đích:** chọn tệp mới trong form kết quả hiện có contract “thay thế danh sách đính kèm”; audit diễn giải thành “bổ sung” nhưng UI/catalog và backend đang nhất quán với semantics thay thế. Rollback lần hai trong `saveProjectEditModal` không tái hiện lỗi request lặp vì fingerprint canonical đã được khôi phục sau lỗi nguyên tử.
- **Theo dõi:** nguy cơ kích thước `dlegal/app_state` và các vấn đề Schema v2 chưa phải lỗi runtime hiện tại; dual-read/cut-over Production vẫn bị readiness gate bảo vệ.
- Regression đạt: `node scripts/test-project-overview-workflow.js`, `node scripts/test-project-rpc-contract.js`, `npm run test:firebase-sync`, `npm run test:project-archive`, `npm run test:ui-state`, `npm run test:ui-design`, `npm run test:roadmap-ui`, `npm run test:auth-rpc`, `npm run test:auth-core`, `npm run test:firestore-rules`, `npm run test:storage-rules`, `npm run test:project-data-split`, `npm run check:functions`, `git diff --check`. Functions acceptance/file tests gồm kiểm tra dọn file, retry transaction và retry Storage đều đạt.
- Cache-buster đã triển khai Production: `schedule-manager.js?v=20260903-01`, `tracker.js?v=20260903-05`; không thay đổi cờ dual-read hoặc cut-over.

## 126. Đồng bộ điều kiện áp dụng quy trình pháp lý và danh mục đầu việc (04/09/2026)

- `project-requirements.js` nâng policy lên `2026-09-04-v2`: suy luận nhánh quy hoạch theo vị trí KCN/CCN, diện tích và quy hoạch cấp trên; giữ bước khởi công khi miễn GPXD nhưng ẩn hồ sơ GPXD; ẩn BIM ngoài cấp I/II và ẩn hồ sơ địa chất khỏi bộ hồ sơ GPXD.
- Catalog dùng chung Admin/Tracker đã cập nhật nhãn pháp lý, bổ sung `land_docs` kế thừa Bước 1 và `project_approval` kế thừa Bước 6 ở Bước 8. Tracker dùng resolver động, giữ chỉ số nguồn để không lệch trạng thái/comment legacy.
- Form tạo/sửa dự án có thêm vị trí, quy hoạch cấp trên và điều kiện GPXD; dữ liệu được lưu cùng dự án để backend chuẩn hóa lại khi ghi.
- Backend catalog, migration và kiểm thử đã đồng bộ 55 đầu việc; không thay đổi Storage path hoặc bật dual-read/cut-over. Cache-buster: `i18n-app-catalog.js?v=20260904-02`, `project-workflow-catalog.js?v=20260904-02`, `project-requirements.js?v=20260904-02`, `tracker.js?v=20260904-03`.
- Regression đạt: `node scripts/test-project-workflow-adjustments.js`, `node scripts/test-project-overview-workflow.js`, `node scripts/test-project-work-item-migration.js`, `npm run test:ui-design`, `npm run test:firebase-sync`, `npm run test:project-archive`, `npm run test:ui-state`, `npm run test:project-data-split`, `npm --prefix functions test`, `npm run test:firestore-rules`, `npm run test:storage-rules`, `npm run check:functions`.

## 127. Hoàn thiện truyền cờ catalog và migration kế thừa Bước 6 (04/09/2026)

- Backend Governance giữ và chuẩn hóa các cờ `isAutoFromStep1`, `isAutoFromStep6`, `isConditionalPermit` khi đọc/lưu Mẫu lộ trình; Admin đã tăng cache-buster catalog lên `20260904-02`. Nhờ đó template cũ không làm rơi liên kết tự động khi tạo dự án mới.
- Migration đầu việc dùng chung logic kế thừa cho Bước 1 và Bước 6, tạo đúng danh sách `sourceWorkItemIds` cho `project_approval` ở Bước 8 và đánh dấu `not_applicable` cho hồ sơ GPXD khi dự án đã xác nhận miễn.
- Resolver phía client đọc được cả `workflowRequirementProfile` khi snapshot thiếu các trường đầu vào phẳng, giữ đúng nhánh quy hoạch/ẩn hiện sau reload.
- Regression bổ sung đạt: `npm run test:governance-ui`, `npm run test:roadmap-localization`, `node scripts/test-project-work-item-migration.js`, `npm run test:project-workflow-adjustments`, `npm run test:ui-state`, `npm run test:roadmap-ui`, `npm run test:roadmap-legal`, `npm run test:i18n`, `npm run check:functions`, `npm --prefix functions test`, `npm run test:firestore-rules`, `npm run test:storage-rules`. Dual-read/cut-over vẫn tắt.

## 128. Hoàn tất đồng bộ nhãn động và kiểm tra cuối (04/09/2026)

- Bổ sung bản dịch cho hai nhãn phát sinh từ catalog mới: quyết định phê duyệt dự án kế thừa Bước 6 và thông báo khởi công kèm thời hạn tối thiểu 03 ngày làm việc. Catalog Việt/Anh/Trung hiện không còn chuỗi thiếu bản dịch; cache-buster `i18n-roadmap-catalog.js?v=20260904-02` đã được tăng.
- Resolver còn chuẩn hóa lại `irc` và `land_contract` theo key ổn định khi đọc snapshot dự án cũ, nên Bước 1 không còn giữ nhãn legacy “Chấp thuận chủ trương đầu tư” hoặc “Hợp đồng thuê đất” sau reload. Admin roadmap cũng chuẩn hóa các alias legacy theo key, với cache-buster `admin-governance.js?v=20260904-01`.
- Kiểm tra cú pháp toàn bộ JavaScript đã sửa và xác thực UTF-8 nghiêm ngặt cho 21 file văn bản liên quan; `git diff --check` đạt (chỉ còn cảnh báo chuyển đổi CRLF theo cấu hình Git hiện tại).
- Lượt regression cuối đạt: `npm --prefix functions test`, `npm run test:project-workflow-adjustments`, `node scripts/test-project-overview-workflow.js`, `node scripts/test-project-work-item-migration.js`, `npm run test:ui-design`, `npm run test:ui-state`, `npm run test:governance-ui`, `npm run test:roadmap-localization`, `npm run check:functions`, `npm run test:firestore-rules`, `npm run test:storage-rules`, `npm run test:firebase-sync`.
- Không bật dual-read/cut-over và không ghi/xóa dữ liệu Production trong lượt này.

## 129. Chặn cảnh báo deadline cho dự án lưu trữ (05/09/2026)

- Nguyên nhân: bộ thông báo phía Tracker duyệt toàn bộ `projects`, còn bộ tạo thông báo nền và analytics chưa loại dự án có `lifecycleStatus: "archived"`; các thông báo cũ trong `dlegal_notifications` vì vậy vẫn có thể được đọc sau khi archive.
- Đã bổ sung bộ lọc lifecycle dùng chung phía trình duyệt. Cảnh báo local, cảnh báo Firestore và desktop notification đều ẩn dự án archived; dự án active và bản ghi legacy không gắn project vẫn giữ nguyên hành vi.
- Backend `runDeadlineNotifications()` không tạo candidate mới cho project/work item archived. `getExecutiveAnalytics()` chỉ tính dự án active và work item thuộc dự án active trong các chỉ số deadline.
- Không xóa dữ liệu notification cũ một cách cưỡng bức; chúng được ẩn khỏi UI và không phát sinh mới, tránh thao tác phá hủy ngoài phạm vi.
- Cache-buster mới: `project-notification-scope.js?v=20260905-01`, `tracker.js?v=20260905-01`. Dual-read/cut-over Schema v2 vẫn giữ nguyên trạng thái.
- Regression: `npm run test:archived-notifications`, `node --test functions/test/notifications.test.js`, `node --test functions/test/governance.test.js`.

## 130. Tách chế độ tạo dự án đã thực hiện khỏi khởi tạo đầu việc mẫu (05/09/2026)

- Dự án tạo trực tiếp trong tab **Dự án đã thực hiện** không còn tải hoặc áp dụng Mẫu tiến độ ngầm.
- Module `project-creation-modes.js` tạo snapshot thủ tục rỗng theo các bước áp dụng (`workflowWorkItems: { stepId: [] }`), nhờ đó `getStepDocuments()` không rơi về catalog mặc định và không sinh 54 đầu việc.
- Lộ trình tạo trong tab **Dự án đang thực hiện** vẫn giữ nguyên cơ chế dùng Mẫu tiến độ và snapshot đầu việc theo cấu hình Owner.
- Dự án đã thực hiện vẫn lưu đầy đủ thông tin nhận diện, trạng thái archived và cho phép nhập/tải/gắn Link SharePoint cho kết quả, hồ sơ, tài liệu thực tế.
- Không thay đổi UI/CSS hay Storage path; cache-buster: `project-creation-modes.js?v=20260905-01`, `tracker.js?v=20260905-02`.
- Regression: `npm run test:completed-project-creation-mode`, `node scripts/test-project-overview-workflow.js`.
