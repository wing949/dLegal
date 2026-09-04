# SỔ TAY GHI CHÚ ĐIỀU CHỈNH ĐẦU VIỆC & QUY TRÌNH PHÁP LÝ DLEGAL
> **Mục đích:** Ghi nhận các điểm chốt điều chỉnh danh mục đầu việc, biểu mẫu, thứ tự quy trình theo Nghị định 217/2026/NĐ-CP và Nghị định 105/2025/NĐ-CP trước khi tiến hành sửa đổi mã nguồn.  
> **Nguyên tắc:** **Chỉ ghi nhận và chốt phương án tại file này — Chưa sửa code cho đến khi hoàn tất rà soát toàn diện.**

---

## NGUYÊN TẮC KIẾN TRÚC & ĐIỀU KIỆN ÁP DỤNG HỆ THỐNG

### 1. Đồng bộ hóa toàn diện với Cài đặt Quản trị Hệ thống (Admin Settings)
* Toàn bộ các thay đổi về danh mục đầu việc, mã key, tên gọi chuẩn hóa, biểu mẫu đính kèm, căn cứ pháp lý và thứ tự luồng công việc **BẮT BUỘC phải được cập nhật đồng bộ vào Module Quản trị Hệ thống** *(Admin Master Catalog / Workflow Settings)*.
* Không sửa cục bộ dạng hardcode; đảm bảo tính nhất quán dữ liệu nguồn (*single source of truth*) giữa Cài đặt quản trị và Giao diện theo dõi dự án thực tế của người dùng (*Project Tracker / Workflow Runtime*).

### 2. Cơ chế Hiển thị Động theo Thuộc tính Dự án (Context-Aware Dynamic Rendering)
Hệ thống ứng dụng mới bắt buộc phải có cơ chế **tự động phân tích thông tin đầu vào của dự án để hiển thị đúng đầu việc phù hợp, ẩn hoàn toàn các đầu việc không áp dụng**, dựa trên 3 tiêu chí cốt lõi:
1. **Dựa vào Quy mô diện tích đất (`area_ha`) & Vị trí:**
   * **Dự án dưới 10 ha (trong KCN/CCN đã có QH phân khu 1/2000):** Tự động hiển thị quy trình **Quy hoạch Tổng mặt bằng 1/500 rút gọn** *(Tờ trình chấp thuận TMB 1/500, Bản vẽ TMB 1/500, Thuyết minh TMB 1/500, Dự thảo văn bản chấp thuận của BQL KCN)*.
   * **Dự án từ 10 ha trở lên (hoặc ngoài KCN):** Tự động hiển thị quy trình **Đồ án Quy hoạch chi tiết xây dựng 1/500 đầy đủ** *(Tờ trình thẩm định/phê duyệt đồ án QH chi tiết, Bản vẽ & Thuyết minh đồ án QH chi tiết, Dự thảo Quyết định duyệt kèm Quy định quản lý và Tờ trình Mẫu 07)*.
2. **Dựa vào Cấp công trình (`construction_grade`):**
   * **Công trình Cấp II trở lên** *(Diện tích sàn $\ge 20.000\text{ m}^2$ hoặc nhịp kết cấu lớn $\ge 100\text{ m}$ theo QCVN 03:2022/BXD):* **Hiển thị** đầu việc `bim_data` *(Dữ liệu BIM)* theo lộ trình bắt buộc của Chính phủ.
   * **Công trình Cấp III, Cấp IV:** **Tự động ẩn** đầu việc `bim_data` để tinh gọn checklist.
3. **Dựa vào Điều kiện Miễn GPXD (`is_permit_exempt`):**
   * **Được miễn GPXD** *(Đã qua cơ quan chuyên môn thẩm định BCNCKT tại Bước 5 - Điểm e Khoản 2 Điều 43 Luật XD):* **Ẩn** `permit_request` và `construction_permit_certificate`, chuyển thẳng đến `start_notice` *(Thông báo khởi công gửi trước ngày khởi công tối thiểu 03 ngày làm việc)*.
   * **Phải cấp GPXD:** **Hiển thị** đầy đủ thủ tục nộp đơn xin cấp phép và nhận Giấy phép xây dựng.

---

## DANH SÁCH CÁC ĐIỂM ĐIỀU CHỈNH ĐÃ THỐNG NHẤT

### 1. BƯỚC 1: PHÁP LÝ CHỦ ĐẦU TƯ

#### 1.1. Điều chỉnh đầu việc `irc`
* **Mã key:** `irc`
* **Tên hiện tại:** `IRC (Chấp thuận chủ trương đầu tư)`
* **ĐỔI THÀNH:** 
  > **`IRC (Giấy chứng nhận đăng ký đầu tư)/ Quyết định chấp thuận chủ trương đầu tư`**
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 32, 37, 38 Luật Đầu tư 2020** và **Điều 35, 55 Nghị định 217/2026/NĐ-CP**.
  - **IRC** (*Investment Registration Certificate*) là **Giấy chứng nhận đăng ký đầu tư**, không phải là Chấp thuận chủ trương đầu tư.
  - Dự án FDI trong KCN thường **chỉ cần IRC** (không phải xin Quyết định chủ trương đầu tư theo Khoản 1 Điều 37 Luật Đầu tư). Dùng dấu gạch chéo `/` để thể hiện đúng bản chất quan hệ lựa chọn tùy thuộc quy mô và loại hình dự án.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 1.2. Điều chỉnh đầu việc `land_contract`
* **Mã key:** `land_contract`
* **Tên hiện tại:** `Hợp đồng thuê đất`
* **ĐỔI THÀNH:** 
  > **`Giấy tờ hợp pháp về đất đai (Hợp đồng thuê đất/ Biên bản bàn giao đất trên thực địa/ Trích lục bản đồ địa chính/ Giấy CN QSDĐ)`**
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 55 Nghị định 217/2026/NĐ-CP** (Quy định chi tiết các loại giấy tờ hợp pháp về đất đai để cấp giấy phép xây dựng) và **Luật Đất đai 2024**.
  - Tên cũ chỉ ghi "Hợp đồng thuê đất" là **chưa đủ điều kiện pháp lý** theo Điều 55 NĐ 217/2026 (luật yêu cầu hợp đồng thuê đất phải đi kèm **Biên bản bàn giao mốc giới đất trên thực địa** mới đủ điều kiện cấp GPXD).
  - Tên mới bao quát đầy đủ, chính xác các thành phần hồ sơ đất đai cần nộp, áp dụng linh hoạt cho cả dự án FDI trong KCN (Hợp đồng thuê lại đất + Biên bản bàn giao đất thực địa + Trích lục/GCN QSDĐ KCN) lẫn dự án ngoài KCN.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

---

### 2. BƯỚC 2: QUY HOẠCH TỶ LỆ 1/500 (QUY HOẠCH TỔNG MẶT BẰNG)

#### 2.1. Điều chỉnh đầu việc `submission` (Phân luồng thông minh theo quy hoạch dự án)
* **Mã key:** `submission`
* **Tên hiện tại:** `Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết hoặc TMB 1/500`
* **ĐỀ XUẤT ĐỔI THÀNH (Tự động hiển thị theo thuộc tính dự án):**
  - **Nhánh 1 (Dự án dưới 10ha trong KCN/CCN hoặc khu vực đã có QH phân khu 1/2000):**
    > **`Tờ trình chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)`**
  - **Nhánh 2 (Dự án quy mô lớn / ngoài KCN phải lập quy hoạch chi tiết đầy đủ):**
    > **`Tờ trình thẩm định/phê duyệt đồ án quy hoạch chi tiết xây dựng tỷ lệ 1/500`**
* **Cơ chế xử lý trên ứng dụng (App Logic):**
  - Căn cứ vào thông tin phân loại dự án (Vị trí trong KCN/CCN hay ngoài KCN, diện tích đất < 10ha), ứng dụng sẽ **tự động xác định và hiển thị đúng tên đầu việc cùng biểu mẫu tương ứng**, loại bỏ việc hiển thị tên gộp "hoặc" rườm rà gây khó hiểu cho người dùng.
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 26 Nghị định 217/2026/NĐ-CP** và **Luật Quy hoạch đô thị và nông thôn**.
  - Dự án dưới 10 ha trong KCN đã có quy hoạch phân khu 1/2000 được áp dụng quy trình rút gọn: Chỉ lập và trình **chấp thuận Bản vẽ Tổng mặt bằng tỷ lệ 1/500**, không phải lập, thẩm định và phê duyệt đồ án quy hoạch chi tiết xây dựng.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 2.2. Điều chỉnh đầu việc `drawings_1_500` (Phân luồng thông minh theo quy hoạch dự án)
* **Mã key:** `drawings_1_500`
* **Tên hiện tại:** `Hồ sơ bản vẽ QH 1/500 hoặc TMB 1/500`
* **ĐỀ XUẤT ĐỔI THÀNH (Tự động hiển thị theo thuộc tính dự án):**
  - **Nhánh 1 (Dự án dưới 10ha trong KCN/CCN hoặc khu vực đã có QH phân khu 1/2000):**
    > **`Bản vẽ Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)`**
  - **Nhánh 2 (Dự án quy mô lớn / ngoài KCN phải lập quy hoạch chi tiết đầy đủ):**
    > **`Hồ sơ bản vẽ Quy hoạch chi tiết xây dựng tỷ lệ 1/500`**
* **Cơ chế xử lý trên ứng dụng (App Logic):**
  - Tự động hiển thị tên đầu việc và danh mục kiểm tra bản vẽ tương ứng theo phân luồng dự án (đồng bộ logic với Tờ trình ở mục 2.1).
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 26 Nghị định 217/2026/NĐ-CP**, **Điểm d Khoản 2 Điều 35** và **Điểm b Khoản 1 Điều 38 NĐ 217/2026**.
  - Phân định rành mạch giữa bộ hồ sơ đồ án quy hoạch chi tiết quy mô lớn và bản vẽ tổng mặt bằng rút gọn định vị công trình trong lô đất KCN.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 2.3. Điều chỉnh đầu việc `explanation_1_500` (Phân luồng thông minh theo quy hoạch dự án)
* **Mã key:** `explanation_1_500`
* **Tên hiện tại:** `Thuyết minh QH 1/500 hoặc TMB 1/500`
* **ĐỀ XUẤT ĐỔI THÀNH (Tự động hiển thị theo thuộc tính dự án):**
  - **Nhánh 1 (Dự án dưới 10ha trong KCN/CCN hoặc khu vực đã có QH phân khu 1/2000):**
    > **`Thuyết minh Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)`**
  - **Nhánh 2 (Dự án quy mô lớn / ngoài KCN phải lập quy hoạch chi tiết đầy đủ):**
    > **`Thuyết minh đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500`**
* **Cơ chế xử lý trên ứng dụng (App Logic):**
  - Tự động hiển thị tên đầu việc và danh mục rà soát thuyết minh đồng bộ với Tờ trình (mục 2.1) và Bản vẽ (mục 2.2).
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 26 Nghị định 217/2026/NĐ-CP** và **Luật Quy hoạch đô thị và nông thôn**.
  - Đảm bảo tính nhất quán của bộ ba thành phần hồ sơ quy hoạch cốt lõi: Tờ trình – Bản vẽ – Thuyết minh.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 2.4. Điều chỉnh đầu việc `draft_approval` (Dự thảo văn bản theo phân luồng thẩm định & phê duyệt)
* **Mã key:** `draft_approval`
* **Tên hiện tại:** `Dự thảo quyết định phê duyệt Quy hoạch tổng mặt bằng hoặc quy hoạch chi tiết xây dựng của cơ quan chuyên môn`
* **ĐỀ XUẤT ĐỔI THÀNH (Tự động hiển thị theo thuộc tính dự án):**
  - **Nhánh 1 (Dự án dưới 10ha trong KCN/CCN áp dụng Quy hoạch Tổng mặt bằng 1/500 rút gọn):**
    > **`Dự thảo Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500)`**
    *(Đính kèm dự thảo văn bản chấp thuận của Ban Quản lý KCN)*
  - **Nhánh 2 (Dự án lập đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 đầy đủ):**
    > **`Dự thảo Quyết định phê duyệt đồ án QH chi tiết 1/500 (kèm Dự thảo Quy định quản lý và Tờ trình Mẫu 07)`**
* **Chi tiết thành phần hồ sơ dự thảo cần rà soát cho Nhánh 2 (Đồ án QH chi tiết có thẩm định & phê duyệt):**
  1. **Dự thảo Quyết định phê duyệt đồ án quy hoạch chi tiết 1/500** *(Mẫu số 08 Phụ lục III - UBND cấp có thẩm quyền ban hành)*: Quy định các chỉ tiêu kiến trúc, mật độ, tầng cao, cốt nền, khoảng lùi, chỉ giới...
  2. **Dự thảo Quy định quản lý theo đồ án quy hoạch chi tiết** *(ban hành kèm Quyết định phê duyệt theo Điều 35 Luật Quy hoạch đô thị)*: Quy chuẩn quản lý xây dựng thực tế.
  3. **Dự thảo Tờ trình đề nghị phê duyệt quy hoạch của Cơ quan thẩm định** *(Mẫu số 07 Phụ lục III - Cơ quan thẩm định trình UBND)*: Soạn sẵn khung để Sở Xây dựng/Phòng QLĐT hoàn thiện trình UBND phê duyệt nhanh chóng.
* **Cơ chế xử lý trên ứng dụng (App Logic):**
  - Tự động hiển thị tên đầu việc và cung cấp đúng biểu mẫu tài liệu tương ứng (Nhánh 1: Dự thảo văn bản chấp thuận; Nhánh 2: Mẫu 07, Mẫu 08 Phụ lục III và Quy định quản lý).
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 26 Nghị định 217/2026/NĐ-CP**; **Điều 28, 33, 34 Luật Xây dựng**; **Điều 35 Luật Quy hoạch đô thị và nông thôn**; Hệ thống biểu mẫu Phụ lục III.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 2.5. Điều chỉnh đầu việc `cdt_legal` (Đồng bộ tên gói hồ sơ pháp lý CĐT kế thừa từ Bước 1)
* **Mã key:** `cdt_legal` *(kế thừa tự động `isAutoFromStep1: true` tại Bước 2, Bước 4, Bước 5 và Bước 8)*
* **Tên hiện tại:** `Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)`
* **ĐỔI THÀNH:** 
  > **`Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)`**
* **Lý do & Tính nhất quán:**
  - Đồng bộ chuẩn hóa 100% với việc đã đổi tên đầu việc `land_contract` tại Bước 1 (Mục 1.2).
  - Phản ánh đúng bản chất gói tài liệu kế thừa (bao gồm: Hợp đồng thuê lại đất, Biên bản bàn giao mốc giới đất thực địa, Trích lục bản đồ địa chính hoặc Giấy CN QSDĐ theo Điều 55 NĐ 217/2026).
  - Áp dụng đồng bộ tên mới này tại **tất cả các bước có kế thừa `cdt_legal`** (Bước 2, Bước 4, Bước 5, Bước 8).
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 2.6. Điều chỉnh đầu việc `gis_database` (Ghi chú điều kiện áp dụng theo địa phương)
* **Mã key:** `gis_database` (Bước 2: Quy hoạch 1/500)
* **Tên hiện tại:** `Cơ sở dữ liệu GIS`
* **ĐỔI THÀNH:** 
  > **`Cơ sở dữ liệu GIS (tùy địa phương)`**
* **Ghi chú điều kiện áp dụng & Căn cứ pháp lý:**
  - Căn cứ **Điều 8 Nghị định 217/2026/NĐ-CP** (quy định về xây dựng cơ sở dữ liệu số hóa, mô hình thông tin quản lý quy hoạch và xây dựng).
  - **Thực tế áp dụng:** Thành phần cơ sở dữ liệu GIS (các tệp không gian shapefile `.shp`, geodatabase) chỉ bắt buộc tại các địa phương đã vận hành Hệ sinh thái số / Cổng dữ liệu thông tin địa lý GIS cấp tỉnh/thành phố (ví dụ: Hà Nội, TP.HCM, Bình Dương, Đà Nẵng...) hoặc các KCN kiểu mới áp dụng quản lý hạ tầng thông minh.
  - Đối với phần lớn các tỉnh thành còn lại hoặc các dự án công nghiệp thông thường trong KCN, thành phần này **không bắt buộc** trong bộ hồ sơ nộp thẩm định/chấp thuận.
  - **Ý nghĩa UX:** Việc thêm hậu tố `(tùy địa phương)` giúp chủ đầu tư và kỹ sư nhận biết đây là mục có điều kiện (optional/conditional), tránh hiểu nhầm là hồ sơ bắt buộc 100% dẫn đến tắc nghẽn thủ tục khi địa phương không yêu cầu.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

---

### 3. BƯỚC 5: THẨM ĐỊNH BCNCKT VÀ PHÊ DUYỆT DỰ ÁN (THIẾT KẾ CƠ SỞ)

#### 3.1. Điều chỉnh đầu việc `basic_design_docs` (Bản vẽ TKCS)
* **Mã key:** `basic_design_docs` (Bước 5: Thẩm định BCNCKT)
* **Tên hiện tại:** `Bản vẽ thiết kế cơ sở`
* **ĐỔI THÀNH:** 
  > **`Bản vẽ thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)`**
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 20 Nghị định 217/2026/NĐ-CP** và **Điểm h Khoản 2 Điều 35 NĐ 217/2026**.
  - Quy định rõ 4 bộ môn kỹ thuật cốt lõi cấu thành bộ bản vẽ thiết kế cơ sở giúp kỹ sư và CĐT rà soát kiểm soát đủ thành phần, tránh bị trả hồ sơ do thiếu bản vẽ bộ môn khi nộp cơ quan chuyên môn / Ban Quản lý KCN thẩm định.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 3.2. Điều chỉnh đầu việc `basic_design_explanation` (Thuyết minh TKCS)
* **Mã key:** `basic_design_explanation` (Bước 5: Thẩm định BCNCKT)
* **Tên hiện tại:** `Thuyết minh Thiết kế cơ sở`
* **ĐỔI THÀNH:** 
  > **`Thuyết minh thiết kế cơ sở (Kiến trúc, Kết cấu, MEP, Hạ tầng kỹ thuật)`**
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 20 Nghị định 217/2026/NĐ-CP**. Thuyết minh phải đi kèm và giải trình chi tiết đồng bộ tương ứng cho toàn bộ 4 bộ môn kỹ thuật của hồ sơ bản vẽ.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 3.3. Điều chỉnh đầu việc `approval_1_500` (Kế thừa và phân luồng hiển thị đồng bộ từ Bước 2)
* **Mã key:** `approval_1_500` *(tài liệu căn cứ đầu vào kế thừa từ Bước 2 tại Bước 5 và Bước 8)*
* **Tên hiện tại:** `Văn bản chấp thuận QH 1/500 + bản vẽ` (hoặc `Văn bản chấp thuận Quy hoạch 1/500 + bản vẽ Quy hoạch được chấp thuận`)
* **ĐỀ XUẤT ĐỔI THÀNH (Tự động hiển thị đồng bộ theo phân luồng quy hoạch Bước 2):**
  - **Nhánh 1 (Dự án dưới 10ha trong KCN/CCN áp dụng Quy hoạch Tổng mặt bằng 1/500 rút gọn):**
    > **`Văn bản chấp thuận Quy hoạch Tổng mặt bằng (tỷ lệ 1/500) kèm bản vẽ được duyệt`**
  - **Nhánh 2 (Dự án lập đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 đầy đủ):**
    > **`Quyết định phê duyệt đồ án Quy hoạch chi tiết xây dựng tỷ lệ 1/500 kèm bản vẽ được duyệt`**
* **Cơ chế xử lý trên ứng dụng (App Logic):**
  - Tự động map và kế thừa từ văn bản kết quả của Bước 2. Tên gọi hiển thị tại Bước 5 (Thẩm định BCNCKT) và Bước 8 (Cấp GPXD) sẽ tự động thay đổi tương ứng theo phân luồng đã chọn ở Bước 2, tránh việc dùng tên gộp hoặc tên cứng nhắc sai lệch hình thức văn bản thực tế.
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điểm d Khoản 2 Điều 35** và **Khoản 1 Điều 38 Nghị định 217/2026/NĐ-CP** (hồ sơ thẩm định BCNCKT phải kiểm tra sự phù hợp với quy hoạch chi tiết xây dựng hoặc quy hoạch tổng mặt bằng đã được phê duyệt/chấp thuận).
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 3.4. Điều chỉnh đầu việc `bim_data` (Điều kiện hiển thị theo cấp công trình)
* **Mã key:** `bim_data` (Bước 5: Thẩm định BCNCKT)
* **Tên hiện tại:** `Dữ liệu BIM`
* **ĐỔI THÀNH:** 
  > **`Dữ liệu BIM (áp dụng đối với công trình cấp II trở lên)`**
* **Điều kiện & Logic xử lý trên ứng dụng (App Logic):**
  - **Chỉ hiển thị đầu việc này khi thông tin đầu vào của dự án là công trình từ Cấp II trở lên** (ví dụ: tổng diện tích sàn xây dựng $\ge 20.000\text{ m}^2$, hoặc nhịp kết cấu $\ge 100\text{ m}$ theo QCVN 03:2022/BXD và Thông tư 06/2021/TT-BXD).
  - Đối với các công trình quy mô Cấp III, Cấp IV thông thường: Ứng dụng **tự động ẩn (hidden)** đầu việc này khỏi checklist để không làm rối hồ sơ và không gây tắc nghẽn tiến độ.
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điều 8 Nghị định 217/2026/NĐ-CP** và **Quyết định số 258/QĐ-TTg của Thủ tướng Chính phủ** phê duyệt Lộ trình áp dụng Mô hình thông tin công trình (BIM) trong hoạt động xây dựng (chỉ bắt buộc đối với công trình từ cấp II trở lên).
* **Trạng thái code:** `[CHƯA SỬA CODE]`

---

### 4. BƯỚC 6: THIẾT KẾ XÂY DỰNG TRIỂN KHAI SAU PHÊ DUYỆT (TK BVTC)
* **Vấn đề:** Thứ tự hiện tại bị ngược logic (Quyết định duyệt dự án nằm ở số 5; Thông báo thẩm định của CĐT nằm ở số 2 trước cả Bản vẽ và Thuyết minh đã thẩm tra).
* **THỐNG NHẤT SẮP XẾP LẠI THỨ TỰ:**
  1. **`project_approval`**: Quyết định phê duyệt dự án đầu tư *(Mẫu số 09 Phụ lục I NĐ 217 - Căn cứ pháp lý đầu vào)*
  2. **`construction_reviewed_drawings`**: Bản vẽ TKXD sau phê duyệt đã được thẩm tra *(Đóng dấu thẩm tra Mẫu số 14)*
  3. **`post_approval_design_reviewed_explanation`**: **Thuyết minh TKXD sau khi phê duyệt dự án đã được thẩm tra**
  4. **`construction_review_report`**: Báo cáo kết quả thẩm tra TKXD sau phê duyệt dự án *(Mẫu số 11 Phụ lục I NĐ 217)*
  5. **`post_approval_design_appraisal_notice`**: Thông báo kết quả thẩm định TKXD triển khai sau phê duyệt *(Mẫu số 12 Phụ lục I NĐ 217 của CĐT)*
  6. **`drawing_approval`**: Quyết định phê duyệt thiết kế xây dựng triển khai sau phê duyệt *(Mẫu số 13 Phụ lục I NĐ 217 của CĐT)*

#### 4.1. Điều chỉnh đầu việc `post_approval_design_reviewed_explanation`
* **Mã key:** `post_approval_design_reviewed_explanation` *(Bước 6: TK BVTC)*
* **Tên hiện tại:** `Thuyết minh thiết kế đã được thẩm tra`
* **ĐỔI THÀNH:** 
  > **`Thuyết minh TKXD sau khi phê duyệt dự án đã được thẩm tra`**
* **Lý do:** Đồng bộ chuẩn hóa cấu trúc tên gọi tương ứng với `construction_reviewed_drawings` *(Bản vẽ TKXD sau phê duyệt đã được thẩm tra)* và Báo cáo thẩm tra Mẫu 11 Phụ lục I NĐ 217/2026.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

* **Căn cứ pháp lý:** Điều 39, 41 (Khoản 4, Khoản 5) và Điều 42 Nghị định 217/2026/NĐ-CP.
* *(Ghi chú thêm: Xem xét chuyển `project_approval` về làm kết quả chính thức của Bước 5 khi tiến hành refactor cấu trúc).*
* **Trạng thái code:** `[CHƯA SỬA CODE]`

---

### 5. BƯỚC 7: THẨM ĐỊNH THIẾT KẾ PCCC TẠI CƠ QUAN CÔNG AN

#### 5.1. Điều chỉnh đầu việc `land_docs` (Đồng bộ tên gói hồ sơ pháp lý CĐT)
* **Mã key:** `land_docs` *(Bước 7: Thẩm định PCCC)*
* **Tên hiện tại:** `Giấy tờ đất đai / chủ trương đầu tư`
* **ĐỔI THÀNH:** 
  > **`Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)`**
* **Căn cứ pháp lý & Lý do:**
  - Căn cứ **Điểm a Khoản 4 Điều 9 Nghị định 105/2025/NĐ-CP** (Hồ sơ đề nghị thẩm định thiết kế PCCC phải kèm theo văn bản chấp thuận chủ trương đầu tư hoặc Giấy chứng nhận đăng ký đầu tư hoặc giấy tờ hợp pháp về đất đai).
  - Tên mới chuẩn hóa đồng bộ 100% với tên gói hồ sơ pháp lý CĐT xuyên suốt toàn hệ thống (Bước 1, 2, 4, 5, 8).
  - Về kiến trúc phần mềm: Khi triển khai refactor code sẽ kích hoạt cờ kế thừa tự động `isAutoFromStep1: true` cho Bước 7 để tự động thừa hưởng dữ liệu từ Bước 1, tránh người dùng phải nộp lại một lần nữa.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 5.2. Điều chỉnh đầu việc `fire_design` (Chi tiết hóa các bộ môn nộp Thẩm duyệt PCCC)
* **Mã key:** `fire_design` *(Bước 7: Thẩm định PCCC)*
* **Tên hiện tại:** `Hồ sơ thiết kế thi công thể hiện chi tiết PCCC` (hoặc `Hồ sơ thiết kế kỹ thuật hoặc thiết kế bản vẽ thi công thể hiện các nội dung về PCCC`)
* **ĐỔI THÀNH:** 
  > **`Hồ sơ thiết kế bản vẽ thi công (Kiến trúc, Kết cấu, MEP, Hạ tầng Kỹ thuật, Bản vẽ điện phục vụ PCCC, PCCC)`**
* **Căn cứ pháp lý & Lý do kỹ thuật:**
  - Căn cứ **Khoản 2 & Khoản 4 Điều 9 Nghị định 105/2025/NĐ-CP** và **QCVN 06:2022/BXD**.
  - Cơ quan Cảnh sát PCCC bắt buộc phải kiểm tra đối chiếu an toàn PCCC tổng thể trên toàn bộ các bộ môn:
    1. **Kiến trúc:** Bậc chịu lửa, khoảng cách an toàn ngăn cháy, lối và đường thoát nạn, buồng thang bộ, cửa chống cháy.
    2. **Kết cấu:** Giới hạn chịu lửa của cấu kiện chịu lực (dầm, cột, sàn, vì kèo thép, giải pháp bọc/sơn chống cháy).
    3. **MEP:** Hệ thống hút khói hành lang, cấp gió tạo áp buồng thang, van ngăn cháy (fire damper).
    4. **Hạ tầng kỹ thuật:** Đường giao thông cho xe chữa cháy tiếp cận công trình, bãi đỗ xe chữa cháy, trụ cấp nước chữa cháy ngoài nhà, dung tích bể nước PCCC.
    5. **Điện phục vụ PCCC:** Nguồn điện ưu tiên cấp cho máy bơm chữa cháy, quạt hút khói, đèn chiếu sáng sự cố, thoát nạn.
    6. **PCCC:** Bản vẽ và thuyết minh hệ thống báo cháy tự động, chữa cháy vách tường, chữa cháy tự động Sprinkler.
  - Việc liệt kê rõ ràng 6 cấu phần này giúp Chủ đầu tư và Tư vấn chuẩn bị đầy đủ trọn bộ hồ sơ, tránh bị Cơ quan Công an trả lại hồ sơ vì thiếu các bộ môn đối chiếu an toàn PCCC.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

---

### 6. BƯỚC 8: CẤP GIẤY PHÉP XÂY DỰNG (HOẶC THÔNG BÁO KHỞI CÔNG)

#### 6.1. Logic ẩn/hiện theo tùy chọn Miễn GPXD (App Toggle Logic)
* **Quy tắc điều kiện trên ứng dụng:**
  - **Khi tùy chọn "Miễn GPXD" ĐƯỢC BẬT (`is_permit_exempt: true`):**
    + **ẨN** đầu việc: `permit_request` *(Đơn đề nghị cấp giấy phép xây dựng theo Mẫu 01 Phụ lục II)* và `construction_permit_certificate` *(Giấy phép xây dựng Mẫu 03)*.
    + Danh mục chỉ tập trung chuẩn bị các thành phần hồ sơ thiết kế, PCCC, Môi trường để gửi kèm `start_notice` *(Thông báo khởi công gửi trước ngày khởi công tối thiểu 03 ngày làm việc)*.
  - **Khi tùy chọn "Miễn GPXD" TẮT / KHÔNG BẬT (`is_permit_exempt: false` - dự án phải cấp GPXD):**
    + **HIỂN THỊ** đầu việc: `permit_request` *(Đơn đề nghị cấp giấy phép xây dựng)*.
    + Hiển thị kết quả: `construction_permit_certificate` *(Giấy phép xây dựng)*.
    + Sau khi có GPXD mới tiến hành `start_notice` *(Thông báo khởi công)*.
* **Căn cứ pháp lý:** Điểm e Khoản 2 Điều 43 Luật Xây dựng và Khoản 1 Điều 57 Nghị định 217/2026/NĐ-CP.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 6.2. Giữ `start_notice` ở Bước 8 và bổ sung thời hạn gửi vào tên gọi
* **Mã key:** `start_notice` *(Bước 8: Cấp GPXD / Khởi công)*
* **Tên hiện tại:** `Thông báo khởi công gửi cơ quan thẩm quyền`
* **ĐỔI THÀNH:** 
  > **`Thông báo khởi công gửi cơ quan thẩm quyền (gửi trước ngày khởi công tối thiểu 03 ngày làm việc)`**
* **Ý nghĩa & Vị trí:**
  - Vẫn giữ đầu việc này ở Bước 8 và đặt ở vị trí chốt cuối của bước để khép lại toàn bộ thủ tục pháp lý điều kiện khởi công, sẵn sàng chuyển sang giai đoạn thi công & nghiệm thu (Bước 9).
  - Tên gọi mở ngoặc ghi rõ thời hạn luật định: **gửi trước ngày khởi công tối thiểu 03 ngày làm việc** (theo Phụ lục V Nghị định 207/2026/NĐ-CP và Khoản 3 Điều 43 Luật Xây dựng), đóng vai trò như một lời nhắc nhở nghiệp vụ quan trọng giúp Chủ đầu tư tuân thủ nghiêm ngặt thời hạn hành chính.
* **Căn cứ pháp lý:** Khoản 3 Điều 43 Luật Xây dựng và Phụ lục V Nghị định 207/2026/NĐ-CP.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 6.3. Bổ sung kế thừa `project_approval` (Quyết định phê duyệt dự án Mẫu 09)
* **Mã key:** `project_approval`
* **Đối chiếu hiện trạng mã nguồn (Crosscheck):**
  - Trong cấu trúc code hiện tại (`assets/js/data/project-workflow-catalog.js`, `tracker.js` và `functions/src/work-item-catalog.js`), mã key `project_approval` **đang được xếp ở Bước 6** (chưa có ở Bước 5).
  - Tuy nhiên, theo **Điều 39 Nghị định 217/2026/NĐ-CP**, "Quyết định phê duyệt dự án đầu tư" (Mẫu số 09) bản chất là văn bản do Người quyết định đầu tư (CĐT) ban hành để **kết thúc giai đoạn thẩm định BCNCKT (Bước 5)**.
* **Nội dung điều chỉnh cho Bước 8 (Cấp GPXD):**
  - Căn cứ **Điểm c.1 Khoản 1 Điều 57 Nghị định 217/2026/NĐ-CP**, hồ sơ xin cấp GPXD bắt buộc phải nộp **Quyết định phê duyệt dự án đầu tư** (Mẫu số 09).
  - **Phương án thực thi khi refactor:**
    + **Phương án 1 (Chuẩn kiến trúc):** Chuyển `project_approval` về làm kết quả đầu ra của Bước 5. Khi đó, cả Bước 6 và Bước 8 sẽ **kế thừa tự động từ Bước 5**.
    + **Phương án 2 (Giữ nguyên hiện trạng code):** Vẫn để `project_approval` ở Bước 6. Khi đó, Bước 8 sẽ **kế thừa `project_approval` từ Bước 6 sang Bước 8**.
* **Căn cứ pháp lý:** Điểm c.1 Khoản 1 Điều 57 và Điều 39 Nghị định 217/2026/NĐ-CP.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 6.4. Đồng bộ tên gói hồ sơ pháp lý CĐT `cdt_legal`
* **Mã key:** `cdt_legal` *(kế thừa tự động tại Bước 8)*
* **Tên hiện tại:** `Hồ sơ pháp lý CĐT (IRC, ERC, Hợp đồng thuê đất)`
* **ĐỔI THÀNH:** 
  > **`Hồ sơ pháp lý CĐT (IRC, ERC, Giấy tờ hợp pháp về đất đai)`**
* **Căn cứ pháp lý:** Điểm b Khoản 1 Điều 57 và Điều 55 Nghị định 217/2026/NĐ-CP.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

#### 6.5. Tối ưu hóa / Ẩn các đầu việc thừa trong hồ sơ nộp GPXD
* **Hồ sơ khảo sát địa chất (`geology_report`):** Khoản 1 Điều 57 NĐ 217 không yêu cầu nộp riêng rẽ tập Báo cáo địa chất khi xin GPXD (nội dung này đã nằm trong hồ sơ thiết kế và báo cáo thẩm tra móng). Tự động ẩn hoặc chuyển thành tài liệu nội bộ của CĐT.
* **Văn bản chấp thuận quy hoạch (`approval_1_500`):** Đối với dự án KCN, cơ quan cấp GPXD chính là Ban Quản lý KCN (cơ quan đã trực tiếp chấp thuận Tổng mặt bằng 1/500), do đó chỉ cần tham chiếu số hiệu văn bản hoặc tự động link dữ liệu.
* **Trạng thái code:** `[CHƯA SỬA CODE]`

---

## CÁC ĐIỂM TIẾP TỤC RÀ SOÁT & NOTE THÊM

<!-- Bạn có thể ghi chú thêm các bước tiếp theo vào phần bên dưới -->

### 7. BƯỚC ...: 
* **Mã key:** 
* **Hiện tại:** 
* **Đề xuất đổi thành:** 
* **Lý do / Căn cứ:** 
* **Trạng thái code:** `[CHƯA SỬA CODE]`



