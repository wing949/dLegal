# CẨM NANG TỔNG QUAN HỆ THỐNG DLEGAL
> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng**  
> *Tài liệu giới thiệu tổng quan toàn bộ chức năng dành cho Quản trị viên (Admin) và Người dùng (User)*

---

## LỜI MỞ ĐẦU

Hệ thống **DLegal** là giải pháp chuyển đổi số trong quản lý tiến độ và số hóa tri thức pháp lý đầu tư xây dựng, được phát triển phục vụ trực tiếp công tác điều hành các dự án công nghiệp có vốn đầu tư trực tiếp nước ngoài (FDI) tại Việt Nam. Nền tảng hợp nhất quản lý đường găng tiến độ, kiểm soát hồ sơ pháp lý, các văn bản pháp lý, dữ liệu nội bộ vào một không gian làm việc số thống nhất.

Tài liệu này cung cấp cái nhìn trực quan và súc tích về toàn bộ các phân hệ chức năng trên hệ thống DLegal, đi kèm ảnh chụp màn hình giao diện thực tế với độ phân giải cao.

---

## MỤC LỤC TỔNG QUAN

- [PHẦN I: TỔNG QUAN CHỨC NĂNG NGƯỜI DÙNG (USER GUIDE)](#phần-i-tổng-quan-chức-năng-người-dùng-user-guide)
  - [1. Bảng điều khiển Tổng quan (Dashboard)](#1-bảng-điều-khiển-tổng-quan-dashboard)
  - [2. Khởi tạo & Quản lý Hồ sơ Dự án](#2-khởi-tạo--quản-lý-hồ-sơ-dự-án)
  - [3. Biểu đồ Gantt Tiến độ & So sánh Baseline / Revision](#3-biểu-đồ-gantt-tiến-độ--so-sánh-baseline--revision)
  - [4. Quản lý Kết quả Pháp lý & Nghiệm thu](#4-quản-lý-kết-quả-pháp-lý--nghiệm-thu)
  - [5. Quản lý Đầu việc & Check-in Tiến độ](#5-quản-lý-đầu-việc--check-in-tiến-độ)
  - [6. Tùy chỉnh Lộ trình Thủ tục Dự án](#6-tùy-chỉnh-lộ-trình-thủ-tục-dự-án)
  - [7. Phân hệ Cây Quy trình Đầu tư 4 Cấp](#7-phân-hệ-cây-quy-trình-đầu-tư-4-cấp)
  - [8. Tra cứu Sơ đồ Pháp lý: Flowchart & Mindmap Tương tác](#8-tra-cứu-sơ-đồ-pháp-lý-flowchart--mindmap-tương-tác)
  - [9. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX](#9-thư-viện-văn-bản-pháp-luật--trình-đọc-biểu-mẫu-docx)
  - [10. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN](#10-dữ-liệu-nội-bộ-danh-bạ-đối-tác--danh-mục-kcnccn)
  - [11. Trợ lý AI Copilot & Trải nghiệm Di động (Mobile)](#11-trợ-lý-ai-copilot--trải-nghiệm-di-động-mobile)
- [PHẦN II: TỔNG QUAN CHỨC NĂNG QUẢN TRỊ (ADMIN GUIDE)](#phần-ii-tổng-quan-chức-năng-quản-trị-admin-guide)
  - [1. Cổng Đăng nhập & Xác thực An toàn](#1-cổng-đăng-nhập--xác-thực-an-toàn)
  - [2. Quản lý Người dùng & Nhân sự](#2-quản-lý-người-dùng--nhân-sự)
  - [3. Cấu hình Quyền & Chính sách Vai trò](#3-cấu-hình-quyền--chính-sách-vai-trò)
  - [4. Chuẩn hóa Khung Mẫu Tiến độ Dự án](#4-chuẩn-hóa-khung-mẫu-tiến-độ-dự-án)
  - [5. Chuẩn hóa Mẫu Lộ trình & Đầu việc](#5-chuẩn-hóa-mẫu-lộ-trình--đầu-việc)
  - [6. Giám sát Hoạt động & Cảnh báo Quản trị](#6-giám-sát-hoạt-động--cảnh-báo-quản-trị)

---

# PHẦN I: TỔNG QUAN CHỨC NĂNG NGƯỜI DÙNG (USER GUIDE)

### 1. Bảng điều khiển Tổng quan (Dashboard)
![Bảng điều khiển Tổng quan DLegal](guide-images/user-01-dashboard-overview.png)
* **Giám sát toàn diện Portfolio**: Nắm bắt tức thì tổng số dự án đang quản lý, số thủ tục đang thực hiện và các cảnh báo nguy cơ chậm trễ trên toàn hệ thống.
* **Bộ lọc phạm vi linh hoạt (Scope Tabs)**: Chuyển đổi mượt mà giữa các chế độ xem *Dự án đang thực hiện, Dự án đã hoàn thành (Archived), Công việc của tôi* và lọc nhanh theo từng địa bàn Khu công nghiệp.

### 2. Khởi tạo & Quản lý Hồ sơ Dự án
![Hộp thoại Khởi tạo Dự án Mới](guide-images/user-03-project-create-modal.png)
* **Quản lý thông số pháp nhân đa ngôn ngữ**: Thiết lập mã dự án duy nhất, tên dự án tam ngữ (Việt - Anh - Trung), thông tin Chủ đầu tư, địa điểm KCN, diện tích đất, diện tích sàn và tổng mức đầu tư.
* **Tự động áp dụng khung chuẩn 8 bước**: Hệ thống tự động sinh chuỗi 8 bước thủ tục luật định kèm ngày bắt đầu và deadline dự kiến ngay khi lưu khởi tạo.

![Thanh Công cụ Điều hành Chi tiết Dự án](guide-images/user-04-project-detail-header.png)
* **Header điều hành tập trung**: Hiển thị nổi bật tiến độ lũy kế, trạng thái pháp lý và các nút tác nghiệp nhanh: Chỉnh sửa thông tin, Tùy chỉnh lộ trình, Xuất báo cáo PDF/Excel và Lưu trữ dự án.

### 3. Biểu đồ Gantt Tiến độ & So sánh Baseline / Revision
![Theo dõi Biểu đồ Gantt và Lịch sử Phiên bản Baseline vs Revision](guide-images/user-06-plan-history-baseline-revision.png)
* **Trực quan hóa Đường găng (Critical Path)**: Đánh dấu dải màu cam/đỏ trên các bước thủ tục sống còn; mọi biến động trên đường găng đều tự động cảnh báo tác động đến ngày cấp GPXD và ngày khởi công.
* **So sánh Kế hoạch gốc vs Điều chỉnh**: Khóa mốc Baseline cam kết ban đầu, lưu vết các đợt điều chỉnh (Revisions R1, R2, R3...) kèm nguyên nhân phát sinh và đo lường trực quan độ lệch tiến độ tính bằng số ngày cụ thể.

### 4. Quản lý Kết quả Pháp lý & Nghiệm thu
![Quản lý Kết quả Văn bản Pháp lý Đầu ra](guide-images/user-07-procedure-results.png)
* **Số hóa thông số văn bản đầu ra**: Lưu trữ chuẩn hóa số hiệu quyết định, ngày ban hành, cơ quan cấp phép, người ký và thời hạn hiệu lực của văn bản.
* **Liên kết SharePoint / OneDrive tốc độ cao**: Tích hợp đường dẫn truy xuất trực tiếp các bộ bản vẽ kỹ thuật gốc dung lượng lớn chỉ với một cú nhấp chuột.

### 5. Quản lý Đầu việc & Check-in Tiến độ
![Danh sách Đầu việc Chi tiết và Chế độ Sửa lịch Hàng loạt](guide-images/user-08-work-items-list.png)
* **Bẻ nhỏ quy trình thành đầu việc tác nghiệp**: Mỗi thủ tục gồm danh mục công tác cụ thể, gắn kèm căn cứ điều khoản luật, cơ quan tiếp nhận và phân công nhân sự phụ trách rõ ràng.
* **Sửa lịch nhóm việc (**[Sửa lịch]**)**: Cho phép cập nhật hạn hoàn thành hàng loạt cho cả nhóm việc với bộ chọn ngày `dd/MM/yyyy` chuẩn xác.

![Drawer Trượt Tra cứu Chi tiết Đầu việc](guide-images/user-09-work-item-drawer.png)
* **Ngăn kéo Drawer tra cứu chuyên sâu**: Mở nhanh từ cạnh phải màn hình để xem mô tả quy trình, văn bản pháp quy viện dẫn, hướng dẫn nộp hồ sơ và biểu mẫu đính kèm.

![Hộp thoại Check-in Tiến độ và Tải lên Minh chứng Biên nhận](guide-images/user-10-work-item-checkin-modal.png)
* **Check-in kèm Minh chứng hiện trường**: Cập nhật tỷ lệ hoàn thành (0% ➔ 100%), ghi lại nhật ký làm việc với chuyên viên thụ lý và tải lên file scan Giấy tiếp nhận hồ sơ & hẹn trả kết quả để làm bằng chứng pháp lý minh bạch.

### 6. Tùy chỉnh Lộ trình Thủ tục Dự án
![Tùy chỉnh Lộ trình Thủ tục Đặc thù Dự án](guide-images/user-11-project-workflow-customization.png)
* **Linh hoạt thích ứng mọi kịch bản đầu tư**: Bật hoặc tắt các thủ tục không áp dụng cho từng loại hình công trình (*Xây mới hoàn toàn, Thuê nhà xưởng có sẵn, Cải tạo mở rộng, Dự án trong KCN đã có ĐTM chung*).
* **Tự động tái tính toán tiến độ**: Khi một bước được tắt, hệ thống ẩn khỏi Gantt và checklist, đồng thời tự động cập nhật lại tỷ lệ % hoàn thành chính xác.

### 7. Phân hệ Cây Quy trình Đầu tư 4 Cấp
![Cây Quy trình Đầu tư 4 Cấp Chuẩn hóa](guide-images/user-13-investment-roadmap-tree.png)
* **Cẩm nang số phân tầng khoa học**: Cấp 1 (Giai đoạn) ➔ Cấp 2 (Thủ tục chính) ➔ Cấp 3 (Thủ tục thành phần) ➔ Cấp 4 (Đầu việc & Biểu mẫu).
* **Thông tin pháp lý toàn diện**: Mỗi nút quy trình cung cấp đầy đủ thẩm quyền thụ lý (BQL KCN / Sở Xây dựng / UBND Tỉnh), thời hạn luật định và căn cứ quy phạm pháp luật mới nhất.

### 8. Tra cứu Sơ đồ Pháp lý: Flowchart & Mindmap Tương tác
![Sơ đồ Flowchart Dòng chảy Phê duyệt Hồ sơ Pháp lý](guide-images/user-14-flowchart-interactive.png)
* **Flowchart Dòng chảy Phê duyệt**: Thể hiện trực quan luồng xử lý hồ sơ qua các cơ quan nhà nước, làm rõ các nhánh rẽ điều kiện và thẩm quyền phê duyệt.

![Sơ đồ Mindmap Quan hệ Pháp lý Đa chiều](guide-images/user-15-mindmap-interactive.png)
* **Mindmap Tư duy Đa chiều**: Kết nối mắt xích xuyên suốt giữa Luật Đầu tư 2020, Luật Xây dựng 2020, Luật Đất đai 2024, Luật PCCC và Luật Bảo vệ Môi trường 2020; hỗ trợ phóng to toàn màn hình (`F`) khi thuyết trình cho khách hàng.

### 9. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX
![Thư viện Văn bản Quy phạm Pháp luật Việt Nam](guide-images/user-16-legal-library.png)
* **Kho văn bản pháp quy cập nhật liên tục**: Chuẩn hóa toàn bộ hệ thống Luật, Nghị định, Thông tư và Quy chuẩn kỹ thuật (QCVN) về đầu tư xây dựng công nghiệp.

![Trình đọc Biểu mẫu DOCX Trực tuyến Không cần Word](guide-images/user-17-docx-viewer-modal.png)
* **Xem trước file Word (DOCX) trực tuyến**: Đọc và kiểm tra nội dung, cấu trúc các biểu mẫu hành chính trực tiếp trên trình duyệt mà không cần cài đặt Microsoft Word, kèm nút tải file gốc chuẩn xác.

### 10. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN
![Danh bạ Cơ quan Ban ngành và Đơn vị Chuyên ngành](guide-images/user-18-internal-partners.png)
* **Danh bạ Đầu mối Tập trung**: Lưu trữ thông tin liên hệ của Ban Quản lý các KCN, Sở Xây dựng, Cảnh sát PCCC, đơn vị tư vấn thiết kế và các công ty phát triển hạ tầng.

![Danh mục Khu Công nghiệp và Cụm Công nghiệp Toàn quốc](guide-images/user-19-internal-industrial-zones.png)
* **Dữ liệu Quy hoạch KCN Toàn quốc**: Tra cứu nhanh vị trí địa lý, quy mô diện tích, ngành nghề tiếp nhận, hạ tầng cấp điện/nước/xả thải và bản đồ quy hoạch 1/2000 tại 63 tỉnh thành.

### 11. Trợ lý AI Copilot & Trải nghiệm Di động (Mobile)
![Trợ lý AI Pháp lý DLegal Copilot và Tác nghiệp Hiện trường](guide-images/user-20-ai-assistant-chatbot.png)
* **AI Copilot Pháp lý 24/7**: Hỏi đáp tức thì các vướng mắc pháp luật xây dựng, tra cứu quy chuẩn kỹ thuật và định hướng giải pháp tháo gỡ điểm nghẽn dự án.
* **Giao diện Di động Tối ưu (Mobile Touch-first)**: Cho phép kỹ sư kiểm tra deadline, check-in tiến độ và chụp ảnh biên nhận trực tiếp từ điện thoại thông minh ngoài công trường.

---

# PHẦN II: TỔNG QUAN CHỨC NĂNG QUẢN TRỊ (ADMIN GUIDE)

### 1. Cổng Đăng nhập & Xác thực An toàn
![Màn hình Đăng nhập An toàn Hệ thống DLegal](guide-images/admin-01-login-entry.png)
* **Bảo mật đa tầng**: Hỗ trợ đăng nhập bằng Email/Password hoặc Google Workspace SSO, tích hợp cơ chế bảo vệ phiên làm việc và mã hóa dữ liệu người dùng.

### 2. Quản lý Người dùng & Nhân sự
![Quản trị Danh sách Người dùng và Thành viên Dự án](guide-images/admin-02-users-overview.png)
* **Quản trị tài khoản tập trung**: Danh sách kỹ sư và quản lý dự án, hiển thị vai trò phân quyền (*Admin, Moderator, Editor, Viewer*), trạng thái hoạt động và phòng ban công tác.

![Hộp thoại Khởi tạo Người dùng Mới](guide-images/admin-03-user-create-modal.png)
* **Phân quyền khi cấp tài khoản**: Cấp phát tài khoản mới, thiết lập chức danh, phòng ban chuyên trách và phân bổ quyền hạn tương ứng ngay từ lần đầu đăng nhập.

### 3. Cấu hình Quyền & Chính sách Vai trò
![Cấu hình Chi tiết Ma trận Quyền Hạn Vai trò](guide-images/admin-05-role-policies.png)
* **Ma trận phân quyền chi tiết (RBAC)**: Tùy biến quyền hạn theo từng phân hệ chức năng: Quản lý dự án, Điều hành tiến độ & đầu việc, Quản trị thư viện pháp luật và Dữ liệu nội bộ.

### 4. Chuẩn hóa Khung Mẫu Tiến độ Dự án
![Cấu hình Thời lượng và Ràng buộc Khung Mẫu Tiến độ Chuẩn](guide-images/admin-06-schedule-template-config.png)
* **Chuẩn hóa thời lượng định mức**: Thiết lập số ngày làm việc luật định và mối quan hệ phụ thuộc (FS/SS) cho toàn bộ 8 bước thủ tục, áp dụng nhất quán cho mọi dự án của doanh nghiệp.

### 5. Chuẩn hóa Mẫu Lộ trình & Đầu việc
![Danh mục Mẫu Lộ trình và Đầu việc Chuẩn hóa](guide-images/admin-08-roadmap-template-catalog.png)
* **Thư viện đầu việc chuẩn**: Định nghĩa trước danh mục công việc thành phần, căn cứ pháp lý viện dẫn và biểu mẫu đính kèm để các dự án mới tự động kế thừa.

### 6. Giám sát Hoạt động & Cảnh báo Quản trị
![Bảng Giám sát Nhật ký Hoạt động và Cảnh báo Quản trị](guide-images/admin-09-governance-alerts.png)
* **Nhật ký Vận hành Hệ thống (Audit Trail)**: Ghi nhận thời gian thực mọi thao tác tạo, sửa, xóa hoặc check-in; tự động phát cảnh báo khi xuất hiện bất thường về tiến độ hoặc quyền truy cập.
