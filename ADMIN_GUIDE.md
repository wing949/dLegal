# CẨM NANG HƯỚNG DẪN QUẢN TRỊ VIÊN (ADMIN GUIDE)
> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng DLegal**  
> *Tài liệu hướng dẫn trực quan dành riêng cho Quản trị viên (Admin) và Chủ sở hữu (Owner)*

---

## 🌟 LỜI MỞ ĐẦU & BỐI CẢNH PHÁT TRIỂN

Hệ thống **DLegal** được **Tác giả** phát triển xuất phát từ thực tiễn điều hành và nhu cầu cấp thiết trong việc **chuẩn hóa, số hóa và kiểm soát toàn diện tiến độ pháp lý cho các dự án xây dựng công nghiệp và dự án có vốn đầu tư nước ngoài (FDI) tại Việt Nam**.

Ban đầu, hệ thống chỉ xuất phát từ một sơ đồ tư duy (Mindmap) sơ khai do Tác giả tự xây dựng chủ yếu phục vụ nhu cầu cá nhân. Càng về sau, khi hệ thống pháp lý liên tục thay đổi và nhận thấy nhu cầu tìm hiểu của mọi người ngày càng nhiều, Tác giả đã chủ động phát triển mở rộng hệ thống. Trải qua quá trình hoàn thiện với nhiều góp ý quý báu từ các đồng nghiệp, DLegal đã từng bước được định hình thành một **nền tảng quản lý tiến độ và tri thức pháp lý số hóa toàn diện** như bây giờ.

---

### 1. Bối cảnh Thực tế & Đặc thù Dự án Công nghiệp, FDI

* **Áp lực tiến độ cam kết khắt khe**: Kế hoạch cấp phép xây dựng và bàn giao nhà máy gắn liền chặt chẽ với tiến độ lắp đặt máy móc, nhân sự và cam kết giao hàng quốc tế của Chủ đầu tư.
* **Ma trận thủ tục liên hoàn & phức tạp**: Dự án phải trải qua chuỗi thủ tục chặt chẽ từ Chấp thuận chủ trương đầu tư, Quy hoạch 1/500, Thẩm định thiết kế, ĐTM/Giấy phép môi trường, Thẩm duyệt PCCC, Giấy phép xây dựng đến Nghiệm thu công trình. Mỗi mắt xích là điều kiện tiên quyết của mắt xích tiếp theo.
* **Bất cập từ phương thức quản lý phân mảnh**: Việc theo dõi qua bảng tính rời rạc, nhóm chat hay báo cáo giấy tờ truyền thống thường làm thất lạc tài liệu, thiếu cơ chế cảnh báo sớm hạn chót, đồng thời tạo rào cản phối hợp ngôn ngữ giữa Chủ đầu tư nước ngoài, Tổng thầu D&B và các đơn vị tư vấn.

---

### 2. Tầm nhìn & Sứ mệnh Cốt lõi của DLegal

1. **Chuẩn hóa Lộ trình Pháp lý 8 Bước Thực chiến**: Số hóa toàn bộ quy trình đầu tư xây dựng công nghiệp thành khung tiến độ chuẩn mực, định lượng rõ ràng thành phần hồ sơ, cơ quan thụ lý và thời gian xử lý theo luật định.
2. **Kiểm soát Tiến độ Thời gian thực**: Theo dõi trực quan qua biểu đồ Gantt tiến độ, tính toán tự động tiến độ dự phóng, so sánh trực tiếp Kế hoạch gốc (Baseline) và các lần điều chỉnh (Revision) để nhận diện sớm rủi ro.
3. **Nguồn Dữ liệu Tập trung & Đa ngôn ngữ**: Quy tụ toàn bộ dữ liệu dự án, phân công đầu việc, biên bản nghiệm thu và liên kết lưu trữ SharePoint trên một nền tảng, hỗ trợ 3 ngôn ngữ (Việt - Anh - Trung) và xuất báo cáo chuyên nghiệp.
4. **Tích hợp Cơ sở Dữ liệu KCN & Thư viện Biểu mẫu**: Tích hợp sẵn cơ sở dữ liệu quy hoạch các KCN/CCN toàn quốc kèm bản đồ 1/2000 và thư viện biểu mẫu DOCX chuẩn mực đọc trực tiếp trên trình duyệt.

---

## MỤC LỤC QUẢN TRỊ

- [🌟 LỜI MỞ ĐẦU & BỐI CẢNH PHÁT TRIỂN](#-lời-mở-đầu--bối-cảnh-phát-triển)
  - [1. Bối cảnh Thực tế & Đặc thù Dự án Công nghiệp, FDI](#1-bối-cảnh-thực-tế--đặc-thù-dự-án-công-nghiệp-fdi)
  - [2. Tầm nhìn & Sứ mệnh Cốt lõi của DLegal](#2-tầm-nhìn--sứ-mệnh-cốt-lõi-của-dlegal)
- [HƯỚNG DẪN QUẢN TRỊ HỆ THỐNG](#hướng-dẫn-quản-trị-hệ-thống)
  - [1. Đăng nhập và Truy cập Phân hệ Quản trị](#1-đăng-nhập-và-truy-cập-phân-hệ-quản-trị)
  - [2. Quản lý Người dùng & Thành viên Hệ thống](#2-quản-lý-người-dùng--thành-viên-hệ-thống)
  - [3. Chỉnh sửa Thông tin, Phân vai trò & Cập nhật Avatar](#3-chỉnh-sửa-thông-tin-phân-vai-trò--cập-nhật-avatar)
  - [4. Quản lý Chính sách Quyền Vai trò](#4-quản-lý-chính-sách-quyền-vai-trò)
  - [5. Quản lý Mẫu Tiến độ Chuẩn](#5-quản-lý-mẫu-tiến-độ-chuẩn)
  - [6. Quản lý Mẫu Lộ trình & Danh mục Đầu việc Chuẩn](#6-quản-lý-mẫu-lộ-trình--danh-mục-đầu-việc-chuẩn)
  - [7. Cấu hình Vận hành & Quản trị Nâng cao](#7-cấu-hình-vận-hành--quản-trị-nâng-cao)

---

# HƯỚNG DẪN QUẢN TRỊ HỆ THỐNG

Phân hệ Quản trị dành cho các tài khoản có vai trò **Chủ sở hữu (Owner)** hoặc **Quản trị viên (Admin)** để vận hành người dùng, phân quyền bảo mật, chuẩn hóa khung mẫu tiến độ - lộ trình và kiểm soát toàn bộ chính sách vận hành của doanh nghiệp.

---

### 1. Đăng nhập và Truy cập Phân hệ Quản trị

![Đăng nhập Hệ thống DLegal](docs/guide-images/admin-01-login-entry.png)

* **Bước 1**: Mở trình duyệt và truy cập địa chỉ ứng dụng: `https://legal.dacvn.top`.
* **Bước 2**: Nhập **Email công ty** và **Mật khẩu**, sau đó nhấn nút **Đăng nhập**.
* **Bước 3**: Nhấp vào **Avatar tài khoản** ở góc trên cùng bên phải Header và chọn mục **Quản trị hệ thống**.

---

### 2. Quản lý Người dùng & Thành viên Hệ thống

![Quản lý Người dùng DLegal](docs/guide-images/admin-02-users-overview.png)

* **Bước 1 — Xem danh sách**: Chọn tab **Người dùng** trên menu bên trái để xem toàn bộ danh sách thành viên.
* **Bước 2 — Tìm kiếm & Lọc**: Tìm kiếm theo tên/email, lọc nhanh theo Vai trò hoặc Trạng thái hoạt động.
* **Bước 3 — Thêm thành viên mới**: Nhấn nút **`+ Thêm người dùng`** ở góc phải thanh công cụ.

![Modal Tạo Người dùng Mới](docs/guide-images/admin-03-user-create-modal.png)

* **Bước 4 — Điền thông tin nhân sự**:
  * Nhập Họ tên, Email công ty, Phòng ban và Mật khẩu khởi tạo.
  * Chọn **Vai trò**: *Owner (Chủ sở hữu), Admin (Quản trị viên), Moderator (Điều phối viên), Editor (Biên tập viên), Viewer (Người xem)*.
* **Bước 5 — Lưu thành viên & Xác thực bảo mật**: Nhấn nút **Tạo người dùng**. Trường hợp phiên làm việc yêu cầu kiểm tra danh tính bảo mật, hệ thống sẽ mở hộp thoại xác thực lại tài khoản Quản trị viên trước khi hoàn tất.

---

### 3. Chỉnh sửa Thông tin, Phân vai trò & Cập nhật Avatar

![Modal Chỉnh sửa và Cập nhật Avatar](docs/guide-images/admin-04-user-avatar-edit.png)

* **Bước 1**: Bấm vào nút **Sửa** (hoặc ảnh đại diện) của bất kỳ người dùng nào trên bảng danh sách.
* **Bước 2 — Cập nhật Avatar**: Nhấn **Chọn ảnh** để tải lên ảnh chân dung nhân sự, hoặc nhấn **Bỏ ảnh** để dùng avatar chữ cái mặc định.
* **Bước 3 — Cập nhật vai trò & phòng ban**: Điều chỉnh lại vai trò hoặc tên phòng ban theo nhu cầu công tác.
* **Bước 4 — Khóa / Mở khóa & Đặt lại mật khẩu**: Dễ dàng vô hiệu hóa quyền truy cập khi nhân sự chuyển công tác hoặc cấp lại mật khẩu mới.
* **Bước 5 — Lưu thay đổi**: Nhấn nút **Lưu thay đổi** để áp dụng.

---

### 4. Quản lý Chính sách Quyền Vai trò

![Quản lý Chính sách Quyền Vai trò](docs/guide-images/admin-05-role-policies.png)

* **Bước 1**: Nhấp chọn tab **Quyền vai trò** trên menu bên trái.
* **Bước 2**: Chọn vai trò cần cấu hình (*Admin, Moderator, Editor, Viewer*).
* **Bước 3 — Bật / Tắt quyền hạn theo nhóm chức năng**:
  * **Nhóm Quản lý Dự án**: Quyền tạo mới, chỉnh sửa thông tin, xóa dự án và xem lịch sử điều chỉnh.
  * **Nhóm Tiến độ & Đầu việc**: Quyền lập kế hoạch tiến độ, phân công nhân sự, check-in cập nhật và duyệt hoàn thành.
  * **Nhóm Thư viện & Dữ liệu nội bộ**: Quyền đăng tải tài liệu pháp luật, quản lý danh bạ đối tác và danh mục KCN/CCN.
* **Bước 4 — Lưu chính sách**: Nhập tóm tắt lý do thay đổi và nhấn **Lưu chính sách**.

---

### 5. Quản lý Mẫu Tiến độ Chuẩn

Mẫu tiến độ là khung chuẩn hóa thời lượng và mối quan hệ phụ thuộc công việc theo quy định pháp luật hiện hành, tự động áp dụng khi khởi tạo bất kỳ dự án mới nào.

![Quản lý Mẫu Tiến độ Chuẩn](docs/guide-images/admin-06-schedule-template-config.png)

* **Bước 1**: Chọn tab **Mẫu tiến độ** trên menu bên trái.
* **Bước 2 — Cấu hình từng bước thủ tục**:
  * **8 Bước thủ tục chuẩn**: Cố định theo khung luật định từ Bước 1 đến Bước 8.
  * **Thời lượng**: Nhập số ngày làm việc chuẩn định mức cho từng thủ tục.
  * **Mối liên kết phụ thuộc**: Thiết lập thứ tự thực hiện (làm nối tiếp hoặc làm song song giữa các bước).
* **Bước 3 — Thêm bước mở rộng**: Nhấn **`+ Thêm bước`** nếu muốn bổ sung thủ tục đặc thù doanh nghiệp.
* **Bước 4 — Kiểm tra Gantt mẫu & Lưu**: Quan sát biểu đồ Gantt xem trước ở khung bên phải, nhập tên phiên bản và nhấn **Lưu mẫu**.

---

### 6. Quản lý Mẫu Lộ trình & Danh mục Đầu việc Chuẩn

Quản lý danh mục các đầu việc chi tiết bên trong từng bước thủ tục pháp lý.

![Quản lý Mẫu Lộ trình](docs/guide-images/admin-08-roadmap-template-catalog.png)

* **Bước 1**: Trong phân hệ Mẫu tiến độ, chọn tab con **Mẫu lộ trình**.
* **Bước 2**: Chọn bước thủ tục cần chỉnh sửa danh mục đầu việc (từ Bước 1 đến Bước 8).
* **Bước 3**: Nhấn **`+ Thêm đầu việc`** để bổ sung công việc chuẩn, nhập tên đầu việc, căn cứ pháp lý và tệp biểu mẫu tham chiếu.
* **Bước 4**: Nhấn **Lưu lộ trình** để lưu phiên bản mới.

---

### 7. Cấu hình Vận hành & Quản trị Nâng cao

Cung cấp các công cụ kiểm soát chính sách vận hành chung toàn hệ thống:

![Cấu hình Vận hành và Quản trị Nâng cao](docs/guide-images/admin-09-governance-alerts.png)

* **Cảnh báo Thời hạn**: Cấu hình các mốc tự động gửi thông báo nhắc việc trước hạn (14 ngày, 7 ngày, 3 ngày) và cảnh báo quá hạn.
* **Phân quyền Dự án riêng biệt**: Cấp quyền biên tập riêng cho từng nhân sự trên từng dự án cụ thể mà không mở quyền toàn workspace.
* **Nhật ký Hệ thống (Audit Logs)**: Tra cứu lịch sử can thiệp hệ thống của người dùng theo thời gian thực.
* **Phân tích Điểm nghẽn**: Tự động thống kê các thủ tục thường xuyên bị trễ hạn trên toàn bộ dự án để kịp thời tối ưu quy trình.

---

## TỔNG KẾT & THÔNG TIN HỖ TRỢ

Hệ thống **DLegal** được xây dựng nhằm mục tiêu chuẩn hóa, minh bạch và nâng cao tối đa hiệu quả quản lý pháp lý dự án đầu tư xây dựng.

* **Trang chủ Ứng dụng**: [https://legal.dacvn.top](https://legal.dacvn.top)
* **Kênh hỗ trợ kỹ thuật nội bộ**: Ban Công nghệ Thông tin & Ban Pháp lý Dự án DAC / DINCO.
