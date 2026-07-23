# Báo cáo kiểm thử và audit — Deadline đầu việc

Ngày kiểm tra: 23/07/2026

Phạm vi: liên kết lịch thủ tục với deadline từng đầu việc trong tab Tổng quan dự án.

## 1. Kết quả triển khai

- Cột `Cập nhật` được thay bằng `Deadline`, hiển thị ngày và diễn giải dễ đọc: còn hạn, sắp hạn, đến hạn, trễ, xong sớm, đúng hạn hoặc xong trễ.
- Mỗi đầu việc có ba cách lập lịch: `Theo thủ tục`, `Theo tiến độ` và `Mốc cố định`.
- `Số ngày thực hiện`, `Bắt đầu` và `Deadline thủ tục` là một lịch liên kết. Khi thay đổi lịch thủ tục, các đầu việc `Theo tiến độ` chưa hoàn thành được dịch theo ngày làm việc; đầu việc đã hoàn thành giữ nguyên mốc lịch sử.
- Owner/Admin dùng một luồng duy nhất: `Sửa kế hoạch` → xem trước ảnh hưởng/xung đột → `Lưu lịch`. Không còn nút lưu cạnh tranh ở khu vực lịch sử phía dưới.
- Kế hoạch đầu tiên hiển thị `KH gốc`; các lần sau hiển thị `ĐC n`. Sau khi tải lại trang vẫn đọc đúng phiên bản mới nhất.
- Deadline được lập cả cho đầu việc chưa giao người. Việc lập lịch không tự tạo bản ghi vòng đời đầu việc thiếu metadata.
- Drawer đầu việc có thẻ `Kế hoạch đầu việc` để xem cách lập lịch, bắt đầu, thời lượng, deadline và trạng thái SLA.
- Trên màn hình nhỏ, deadline được đặt dưới tên đầu việc; khi sửa lịch, bảng vẫn giữ đủ trường cần thao tác.

## 2. Mô hình dữ liệu và tính nguyên tử

- Nguồn chuẩn: `dlegal_project_schedules/{projectMarkerId}`.
- Mỗi lần lưu tạo đồng thời trong một Firestore transaction:
  - lịch canonical của dự án;
  - projection deadline lên các đầu việc đã tồn tại;
  - snapshot bất biến trong `dlegal_work_item_schedule_plans`;
  - audit event dưới tài liệu lịch canonical.
- `scheduleRevision` độc lập với `stateRevision` của đầu việc và dùng optimistic concurrency để chặn ghi đè từ thiết bị khác.
- Kế hoạch đầu tiên dùng revision 1/version 0; lần điều chỉnh đầu dùng revision 2/version 1.
- Snapshot kế hoạch lưu toàn bộ canonical sau khi merge, đồng thời lưu riêng phần thay đổi và danh sách xung đột.

## 3. Quyền và kiểm soát an toàn

- Chỉ Owner/Admin được gọi RPC lưu deadline.
- Editor/Viewer không thể ghi lịch, snapshot hoặc audit event, kể cả ghi trực tiếp Firestore.
- Client không thể tự sửa các trường projection deadline trên bản ghi đầu việc.
- Quyền đọc lịch canonical yêu cầu thành viên còn hoạt động và active-project marker còn hợp lệ.
- Dự án đã xóa, marker sai, đầu việc khác dự án/thủ tục, ID giả, schema thừa, chu trình phụ thuộc, revision cũ và lịch không hợp lệ đều bị chặn ở backend.
- Backend dùng catalog 54 đầu việc khớp tuyệt đối với `STEP_DOCUMENTS`; suffix lạ không thể tạo “đầu việc ma” trong canonical.
- Deadline nằm ngoài khung thủ tục chỉ được lưu sau bước xem trước và xác nhận rõ ràng.
- Đầu việc đã hoàn thành và có kế hoạch không thể bị dịch lịch âm thầm, kể cả đầu việc legacy chỉ tồn tại trong canonical.
- Snapshot deadline dùng collection riêng; client không thể ghi. Quyền đọc yêu cầu active-project marker nên snapshot của dự án đã xóa không thể đọc hoặc query.
- Bản ghi đầu việc và các revision/document/event cũng yêu cầu active-project marker. Truy vấn portfolio được fan-out theo từng cặp `projectId + projectMarkerId`; truy vấn collection không giới hạn bị từ chối.

## 4. Ngày làm việc

- Tính theo Thứ Hai–Thứ Sáu, lịch nghỉ Việt Nam 2026–2027 và `project.schedule.calendarHolidays` của từng dự án.
- UI và backend dùng cùng quy tắc cho thời lượng, dịch mốc, số ngày còn lại và đánh giá sớm/trễ.
- Mốc bắt đầu/deadline rơi vào ngày nghỉ hoặc thời lượng không khớp bị chặn trước khi lưu và được backend kiểm tra lại.

## 5. Kiểm thử đã đạt

| Cổng kiểm thử | Kết quả |
|---|---:|
| Backend deadline: transaction, RBAC, concurrency, catalog, canonical-only, dependency, conflict, completed lock, rollback | 22/22 đạt |
| Auth RPC security | 26/26 đạt |
| UI/RPC contract deadline | Đạt |
| Project overview workflow/projection | Đạt |
| Project RPC integration | Đạt |
| Firebase sync adapter | Đạt |
| Schedule engine và migration đầu việc | Đạt |
| Toàn bộ Functions regression | Đạt |
| Kiểm tra cú pháp 32 tệp JavaScript | Đạt |
| Firestore Emulator Rules | Đạt |
| Kiểm tra whitespace | Đạt |
| UTF-8 nghiêm ngặt, không BOM/mojibake trên 19 tệp thay đổi | 19/19 đạt |

Các regression riêng đã khóa mười một lỗi phát hiện trong audit và live-test:

1. Đầu việc hoàn thành ở chế độ `Theo thủ tục` dùng deadline canonical lịch sử, không dùng deadline thủ tục mới.
2. Ngày nghỉ riêng của dự án được tính giống nhau giữa UI và backend.
3. Reload đọc `latestVersion`, và kế hoạch đầu tiên của thủ tục mới không bị revision của thủ tục khác chặn.
4. Backend từ chối suffix không thuộc catalog và không tạo snapshot/canonical rác.
5. Đầu việc legacy đã hoàn thành nhưng chưa có lifecycle document vẫn bị khóa deadline sau khi đã lập kế hoạch.
6. Snapshot deadline của dự án đã xóa bị chặn ở cả thao tác đọc trực tiếp và truy vấn collection.
7. Lưu nháp thủ tục A tự rebase revision cho nháp thủ tục B mà không làm mất nội dung đang chỉnh.
8. Nút sửa/lưu bị khóa đến khi canonical hydration hoàn tất; snapshot đến chậm không ghi đè nháp đã sửa.
9. Parent đầu việc và revision/document/event của dự án đã xóa không thể đọc; query toàn cục cũng bị chặn.
10. Lỗi realtime tạm thời dọn listener cũ, hiển thị `Thử lại` và phục hồi trạng thái sửa lịch sau khi kết nối lại.
11. Dự án đang hoạt động nhưng chưa có canonical schedule nhận kết quả “chưa có dữ liệu” thay vì lỗi quyền; trạng thái lỗi không tự đăng ký listener lặp vô hạn.

## 6. Rủi ro còn lại và khuyến nghị

- Nếu trình duyệt mất kết nối đúng sau khi transaction đã commit, lần thử lại với revision cũ sẽ nhận thông báo xung đột. Dữ liệu không bị ghi lặp; người dùng cần tải canonical mới. Có thể bổ sung idempotency key ở giai đoạn sau.
- Lịch nghỉ công bố đang được đóng gói cho 2026–2027. Trước năm 2028 cần cập nhật bảng hoặc chuyển sang lịch cấu hình quản trị.
- Đầu việc chưa có document vẫn hiển thị deadline từ canonical; projection chỉ được ghi lên document sau khi document tồn tại và có một lần lưu kế hoạch tiếp theo.
- Snapshot deadline schema v2 nằm riêng trong `dlegal_work_item_schedule_plans`; mọi truy vấn mới phải khóa đủ `projectId`, `schemaVersion`, `scope` và `projectMarkerId` để Rules chứng minh dự án còn hoạt động.

## 7. Checkpoint phát hành

1. Unit/contract/Functions/Rules/UTF-8 — hoàn tất.
2. Commit đúng các tệp deadline, không lấy các thay đổi AI BOT đang dở — chờ thực hiện.
3. Push nhánh và tạo/merge pull request vào `main` — chờ thực hiện.
4. Chờ Vercel Ready đúng commit — chờ thực hiện.
5. Deploy `firestore.rules` bằng Firebase CLI — chờ thực hiện.
6. Live test production trên `https://legal.dacvn.top/app`: desktop, mobile, reload, lưu KH gốc/ĐC, quyền và console — chờ thực hiện.
7. Chụp ảnh production và cập nhật commit/deployment vào báo cáo — chờ thực hiện.

Rollback code bằng commit production trước tính năng. Không xóa các snapshot/audit đã tạo nếu chưa có kế hoạch đối soát dữ liệu riêng.
