# CẨM NANG HƯỚNG DẪN SỬ DỤNG VÀ ĐIỀU HÀNH HỆ THỐNG DLEGAL
> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng**  
> *Tài liệu hướng dẫn trực quan dành cho Quản trị viên (Admin) và Người dùng phổ thông (User)*

---

## 🌟 LỜI MỞ ĐẦU & BỐI CẢNH PHÁT TRIỂN

Hệ thống **DLegal** được **Tác giả** phát triển xuất phát từ thực tiễn điều hành và nhu cầu cấp thiết trong việc **chuẩn hóa, số hóa và kiểm soát toàn diện tiến độ pháp lý cho các dự án xây dựng công nghiệp và dự án có vốn đầu tư nước ngoài (FDI) tại Việt Nam**.

Ban đầu, hệ thống chỉ xuất phát từ một sơ đồ tư duy (Mindmap) sơ khai do Tác giả tự xây dựng chủ yếu phục vụ nhu cầu cá nhân. Càng về sau, khi hệ thống pháp lý liên tục thay đổi và nhận thấy nhu cầu tìm hiểu của mọi người ngày càng nhiều, Tác giả đã chủ động phát triển mở rộng hệ thống. Trải qua quá trình hoàn thiện với nhiều góp ý quý báu từ các đồng nghiệp, DLegal đã từng bước được định hình thành một **nền tảng quản lý tiến độ và tri thức pháp lý số hóa toàn diện** như bây giờ.

---

### 1. Bối cảnh Thực tế & Đặc thù Dự án Công nghiệp, FDI

* **Áp lực tiến độ cam kết khắt khe**: Kế hoạch cấp phép xây dựng và bàn giao nhà máy gắn liền chặt chẽ với tiến độ lắp đặt dây chuyền máy móc, tuyển dụng nhân sự và cam kết giao hàng quốc tế của Chủ đầu tư.
* **Ma trận thủ tục liên hoàn & phức tạp**: Dự án phải trải qua chuỗi thủ tục chặt chẽ từ Chấp thuận chủ trương đầu tư, Quy hoạch 1/500, Thẩm định thiết kế, ĐTM/Giấy phép môi trường, Thẩm duyệt PCCC, Giấy phép xây dựng đến Nghiệm thu công trình. Mỗi mắt xích là điều kiện tiên quyết của mắt xích tiếp theo.
* **Bất cập từ phương thức quản lý phân mảnh**: Việc theo dõi qua bảng tính rời rạc, nhóm chat hay báo cáo giấy tờ truyền thống thường làm thất lạc tài liệu, thiếu cơ chế cảnh báo sớm hạn chót, đồng thời tạo rào cản phối hợp ngôn ngữ giữa Chủ đầu tư nước ngoài, Tổng thầu D&B và các đơn vị tư vấn.

---

### 2. Tầm nhìn & Sứ mệnh Cốt lõi của DLegal

1. **Chuẩn hóa Lộ trình Pháp lý 8 Bước Thực chiến**: Số hóa toàn bộ quy trình đầu tư xây dựng công nghiệp thành khung tiến độ chuẩn mực, định lượng rõ ràng thành phần hồ sơ, cơ quan thụ lý và thời gian xử lý theo luật định.
2. **Kiểm soát Tiến độ Thời gian thực**: Theo dõi trực quan qua biểu đồ Gantt tiến độ, tính toán tự động tiến độ dự phóng, so sánh trực tiếp Kế hoạch gốc (Baseline) và các lần điều chỉnh (Revision) để nhận diện sớm rủi ro.
3. **Nguồn Dữ liệu Tập trung & Đa ngôn ngữ**: Quy tụ toàn bộ dữ liệu dự án, phân công đầu việc, biên bản nghiệm thu và liên kết lưu trữ SharePoint trên một nền tảng, hỗ trợ 3 ngôn ngữ (Việt - Anh - Trung) và xuất báo cáo chuyên nghiệp.
4. **Tích hợp Cơ sở Dữ liệu KCN & Thư viện Biểu mẫu**: Tích hợp sẵn cơ sở dữ liệu quy hoạch các KCN/CCN toàn quốc kèm bản đồ 1/2000 và thư viện biểu mẫu DOCX chuẩn mực đọc trực tiếp trên trình duyệt.

---

## MỤC LỤC

- [🌟 LỜI MỞ ĐẦU & BỐI CẢNH PHÁT TRIỂN](#-lời-mở-đầu--bối-cảnh-phát-triển)
  - [1. Bối cảnh Thực tế & Đặc thù Dự án Công nghiệp, FDI](#1-bối-cảnh-thực-tế--đặc-thù-dự-án-công-nghiệp-fdi)
  - [2. Tầm nhìn & Sứ mệnh Cốt lõi của DLegal](#2-tầm-nhìn--sứ-mệnh-cốt-lõi-của-dlegal)
- [I. HƯỚNG DẪN DÀNH CHO QUẢN TRỊ VIÊN (ADMIN GUIDE)](#i-hướng-dẫn-dành-cho-quản-trị-viên-admin-guide)
  - [1. Đăng nhập và Truy cập Phân hệ Quản trị](#1-đăng-nhập-và-truy-cập-phân-hệ-quản-trị)
  - [2. Quản lý Người dùng & Thành viên Hệ thống](#2-quản-lý-người-dùng--thành-viên-hệ-thống)
  - [3. Chỉnh sửa Thông tin, Phân vai trò & Cập nhật Avatar](#3-chỉnh-sửa-thông-tin-phân-vai-trò--cập-nhật-avatar)
  - [4. Quản lý Chính sách Quyền Vai trò](#4-quản-lý-chính-sách-quyền-vai-trò)
  - [5. Quản lý Mẫu Tiến độ Chuẩn](#5-quản-lý-mẫu-tiến-độ-chuẩn)
  - [6. Quản lý Mẫu Lộ trình & Danh mục Đầu việc Chuẩn](#6-quản-lý-mẫu-lộ-trình--danh-mục-đầu-việc-chuẩn)
  - [7. Cấu hình Vận hành & Quản trị Nâng cao](#7-cấu-hình-vận-hành--quản-trị-nâng-cao)
- [II. HƯỚNG DẪN DÀNH CHO USER PHỔ THÔNG (USER GUIDE)](#ii-hướng-dẫn-dành-cho-user-phổ-thông-user-guide)
  - [1. Đăng nhập & Tiện ích Giao diện Chung](#1-đăng-nhập--tiện-ích-giao-diện-chung)
  - [2. Tổng quan Dự án (Dashboard) & Bộ chuyển Phạm vi](#2-tổng-quan-dự-án-dashboard--bộ-chuyển-phạm-vi)
  - [3. Khởi tạo và Quản lý Hồ sơ Dự án](#3-khởi-tạo-và-quản-lý-hồ-sơ-dự-án)
  - [4. Theo dõi Chi tiết Dự án & Biểu đồ Gantt Thời gian](#4-theo-dõi-chi-tiết-dự-án--biểu-đồ-gantt-thời-gian)
  - [5. Lập Kế hoạch & So sánh Baseline / Revision Tiến độ](#5-lập-kế-hoạch--so-sánh-baseline--revision-tiến-độ)
  - [6. Quản lý Kết quả Pháp lý Thủ tục & Nghiệm thu](#6-quản-lý-kết-quả-pháp-lý-thủ-tục--nghiệm-thu)
  - [7. Quản lý & Thực hiện Đầu việc](#7-quản-lý--thực-hiện-đầu-việc)
  - [8. Drawer Chi tiết Đầu việc & Quy trình Check-in](#8-drawer-chi-tiết-đầu-việc--quy-trình-check-in)
  - [9. Tùy chỉnh Thủ tục (Cấp mới & Điều chỉnh Giấy phép)](#9-tùy-chỉnh-thủ-tục-cấp-mới--điều-chỉnh-giấy-phép)
  - [10. Xuất Báo cáo Dự án Chuyên nghiệp](#10-xuất-báo-cáo-dự-án-chuyên-nghiệp)
  - [11. Tra cứu Quy trình Đầu tư, Sơ đồ Flowchart & Mindmap](#11-tra-cứu-quy-trình-đầu-tư-sơ-đồ-flowchart--mindmap)
  - [12. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX](#12-thư-viện-văn-bản-pháp-luật--trình-đọc-biểu-mẫu-docx)
  - [13. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN](#13-dữ-liệu-nội-bộ-danh-bạ-đối-tác--danh-mục-kcnccn)
  - [14. Trải nghiệm Tối ưu trên Thiết bị Di động](#14-trải-nghiệm-tối-ưu-trên-thiết-bị-di-động)

---

# I. HƯỚNG DẪN DÀNH CHO QUẢN TRỊ VIÊN (ADMIN GUIDE)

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

# II. HƯỚNG DẪN DÀNH CHO USER PHỔ THÔNG (USER GUIDE)

Hướng dẫn chi tiết toàn bộ chức năng dành cho nhân sự thực hiện dự án, quản lý công việc, theo dõi tiến độ và tra cứu thư viện văn bản pháp luật.

---

### 1. Đăng nhập & Tiện ích Giao diện Chung

![Màn hình Đăng nhập DLegal](docs/guide-images/admin-01-login-entry.png)

* **Đăng nhập**: Sử dụng tài khoản email công ty và mật khẩu được cấp để truy cập vào hệ thống.
* **Thanh Header Tiện ích**:
  * **Bộ chọn Ngôn ngữ**: Chuyển đổi tức thì giữa **Tiếng Việt (VI)**, **English (EN)** hoặc **Tiếng Trung (ZH)**.
  * **Tìm kiếm Thông minh**: Bộ lọc đệm Debounce 150ms giúp gõ tiếng Việt Telex/VNI nhanh mà không bị mất dấu hay nuốt phím.
  * **Giao diện Sáng / Tối**: Chọn chế độ hiển thị phù hợp với điều kiện làm việc.
  * **Chuông Thông báo**: Hiển thị cảnh báo các đầu việc sắp đến hạn hoặc quá hạn được phân công riêng cho bạn.
  * **Trang cá nhân & Đổi mật khẩu**: Bấm vào Avatar góc phải để mở popup đổi mật khẩu hoặc cập nhật ảnh đại diện.

---

### 2. Tổng quan Dự án (Dashboard) & Bộ chuyển Phạm vi

Dashboard là trung tâm chỉ huy hiển thị bức tranh toàn cảnh về tiến độ pháp lý của toàn bộ dự án trong doanh nghiệp.

![Tổng quan Dự án DLegal Dashboard](docs/guide-images/user-01-dashboard-overview.png)

* **Khối Thẻ KPI Tổng quan**: Xem nhanh Tổng số dự án, Số dự án đang chạy, Cảnh báo trễ hạn và Số dự án đã hoàn thành.
* **Ma trận Tiến độ 8 Thủ tục**: Hiển thị danh sách dự án kèm tỷ lệ hoàn thành `%` của từng bước. Bấm trực tiếp vào ô `%` để mở ngay chi tiết thủ tục đó.

![Bộ chuyển Phạm vi Dự án và Công việc của tôi](docs/guide-images/user-02-dashboard-scope-tabs.png)

* **Bộ chuyển Phạm vi**:
  * **Dự án đang thực hiện**: Xem các dự án đang triển khai và tương tác với lưới tiến độ 8 bước.
  * **Dự án đã thực hiện**: Tra cứu ma trận kết quả pháp lý & bàn giao của các dự án đã hoàn thành (Giấy phép xây dựng, Nghiệm thu PCCC, Nghiệm thu hoàn thành công trình, Sổ hồng).
  * **Công việc của tôi**: Danh sách các đầu việc do chính bạn phụ trách trên tất cả dự án, lọc theo trạng thái Chưa bắt đầu, Đang thực hiện, Quá hạn.

---

### 3. Khởi tạo và Quản lý Hồ sơ Dự án

![Khởi tạo Dự án Mới](docs/guide-images/user-03-project-create-modal.png)

* **Bước 1**: Tại màn hình Tổng quan, nhấn nút **`+ Tạo dự án`**.
* **Bước 2 — Điền thông tin pháp lý dự án**:
  * Nhập Mã dự án, Tên dự án, Tên viết tắt, Chủ đầu tư.
  * **Khu công nghiệp / Cụm công nghiệp**: Gõ ký tự để hệ thống tự động gợi ý KCN/CCN đã có, tự động điền Tỉnh/Thành phố tương ứng và chống lặp thông tin địa chỉ khi xuất báo cáo.
  * Nhập Diện tích đất (ha), Tổng mức đầu tư (Tỷ VNĐ), Cấp công trình, Ngày bắt đầu và Tải lên Logo/Ảnh phối cảnh.
* **Bước 3 — Tạo dự án**: Nhấn nút **Tạo dự án**. Hệ thống tự động sao chép Mẫu tiến độ và Mẫu lộ trình chuẩn vào dự án mới.
* **Chỉnh sửa Hồ sơ Dự án**: Drawer chỉnh sửa hồ sơ dự án độ rộng 580px rộng rãi, bố cục 2 cột khoa học, dễ thao tác.

---

### 4. Theo dõi Chi tiết Dự án & Biểu đồ Gantt Thời gian

![Chi tiết Dự án và Biểu đồ Gantt](docs/guide-images/user-04-project-detail-header.png)

* **Thanh Header Thông tin**: Hiển thị đầy đủ thông tin pháp lý và nhóm nút tác vụ: *Xuất báo cáo, Tùy chỉnh thủ tục, Chỉnh sửa thông tin*.
* **Biểu đồ Gantt Tiến độ**: Thể hiện trực quan tiến độ 8 thủ tục trên trục thời gian thực kèm các đường mũi tên liên kết phụ thuộc rõ ràng.

---

### 5. Lập Kế hoạch & So sánh Baseline / Revision Tiến độ

![So sánh Kế hoạch gốc và Revision](docs/guide-images/user-06-plan-history-baseline-revision.png)

* **Bước 1**: Trong màn hình Chi tiết dự án, chọn tab **Lịch sử kế hoạch & thực tế**.
* **Bước 2 — Lưu Kế hoạch gốc (Baseline)**: Với dự án mới, sau khi chốt ngày bắt đầu và thời lượng, nhấn **Lưu kế hoạch** để xác lập Kế hoạch gốc bất biến.
* **Bước 3 — So sánh Kế hoạch gốc vs Revision**: Khi có sự điều chỉnh tiến độ trong quá trình thực hiện, hệ thống tự động sinh các phiên bản mới và hiển thị biểu đồ Gantt đối chiếu 2 hàng (Kế hoạch gốc vs Revision điều chỉnh), chỉ rõ số ngày chênh lệch.

---

### 6. Quản lý Kết quả Pháp lý Thủ tục & Nghiệm thu

![Kết quả Thủ tục và Nghiệm thu](docs/guide-images/user-07-procedure-results.png)

* **Bước 1**: Nhấp chọn tab **Kết quả thủ tục** trong màn hình Chi tiết dự án.
* **Bước 2 — Kết quả 8 Thủ tục**: Hiển thị văn bản pháp lý cao nhất đạt được ở mỗi bước (Quyết định chủ trương, Quyết định phê duyệt 1/500, Giấy phép Môi trường, Giấy phép Xây dựng...), kèm số hiệu văn bản, ngày ban hành và link tải tệp/SharePoint.
* **Bước 3 — Ba Hạng mục Nghiệm thu Độc lập**: Theo dõi chi tiết Nghiệm thu PCCC, Chạy thử Môi trường và Nghiệm thu Hoàn thành Công trình đưa vào sử dụng.

---

### 7. Quản lý & Thực hiện Đầu việc

![Danh sách Đầu việc theo Thủ tục](docs/guide-images/user-08-work-items-list.png)

* **Bước 1**: Nhấp vào tiêu đề thủ tục để mở rộng danh sách các đầu việc con.
* **Bước 2 — Bảng Đầu việc**:
  * Hiển thị Tên đầu việc, Người phụ trách, Trạng thái và Hạn chót (Deadline).
  * Hỗ trợ gán một hoặc nhiều nhân sự phụ trách cho từng đầu việc.
* **Bước 3 — Thêm đầu việc tùy chỉnh**: Nhấn nút **`+ Thêm đầu việc`** để bổ sung công việc đặc thù ngoài danh mục chuẩn.

---

### 8. Drawer Chi tiết Đầu việc & Quy trình Check-in

![Drawer Chi tiết Đầu việc](docs/guide-images/user-09-work-item-drawer.png)

* **Mở Drawer**: Bấm vào tên bất kỳ đầu việc nào trong bảng để mở Drawer chi tiết gồm 3 tab:
  1. **Check-in & Tiến độ**: Cập nhật tỷ lệ `%` hoàn thành, ngày hoàn thành thực tế, đính kèm tệp kết quả hoặc dán link SharePoint.
  2. **Hồ sơ & Tài liệu đính kèm**: Quản lý danh mục tài liệu đầu vào, văn bản đến/đi và biểu mẫu liên quan.
  3. **Thảo luận & Nhật ký**: Trao đổi nội bộ giữa các thành viên và tra cứu lịch sử thao tác.

![Check-in Tiến độ Đầu việc](docs/guide-images/user-10-work-item-checkin-modal.png)

* **Check-in nhanh**: Nhấn nút **Check-in** trực tiếp trên dòng đầu việc để hoàn thành nhanh mà không cần mở toàn bộ Drawer.

---

### 9. Tùy chỉnh Thủ tục (Cấp mới & Điều chỉnh Giấy phép)

![Tùy chỉnh Thủ tục Dự án](docs/guide-images/user-11-project-workflow-customization.png)

* **Bước 1**: Nhấn nút **Tùy chỉnh thủ tục** trên thanh công cụ chi tiết dự án.
* **Bước 2 — Tab Giấy phép cấp mới**: Tích chọn hoặc bỏ chọn các bước thủ tục áp dụng cho dự án (bỏ chọn chỉ ẩn bước khỏi luồng hiện hành mà không làm mất dữ liệu đã có).
* **Bước 3 — Tab Điều chỉnh giấy phép**: Sử dụng khi dự án bước vào giai đoạn điều chỉnh quy hoạch, mở rộng quy mô hoặc xin điều chỉnh Giấy phép xây dựng; hệ thống tự động tạo đợt điều chỉnh độc lập kèm danh mục đầu việc riêng.
* **Bước 4**: Nhấn **Lưu cấu hình**.

---

### 10. Xuất Báo cáo Dự án Chuyên nghiệp

* **Bước 1**: Tại thanh công cụ chi tiết dự án, nhấn nút **Xuất báo cáo**.
* **Bước 2**: Hệ thống tự động tổng hợp toàn bộ dữ liệu thành mẫu báo cáo chuẩn khổ **A4 nằm ngang (Landscape)**, hỗ trợ song ngữ (Việt - Anh hoặc Việt - Trung) theo ngôn ngữ đang chọn.
* **Bước 3 — Nội dung báo cáo**: Thông tin tổng quan dự án, biểu đồ Gantt tiến độ phân chia theo tháng/tuần và bảng chi tiết toàn bộ các đầu việc kèm người phụ trách, hạn định và trạng thái.
* **Bước 4**: Nhấn **In / Lưu PDF** để in trực tiếp hoặc lưu thành file PDF chất lượng cao.

---

### 11. Tra cứu Quy trình Đầu tư, Sơ đồ Flowchart & Mindmap

![Cây Quy trình Đầu tư](docs/guide-images/user-13-investment-roadmap-tree.png)

* **Cây Quy trình Pháp lý 4 Cấp**:
  * Chọn tab **Quy trình đầu tư** trên thanh điều hướng chính.
  * Cấu trúc phân cấp chuẩn: Giai đoạn → Thủ tục → Bước thực hiện → Đầu việc chi tiết.
  * Xem chi tiết: Cơ quan thẩm quyền, Thời gian luật định, Căn cứ pháp lý, Hồ sơ yêu cầu và Kết quả đầu ra.

![Sơ đồ Khối Quy trình Flowchart](docs/guide-images/user-14-flowchart-interactive.png)

* **Sơ đồ Khối Tương tác (Flowchart)**:
  * Nhấn nút **Sơ đồ quy trình** để mở giao diện sơ đồ tương tác.
  * Trực quan hóa toàn bộ chuỗi tiến độ từ các thủ tục pháp lý ban đầu đến khi hoàn thành bàn giao công trình.
  * Hỗ trợ phóng to, thu nhỏ, kéo rê và tra cứu nhanh thời gian luật định.

![Sơ đồ Tư duy Pháp lý Mindmap](docs/guide-images/user-15-mindmap-interactive.png)

* **Sơ đồ Tư duy (Mindmap)**:
  * Nhấn nút **Sơ đồ tư duy** để trực quan hóa các nhánh thủ tục dưới dạng cây tư duy mở rộng/thu gọn đa tầng.

---

### 12. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX

![Thư viện Văn bản Pháp luật](docs/guide-images/user-16-legal-library.png)

* **Tra cứu Văn bản Pháp luật**: Lọc nhanh theo Lĩnh vực (Đất đai, Xây dựng, Môi trường, PCCC...), Cơ quan ban hành, Năm ban hành và Hiệu lực.
* **Danh mục Biểu mẫu Chuẩn**: Danh mục biểu mẫu được phân nhóm khoa học theo 8 bước thủ tục (theo các Nghị định 217/2026/NĐ-CP, Nghị định 207/2026/NĐ-CP...).

![Trình đọc Biểu mẫu DOCX Trực tuyến](docs/guide-images/user-17-docx-viewer-modal.png)

* **Trình đọc Biểu mẫu DOCX Trực tiếp**:
  * Đọc trực tiếp nội dung biểu mẫu `.docx` ngay trên trình duyệt mà không cần cài đặt phần mềm Microsoft Word.
  * Hỗ trợ tải file về máy hoặc in trực tiếp ra giấy.

---

### 13. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN

![Danh bạ Đối tác và Cơ quan](docs/guide-images/user-18-internal-partners.png)

* **Danh bạ Đối tác / Cơ quan Quản lý**: Quản lý hồ sơ đối tác, cơ quan chính quyền, tư vấn thẩm tra, thiết kế, môi trường, PCCC kèm thông tin liên hệ và dự án đã hợp tác.

![Danh mục Khu Công nghiệp và Cụm Công nghiệp](docs/guide-images/user-19-internal-industrial-zones.png)

* **Danh mục KCN/CCN Toàn quốc**:
  * Tra cứu danh sách KCN/CCN theo từng tỉnh/thành.
  * Mỗi KCN tích hợp sẵn **Quy định quản lý quy hoạch** và **Bản đồ quy hoạch 1/2000**, kèm liên kết lưu trữ SharePoint tốc độ cao.
  * Bổ sung nhanh KCN mới với nút **`+ Thêm KCN/CCN`**.

---

### 14. Trải nghiệm Tối ưu trên Thiết bị Di động

DLegal được thiết kế đáp ứng (Responsive) toàn diện trên mọi kích thước màn hình từ Smartphone đến Desktop:

* **Cơ chế Accordion Thu gọn Thông minh**: Mặc định thu gọn các khối nội dung dài trên điện thoại, chạm để mở ra khi cần, giúp màn hình luôn thoáng và dễ quan sát.
* **Drawer Cảm ứng & Nút bấm Chuẩn hóa**: Drawer tự động mở rộng toàn màn hình trên di động; các nút bấm chuẩn kích thước cảm ứng 44px, bấm chính xác và không bị cắt góc.
* **Cuộn Bảng Mượt mà**: Bảng tiến độ và biểu đồ Gantt hỗ trợ cuộn ngang độc lập, không làm trôi giao diện trang.

---

## TỔNG KẾT & THÔNG TIN HỖ TRỢ

Hệ thống **DLegal** được xây dựng nhằm mục tiêu chuẩn hóa, minh bạch và nâng cao tối đa hiệu quả quản lý pháp lý dự án đầu tư xây dựng.

* **Trang chủ Ứng dụng**: [https://legal.dacvn.top](https://legal.dacvn.top)
* **Kênh hỗ trợ kỹ thuật nội bộ**: Ban Công nghệ Thông tin & Ban Pháp lý Dự án DAC / DINCO.
