# AGENTS.md

## 1. Encoding Safety (Vietnamese UTF-8 Guard)
For any task that reads, writes, edits, generates, refactors, reviews, migrates, or converts text files, always follow the `vietnamese-utf8-guard` skill.
- Always read and write text files as UTF-8.
- Preserve Vietnamese text exactly; never introduce mojibake.
- Validate every modified text file as UTF-8 before finishing.


## 2. UI/UX Style Consistency (Đồng bộ Style Giao diện)
Khi thực hiện bất kỳ thay đổi hoặc tạo mới giao diện (HTML/CSS), luôn tuân thủ nguyên tắc thiết kế thống nhất của ứng dụng:
- **Góc bo (Border Radius)**: Đồng bộ tất cả các thẻ theo thiết kế chung của hệ thống (ví dụ: các card lớn dùng `rounded-2xl` / `16px`, các thẻ con, nút và input cài đặt dùng `rounded-lg` / `8px`).
- **Kích thước & Typography**: Giữ nguyên cỡ chữ, độ đậm (font-weight), màu sắc và khoảng cách ký tự theo thiết kế chuẩn (ví dụ: `.sidebar-label` dùng `text-[11px] font-bold text-white/80 uppercase tracking-[0.1em]`, `.input-label` dùng `text-[10px] font-bold text-white/70 uppercase`).
- **Khoảng hở (Spacing)**:
  - Khoảng cách giữa các tiêu đề/tabbar tới các trường nhập liệu là **`12px`** (sử dụng `gap-3` hoặc `mb-3`).
  - Khoảng cách giữa các dòng và cột nhập liệu trong các lưới thông số (grid) là **`8px`** (sử dụng `gap-2` hoặc CSS `gap: 8px`).
  - Khoảng cách đệm (padding) trên/dưới của các section cài đặt trong sidebar là **`5px`** (sử dụng CSS `padding-top/bottom: 5px;`) và padding trái/phải là **`16px`** (`px-4`).
- **Màu sắc (Colors)**: Sử dụng bảng màu tối nhất quán của hệ thống (nền chính `.bg-surface-dark`, các đường viền nhẹ `border-white/5` hoặc `border-white/10`, màu nhấn chính `.text-primary-yellow` hoặc `.bg-primary-yellow`).
