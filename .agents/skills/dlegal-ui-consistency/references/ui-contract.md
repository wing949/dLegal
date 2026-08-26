# Hợp đồng giao diện DLegal

## 1. Nguồn chuẩn

- Token: `assets/css/00-design-tokens.css`
- CSS nền và khung ứng dụng: `assets/css/00-base.css`
- Dashboard, dự án, Gantt: `assets/css/10-tracker.css`
- Thư viện văn bản: `assets/css/20-library.css`
- Quy trình đầu tư: `assets/css/30-roadmap.css`
- Bản in/báo cáo: `assets/css/40-print-forms.css`
- Theme luồng nghiệp vụ: `assets/css/50-workflow-theme.css`
- Responsive dùng chung: `assets/css/60-mobile.css`
- AI BOT: `assets/css/70-chatbot.css`
- Danh bạ nội bộ: `assets/css/90-internal-directory.css`
- Chi tiết đầu việc/check-in: `assets/css/90-project-workflow.css`
- Cổng đăng nhập/quản trị user: `assets/css/auth-portal.css`

Thứ tự stylesheet trong `app.html` là một phần của hợp đồng cascade. Không đổi thứ tự nếu chưa kiểm tra toàn bộ trang.

## 2. Typography

Chỉ dùng token:

| Vai trò | Token | Giá trị |
|---|---|---:|
| Nhãn rất nhỏ | `--font-size-label` | 10px |
| Chú thích | `--font-size-xs` | 11px |
| Nội dung bảng gọn | `--font-size-sm` | 12px |
| Nội dung compact | `--font-size-compact` | 13px |
| Nội dung chuẩn | `--font-size-base` | 14px |
| Tiêu đề component | `--font-size-md` | 16px |
| Tiêu đề section | `--font-size-lg` | 20px |
| Tiêu đề trang | `--font-size-xl` / `--font-size-giant` | 24px / 28px |

Chỉ dùng weight 400/500/600/700 qua token. Không đặt `font-size` trực tiếp bằng px/rem trong stylesheet thành phần. `60-mobile.css` không được chứa thuộc tính typography.

## 3. Hình học component

- Card lớn, modal, dialog, drawer: `--radius-card` = 6px.
- Input, select, button, thẻ con: `--radius-control` = 5px.
- Badge trạng thái: `--radius-pill` = 999px.
- Khoảng cách chỉ dùng token `--space-1` đến `--space-6` (4/8/12/16/20/24px).
- **Chiều cao Form Controls & Buttons**:
  - Chuẩn form/modal/drawer: BẮT BUỘC dùng `--control-height-md` (38px) với `box-sizing: border-box;`. Mọi input, select, button, link button, upload button trên cùng hàng phải có cùng chiều cao 38px chính xác.
  - Compact/Table toolbar: `--control-height-sm` (32px).
  - Mobile/Touch: `--control-height-touch` (44px).
- **Viền Focus Ô Nhập Liệu (Single Sharp Focus Ring)**: Mọi ô input, select, textarea khi `:focus`/`:focus-visible` BẮT BUỘC chỉ hiển thị 1 viền xanh duy nhất, sắc nét, đồng bộ (`outline: 2px solid transparent; outline-offset: 0; border-color: var(--accent-blue); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-blue) 15%, transparent);`). Tuyệt đối không để xảy ra hiện tượng 2 viền (chồng chéo giữa browser native focus outline và custom box-shadow).
- **Dải tiêu đề phân vùng (Section Header Strips)**: Tiêu đề phân vùng có line trên & line dưới phải dùng wrapper `.section-header` với `border-top: 1px solid var(--panel-border); border-bottom: 1px solid var(--panel-border); padding: 6px 0; margin: 2px 0;`. Không đặt các thẻ `<hr>` và `<h4>` trực tiếp thành 3 node riêng trong CSS Grid/Flex.
- **Nút hành động con**: Các nút thêm mục (+ Thêm tài liệu, + Thêm liên hệ, + Thêm hồ sơ) BẮT BUỘC dùng chung style `.btn.btn-outline` (`color-mix` xanh 10%, padding `6px 14px`).
- **Thẻ liên quan / List Items**: Dùng `min-height: 48px`, padding `8px 12px`, `border: 1px solid var(--panel-border)`, `border-radius: var(--radius-control)`, icon cố định `flex: 0 0 auto`.
- Lớp nổi dùng `--z-sticky`, `--z-popover`, `--z-modal`, `--z-toast`; không tự đặt số z-index mới.
- Nút thao tác chính trên mobile dùng `--control-height-touch`.
- Cột cùng chức năng trong một bảng phải có cùng chiều rộng và căn giữa tiêu đề.
- Table phải nằm trong section; đường ngang chạy hết chiều rộng table nhưng không tràn section.

## 4. Responsive

Kiểm tra tối thiểu:

| Nhóm | Kích thước |
|---|---|
| Desktop rộng | 1920 × 1080 |
| Laptop chuẩn | 1366 × 768 |
| Laptop hẹp | 1280 × 720 |
| Mobile chuẩn | 390 × 844 |
| Mobile hẹp | 360 × 800 |

Yêu cầu:

- Khi sửa giao diện Desktop: chỉ sửa riêng cho Desktop, tuyệt đối không làm ảnh hưởng hay thay đổi giao diện Mobile; khi sửa giao diện Mobile: chỉ sửa riêng cho Mobile, tuyệt đối không thay đổi giao diện Desktop.
- Không có horizontal overflow ngoài vùng cuộn có chủ ý.
- Chuyển tab không làm sidebar hoặc khung cha nhảy kích thước.
- Không thu nhỏ font theo breakpoint để “nhét” nội dung.
- Ưu tiên grid/flex tái sắp xếp, `min-width: 0`, `overflow-wrap` và `text-overflow`.
- Nếu bảng không phù hợp mobile, tạo card mobile chuyên dụng thay vì ép tất cả cột.
- Native select dài phải được kiểm tra trạng thái mở; tránh menu phá bố cục.

## 5. Accessibility và tương tác

- Button luôn có `type="button"` nếu không submit form.
- Icon trang trí dùng `aria-hidden="true"`.
- Nút chỉ có icon phải có `aria-label`.
- Không tắt outline; bổ sung `:focus-visible` rõ ràng.
- Thành phần click bằng chuột phải dùng được bằng bàn phím.
- Không dùng màu sắc làm dấu hiệu duy nhất cho trạng thái.

## 6. Quy tắc cascade

1. Tìm selector hiện có bằng `rg`.
2. Xác định file sở hữu component.
3. Kiểm tra specificity và thứ tự tải.
4. Sửa rule gốc hoặc thêm modifier hẹp.
5. Chỉ dùng `!important` cho trạng thái/bố cục kế thừa khó tháo gỡ; không dùng cho typography.
6. Không thêm selector toàn cục như `header {}` trong stylesheet phân hệ.

## 7. Nghiệm thu

Chạy:

```text
npm run test:ui-design
git diff --check
```

Sau đó chạy test nghiệp vụ tương ứng trong `package.json`. Với thay đổi nhìn thấy được, live test Production hoặc preview và ghi lại:

- viewport;
- kích thước component chính;
- trạng thái overflow;
- thao tác click/focus;
- dữ liệu hiển thị;
- sự ổn định khi chuyển tab hoặc reload.
