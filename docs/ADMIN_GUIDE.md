# CẨM NANG TỔNG QUAN TÍNH NĂNG DÀNH CHO QUẢN TRỊ VIÊN (ADMIN GUIDE)
> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng DLegal**  
> *Tài liệu giới thiệu tổng quan các chức năng quản trị, phân quyền và chuẩn hóa vận hành*

---

## 🌟 LỜI MỞ ĐẦU

Hệ thống **DLegal** là giải pháp chuyển đổi số trong quản lý tiến độ và số hóa tri thức pháp lý đầu tư xây dựng, được phát triển phục vụ trực tiếp công tác điều hành các dự án công nghiệp có vốn đầu tư trực tiếp nước ngoài (FDI) tại Việt Nam. Nền tảng hợp nhất quản lý đường găng tiến độ, kiểm soát hồ sơ pháp lý, các văn bản pháp lý, dữ liệu nội bộ vào một không gian làm việc số thống nhất.

Phân hệ **Quản trị hệ thống** cung cấp cho **Chủ sở hữu (Owner)** và **Quản trị viên (Admin)** các công cụ tập trung để quản lý nhân sự, phân quyền bảo mật, chuẩn hóa khung mẫu tiến độ và kiểm soát toàn bộ chính sách vận hành của doanh nghiệp.

---

## MỤC LỤC QUẢN TRỊ

- [1. Quản lý Người dùng & Phân công Nhân sự](#1-quản-lý-người-dùng--phân-công-nhân-sự)
- [2. Cấu hình Quyền & Chính sách Vai trò](#2-cấu-hình-quyền--chính-sách-vai-trò)
- [3. Chuẩn hóa Khung Mẫu Tiến độ Dự án](#3-chuẩn-hóa-khung-mẫu-tiến-độ-dự-án)
- [4. Chuẩn hóa Mẫu Lộ trình & Danh mục Đầu việc](#4-chuẩn-hóa-mẫu-lộ-trình--danh-mục-đầu-việc)
- [5. Giám sát Hoạt động & Cảnh báo Quản trị](#5-giám-sát-hoạt-động--cảnh-báo-quản-trị)

---

## TỔNG QUAN CÁC CHỨC NĂNG QUẢN TRỊ

### 1. Quản lý Người dùng & Phân công Nhân sự

![Quản lý Người dùng DLegal](guide-images/admin-02-users-overview.png)

* **Tổng quan nhân sự**: Quản lý tập trung toàn bộ danh sách kỹ sư, quản lý dự án và nhân viên tham gia hệ thống.
* **Cấp tài khoản & Phân vai trò**: Khởi tạo tài khoản theo email công ty, gắn vai trò phù hợp (*Admin, Moderator, Editor, Viewer*) và phòng ban công tác.
* **Cập nhật hồ sơ & Avatar**: Hỗ trợ tải lên ảnh đại diện nhân sự, đổi mật khẩu và khóa/mở khóa tài khoản linh hoạt khi có biến động nhân sự.

---

### 2. Cấu hình Quyền & Chính sách Vai trò

![Quản lý Chính sách Quyền Vai trò](guide-images/admin-05-role-policies.png)

* **Phân quyền đa tầng**: Kiểm soát chi tiết quyền hạn theo từng vai trò nghiệp vụ, đảm bảo an toàn thông tin dự án.
* **Các nhóm quyền chính**:
  * *Quản lý Dự án*: Quyền tạo mới, chỉnh sửa thông tin, xóa và xem lịch sử điều chỉnh dự án.
  * *Tiến độ & Đầu việc*: Quyền lập kế hoạch, phân công nhân sự, check-in cập nhật và phê duyệt hoàn thành.
  * *Thư viện & Dữ liệu*: Quyền tải lên văn bản luật, quản lý danh bạ đối tác và danh mục KCN/CCN.

---

### 3. Chuẩn hóa Khung Mẫu Tiến độ Dự án

![Quản lý Mẫu Tiến độ Chuẩn](guide-images/admin-06-schedule-template-config.png)

* **Khung tiến độ 8 bước định mức**: Thiết lập thời lượng chuẩn cho chuỗi 8 thủ tục pháp lý cốt lõi từ Chấp thuận chủ trương đến GPXD và Nghiệm thu.
* **Ràng buộc logic tự động**: Định nghĩa mối quan hệ phụ thuộc công việc (làm nối tiếp FS hoặc làm song song SS) để hệ thống tự động tính toán tiến độ dự phóng khi khởi tạo dự án mới.
* **Mô phỏng trực quan**: Xem trước biểu đồ Gantt của mẫu tiến độ trước khi lưu và áp dụng cho toàn công ty.

---

### 4. Chuẩn hóa Mẫu Lộ trình & Danh mục Đầu việc

![Quản lý Mẫu Lộ trình](guide-images/admin-08-roadmap-template-catalog.png)

* **Số hóa danh mục đầu việc**: Xây dựng bộ đầu việc chuẩn mực chi tiết bên trong từng bước thủ tục pháp lý.
* **Gắn căn cứ pháp lý & Biểu mẫu mẫu**: Tích hợp sẵn điều khoản luật viện dẫn và tài liệu biểu mẫu tham chiếu cho từng đầu việc, giúp kỹ sư công trường thực hiện chuẩn xác ngay từ đầu.

---

### 5. Giám sát Hoạt động & Cảnh báo Quản trị

![Cảnh báo và Vận hành Hệ thống](guide-images/admin-09-governance-alerts.png)

* **Nhật ký thao tác (Audit Log)**: Theo dõi toàn bộ lịch sử chỉnh sửa dự án, cập nhật tiến độ và phê duyệt của các thành viên.
* **Cảnh báo vận hành**: Hệ thống tự động phát hiện và cảnh báo các xung đột dữ liệu hoặc quyền truy cập bất thường, đảm bảo hệ thống vận hành liên tục và ổn định.
