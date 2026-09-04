# CẨM NANG TỔNG QUAN HỆ THỐNG DLEGAL
> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng**  
> *Tài liệu giới thiệu tổng quan toàn bộ chức năng dành cho Quản trị viên (Admin) và Người dùng (User)*

---

## 🌟 LỜI MỞ ĐẦU

Hệ thống **DLegal** là giải pháp chuyển đổi số trong quản lý tiến độ và số hóa tri thức pháp lý đầu tư xây dựng, được phát triển phục vụ trực tiếp công tác điều hành các dự án công nghiệp có vốn đầu tư trực tiếp nước ngoài (FDI) tại Việt Nam. Nền tảng hợp nhất quản lý đường găng tiến độ, kiểm soát hồ sơ pháp lý, các văn bản pháp lý, dữ liệu nội bộ vào một không gian làm việc số thống nhất.

Tài liệu này cung cấp cái nhìn tổng quan súc tích về toàn bộ các phân hệ chức năng trên hệ thống DLegal.

---

## MỤC LỤC TỔNG QUAN

- [PHẦN I: TỔNG QUAN CHỨC NĂNG NGƯỜI DÙNG (USER GUIDE)](#phần-i-tổng-quan-chức-năng-người-dùng-user-guide)
  - [1. Bảng điều khiển Tổng quan (Dashboard)](#1-bảng-điều-khiển-tổng-quan-dashboard)
  - [2. Khởi tạo & Quản lý Hồ sơ Dự án](#2-khởi-tạo--quản-lý-hồ-sơ-dự-án)
  - [3. Biểu đồ Gantt Tiến độ & So sánh Baseline / Revision](#3-biểu-đồ-gantt-tiến-độ--so-sánh-baseline--revision)
  - [4. Quản lý Kết quả Pháp lý & Nghiệm thu](#4-quản-lý-kết-quả-pháp-lý--nghiệm-thu)
  - [5. Quản lý Đầu việc & Check-in Tiến độ](#5-quản-lý-đầu-việc--check-in-tiến-độ)
  - [6. Tùy chỉnh Lộ trình Thủ tục Dự án](#6-tùy-chỉnh-lộ-trình-thủ-tục-dự-án)
  - [7. Xuất Báo cáo Tiến độ Đa ngôn ngữ (Việt - Anh - Trung)](#7-xuất-báo-cáo-tiến-độ-đa-ngôn-ngữ-việt---anh---trung)
  - [8. Tra cứu Sơ đồ Pháp lý: Quy trình, Flowchart & Mindmap](#8-tra-cứu-sơ-đồ-pháp-lý-quy-trình-flowchart--mindmap)
  - [9. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX](#9-thư-viện-văn-bản-pháp-luật--trình-đọc-biểu-mẫu-docx)
  - [10. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN](#10-dữ-liệu-nội-bộ-danh-bạ-đối-tác--danh-mục-kcnccn)
  - [11. Trải nghiệm Tối ưu trên Thiết bị Di động (Mobile)](#11-trải-nghiệm-tối-ưu-trên-thiết-bị-di-động-mobile)
- [PHẦN II: TỔNG QUAN CHỨC NĂNG QUẢN TRỊ (ADMIN GUIDE)](#phần-ii-tổng-quan-chức-năng-quản-trị-admin-guide)
  - [1. Quản lý Người dùng & Nhân sự](#1-quản-lý-người-dùng--nhân-sự)
  - [2. Cấu hình Quyền & Chính sách Vai trò](#2-cấu-hình-quyền--chính-sách-vai-trò)
  - [3. Chuẩn hóa Khung Mẫu Tiến độ Dự án](#3-chuẩn-hóa-khung-mẫu-tiến-độ-dự-án)
  - [4. Chuẩn hóa Mẫu Lộ trình & Đầu việc](#4-chuẩn-hóa-mẫu-lộ-trình--đầu-việc)
  - [5. Giám sát Hoạt động & Cảnh báo Quản trị](#5-giám-sát-hoạt-động--cảnh-báo-quản-trị)

---

# PHẦN I: TỔNG QUAN CHỨC NĂNG NGƯỜI DÙNG (USER GUIDE)

### 1. Bảng điều khiển Tổng quan (Dashboard)
![Bảng điều khiển Tổng quan DLegal](guide-images/user-01-dashboard-overview.png)
* Nắm bắt tức thì tổng số dự án, số thủ tục đang thực hiện và các cảnh báo nguy cơ chậm trễ.
* Bộ lọc phạm vi linh hoạt theo trạng thái (*Tất cả, Đang chuẩn bị, Đang thi công, Đã hoàn thành*) và theo địa bàn KCN.

### 2. Khởi tạo & Quản lý Hồ sơ Dự án
![Modal Khởi tạo Dự án Mới](guide-images/user-03-project-create-modal.png)
* Quản lý toàn diện thông tin pháp nhân dự án: Mã dự án, Tên dự án (Việt - Anh - Trung), Chủ đầu tư, Địa điểm KCN, Diện tích đất, Diện tích sàn và Tổng mức đầu tư.
* Tự động kế thừa khung tiến độ 8 bước chuẩn theo luật định ngay khi khởi tạo.

### 3. Biểu đồ Gantt Tiến độ & So sánh Baseline / Revision
![Theo dõi Gantt và Lịch sử Phiên bản](guide-images/user-06-plan-history-baseline-revision.png)
* Trực quan hóa đường găng (Critical Path) trên biểu đồ Gantt tương tác.
* Lưu vết Kế hoạch gốc (Baseline) và các lần điều chỉnh (Revision), so sánh trực quan độ lệch tiến độ và nguyên nhân phát sinh.

### 4. Quản lý Kết quả Pháp lý & Nghiệm thu
![Quản lý Kết quả Pháp lý](guide-images/user-07-procedure-results.png)
* Số hóa thông tin văn bản đầu ra: Số hiệu, ngày cấp, cơ quan ban hành và hiệu lực của các giấy phép quan trọng.
* Tích hợp đường dẫn tải hồ sơ gốc (PDF/SharePoint), tra cứu tức thì không lo thất lạc.

### 5. Quản lý Đầu việc & Check-in Tiến độ
![Quản lý Đầu việc và Drawer Chi tiết](guide-images/user-09-work-item-drawer.png)
* Danh mục đầu việc chi tiết bên trong từng thủ tục kèm căn cứ pháp lý và biểu mẫu chuẩn.
* Drawer chi tiết để phân công kỹ sư phụ trách, cập nhật tiến độ (%), ghi chú nhật ký và tải lên tài liệu minh chứng.

### 6. Tùy chỉnh Lộ trình Thủ tục Dự án
![Tùy chỉnh Lộ trình Thủ tục](guide-images/user-11-project-workflow-customization.png)
* Linh hoạt bật/tắt hoặc điều chỉnh các bước thủ tục cho phù hợp với từng loại hình dự án (*Xây mới, Mở rộng, Cải tạo, Thuê xưởng*).

### 7. Xuất Báo cáo Tiến độ Đa ngôn ngữ (Việt - Anh - Trung)
![Xuất Báo cáo Tiến độ](guide-images/user-13-investment-roadmap-tree.png)
* Xuất toàn bộ tiến độ dự án và biểu đồ Gantt thành file PDF/Excel chuẩn mực chỉ với 1 cú nhấp chuột.
* Hỗ trợ 3 ngôn ngữ (Việt - Anh - Trung), sẵn sàng phục vụ báo cáo cho Chủ đầu tư quốc tế.

### 8. Tra cứu Sơ đồ Pháp lý: Quy trình, Flowchart & Mindmap
![Sơ đồ Flowchart và Mindmap Pháp lý](guide-images/user-14-flowchart-interactive.png)
* Sơ đồ Quy trình Đầu tư tương tác, sơ đồ Flowchart chuẩn poster in ấn chất lượng cao và cây sơ đồ tư duy Mindmap sinh động.

### 9. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX
![Thư viện Pháp luật và Đọc Biểu mẫu](guide-images/user-17-docx-viewer-modal.png)
* Tra cứu nhanh các văn bản luật mới nhất và xem trước biểu mẫu Word (DOCX) trực tuyến không cần cài đặt Office.

### 10. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN
![Danh mục Khu Công nghiệp Toàn quốc](guide-images/user-19-internal-industrial-zones.png)
* Quản lý danh bạ cơ quan ban ngành, đơn vị tư vấn và dữ liệu quy hoạch kèm bản đồ 1/2000 các KCN toàn quốc.

### 11. Trải nghiệm Tối ưu trên Thiết bị Di động (Mobile)
* Giao diện Responsive mượt mà trên điện thoại và máy tính bảng, phục vụ tra cứu và check-in ngay tại công trường.

---

# PHẦN II: TỔNG QUAN CHỨC NĂNG QUẢN TRỊ (ADMIN GUIDE)

### 1. Quản lý Người dùng & Nhân sự
![Quản lý Người dùng DLegal](guide-images/admin-02-users-overview.png)
* Quản lý danh sách thành viên, cấp tài khoản, phân vai trò (*Admin, Moderator, Editor, Viewer*), cập nhật avatar và phòng ban.

### 2. Cấu hình Quyền & Chính sách Vai trò
![Quản lý Chính sách Quyền Vai trò](guide-images/admin-05-role-policies.png)
* Phân quyền đa tầng chi tiết theo nhóm chức năng: Quản lý dự án, Điều hành tiến độ & đầu việc, Quản trị dữ liệu & thư viện.

### 3. Chuẩn hóa Khung Mẫu Tiến độ Dự án
![Quản lý Mẫu Tiến độ Chuẩn](guide-images/admin-06-schedule-template-config.png)
* Thiết lập thời lượng định mức và mối quan hệ phụ thuộc (FS/SS) cho chuỗi 8 bước thủ tục chuẩn áp dụng cho toàn công ty.

### 4. Chuẩn hóa Mẫu Lộ trình & Đầu việc
![Quản lý Mẫu Lộ trình](guide-images/admin-08-roadmap-template-catalog.png)
* Xây dựng danh mục đầu việc chi tiết, gắn kèm điều khoản luật và tài liệu mẫu tham chiếu chuẩn mực.

### 5. Giám sát Hoạt động & Cảnh báo Quản trị
![Cảnh báo và Vận hành Hệ thống](guide-images/admin-09-governance-alerts.png)
* Theo dõi nhật ký thao tác (Audit Log) và nhận diện các cảnh báo bất thường trong quá trình vận hành hệ thống.
