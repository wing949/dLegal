---
name: dlegal-ui-consistency
description: Giữ giao diện DLegal đồng bộ, ổn định và có thể kiểm chứng. Dùng cho mọi thay đổi HTML/CSS, markup sinh từ JavaScript, responsive, typography, bảng, form, modal, tab, sidebar, dashboard, Gantt, Thư viện văn bản, Quy trình đầu tư hoặc giao diện mobile trong repo dLegal.
---

# DLegal UI Consistency

## Quy trình bắt buộc

1. Đọc `docs/SESSION_HANDOFF.md`.
2. Đọc `references/ui-contract.md` và `references/component-catalog.md` trước khi sửa hoặc thêm giao diện mới.
3. Xác định component và stylesheet sở hữu nó; tìm rule và component class hiện có trước khi thêm mới.
4. Thực hiện thay đổi nhỏ nhất giải quyết đúng lỗi gốc.
5. Phân tách tuyệt đối giữa Desktop và Mobile: Yêu cầu sửa Desktop chỉ thay đổi giao diện Desktop, tuyệt đối không ảnh hưởng Mobile; ngược lại yêu cầu sửa Mobile chỉ thay đổi Mobile, tuyệt đối không ảnh hưởng Desktop.
6. Giữ nguyên typography giữa các breakpoint; mobile chỉ tái sắp xếp bố cục.
7. Chạy `npm run test:ui-design`, test nghiệp vụ liên quan, xác thực UTF-8 và `git diff --check`.
8. Với thay đổi trực quan, live test các kích thước liên quan và đo tràn ngang, chiều cao, căn lề; không chỉ nhìn ảnh tĩnh.
9. Cập nhật `docs/SESSION_HANDOFF.md` khi quyết định thiết kế hoặc kiến trúc mới ảnh hưởng các session sau.

## Nguyên tắc sửa nhanh nhưng an toàn

- Dùng token hiện có trước khi tạo token mới.
- **Form Controls & Buttons trên cùng hàng**: Luôn đồng bộ chiều cao (`height: var(--control-height-md): 38px`, `box-sizing: border-box`).
- **Viền Focus Ô Nhập Liệu (Single Sharp Focus Ring)**: Mọi ô input, select, textarea khi `:focus`/`:focus-visible` BẮT BUỘC chỉ hiển thị 1 viền xanh duy nhất, sắc nét (`outline: 2px solid transparent; outline-offset: 0; border-color: var(--accent-blue); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-blue) 15%, transparent);`). Tuyệt đối không để trùng 2 lớp viền.
- **Dải tiêu đề phân vùng (Section Headers)**: Gom vào `.section-header` với `border-top` và `border-bottom`, padding `6px 0`; không để `<hr>` và `<h4>` tách rời trong CSS Grid/Flex.
- **Nút hành động con**: Luôn dùng style `.btn.btn-outline` (`color-mix` xanh 10%, bo góc `--radius-control`, padding `6px 14px`).
- **Nhịp dọc Form (Vertical Rhythm)**: `8px` giữa các control/item con, `12px` giữa các group, `16px` giữa các section lớn.
- Không chỉnh nhiều phân hệ chỉ để sửa một component.
- Không chồng thêm override khi chưa biết rule nào đang thắng cascade.
- Không thay toàn bộ layout nếu yêu cầu chỉ là căn lề, kích thước hoặc thứ tự.
- Sửa giao diện màn hình nào (Desktop/Mobile) chỉ phạm vi màn hình đó, không làm biến dạng màn hình còn lại.
- Không tái kiểm tra toàn repo khi bản đồ trong tài liệu bàn giao đã chỉ rõ file.
- Không merge nếu desktop đúng nhưng mobile vỡ, hoặc ngược lại.

## Bằng chứng hoàn thành

Báo cáo ngắn gọn:

- File/component đã sửa.
- Kích thước màn hình đã live test.
- Test tự động đã chạy.
- Có hay không tràn ngang/nhảy layout.
- Commit, PR và trạng thái Production.
