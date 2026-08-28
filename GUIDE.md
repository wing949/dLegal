# CẨM NANG HƯỚNG DẪN SỬ DỤNG VÀ ĐIỀU HÀNH HỆ THỐNG DLEGAL
> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng**  
> *Tài liệu hướng dẫn trực quan dành cho Quản trị viên (Admin) và Người dùng phổ thông (User)*

---

## 🌟 LỜI MỞ ĐẦU & BỐI CẢNH PHÁT TRIỂN ỨNG DỤNG DLEGAL

Hệ thống **DLegal** được **Tác giả** sáng lập và phát triển xuất phát từ thực tiễn điều hành và nhu cầu cấp thiết trong việc **chuẩn hóa, số hóa và kiểm soát toàn diện tiến độ pháp lý cho các dự án xây dựng công nghiệp và dự án có vốn đầu tư trực tiếp nước ngoài (FDI) tại Việt Nam**.

Ban đầu, hệ thống chỉ xuất phát từ một **sơ đồ tư duy (Mindmap)** sơ khai do Tác giả tự xây dựng nhằm phục vụ nhu cầu tra cứu và quản trị công việc cá nhân. Tuy nhiên, cùng với những bước chuyển mình và thay đổi liên tục của hệ thống văn bản quy phạm pháp luật, Tác giả nhận thấy nhu cầu tìm hiểu, tra cứu và chuẩn hóa quy trình của các đồng nghiệp và kỹ sư dự án ngày một lớn. Nhận được nhiều sự quan tâm cùng những góp ý chuyên môn quý báu từ các đồng nghiệp trong ngành, Tác giả đã quyết định đầu tư phát triển, mở rộng quy mô để chuyển hóa mô hình sơ đồ ban đầu thành một **nền tảng quản lý tiến độ và tri thức pháp lý số hóa toàn diện** như ngày hôm nay.

---

### 1. Bối cảnh Thực tế & Đặc thù Dự án Công nghiệp, FDI

Việt Nam đang là điểm đến hàng đầu của làn sóng dịch chuyển sản xuất và chuỗi cung ứng toàn cầu. Đối với các dự án xây dựng nhà xưởng, nhà kho logistics và tổ hợp sản xuất công nghiệp (đặc biệt là dự án FDI trong và ngoài Khu công nghiệp):

* **Áp lực tiến độ cam kết khắt khe**: Kế hoạch cấp phép xây dựng và bàn giao nhà máy gắn liền chặt chẽ với tiến độ lắp đặt dây chuyền máy móc, tuyển dụng nhân sự và cam kết giao hàng quốc tế của Chủ đầu tư. Bất kỳ sự chậm trễ nào về mặt pháp lý cũng kéo theo thiệt hại tài chính nặng nề và lỡ cơ hội kinh doanh.
* **Ma trận thủ tục liên hoàn & quan hệ tiền đề phức tạp**: Dự án phải trải qua chuỗi thủ tục chặt chẽ (*Chấp thuận chủ trương/Đăng ký đầu tư $\rightarrow$ Quy hoạch chi tiết $\rightarrow$ Thẩm định BCNCKT / Thiết kế $\rightarrow$ ĐTM / Giấy phép môi trường $\rightarrow$ Thẩm duyệt PCCC $\rightarrow$ Giấy phép xây dựng $\rightarrow$ Nghiệm thu PCCC & Công trình $\rightarrow$ Cấp GCN Quyền sở hữu*). Mỗi mắt xích là điều kiện tiên quyết của mắt xích tiếp theo; chỉ cần một khâu bị tắc nghẽn sẽ dẫn đến hiệu ứng trượt tiến độ dây chuyền.
* **Bất cập từ phương thức quản lý phân mảnh**: Việc theo dõi qua bảng tính Excel rời rạc, nhóm chat hay báo cáo giấy tờ truyền thống thường làm thất lạc tài liệu, thiếu cơ chế cảnh báo sớm hạn chót (Deadline Alert), khó khăn trong việc đối chiếu giữa kế hoạch gốc (Baseline) và các lần điều chỉnh (Revision), đồng thời tạo rào cản phối hợp ngôn ngữ giữa Chủ đầu tư nước ngoài, Tổng thầu D&B và các đơn vị tư vấn.

---

### 2. Tầm nhìn & Sứ mệnh Cốt lõi của DLegal

Với mong muốn kiến tạo một "đường ray" pháp lý vững chắc, minh bạch và chuyên nghiệp, **DLegal** mang đến giải pháp toàn diện:

1. **Chuẩn hóa Lộ trình Pháp lý 8 Bước Thực chiến**: Số hóa toàn bộ quy trình đầu tư xây dựng công nghiệp thành khung tiến độ chuẩn mực, định lượng rõ ràng thành phần hồ sơ, cơ quan thụ lý và thời gian xử lý theo các Nghị định mới nhất.
2. **Kiểm soát Tiến độ Thời gian thực & Cảnh báo Điểm nghẽn**: Theo dõi trực quan qua biểu đồ Gantt tiến độ, tính toán tự động tiến độ dự phóng, so sánh trực tiếp Baseline vs Revision để Ban Lãnh đạo và Ban QLDA nhận diện sớm rủi ro và can thiệp kịp thời.
3. **Thiết lập "Nguồn Chân lý Duy nhất" (Single Source of Truth) Đa ngôn ngữ**: Quy tụ toàn bộ dữ liệu dự án, đầu việc phân công, biên bản nghiệm thu, tệp đính kèm và liên kết lưu trữ SharePoint trên một nền tảng tập trung, hỗ trợ giao diện và xuất báo cáo song ngữ chuyên nghiệp.
4. **Tích hợp Dữ liệu KCN & Trợ lý Trí tuệ Nhân tạo AI**: Tích hợp sẵn cơ sở dữ liệu quy hoạch các KCN/CCN toàn quốc, thư viện biểu mẫu DOCX chuẩn mực đọc trực tiếp không cần cài Office, cùng **Trợ lý DLegal AI Bot** sẵn sàng giải đáp nghiệp vụ và rà soát pháp lý 24/7.

---

## MỤC LỤC

- [🌟 LỜI MỞ ĐẦU & BỐI CẢNH PHÁT TRIỂN ỨNG DỤNG DLEGAL](#-lời-mở-đầu--bối-cảnh-phát-triển-ứng-dụng-dlegal)
  - [1. Bối cảnh Thực tế & Đặc thù Dự án Công nghiệp, FDI](#1-bối-cảnh-thực-tế--đặc-thù-dự-án-công-nghiệp-fdi)
  - [2. Tầm nhìn & Sứ mệnh Cốt lõi của DLegal](#2-tầm-nhìn--sứ-mệnh-cốt-lõi-của-dlegal)
- [I. HƯỚNG DẪN DÀNH CHO QUẢN TRỊ VIÊN (ADMIN GUIDE)](#i-hướng-dẫn-dành-cho-quản-trị-viên-admin-guide)
  - [1. Đăng nhập và Truy cập Phân hệ Quản trị](#1-đăng-nhập-và-truy-cập-phân-hệ-quản-trị)
  - [2. Quản lý Người dùng & Thành viên Hệ thống](#2-quản-lý-người-dùng--thành-viên-hệ-thống)
  - [3. Chỉnh sửa Thông tin, Phân vai trò & Cập nhật Avatar](#3-chỉnh-sửa-thông-tin-phân-vai-trò--cập-nhật-avatar)
  - [4. Quản lý Chính sách Quyền Vai trò (Role Policies)](#4-quản-lý-chính-sách-quyền-vai-trò-role-policies)
  - [5. Quản lý Mẫu Tiến độ Chuẩn (Schedule Template Engine)](#5-quản-lý-mẫu-tiến-độ-chuẩn-schedule-template-engine)
  - [6. Quản lý Mẫu Lộ trình & Danh mục Đầu việc Chuẩn](#6-quản-lý-mẫu-lộ-trình--danh-mục-đầu-việc-chuẩn)
  - [7. Cấu hình Vận hành & Quản trị Nâng cao (Governance)](#7-cấu-hình-vận-hành--quản-trị-nâng-cao-governance)
- [II. HƯỚNG DẪN DÀNH CHO USER PHỔ THÔNG (USER GUIDE)](#ii-hướng-dẫn-dành-cho-user-phổ-thông-user-guide)
  - [1. Đăng nhập & Tiện ích Giao diện Chung](#1-đăng-nhập--tiện-ích-giao-diện-chung)
  - [2. Tổng quan Dự án (Dashboard) & Bộ chuyển Phạm vi](#2-tổng-quan-dự-án-dashboard--bộ-chuyển-phạm-vi)
  - [3. Khởi tạo và Quản lý Hồ sơ Dự án](#3-khởi-tạo-và-quản-lý-hồ-sơ-dự-án)
  - [4. Theo dõi Chi tiết Dự án & Biểu đồ Gantt Thời gian](#4-theo-dõi-chi-tiết-dự-án--biểu-đồ-gantt-thời-gian)
  - [5. Lập Kế hoạch & So sánh Baseline / Revision Tiến độ](#5-lập-kế-hoạch--so-sánh-baseline--revision-tiến-độ)
  - [6. Quản lý Kết quả Pháp lý Thủ tục & Nghiệm thu](#6-quản-lý-kết-quả-pháp-lý-thủ-tục--nghiệm-thu)
  - [7. Quản lý & Thực hiện Đầu việc (Work Items)](#7-quản-lý--thực-hiện-đầu-việc-work-items)
  - [8. Drawer Chi tiết Đầu việc & Quy trình Check-in](#8-drawer-chi-tiết-đầu-việc--quy-trình-check-in)
  - [9. Tùy chỉnh Thủ tục (Cấp mới & Điều chỉnh Giấy phép)](#9-tùy-chỉnh-thủ-tục-cấp-mới--điều-chỉnh-giấy-phép)
  - [10. Xuất Báo cáo Dự án Chuyên nghiệp](#10-xuất-báo-cáo-dự-án-chuyên-nghiệp)
  - [11. Tra cứu Quy trình Đầu tư, Sơ đồ Flowchart & Mindmap](#11-tra-cứu-quy-trình-đầu-tư-sơ-đồ-flowchart--mindmap)
  - [12. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX](#12-thư-viện-văn-bản-pháp-luật--trình-đọc-biểu-mẫu-docx)
  - [13. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN](#13-dữ-liệu-nội-bộ-danh-bạ-đối-tác--danh-mục-kcnccn)
  - [14. Trợ lý Trí tuệ Nhân tạo AI Pháp lý (DLegal AI Bot)](#14-trợ-lý-trí-tuệ-nhân-tạo-ai-pháp-lý-dlegal-ai-bot)
  - [15. Trải nghiệm Tối ưu trên Thiết bị Di động (Mobile Optimization)](#15-trải-nghiệm-tối-ưu-trên-thiết-bị-di-động-mobile-optimization)

---

# I. HƯỚNG DẪN DÀNH CHO QUẢN TRỊ VIÊN (ADMIN GUIDE)

Phân hệ Quản trị dành cho các tài khoản có vai trò **Chủ sở hữu (Owner)** hoặc **Quản trị viên (Admin)** để vận hành người dùng, phân quyền bảo mật, chuẩn hóa khung mẫu tiến độ - lộ trình và kiểm soát toàn bộ chính sách vận hành của doanh nghiệp.

---

### 1. Đăng nhập và Truy cập Phân hệ Quản trị

Mọi tài khoản quản trị đăng nhập bằng email doanh nghiệp được cấp quyền (`@dacvn.com.vn` hoặc `@dinco.com.vn`).

![Đăng nhập Hệ thống DLegal](docs/guide-images/admin-01-login-entry.png)

* **Bước 1**: Mở trình duyệt và truy cập địa chỉ ứng dụng: `https://legal.dacvn.top` (hoặc `http://localhost:4173` trên môi trường nội bộ).
* **Bước 2**: Nhập **Email công ty** và **Mật khẩu**, sau đó nhấn nút **Đăng nhập**.
* **Bước 3**: Sau khi đăng nhập thành công vào màn hình chính, nhấp vào **Avatar tài khoản** ở góc trên cùng bên phải Header.
* **Bước 4**: Chọn mục **Quản trị hệ thống** từ menu thả xuống để chuyển đến trung tâm điều hành Quản trị (`/app/admin/users`).

---

### 2. Quản lý Người dùng & Thành viên Hệ thống

Khu vực quản lý tập trung toàn bộ nhân sự tham gia hệ thống DLegal, hỗ trợ thêm mới, phân nhóm phòng ban, gán vai trò và kiểm soát phiên làm việc.

![Quản lý Người dùng DLegal](docs/guide-images/admin-02-users-overview.png)

* **Bước 1 — Xem danh sách**: Tại menu bên trái, chọn tab **Người dùng**. Bảng hiển thị thông tin thành viên gồm: *Họ tên, Email, Vai trò, Phòng ban, Trạng thái hoạt động và Lần đăng nhập cuối*.
* **Bước 2 — Tìm kiếm & Lọc**: Sử dụng thanh công cụ phía trên để tìm theo tên/email, lọc theo **Vai trò** (*Owner, Admin, Moderator, Editor, Viewer*) hoặc **Trạng thái** (*Hoạt động, Đã khóa, Chờ kích hoạt*).
* **Bước 3 — Thêm thành viên mới**: Nhấn nút **`+ Thêm người dùng`** ở góc phải thanh công cụ.

![Thêm Người dùng Mới](docs/guide-images/admin-03-user-create-modal.png)

* **Bước 4 — Điền thông tin thành viên**:
  1. Nhập **Email công ty** (bắt buộc, thuộc tên miền nội bộ).
  2. Nhập **Họ và tên**.
  3. Chọn **Vai trò hệ thống**:
     * **Owner**: Toàn quyền tối cao trên toàn hệ thống.
     * **Admin**: Quản trị người dùng, mẫu tiến độ, lộ trình và cấu hình vận hành.
     * **Moderator**: Quản lý tiến độ, có quyền check-in và phê duyệt thay thế trên mọi đầu việc (`work_item.check_in_any`).
     * **Editor**: Trực tiếp phụ trách đầu việc và cập nhật tiến độ dự án được giao.
     * **Viewer**: Quyền tra cứu, xem báo cáo và văn bản pháp lý.
  4. Nhập **Phòng ban / Đơn vị** (ví dụ: *Ban Pháp lý Dự án, Ban QLDA, Phòng Thiết kế*).
  5. Thiết lập **Mật khẩu khởi tạo** (tối thiểu 8 ký tự).
* **Bước 5 — Lưu thành viên & Xác thực bảo mật**: Nhấn nút **Tạo người dùng**. Trường hợp phiên quản trị yêu cầu kiểm tra danh tính bảo mật, hệ thống sẽ mở hộp thoại **Xác thực lại tài khoản Quản trị viên (Re-auth Modal)** trước khi khởi tạo người dùng trong Firebase Auth để đảm bảo an toàn tuyệt đối.

---

### 3. Chỉnh sửa Thông tin, Phân vai trò & Cập nhật Avatar

Owner và Admin có quyền cập nhật hồ sơ thành viên, điều chỉnh quyền hạn, đặt lại mật khẩu hoặc đổi Avatar đại diện cho nhân sự.

![Chỉnh sửa Người dùng và Avatar](docs/guide-images/admin-04-user-avatar-edit.png)

* **Bước 1**: Tại dòng người dùng cần xử lý trong bảng, nhấn nút **Sửa / Quyền**.
* **Bước 2 — Cập nhật Avatar**:
  * Nhấn nút **Chọn ảnh** tại khung ảnh đại diện để tải lên ảnh chân dung nhân sự (tự động nén chuẩn WebP tối ưu).
  * Nhấn **Bỏ ảnh** nếu muốn quay về hiển thị chữ viết tắt tiêu chuẩn.
* **Bước 3 — Điều chỉnh vai trò & phòng ban**: Chọn lại Vai trò hoặc sửa Tên phòng ban trong các trường tương ứng.
* **Bước 4 — Khóa / Mở khóa tài khoản**:
  * Nhấn **Khóa tài khoản** để vô hiệu hóa quyền truy cập tức thì khi nhân sự chuyển công tác.
  * Nhấn **Kích hoạt tài khoản** để mở khóa lại cho thành viên.
* **Bước 5 — Đặt lại mật khẩu**: Nhập mật khẩu mới vào ô *Đặt lại mật khẩu khởi tạo* và xác nhận.
* **Bước 6 — Lưu thay đổi**: Nhấn **Lưu thay đổi** để áp dụng.

---

### 4. Quản lý Chính sách Quyền Vai trò (Role Policies)

Ma trận phân quyền xác định chi tiết từng hành động mà mỗi vai trò được phép thực hiện trên hệ thống.

![Quản lý Chính sách Quyền Vai trò](docs/guide-images/admin-05-role-policies.png)

* **Bước 1**: Nhấp chọn tab **Quyền vai trò** trên menu bên trái.
* **Bước 2**: Chọn vai trò cần cấu hình (*Admin, Moderator, Editor, Viewer*).
* **Bước 3 — Bật / Tắt quyền hạn chi tiết**:
  * **Nhóm Dự án**: `project.create` (Tạo dự án), `project.update` (Sửa dự án), `project.delete` (Xóa dự án), `project.history.view` (Xem lịch sử).
  * **Nhóm Tiến độ & Đầu việc**: `schedule.manage` (Lập tiến độ), `work_item.assign` (Phân công việc), `work_item.check_in` (Check-in tiến độ), `work_item.check_in_any` (Check-in thay thế).
  * **Nhóm Thư viện & Dữ liệu**: `library.upload` (Thêm văn bản), `library.delete` (Xóa văn bản), `master_data.manage` (Quản lý danh mục KCN/CCN), `organization.create` (Thêm đối tác).
* **Bước 4 — Nhập lý do thay đổi**: Điền tóm tắt lý do cập nhật chính sách vào ô **Lý do cập nhật** (phục vụ nhật ký kiểm toán bắt buộc).
* **Bước 5 — Lưu chính sách**: Nhấn **Lưu chính sách**. Mọi phiên làm việc của người dùng thuộc vai trò này sẽ tự động nhận quyền mới.

---

### 5. Quản lý Mẫu Tiến độ Chuẩn (Schedule Template Engine)

Mẫu tiến độ là "khung xương" chuẩn hóa thời lượng và mối quan hệ phụ thuộc công việc (Dependencies) theo quy định pháp luật hiện hành, tự động áp dụng khi bất kỳ dự án mới nào được tạo lập.

![Quản lý Mẫu Tiến độ Chuẩn](docs/guide-images/admin-06-schedule-template-config.png)

* **Bước 1**: Chọn tab **Mẫu tiến độ** trên menu bên trái.
* **Bước 2 — Cấu hình từng bước thủ tục**:
  * **8 Bước thủ tục chuẩn**: Cố định theo khung luật định (Bước 1 đến Bước 8).
  * **Thời lượng (Ngày làm việc)**: Nhập số ngày làm việc chuẩn định mức cho từng thủ tục.
  * **Mối quan hệ phụ thuộc (Dependencies)**:
    * `FS` (*Finish-to-Start*): Bước sau bắt đầu sau khi bước trước kết thúc.
    * `SS` (*Start-to-Start*): Bước sau bắt đầu cùng lúc với bước trước.
    * `FF` (*Finish-to-Finish*): Bước sau hoàn thành cùng lúc với bước trước.
    * `SF` (*Start-to-Finish*): Bước sau hoàn thành khi bước trước bắt đầu.
  * **Độ trễ (Lag)**: Số ngày làm việc giãn cách giữa 2 bước (ví dụ: `FS + 3 ngày`).
* **Bước 3 — Thêm bước mở rộng**: Nhấn nút **`+ Thêm bước`** nếu muốn bổ sung thủ tục đặc thù doanh nghiệp (cho phép thêm tối đa 12 bước với mã nội bộ từ 10–99).
* **Bước 4 — Khóa nguồn lộ trình (Roadmap Revision)**: Chọn phiên bản Mẫu lộ trình tương ứng tại dropdown **Nguồn lộ trình** để liên kết danh mục đầu việc chuẩn.
* **Bước 5 — Kiểm tra biểu đồ Gantt mẫu**: Quan sát Gantt chart trực quan ở khung bên phải; hệ thống tự động vẽ đường liên kết mũi tên phụ thuộc chuẩn xác theo từng tuần làm việc `T1, T2, T3...`, tự động kiểm tra và ngăn chặn các mối quan hệ vòng lặp (circular dependency).
* **Bước 6 — Lưu Mẫu & Xác thực an toàn (Re-auth)**:
  * Nhập **Tên Revision** (ví dụ: *R1 - Khung tiến độ chuẩn Nghị định 207/2026*).
  * Nhấn nút **Lưu mẫu**.
  * Nếu phiên quản trị đã quá 10 phút, hệ thống tự động mở khung **Xác thực và lưu**: Nhập mật khẩu tài khoản và nhấn **Xác thực và tiếp tục lưu**.

---

### 6. Quản lý Mẫu Lộ trình & Danh mục Đầu việc Chuẩn

Quản lý danh mục các đầu việc chi tiết bên trong từng bước thủ tục pháp lý.

![Quản lý Mẫu Lộ trình](docs/guide-images/admin-08-roadmap-template-catalog.png)

* **Bước 1**: Trong phân hệ Mẫu tiến độ, chọn tab con **Mẫu lộ trình**.
* **Bước 2**: Chọn bước thủ tục cần chỉnh sửa danh mục đầu việc (từ Bước 1 đến Bước 8).
* **Bước 3**:
  * Nhấn **`+ Thêm đầu việc`** để bổ sung đầu việc chuẩn vào thủ tục.
  * Nhập **Tên đầu việc**, **Căn cứ pháp lý tham chiếu**, **Tài liệu biểu mẫu đính kèm**.
  * Sắp xếp thứ tự ưu tiên hoặc xóa các đầu việc không còn phù hợp.
* **Bước 4**: Nhấn **Lưu lộ trình** kèm tên Revision mới.

---

### 7. Cấu hình Vận hành & Quản trị Nâng cao (Governance)

Trung tâm điều hành thông minh gồm 5 khối chức năng chuyên sâu: Cảnh báo thời hạn, AI Assistant, Quyền theo dự án, Nhật ký kiểm toán và Phân tích điểm nghẽn.

![Cấu hình Vận hành và Quản trị Nâng cao](docs/guide-images/admin-09-governance-alerts.png)

* **Khối 1 — Cảnh báo Thời hạn (Deadline Alerts)**:
  * Thiết lập mốc cảnh báo trước hạn: Tự động nhắc trước `14 ngày`, `7 ngày`, `3 ngày`.
  * Thiết lập mốc quá hạn (Escalation): Cảnh báo lãnh đạo khi đầu việc quá hạn `3 ngày`.
  * Tùy chỉnh mẫu tin nhắn thông báo (Subject & Body).
* **Khối 2 — Cấu hình AI Assistant & Tri thức RAG**:
  * Chọn mô hình AI vận hành: `z-ai/glm-5.2` hoặc `meta/llama-3.3-70b-instruct` (NVIDIA NIM).
  * Thiết lập **System Prompt** định hướng phong cách tư vấn pháp lý chuẩn xác.
  * Tải lên tài liệu tri thức nội bộ (**RAG Documents**) định dạng `.docx`, `.xlsx`, `.txt`.
* **Khối 3 — Phân quyền theo Dự án**: Gán quyền biên tập (`Editor`) riêng biệt cho từng nhân sự trên từng dự án cụ thể mà không mở quyền toàn workspace.
* **Khối 4 — Nhật ký Hệ thống & Kiểm toán (Audit Logs)**: Tra cứu lịch sử can thiệp hệ thống theo thời gian thực (Actor, Địa chỉ IP, Request ID, Hành vi tác động).
* **Khối 5 — Phân tích Điểm nghẽn (Bottleneck Analytics)**: Thống kê tự động các bước thủ tục thường xuyên bị trễ hạn trên toàn bộ danh mục dự án để kịp thời tối ưu quy trình.
* **Lưu toàn bộ**: Nhấn nút **Lưu tất cả** trên thanh Banner Header để áp dụng đồng loạt.

---

# II. HƯỚNG DẪN DÀNH CHO USER PHỔ THÔNG (USER GUIDE)

Hướng dẫn chi tiết toàn bộ chức năng dành cho nhân sự thực hiện dự án, quản lý công việc, theo dõi tiến độ, tra cứu văn bản và tương tác với AI Legal Bot.

---

### 1. Đăng nhập & Tiện ích Giao diện Chung

![Màn hình Đăng nhập DLegal](docs/guide-images/admin-01-login-entry.png)

* **Đăng nhập**: Sử dụng tài khoản email công ty và mật khẩu được cấp để truy cập vào hệ thống.
* **Thanh Header Tiện ích**:
  * **Bộ chọn Ngôn ngữ (Language Switcher)**: Nhấn biểu tượng tròn lá cờ trên Header để chuyển đổi tức thì giữa **Tiếng Việt (VI)**, **English (EN)** hoặc **中文 (ZH - Tiếng Trung Giản thể)**. Mọi nhãn bảng, bộ lọc, tooltip và thông báo hệ thống đều được địa phương hóa đồng bộ.
  * **Tìm kiếm Thông minh (IME Composition Guard)**: Mọi ô tìm kiếm toàn cục, danh bạ, thư viện và KCN/CCN đều được tích hợp bộ lọc đệm Debounce 150ms, gõ tiếng Việt Telex/VNI nhanh mà không bị mất dấu hay nuốt phím ở âm tiết cuối cùng.
  * **Giao diện Sáng / Tối (Dark/Light Theme)**: Nhấn biểu tượng Mặt trời/Mặt trăng để chọn chế độ hiển thị phù hợp với mắt.
  * **Chuông Thông báo**: Hiển thị cảnh báo các đầu việc sắp đến hạn hoặc quá hạn được phân công riêng cho bạn.
  * **Trang cá nhân & Đổi mật khẩu**: Bấm vào Avatar góc phải để mở popup cập nhật ảnh đại diện cá nhân hoặc đổi mật khẩu.

---

### 2. Tổng quan Dự án (Dashboard) & Bộ chuyển Phạm vi

Dashboard là trung tâm chỉ huy hiển thị bức tranh toàn cảnh về tiến độ pháp lý của toàn bộ dự án trong doanh nghiệp.

![Tổng quan Dự án DLegal Dashboard](docs/guide-images/user-01-dashboard-overview.png)

* **Khối Thẻ KPI Tổng quan**:
  * **Tổng số dự án**: Toàn bộ dự án đang được quản lý.
  * **Đang thực hiện**: Số dự án đang chạy các bước thủ tục.
  * **Cảnh báo trễ hạn**: Số dự án có thủ tục hoặc đầu việc bị vượt quá thời hạn quy định.
  * **Đã hoàn thành**: Số dự án đã hoàn tất toàn bộ 8 bước thủ tục pháp lý.
* **Bảng Tiến độ & Ma trận Trạng thái 8 Thủ tục**:
  * Hiển thị danh sách dự án kèm tỷ lệ hoàn thành `%` của từng bước (từ Bước 1 đến Bước 8).
  * **Tương tác nhanh**: Bấm trực tiếp vào bất kỳ ô phần trăm `%` nào để mở ngay chi tiết dự án tại đúng bước thủ tục đó.
* **Bộ chuyển Phạm vi Dự án (Dashboard Scope)**:

![Bộ chuyển Phạm vi Dự án và Công việc của tôi](docs/guide-images/user-02-dashboard-scope-tabs.png)

* Nhấn chọn **Dự án đang thực hiện**: Xem danh mục các dự án đang triển khai và tương tác với lưới tiến độ 8 bước.
* Nhấn chọn **Dự án đã thực hiện**: Tra cứu ma trận kết quả pháp lý & bàn giao của các dự án đã hoàn thành (Giấy phép xây dựng, Nghiệm thu PCCC, Nghiệm thu hoàn thành công trình, Giấy chứng nhận quyền sở hữu/Sổ hồng). Hỗ trợ tìm kiếm theo KCN, tỉnh thành, và tự động thu gọn dạng Accordion thông minh trên điện thoại.
* Nhấn chọn **Công việc của tôi**: Chuyển sang màn hình danh sách các đầu việc do chính bạn phụ trách trên tất cả các dự án, lọc theo trạng thái *Chưa bắt đầu, Đang thực hiện, Chờ duyệt, Quá hạn*.

---

### 3. Khởi tạo và Quản lý Hồ sơ Dự án

Quy trình tạo mới một dự án đầu tư xây dựng trên hệ thống DLegal.

![Khởi tạo Dự án Mới](docs/guide-images/user-03-project-create-modal.png)

* **Bước 1**: Tại màn hình Tổng quan, nhấn nút **`+ Tạo dự án`** trên thanh công cụ bên trái.
* **Bước 2 — Điền thông tin pháp lý dự án**:
  * **Mã dự án**: Nhập mã định danh (ví dụ: `D2508`).
  * **Tên dự án**: Nhập tên đầy đủ của dự án đầu tư.
  * **Tên viết tắt**: Tên ngắn gọn dùng hiển thị trên biểu đồ Gantt.
  * **Chủ đầu tư**: Nhập tên pháp nhân Chủ đầu tư.
  * **Khu công nghiệp / Cụm công nghiệp**: Gõ ký tự để sử dụng tính năng **Autocomplete thông minh** chọn nhanh KCN/CCN đã có trong danh mục. Hệ thống tự động điền Tỉnh/Thành phố tương ứng và chống lặp lại thông tin địa chỉ khi xuất báo cáo.
  * **Tỉnh / Thành phố**: Chọn tỉnh/thành nơi thực hiện dự án (trong danh mục 63 tỉnh/thành).
  * **Diện tích đất (ha)** & **Tổng mức đầu tư (Tỷ VNĐ)**.
  * **Cấp công trình**: Chọn *Cấp Đặc biệt, Cấp I, Cấp II, Cấp III, Cấp IV*.
  * **Ngày bắt đầu dự kiến**: Chọn ngày mốc khởi động dự án.
  * **Ảnh phối cảnh & Logo dự án**: Tải lên hình ảnh nhận diện dự án.
* **Bước 3 — Tạo dự án**: Nhấn nút **Tạo dự án**. Hệ thống tự động sao chép Mẫu tiến độ và Mẫu lộ trình chuẩn vào dự án mới.
* **Chỉnh sửa Hồ sơ Dự án**: Drawer chỉnh sửa hồ sơ dự án có độ rộng chuẩn 580px thoáng đãng, bố cục 2 cột khoa học, hàng nút tác vụ rộng rãi không bị cắt góc.

---

### 4. Theo dõi Chi tiết Dự án & Biểu đồ Gantt Thời gian

Màn hình làm việc chi tiết của từng dự án cụ thể.

![Chi tiết Dự án và Biểu đồ Gantt](docs/guide-images/user-04-project-detail-header.png)

* **Thanh Header Thông tin**:
  * Hiển thị Tên dự án, Chủ đầu tư, Vị trí KCN, Quy mô diện tích, Tổng mức đầu tư và Cấp công trình.
  * Nhóm nút tác vụ: **Xuất báo cáo**, **Tùy chỉnh thủ tục**, **Chỉnh sửa thông tin**, **Xóa dự án** (tùy quyền).
* **Biểu đồ Gantt Tổng quan**:
  * Thể hiện trực quan tiến độ 8 thủ tục trên trục thời gian thực.
  * Đường nối mũi tên thể hiện quan hệ ràng buộc phụ thuộc giữa các thủ tục.
  * Thanh màu xanh đậm biểu thị phần trăm đã hoàn thành; thanh mờ biểu thị kế hoạch còn lại.

---

### 5. Lập Kế hoạch & So sánh Baseline / Revision Tiến độ

DLegal hỗ trợ cơ chế quản lý phiên bản tiến độ chuyên nghiệp (Baseline Kế hoạch gốc & các Revision điều chỉnh).

![So sánh Kế hoạch gốc và Revision](docs/guide-images/user-06-plan-history-baseline-revision.png)

* **Bước 1**: Trong màn hình Chi tiết dự án, chọn tab **Lịch sử kế hoạch & thực tế**.
* **Bước 2 — Lưu Kế hoạch gốc (Baseline)**:
  * Với dự án mới, sau khi chốt ngày bắt đầu và thời lượng các bước, nhấn **Lưu kế hoạch**. Lần lưu đầu tiên sẽ xác lập **Kế hoạch gốc bất biến**.
* **Bước 3 — So sánh Kế hoạch gốc vs Revision mới nhất**:
  * Khi có sự điều chỉnh tiến độ trong quá trình thực hiện, hệ thống tự động sinh các phiên bản `R1`, `R2`...
  * Biểu đồ Gantt so sánh hiển thị song song 2 hàng: **Hàng trên là Kế hoạch gốc** và **Hàng dưới là Revision mới nhất**.
  * Bảng đối chiếu mốc chỉ rõ các thủ tục *Đúng tiến độ*, *Bị trễ hạn (kèm số ngày lệch)* hoặc *Hoàn thành sớm*.

---

### 6. Quản lý Kết quả Pháp lý Thủ tục & Nghiệm thu

Theo dõi các văn bản kết quả chốt cuối cùng của từng giai đoạn và 3 hạng mục nghiệm thu công trình độc lập.

![Kết quả Thủ tục và Nghiệm thu](docs/guide-images/user-07-procedure-results.png)

* **Bước 1**: Nhấp chọn tab **Kết quả thủ tục** trong màn hình Chi tiết dự án.
* **Bước 2 — Bảng Kết quả Chốt 8 Thủ tục**:
  * Hiển thị văn bản pháp lý cao nhất đạt được ở mỗi bước (ví dụ: *Quyết định chủ trương đầu tư, Giấy chứng nhận ĐKKD, Quyết định phê duyệt 1/500, Giấy phép Môi trường, Giấy phép Xây dựng*).
  * Xem trực tiếp số hiệu văn bản, ngày ban hành, cơ quan ký duyệt và liên kết tải tệp / link SharePoint.
* **Bước 3 — Ba Hạng mục Nghiệm thu Độc lập**:
  * **Nghiệm thu PCCC**: Văn bản nghiệm thu chấp thuận PCCC của Cục/Phòng Cảnh sát PCCC.
  * **Chạy thử Môi trường**: Giấy xác nhận hoàn thành công trình bảo vệ môi trường.
  * **Nghiệm thu Hoàn thành Công trình (Sở/Bộ Xây dựng)**: Văn bản chấp thuận kết quả nghiệm thu hoàn thành đưa công trình vào sử dụng.

---

### 7. Quản lý & Thực hiện Đầu việc (Work Items)

Danh sách chi tiết các công việc cần thực hiện trong từng bước thủ tục.

![Danh sách Đầu việc theo Thủ tục](docs/guide-images/user-08-work-items-list.png)

* **Bước 1 — Mở danh sách thủ tục**: Nhấp vào tiêu đề thủ tục (ví dụ: *Bước 3. Đấu nối hạ tầng kỹ thuật*) để mở rộng danh sách đầu việc con.
* **Bước 2 — Bảng Đầu việc**:
  * Cột **STT**: Thứ tự công việc.
  * Cột **Tên đầu việc**: Mô tả nội dung công việc.
  * Cột **Người phụ trách**: Hiển thị tên và avatar nhân sự chịu trách nhiệm (hỗ trợ giao 1 hoặc nhiều người). Bấm vào để đổi người phụ trách.
  * Cột **Trạng thái**: *Chưa bắt đầu, Đang thực hiện, Hoàn thành, Không áp dụng*.
  * Cột **Deadline**: Ngày hạn chót hoàn thành đầu việc.
* **Bước 3 — Thêm đầu việc tùy chỉnh**: Nhấn nút **`+ Thêm đầu việc`** ở góc phải tiêu đề thủ tục để bổ sung công việc đặc thù ngoài danh mục chuẩn.

---

### 8. Drawer Chi tiết Đầu việc & Quy trình Check-in

Drawer trượt từ cạnh phải màn hình cung cấp toàn bộ không gian làm việc chuyên sâu cho từng đầu việc.

![Drawer Chi tiết Đầu việc](docs/guide-images/user-09-work-item-drawer.png)

* **Mở Drawer**: Bấm vào tên bất kỳ đầu việc nào trong bảng để mở Drawer chi tiết.
* **Cấu trúc 3 Tab làm việc trong Drawer**:
  1. **Tab 1: Check-in & Tiến độ**:
     * Đánh giá tỷ lệ `%` hoàn thành công việc.
     * Cập nhật **Ngày hoàn thành thực tế** (định dạng chuẩn `dd/mm/yyyy`).
     * Đính kèm tệp kết quả hoặc dán **Link SharePoint** lưu trữ hồ sơ.
     * Ghi nhận kết quả cuối cùng (*Final Result*).
  2. **Tab 2: Hồ sơ & Tài liệu đính kèm**: Quản lý danh mục hồ sơ đầu vào, văn bản đến, văn bản đi và biểu mẫu liên quan.
  3. **Tab 3: Thảo luận & Nhật ký**: Trao đổi nội bộ giữa các thành viên phụ trách và tra cứu lịch sử thay đổi (Audit trail).

![Check-in Tiến độ Đầu việc](docs/guide-images/user-10-work-item-checkin-modal.png)

* **Quy trình Check-in nhanh**: Nhấn nút **Check-in** trên dòng đầu việc để hoàn thành nhanh mà không cần mở toàn bộ Drawer.

---

### 9. Tùy chỉnh Thủ tục (Cấp mới & Điều chỉnh Giấy phép)

DLegal cho phép linh hoạt cấu hình các bước thủ tục áp dụng riêng cho từng dự án.

![Tùy chỉnh Thủ tục Dự án](docs/guide-images/user-11-project-workflow-customization.png)

* **Bước 1**: Trên thanh công cụ chi tiết dự án, nhấn nút **Tùy chỉnh thủ tục**.
* **Bước 2 — Tab Giấy phép cấp mới lần đầu**:
  * Tích chọn hoặc bỏ chọn các bước thủ tục áp dụng cho dự án (ví dụ: dự án thuê nhà xưởng có sẵn có thể bỏ qua bước *Quy hoạch 1/500*).
  * *Lưu ý*: Bỏ chọn chỉ ẩn bước khỏi luồng hiện hành mà không làm mất dữ liệu đã có.
* **Bước 3 — Tab Điều chỉnh giấy phép (`amendment_N`)**:
  * Sử dụng khi dự án bước vào giai đoạn điều chỉnh quy hoạch, mở rộng quy mô hoặc xin điều chỉnh Giấy phép xây dựng.
  * Hệ thống tự động tạo đợt điều chỉnh độc lập kèm danh mục đầu việc và tiến độ riêng.
* **Bước 4**: Nhấn **Lưu cấu hình**.

---

### 10. Xuất Báo cáo Dự án Chuyên nghiệp

Hệ thống hỗ trợ xuất báo cáo tổng hợp tiến độ phục vụ họp giao ban hoặc gửi Chủ đầu tư/Ban Lãnh đạo.

* **Bước 1**: Tại thanh công cụ chi tiết dự án, nhấn nút **Xuất báo cáo**.
* **Bước 2**: Hệ thống tự động tổng hợp toàn bộ dữ liệu dự án thành mẫu báo cáo chuẩn khổ **A4 nằm ngang (Landscape)**, hỗ trợ **Song ngữ Việt - Anh** hoặc **Việt - Trung** tự động theo ngôn ngữ đang chọn.
* **Bước 3 — Nội dung báo cáo**:
  * Thông tin tổng quan và pháp lý dự án (Logo, Chủ đầu tư, Địa điểm KCN/Tỉnh thành được chuẩn hóa không lặp từ).
  * Biểu đồ Gantt tiến độ trực quan phân chia theo mốc tháng và mốc tuần làm việc rõ ràng.
  * Bảng chi tiết toàn bộ các đầu việc với cột STT tinh gọn, hiển thị đầy đủ Người phụ trách, Trạng thái, Revision và Deadline hiện hành.
* **Bước 4**: Nhấn **In / Lưu PDF** để in trực tiếp hoặc lưu thành file PDF chất lượng cao.

---

### 11. Tra cứu Quy trình Đầu tư, Sơ đồ Flowchart & Mindmap

Phân hệ tra cứu tri thức pháp lý đầu tư xây dựng toàn diện.

![Cây Quy trình Đầu tư](docs/guide-images/user-13-investment-roadmap-tree.png)

* **Cây Quy trình Pháp lý 4 Cấp**:
  * Nhấp chọn tab **Quy trình đầu tư** trên thanh điều hướng chính.
  * Cấu trúc phân cấp chuẩn mực: `I` (Giai đoạn) → `1` (Thủ tục) → `1.1` (Bước thực hiện) → `1.1.1` (Đầu việc chi tiết).
  * Xem chi tiết: *Cơ quan thẩm quyền giải quyết, Thời gian luật định tối đa, Căn cứ pháp lý viện dẫn, Thành phần hồ sơ yêu cầu và Kết quả đầu ra*.

![Sơ đồ Khối Quy trình Flowchart](docs/guide-images/user-14-flowchart-interactive.png)

* **Sơ đồ Khối Tương tác (Flowchart)**:
  * Nhấn nút **Sơ đồ quy trình** để mở giao diện `flowchart.html`.
  * Trục tiến độ pháp lý chuẩn hóa từ tuần **`W1 ➔ W28`** (đến mốc Giấy phép xây dựng).
  * Giai đoạn thi công chuyển sang biến số hợp đồng **`TTC`** (Thời gian thi công) ➔ mốc **`THT`** (Hoàn thành thi công) và các mốc nghiệm thu tương đối **`THT + 2~4 tuần`**, **`THT + 6~8 tuần`**.
  * Hỗ trợ phóng to, thu nhỏ, kéo rê và Sidebar tra cứu nhanh thời gian luật định.

![Sơ đồ Tư duy Pháp lý Mindmap](docs/guide-images/user-15-mindmap-interactive.png)

* **Sơ đồ Tư duy (Mindmap)**:
  * Nhấn nút **Sơ đồ tư duy** để mở giao diện `mindmap.html`.
  * Trực quan hóa các nhánh thủ tục pháp lý dưới dạng cây tư duy mở rộng/thu gọn đa tầng.

---

### 12. Thư viện Văn bản Pháp luật & Trình đọc Biểu mẫu DOCX

Kho dữ liệu quy phạm pháp luật và hệ thống biểu mẫu quy chuẩn sẵn sàng sử dụng.

![Thư viện Văn bản Pháp luật](docs/guide-images/user-16-legal-library.png)

* **Tra cứu Văn bản Quy phạm Pháp luật**:
  * Nhấp chọn tab **Thư viện văn bản**.
  * Sử dụng bộ lọc theo **Lĩnh vực** (*Đất đai - quy hoạch, Xây dựng - Đô thị, Môi trường, PCCC...*), **Cơ quan ban hành** (*Quốc hội, Chính phủ, Bộ Xây dựng...*), **Năm ban hành** và **Hiệu lực**.
  * Nhập từ khóa vào ô tìm kiếm để tra cứu nhanh số hiệu hoặc nội dung trích yếu.
* **Danh mục Biểu mẫu Nội bộ & Pháp luật**:
  * Danh mục biểu mẫu chuẩn được phân nhóm khoa học theo 8 bước thủ tục (theo các Nghị định 217/2026/NĐ-CP, Nghị định 207/2026/NĐ-CP...).
  * Bấm nút **Xem** tại bất kỳ biểu mẫu nào để mở **Trình đọc biểu mẫu DOCX trực tuyến**.

![Trình đọc Biểu mẫu DOCX Trực tuyến](docs/guide-images/user-17-docx-viewer-modal.png)

* **Trình đọc Biểu mẫu DOCX Trực tiếp**:
  * Đọc trực tiếp nội dung biểu mẫu `.docx` ngay trên trình duyệt mà không cần cài đặt phần mềm Microsoft Word.
  * Giao diện trang in A4 chuẩn mực.
  * Nhấn **Tải file (.docx)** để tải tệp về máy tính chỉnh sửa.
  * Nhấn **In biểu mẫu** để in tài liệu ra giấy.

---

### 13. Dữ liệu Nội bộ: Danh bạ Đối tác & Danh mục KCN/CCN

Quản lý mạng lưới đối tác chuyên nghiệp và hệ thống cơ sở dữ liệu các Khu/Cụm công nghiệp toàn quốc.

![Danh bạ Đối tác và Cơ quan](docs/guide-images/user-18-internal-partners.png)

* **Danh bạ Đối tác / Cơ quan Quản lý**:
  * Nhấp chọn tab **Dữ liệu nội bộ** → Tab con **Danh bạ Đối tác/Cơ quan**.
  * Phân loại đối tác: *Cơ quan chính quyền, Tư vấn thẩm tra, Tư vấn thiết kế, Khảo sát địa chất, Tư vấn môi trường/PCCC*.
  * Thẻ đối tác hiển thị tóm tắt: Tên đơn vị, Mã số thuế, Chứng chỉ năng lực hoạt động xây dựng, Người liên hệ và Dự án đã hợp tác.
  * Nhấn vào thẻ để mở Drawer xem chi tiết hồ sơ năng lực và tệp đính kèm.

![Danh mục Khu Công nghiệp và Cụm Công nghiệp](docs/guide-images/user-19-internal-industrial-zones.png)

* **Danh mục Khu Công nghiệp / Cụm Công nghiệp**:
  * Chọn tab con **Danh mục KCN/CCN**.
  * Danh sách KCN/CCN toàn quốc được phân chia theo từng tỉnh/thành.
  * **Hồ sơ quy hoạch số hóa**: Mỗi KCN tích hợp sẵn **Quy định quản lý quy hoạch** và **Bản đồ quy hoạch tỷ lệ 1/2000**, kèm liên kết lưu trữ SharePoint tốc độ cao.
  * Nhấn nút **`+ Thêm KCN/CCN`** để bổ sung khu công nghiệp mới vào hệ thống.

---

### 14. Trợ lý Trí tuệ Nhân tạo AI Pháp lý (DLegal AI Bot)

Trợ lý AI thông minh hỗ trợ 24/7 giải đáp nghiệp vụ pháp lý, tra cứu điều khoản luật và rà soát tình trạng dự án.

![Trợ lý AI Pháp lý DLegal](docs/guide-images/user-20-ai-assistant-chatbot.png)

* **Bước 1 — Kích hoạt Bot**: Nhấn vào biểu tượng **Trợ lý AI** nổi ở góc dưới bên phải màn hình.
* **Bước 2 — Hỏi đáp Nghiệp vụ**:
  * *Hỏi về quy định pháp luật*: Ví dụ: *"Thời gian thẩm định Báo cáo nghiên cứu khả thi dự án nhóm B cấp II là bao nhiêu ngày theo Nghị định 217/2026?"*
  * *Hỏi về dữ liệu dự án*: Ví dụ: *"Dự án D2503 Nhà máy Sợi thun Freetex hiện đang ở bước nào và có đầu việc nào bị trễ hạn không?"*
  * *Hỏi về biểu mẫu & thủ tục*: Ví dụ: *"Cần chuẩn bị những thành phần hồ sơ nào để xin cấp Giấy phép môi trường?"*
* **Bước 3 — Nhận câu trả lời có viện dẫn nguồn**:
  * AI phản hồi tức thì với căn cứ điều khoản luật chính xác và trích dẫn trực tiếp nguồn dữ liệu dự án thực tế.
  * Hỗ trợ ngữ cảnh đa ngôn ngữ (Việt - Anh - Trung) và gợi ý câu hỏi tiếp nối thông minh.

---

### 15. Trải nghiệm Tối ưu trên Thiết bị Di động (Mobile Optimization)

DLegal được thiết kế đáp ứng (Responsive) toàn diện trên mọi kích thước màn hình từ Smartphone (360px – 430px), Tablet (768px – 1024px) đến Desktop màn hình lớn.

* **Cơ chế Accordion Thu gọn / Mở rộng Thông minh**:
  * Trên điện thoại di động, các khối form dài như *Khởi tạo dự án mới* hay *Danh sách dự án đã thực hiện* được mặc định thu gọn dạng thanh tiêu đề kèm nút mở rộng.
  * Người dùng chạm vào thanh để mở ra khi cần thao tác và thu lại để giữ màn hình luôn thoáng, không phải cuộn trang quá dài.
* **Drawer Chạm Cảm ứng & Nút Tác vụ Đồng bộ**:
  * Toàn bộ Drawer chi tiết đầu việc, chỉnh sửa KCN/CCN hay hồ sơ đối tác tự động mở rộng `100vw` vừa vặn màn hình điện thoại.
  * Các hàng nút bấm và ô nhập liệu được chuẩn hóa chiều cao cảm ứng (`44px` touch-friendly), thao tác bấm ngón tay chính xác và không bị che khuất.
* **Điều hướng Nhanh & Lướt Bảng Mượt mà**:
  * Bảng dữ liệu tiến độ và Gantt chart hỗ trợ cuộn ngang độc lập, không làm trôi bố cục trang.
  * Header di động tích hợp menu trượt gọn gàng để chuyển nhanh giữa các phân hệ Tổng quan, Quy trình, Thư viện và Dữ liệu nội bộ.

---

## TỔNG KẾT & THÔNG TIN HỖ TRỢ

Hệ thống **DLegal** được xây dựng nhằm mục tiêu chuẩn hóa, minh bạch và nâng cao tối đa hiệu quả quản lý pháp lý dự án đầu tư xây dựng.

* **Trang chủ Ứng dụng**: [https://legal.dacvn.top](https://legal.dacvn.top)
* **Kênh hỗ trợ kỹ thuật nội bộ**: Ban Công nghệ Thông tin & Ban Pháp lý Dự án DAC / DINCO.
