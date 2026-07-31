---
name: dlegal-ui-consistency
description: Giữ giao diện DLegal đồng bộ, ổn định và có thể kiểm chứng. Dùng cho mọi thay đổi HTML/CSS, markup sinh từ JavaScript, responsive, typography, bảng, form, modal, tab, sidebar, dashboard, Gantt, Thư viện văn bản, Quy trình đầu tư hoặc giao diện mobile trong repo dLegal.
---

# DLegal UI Consistency

## Quy trình bắt buộc

1. Đọc `docs/SESSION_HANDOFF.md`.
2. Đọc `references/ui-contract.md` trước khi sửa giao diện.
3. Xác định component và stylesheet sở hữu nó; tìm rule hiện có trước khi thêm rule mới.
4. Thực hiện thay đổi nhỏ nhất giải quyết đúng lỗi gốc.
5. Giữ nguyên typography giữa các breakpoint; mobile chỉ tái sắp xếp bố cục.
6. Chạy `npm run test:ui-design`, test nghiệp vụ liên quan, xác thực UTF-8 và `git diff --check`.
7. Với thay đổi trực quan, live test các kích thước liên quan và đo tràn ngang, chiều cao, căn lề; không chỉ nhìn ảnh tĩnh.
8. Cập nhật `docs/SESSION_HANDOFF.md` khi quyết định thiết kế hoặc kiến trúc mới ảnh hưởng các session sau.

## Nguyên tắc sửa nhanh nhưng an toàn

- Dùng token hiện có trước khi tạo token mới.
- Không chỉnh nhiều phân hệ chỉ để sửa một component.
- Không chồng thêm override khi chưa biết rule nào đang thắng cascade.
- Không thay toàn bộ layout nếu yêu cầu chỉ là căn lề, kích thước hoặc thứ tự.
- Không tái kiểm tra toàn repo khi bản đồ trong tài liệu bàn giao đã chỉ rõ file.
- Không merge nếu desktop đúng nhưng mobile vỡ, hoặc ngược lại.

## Bằng chứng hoàn thành

Báo cáo ngắn gọn:

- File/component đã sửa.
- Kích thước màn hình đã live test.
- Test tự động đã chạy.
- Có hay không tràn ngang/nhảy layout.
- Commit, PR và trạng thái Production.
