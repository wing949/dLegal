# UI/UX Audit — 19/08/2026

## Phạm vi và phương pháp

Đợt rà soát bao phủ Auth, User App, Quản trị hệ thống, Quy trình đầu tư, Thư viện văn bản, Dữ liệu nội bộ, Chi tiết dự án/đầu việc, Mẫu tiến độ, Mindmap, Flowchart và trang 404. Kiểm tra gồm mã nguồn, cascade CSS, contract test và quan sát ở 1920/1366/390 px. Không thay đổi nghiệp vụ, API hoặc dữ liệu.

## Design language hiện hữu

- Font: Inter; thang chữ `10/11/12/13/14/16/20/24/28px` trong `assets/css/00-design-tokens.css`.
- Khoảng cách: lưới `4/8/12/16/20/24px`; control `32/38/44px`; bo góc `5px` cho control và `6px` cho card.
- Màu thao tác: xanh DLegal `--accent-blue`; trạng thái dùng xanh lá/cam/đỏ; surface dùng nền trắng hoặc nền theo theme.
- User App dùng `00-base.css` và stylesheet theo module. Auth/Admin dùng `auth-portal.css` với alias `--auth-*`. Hai shell đã dùng cùng font, scale chữ và core radius nhưng chưa dùng chung toàn bộ token trạng thái.

## Reference UI

1. **Dashboard dự án**: KPI, toolbar, sidebar và thao tác chính của User App.
2. **Quản trị > Người dùng**: form control, bảng, trạng thái tải/lỗi/rỗng và toolbar công việc.
3. **Dữ liệu nội bộ > Đối tác/KCN**: card dữ liệu dày, divider, metadata và action gọn.
4. **Auth portal**: dialog native, form validation và touch target 44px.

Các màn hình đặc thù như Flowchart/Mindmap là tài liệu trực quan; chúng giữ bố cục chuyên môn riêng nhưng phải có điểm vào, màu, typography điều khiển và tỷ lệ đọc được như sản phẩm chính.

## Phát hiện đã xác nhận

### Cần sửa trong đợt này

1. **Mindmap không đọc được lúc mở**: Markmap fit toàn bộ dữ liệu pháp lý dài vào viewport, khiến scale khoảng `0.17–0.29` ở 1366px. Cần mở ở mức phân cấp hữu dụng, vẫn giữ zoom/pan và toàn bộ dữ liệu.
2. **404 nằm ngoài language shell**: dùng style/màu/focus tự định nghĩa và không có locale picker, trong khi Auth/User/Admin đều có i18n chung.
3. **Token interactive chưa hoàn chỉnh**: focus ring, shadow control/card và transition được lặp lại khác nhau giữa `00-base.css` và `auth-portal.css`. Điều này tạo biến thể không cần thiết cho cùng một trạng thái focus/hover.
4. **Contract mobile bị lỗi giả**: kiểm thử KCN/CCN chặn cache version `20260819-04` dù CSS touch target đã có; regex version cần theo phiên bản hiện hành.

## Ma trận visual chi tiết

| Hạng mục | Kết quả rà soát | Chuẩn hóa trong đợt này |
| --- | --- | --- |
| Icon | Toàn bộ giao diện sản phẩm dùng Font Awesome 6; không có thư viện icon cạnh tranh. Kích thước inline/control và cờ ngôn ngữ trước đây bị lặp bằng số cứng. | Thêm token icon `14/16px` và kích thước cờ; nút ngôn ngữ là control tròn, nhãn vẫn còn cho screen reader. |
| Typography | Inter và thang `10–28px` đã là chuẩn chung; không phát hiện font riêng hoặc typography trong `60-mobile.css`. | Contract kiểm soát mọi `font-size`/`font-weight` qua token; không đưa typography vào breakpoint mobile. |
| Card và elevation | KPI User, card dữ liệu nội bộ, card Admin và toast từng dùng shadow không đồng nhất. | Surface tĩnh dùng `--shadow-sm`, overlay/toast dùng `--shadow-md`; card giữ `--radius-card`. Hover card dữ liệu nội bộ cũng chuyển về elevation token. |
| Button, input, select | Có các lớp theo mật độ nghiệp vụ hợp lệ: `btn`, `auth-button`, `pwi-button`, `internal-directory-btn`, `tracker-primary-btn`. Không gộp class để tránh thay đổi layout/luồng. | Dùng cùng scale control `32/38/44px`, token icon inline và focus ring; desktop form mặc định 38px, mobile auth/admin 44px touch target. |
| Badge, tag, chip | Badge nền có cùng primitive trong User App; tag tài liệu/tiến độ còn biến thể theo ngữ cảnh dữ liệu. | Chuẩn hóa chiều cao tối thiểu, gap và padding của badge chung; giữ màu semantic theo trạng thái nghiệp vụ. |
| Navigation | Sidebar User từng dùng active fill đặc, Admin dùng active soft surface; tab nội bộ/chi tiết dự án dùng underline cho sub-navigation. | Sidebar User đổi về soft-blue active giống Admin. Underline chỉ giữ ở tab cục bộ để phân biệt điều hướng cấp hai. |
| Modal, drawer, tooltip, toast | Các loại modal/drawer phản ánh scope khác nhau; toast Auth và Project Workflow khác elevation/radius. | Không hợp nhất modal có luồng riêng; áp dụng cùng radius/elevation và z-index token cho toast, giữ hierarchy của từng module. |
| Table, list, grid | Bảng workflow/Gantt và tài liệu có mật độ riêng; màn hình hẹp chuyển thành row/card thay vì ép cột. | Không đổi dữ liệu hay cấu trúc bảng. Contract giữ row/card responsive và action touch target cho KCN/CCN. |
| Focus, hover, disabled, loading/empty/error/success | Có nhiều focus ring xanh với độ dày/offset khác nhau. Loading/empty/error dùng component theo module nhưng không có lỗi layout ở shell kiểm thử. | Token focus chung `--focus-outline`, `--focus-outline-offset`, `--focus-shadow` được dùng bởi Base, Auth/Admin, Dữ liệu nội bộ và Chi tiết dự án. |
| Màu và motion | Accent xanh DLegal là màu thao tác chung; semantic color ở các shell có tên alias khác nhau. | Bổ sung alias semantic `primary/success/warning/danger/info` và motion `160/200ms`, giữ màu nghiệp vụ hiện hữu. |

## Kết quả sau chỉnh

- **Mindmap**: mở ở hai cấp thay vì fit toàn bộ chi tiết. Kết quả đo trực tiếp: desktop 1366px `scale(1.15)`, mobile 390px `scale(0.79)`; không có tràn ngang và người dùng vẫn zoom/pan để xem cấp sâu.
- **404**: thay style độc lập bằng Auth Portal, có locale picker, `html[lang]` và tiêu đề theo ngôn ngữ; kiểm tra trực tiếp ở 1366/390px.
- **Ngôn ngữ**: menu bàn phím có đủ Việt/English/简体中文. Kiểm tra chuyển ngôn ngữ cập nhật `html[lang]` và title, sau đó khôi phục về tiếng Việt.
- **Shell User/Admin/Auth**: kiểm tra loading/loading-state, header, sidebar, toolbar, card và control ở 1920/1366/390/360px. Không phát hiện overflow ngang ngoài scrollbar hợp lệ của component.
- **Flowchart**: vẫn là artefact tra cứu/print có zoom. Mobile là overview chủ đích, không tràn ngang; không ép chữ nhỏ hơn hoặc thay đổi dữ liệu pháp lý.

### Nợ kỹ thuật cần kiểm soát

1. `10-tracker.css` (hơn 7.000 dòng) và `auth-portal.css` (hơn 5.400 dòng) có nhiều override cùng selector ở desktop/mobile. Không tách file cơ học trong đợt này để tránh thay đổi cascade, nhưng các primitive mới phải đặt tại token/stylesheet sở hữu.
2. Có các lớp button đặc thù (`auth-button`, `tracker-primary-btn`, `internal-directory-btn`, `pwi-button`). Chúng không phải duplicate cần xóa: chiều cao và mật độ khác nhau theo bối cảnh. Chỉ chuẩn hóa state và token nền, không ép một class duy nhất.
3. Flowchart là artefact in/tra cứu có canvas lớn. Desktop hiển thị đủ thông tin, nhưng mobile là overview cần zoom; không nén chữ hoặc sửa dữ liệu pháp lý trong đợt này.

## Kiểm thử

- PASS: UI design-system, UI state, Auth UI, Governance UI, Roadmap UI/localization, Document catalog, Internal data, Project overview/archive, Desktop notifications, I18n, App intelligence, Industrial-zone mobile và Mindmap UI.
- Browser local không có phiên xác thực được cấp cho agent, vì vậy các luồng dữ liệu thật được kiểm tra bằng contract test. Auth, App loading, Admin loading, 404, Mindmap và Flowchart được kiểm tra trực quan trực tiếp.
- Browser breakpoint: 1920/1366/390/360px; không có document horizontal overflow ở các screen được kiểm tra.

## Tiêu chí hoàn thành

- Primitive focus/elevation/transition thống nhất từ token, không phá khác biệt density có chủ đích.
- 404 dùng language shell và visual state cùng Auth.
- Mindmap mở ở tỷ lệ đọc được ở desktop/mobile; có thể zoom/pan để xem toàn bộ.
- Kiểm thử UI liên quan, UTF-8 và `git diff --check` đều qua; desktop/mobile được xem lại sau thay đổi.

## Ngoại lệ có chủ đích

- Flowchart và Mindmap là canvas/tài liệu pháp lý có zoom, không phải card/dashboard. Chúng tuân thủ token font/control và responsive shell, nhưng không sao chép layout dashboard.
- Các button family theo mật độ đặc thù không phải duplicate cần loại bỏ. Bất kỳ lớp mới nào phải sử dụng token visual/state chung thay vì tự đặt font, radius, color, shadow hoặc focus ring.
- Không thay đổi business logic, API, data flow, phân quyền hay dữ liệu hiển thị trong đợt này.
