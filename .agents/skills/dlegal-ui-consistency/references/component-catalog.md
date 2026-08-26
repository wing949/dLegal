# Catalog Thành phần UI Chuẩn DLegal (UI Component Catalog)

Tất cả các chức năng mới (HTML, CSS, JS render) trong DLegal **bắt buộc** tái sử dụng các mẫu component và token dưới đây. Không tự tạo class nút, bảng màu hoặc thẻ riêng lẻ.

---

## 1. Bảng Design Tokens Bắt buộc

```css
/* Màu sắc nền và khung */
--bg-color: #080c14;                                  /* Nền chính (Dark) */
--panel-bg: rgba(13, 20, 35, 0.75);                  /* Nền panel / card / modal */
--panel-border: rgba(255, 255, 255, 0.08);           /* Đường viền, line phân cách */
--card-bg: rgba(22, 32, 54, 0.5);                     /* Nền thẻ con, ô input */
--card-hover-bg: rgba(30, 45, 75, 0.7);               /* Hover thẻ con */

/* Màu chủ đạo & Trạng thái */
--accent-blue: #2f6df6;                               /* Màu hành động chính, active, focus */
--accent-green: #10b981;                              /* Thành công, hoàn thành */
--accent-orange: #f97316;                             /* Đang xử lý, cảnh báo */
--accent-red: #ef4444;                                /* Nguy hiểm, lỗi, xóa */
--accent-gold: #f59e0b;                               /* Chú ý, deadline gấp */

/* Chữ */
--text-primary: #f3f4f6;                              /* Chữ chính */
--text-secondary: #9ca3af;                            /* Chữ phụ, mô tả */
--text-muted: #6b7280;                                /* Chữ mờ, placeholder */

/* Bo góc */
--radius-card: 6px;                                   /* Card lớn, bảng, dialog */
--radius-control: 5px;                                /* Nút bấm, ô input, dropdown */
--radius-pill: 999px;                                 /* Badge trạng thái hình nhộng */
```

---

## 2. Hệ thống Nút bấm (Buttons)

Mọi nút bấm phải có `type="button"` (trừ submit form) và dùng class chuẩn:

```html
<!-- 1. Nút chính (Primary) - Hành động quan trọng nhất của màn hình/modal -->
<button type="button" class="btn btn-primary">
    <i class="fas fa-save" aria-hidden="true"></i>
    <span>Lưu thông tin</span>
</button>

<!-- 2. Nút phụ (Secondary) - Hủy bỏ, Đóng, Quay lại -->
<button type="button" class="btn btn-secondary">
    <span>Hủy bỏ</span>
</button>

<!-- 3. Nút viền mỏng (Outline / Filter / Secondary Action) -->
<button type="button" class="btn btn-outline">
    <i class="fas fa-filter" aria-hidden="true"></i>
    <span>Bộ lọc</span>
</button>

<!-- 4. Nút cảnh báo / Xóa (Danger) -->
<button type="button" class="btn btn-danger">
    <i class="fas fa-trash" aria-hidden="true"></i>
    <span>Xóa dữ liệu</span>
</button>

<!-- 5. Nút icon nhỏ gọn (Action trong bảng hoặc toolbar) -->
<button type="button" class="btn-icon" aria-label="Chỉnh sửa">
    <i class="fas fa-edit" aria-hidden="true"></i>
</button>
```

CSS chuẩn cho nút bấm:
```css
.btn {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 8px 16px;
    border-radius: var(--radius-control);
    font-size: var(--font-size-base);
    font-weight: var(--font-weight-medium);
    cursor: pointer;
    border: 1px solid transparent;
    transition: background-color var(--transition-speed), border-color var(--transition-speed), box-shadow var(--transition-speed), transform var(--transition-speed);
}
.btn:focus-visible {
    outline: 2px solid var(--accent-blue);
    outline-offset: 2px;
}
.btn-primary {
    background: var(--accent-blue);
    color: #ffffff;
    border-color: var(--accent-blue);
    box-shadow: 0 4px 12px rgba(47, 109, 246, 0.28);
}
.btn-primary:hover {
    filter: brightness(1.1);
}
.btn-secondary {
    background: var(--card-bg);
    color: var(--text-primary);
    border-color: var(--panel-border);
}
.btn-secondary:hover {
    background: var(--card-hover-bg);
    border-color: var(--panel-border);
}
.btn-outline {
    background: transparent;
    color: var(--text-primary);
    border-color: var(--panel-border);
}
.btn-outline:hover {
    border-color: var(--accent-blue);
    color: var(--accent-blue);
    background: rgba(47, 109, 246, 0.08);
}
.btn-danger {
    background: var(--accent-red);
    color: #ffffff;
    border-color: var(--accent-red);
}
.btn-danger:hover {
    filter: brightness(1.1);
}
.btn-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: 34px;
    height: 34px;
    border-radius: var(--radius-control);
    background: transparent;
    border: 1px solid var(--panel-border);
    color: var(--text-secondary);
    cursor: pointer;
    transition: color var(--transition-speed), border-color var(--transition-speed), background-color var(--transition-speed);
}
.btn-icon:hover {
    color: var(--text-primary);
    border-color: var(--accent-blue);
    background: rgba(47, 109, 246, 0.08);
}
```

---

---

## 3. Đường Kẻ Phân Chia & Dải Tiêu Đề Phân Vùng (Dividers & Section Header Strips)

```html
<!-- 1. Đường phân cách ngang giữa 2 section chức năng -->
<div class="section-divider"></div>

<!-- 2. Dải tiêu đề phân vùng (có line trên & line dưới tinh gọn) -->
<div class="section-header">
    <h4 class="section-title">Hồ sơ &amp; Tài liệu quy hoạch</h4>
</div>

<!-- 3. Phân cách dọc giữa các nút trong toolbar -->
<div class="toolbar-separator"></div>
```

CSS chuẩn:
```css
.section-divider {
    height: 1px;
    background: var(--panel-border);
    margin: 12px 0;
    border: none;
    width: 100%;
}
.section-header {
    border-top: 1px solid var(--panel-border);
    border-bottom: 1px solid var(--panel-border);
    padding: 6px 0;
    margin: 2px 0;
    width: 100%;
}
.section-title {
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    color: var(--accent-blue);
    text-transform: uppercase;
    letter-spacing: 0.05em;
    margin: 0;
    line-height: 1.2;
}
.toolbar-separator {
    width: 1px;
    height: 20px;
    background: var(--panel-border);
    margin: 0 8px;
    align-self: center;
}
```

---

## 4. Khung Thẻ / Panel Chức Năng (Cards & Panels)

```html
<div class="module-card">
    <div class="module-header">
        <div class="module-heading-group">
            <span class="module-kicker">Phân hệ quản trị</span>
            <h3 class="module-title">Tên chức năng</h3>
        </div>
        <div class="module-actions">
            <button type="button" class="btn btn-outline">Bộ lọc</button>
            <button type="button" class="btn btn-primary">Thêm mới</button>
        </div>
    </div>
    <div class="module-body">
        <p class="module-description">Mô tả hoặc nội dung chính ở đây.</p>
    </div>
</div>
```

CSS chuẩn:
```css
.module-card {
    background: var(--panel-bg);
    border: 1px solid var(--panel-border);
    border-radius: var(--radius-card);
    padding: 16px 20px;
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
}
.module-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding-bottom: 12px;
    margin-bottom: 16px;
    border-bottom: 1px solid var(--panel-border);
    gap: 16px;
}
.module-kicker {
    display: block;
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-bold);
    color: var(--accent-blue);
    text-transform: uppercase;
    letter-spacing: var(--tracking-label);
    margin-bottom: 4px;
}
.module-title {
    font-size: var(--font-size-lg);
    font-weight: var(--font-weight-semibold);
    color: var(--text-primary);
}
.module-actions {
    display: flex;
    align-items: center;
    gap: 8px;
}
```

---

## 5. Form, Ô Nhập Liệu & Nút Hành Động Đồng Trục (Inputs, Selects, Controls & Action Buttons)

```html
<!-- Form Group chuẩn -->
<div class="form-group">
    <label class="form-label" for="projectCode">Mã dự án <span class="required">*</span></label>
    <input type="text" id="projectCode" class="form-input" placeholder="Ví dụ: DA-2026-01" required>
    <span class="form-hint">Mã dự án không trùng lặp trong hệ thống</span>
</div>

<!-- Hàng điều khiển kết hợp Ô nhập + Nút mở link + Nút chọn tệp (cùng chiều cao 38px) -->
<div class="form-control-row">
    <input type="url" class="form-input" placeholder="Nhập link SharePoint...">
    <a href="#" class="btn-icon" title="Mở link"><i class="fa-solid fa-arrow-up-right-from-square"></i></a>
    <label class="btn btn-outline file-picker-btn">
        <i class="fa-solid fa-cloud-arrow-up"></i> <span>Chọn tệp</span>
        <input type="file" hidden>
    </label>
</div>

<!-- Nút hành động con / Thêm mục con -->
<button type="button" class="btn btn-outline">
    <i class="fa-solid fa-plus"></i> <span>Thêm tài liệu</span>
</button>
```

CSS chuẩn:
```css
.form-group {
    display: flex;
    flex-direction: column;
    gap: 6px;
    margin-bottom: 12px;
}
.form-label {
    font-size: var(--font-size-compact);
    font-weight: var(--font-weight-medium);
    color: var(--text-primary);
}
.form-label .required {
    color: var(--accent-red);
}
.form-input,
.form-select,
.form-textarea {
    width: 100%;
    min-height: var(--control-height-md);
    height: var(--control-height-md);
    background: var(--card-bg);
    border: 1px solid var(--panel-border);
    border-radius: var(--radius-control);
    color: var(--text-primary);
    padding: 0 12px;
    font-size: var(--font-size-base);
    font-family: var(--font-ui);
    box-sizing: border-box;
    transition: border-color var(--transition-speed), box-shadow var(--transition-speed);
}
.form-textarea {
    height: auto;
    min-height: 80px;
    padding: 8px 12px;
}
.form-input:focus,
.form-input:focus-visible,
.form-select:focus,
.form-select:focus-visible,
.form-textarea:focus,
.form-textarea:focus-visible {
    outline: 2px solid transparent;
    outline-offset: 0;
    border-color: var(--accent-blue);
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-blue) 15%, transparent);
}
.form-hint {
    font-size: var(--font-size-xs);
    color: var(--text-muted);
}
.form-control-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
}
```
```

---

## 6. Nhãn Trạng Thái (Status Badges)

```html
<span class="badge badge-success">Đã hoàn thành</span>
<span class="badge badge-warning">Đang thực hiện</span>
<span class="badge badge-danger">Quá hạn</span>
<span class="badge badge-neutral">Chưa bắt đầu</span>
```

CSS chuẩn:
```css
.badge {
    display: inline-flex;
    align-items: center;
    padding: 2px 8px;
    border-radius: var(--radius-pill);
    font-size: var(--font-size-xs);
    font-weight: var(--font-weight-semibold);
    line-height: 1.4;
}
.badge-success { background: rgba(16, 185, 129, 0.15); color: var(--accent-green); border: 1px solid rgba(16, 185, 129, 0.3); }
.badge-warning { background: rgba(249, 115, 22, 0.15); color: var(--accent-orange); border: 1px solid rgba(249, 115, 22, 0.3); }
.badge-danger  { background: rgba(239, 68, 68, 0.15);  color: var(--accent-red);    border: 1px solid rgba(239, 68, 68, 0.3); }
.badge-neutral { background: rgba(255, 255, 255, 0.06); color: var(--text-secondary); border: 1px solid var(--panel-border); }
```

---

## 7. Modal / Dialog Chuẩn

```html
<div class="modal-backdrop" role="dialog" aria-modal="true">
    <div class="modal-dialog">
        <div class="modal-header">
            <h3 class="modal-title">Tiêu đề Modal</h3>
            <button type="button" class="btn-icon" aria-label="Đóng modal">
                <i class="fas fa-times" aria-hidden="true"></i>
            </button>
        </div>
        <div class="modal-body">
            <!-- Nội dung form / chi tiết -->
        </div>
        <div class="modal-footer">
            <button type="button" class="btn btn-secondary">Đóng</button>
            <button type="button" class="btn btn-primary">Xác nhận</button>
        </div>
    </div>
</div>
```

CSS chuẩn:
```css
.modal-backdrop {
    position: fixed;
    inset: 0;
    background: rgba(4, 7, 14, 0.75);
    backdrop-filter: blur(6px);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 1000;
    padding: 16px;
}
.modal-dialog {
    background: var(--bg-color);
    border: 1px solid var(--panel-border);
    border-radius: var(--radius-card);
    width: 100%;
    max-width: 600px;
    max-height: 90vh;
    display: flex;
    flex-direction: column;
    box-shadow: var(--shadow-lg);
}
.modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 14px 20px;
    border-bottom: 1px solid var(--panel-border);
}
.modal-title {
    font-size: var(--font-size-md);
    font-weight: var(--font-weight-semibold);
    color: var(--text-primary);
}
.modal-body {
    padding: 20px;
    overflow-y: auto;
    flex: 1 1 auto;
}
.modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 10px;
    padding: 14px 20px;
    border-top: 1px solid var(--panel-border);
    background: var(--panel-bg);
}
```
