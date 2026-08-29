# Quy tắc Bắt buộc về Giao diện DLegal (UI/UX Consistency Rules)

Quy tắc này áp dụng cho **tất cả** các lần tạo mới hoặc chỉnh sửa giao diện HTML, CSS, JavaScript render, component, modal, drawer, form, bảng biểu trong repo DLegal.

## 1. Không tự tạo CSS / Bảng màu riêng lẻ
- **Màu sắc**: Luôn sử dụng biến `--accent-blue`, `--accent-green`, `--accent-orange`, `--accent-red`, `--panel-bg`, `--card-bg`, `--panel-border`, `--text-primary`, `--text-secondary`, `--text-muted`. Tuyệt đối không viết mã màu HEX trực tiếp (như `#1e293b`, `#2563eb`, `#ddd`).
- **Bo góc (Border Radius)**: Chỉ dùng `--radius-card` (6px) cho card/modal/drawer, `--radius-control` (5px) cho nút/input/select, `--radius-pill` (999px) cho badge. Không viết giá trị px tùy ý.
- **Typography**: Cỡ chữ chỉ dùng qua thang token `--font-size-xs` (11px), `--font-size-sm` (12px), `--font-size-compact` (13px), `--font-size-base` (14px), `--font-size-md` (16px), `--font-size-lg` (20px). Tuyệt đối không viết `font-size: 15px` hay `font-size: 17px`.

## 2. Kích thước Form Controls & Nút bấm trên cùng hàng (Control Heights)
- **Đồng bộ chiều cao bắt buộc**: Mọi ô nhập liệu (`input`, `select`, `textarea`), nút bấm (`button.btn`, `.btn-icon`), nút mở link (`.iz-open-link-btn`) và nút chọn tệp (`.iz-file-input-control`, `.internal-directory-file-picker-btn`) trên cùng một hàng hoặc cùng một form **BẮT BUỘC** phải có cùng chiều cao chuẩn:
  - **Form chuẩn / Modal / Drawer**: `height: var(--control-height-md); min-height: var(--control-height-md); box-sizing: border-box;` (38px).
  - **Bảng compact / Toolbar nhỏ**: `height: var(--control-height-sm); min-height: var(--control-height-sm);` (32px).
  - **Mobile / Touch target**: `min-height: var(--control-height-touch);` (44px).
- **Tuyệt đối không để lệch chiều cao**: Không đặt padding tùy ý khiến input cao 37px trong khi nút cạnh bên cao 38px. Mọi control phải có `box-sizing: border-box` và khai báo rõ `height`/`min-height`.
- **Viền Focus Ô Nhập Liệu (Single Sharp Focus Ring)**:
  - Mọi ô input, select, textarea khi `:focus` hoặc `:focus-visible` **BẮT BUỘC chỉ hiển thị 1 viền xanh duy nhất, sắc nét, đồng bộ với toàn hệ thống UI**.
  - **TUYỆT ĐỐI KHÔNG** để xảy ra hiện tượng 2 viền xanh xếp chồng (do trình duyệt hiển thị đồng thời cả `outline` mặc định có offset 2px và CSS `box-shadow`/`border-color`).
  - Quy tắc CSS chuẩn bắt buộc khi khai báo focus input:
    ```css
    .form-input:focus,
    .form-input:focus-visible {
        outline: 2px solid transparent;
        outline-offset: 0;
        border-color: var(--accent-blue);
        box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-blue) 15%, transparent);
    }
    ```

## 3. Dải Tiêu đề Phân vùng & Line Phân cách (Section Headers & Dividers)
- **Line phân cách ngang**: Dùng `border: 1px solid var(--panel-border)`.
- **Dải tiêu đề phân vùng (có line trên & line dưới)**:
  - BẮT BUỘC gom tiêu đề vào khối `.section-header` / `.iz-section-header` có:
    ```css
    border-top: 1px solid var(--panel-border);
    border-bottom: 1px solid var(--panel-border);
    padding: 6px 0;
    margin: 2px 0;
    ```
  - **TUYỆT ĐỐI KHÔNG** đặt 2 thẻ `<hr>` và 1 thẻ `<h4>` làm 3 phần tử con riêng rẽ trực tiếp trong CSS Grid/Flex có gap lớn, vì sẽ gây cộng dồn khoảng trắng dọc khổng lồ (25-30px mỗi bên).
- **Line phân cách giữa các item**: Dùng `border-top: 1px solid var(--panel-border); padding-top: var(--space-2);`.

## 4. Nút bấm Hành động Con & Nút Thêm mục (Action & Add Buttons)
- **Đồng bộ giao diện nút Thêm**: Các nút thêm mục con trong form/drawer (như `+ Thêm liên hệ`, `+ Thêm tài liệu`, `+ Thêm hồ sơ`, `+ Thêm đầu việc`):
  - BẮT BUỘC dùng chung kiểu `.btn.btn-outline` hoặc `.internal-directory-btn.internal-directory-btn--outline` (nền `color-mix(in srgb, var(--accent-blue) 10%, transparent)`, chữ `var(--accent-blue)`, bo góc `--radius-control`, padding `6px 14px`).
  - **TUYỆT ĐỐI KHÔNG** để dạng text link trơn (không viền, không nền) hoặc tự tạo style nút riêng lẻ gây lệch chuẩn.

## 5. Độ giãn hàng & Nhịp dọc Form (Vertical Rhythm & Row Spacing)
- Khoảng cách giữa các control con / item con trong list: dùng `gap: var(--space-2);` (8px).
- Khoảng cách giữa các form-group: dùng `gap: var(--space-3);` (12px) hoặc `margin-bottom: 12px`.
- Khoảng cách giữa các section lớn: dùng 16px (`var(--space-4)`).
- Thẻ danh sách / Related Cards (`.iz-related-item`, card liên kết): BẮT BUỘC có `min-height: 48px`, padding `8px 12px`, icon cố định `flex: 0 0 auto`, căn giữa `align-items: center`.

## 6. Phân tách Desktop và Mobile
- Khi sửa giao diện Desktop: chỉ sửa riêng Desktop, tuyệt đối không làm ảnh hưởng Mobile.
- Khi sửa giao diện Mobile: chỉ sửa trong `assets/css/60-mobile.css`, chỉ thay đổi layout flex/grid/spacing, **tuyệt đối không thay đổi font-size hay typography**.

## 7. Định dạng ngày hiển thị
- **Ngày hiển thị cho người dùng**: BẮT BUỘC dùng `dd/MM/yyyy`.
- Dữ liệu ngày kỹ thuật, API và Firestore/RPC giữ ISO `yyyy-MM-dd`; chỉ chuyển đổi tại ranh giới giao diện.
- Không hiển thị trực tiếp `input[type="date"]` ở nơi yêu cầu định dạng cố định, vì trình duyệt có thể hiển thị theo vùng máy người dùng. Dùng ô hiển thị `dd/MM/yyyy` cùng native date picker ẩn để vẫn giữ trải nghiệm chọn lịch.

## 8. Kiểm tra Tự động Bắt buộc
Trước khi kết thúc bất kỳ tác vụ thêm mới/sửa đổi UI:
1. Chạy `npm run test:ui-design` để kiểm tra vi phạm design tokens.
2. Chạy `git diff --check` và kiểm tra an toàn UTF-8 tiếng Việt có dấu.
3. Tham khảo catalog chi tiết tại `/.agents/skills/dlegal-ui-consistency/references/component-catalog.md`.

