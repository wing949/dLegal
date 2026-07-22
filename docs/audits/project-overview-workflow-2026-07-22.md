# Báo cáo kiểm thử và audit — Nâng cấp Tổng quan dự án

Ngày kiểm tra: 22/07/2026
Phạm vi: đầu việc theo thủ tục, phân công trách nhiệm, check-in/revision, tài liệu đầu vào/kết quả, văn bản đến/đi, tiến độ tổng hợp và Danh bạ tổ chức trong Dữ liệu nội bộ.

## 1. Kết quả triển khai

- Mỗi đầu việc có người phụ trách riêng; chỉ Owner/Admin được phân công.
- Người được phân công có thể check-in nhiều lần. Mỗi lần tạo một revision bất biến, có ghi chú và tối đa 10 tệp.
- Đầu việc hoàn thành có thể mở lại để xử lý revision mới; trạng thái chỉ đi theo luồng hợp lệ.
- Mỗi đầu việc quản lý riêng tài liệu đầu vào, kết quả cuối cùng và văn bản đến/đi; có thể liên kết văn bản phản hồi và revision liên quan.
- Lịch sử sự kiện ghi nhận phân công, check-in, mở lại và thêm tài liệu.
- Tiến độ ở tiêu đề dự án, lịch biểu và ngữ cảnh AI dùng projection từ các đầu việc mới; dữ liệu cũ vẫn có đường đọc tương thích.
- Dữ liệu nội bộ có tab Danh bạ tổ chức cho đối tác, nhà thầu phụ, cơ quan chính quyền và đơn vị tư vấn; hỗ trợ lọc, lưu revision, lưu trữ và khôi phục.
- Khi quyền truy cập bị thu hồi trong lúc drawer đang mở, giao diện đóng ngay và xóa dữ liệu nhạy cảm đang hiển thị.

## 2. Mô hình dữ liệu và quyền

### Đầu việc dự án

- Bản ghi chính: `dlegal_project_work_items/{workItemId}`.
- Lịch sử bất biến: `revisions`, `documents`, `events` dưới từng đầu việc.
- Tệp: `private/projects/{projectId}/work-items/{workItemId}/{recordType}/{recordId}/{fileId}`.
- Owner/Admin: tạo đầu việc, phân công và thao tác trên mọi đầu việc.
- Editor: chỉ check-in, mở lại và thêm tài liệu cho đầu việc được giao cho chính mình.
- Viewer: chỉ đọc; nút xóa dự án và các thao tác ghi bị ẩn/chặn.
- Mọi cập nhật dùng `stateRevision` để phát hiện ghi đè đồng thời và phải kèm sự kiện tương ứng.

### Danh bạ tổ chức

- Bản ghi chính: `dlegal_organizations/{organizationId}`.
- Snapshot revision bất biến: `snapshots/{snapshotId}`.
- Owner/Admin có thể tạo, sửa, lưu trữ và khôi phục; người dùng hợp lệ trong workspace có thể đọc.

## 3. Kiểm thử đã chạy

### Regression và contract

| Bộ kiểm thử | Kết quả |
|---|---:|
| Auth RPC, gồm API lấy danh sách người có thể được giao việc | 20/20 đạt |
| Đồng bộ Firebase dự án | Đạt |
| Migration đầu việc dự án | Đạt |
| Contract và projection Tổng quan dự án | Đạt |
| Schedule engine | Đạt |
| Kiểm tra cú pháp JavaScript | Đạt |
| Kiểm tra UTF-8 nghiêm ngặt, không BOM | Đạt |
| Kiểm tra whitespace của diff | Đạt |

### Firebase Emulator

- Firestore Rules: 94 tình huống đạt, gồm xác thực miền/tài khoản, RBAC, tạo và phân công đầu việc, check-in, mở lại, tài liệu, sự kiện, bất biến, đường dẫn tệp chính xác, biên tối đa của danh bạ/snapshot, khóa collection đã ngừng sử dụng và default-deny.
- Storage Rules: 34 tình huống đạt, gồm quyền upload/đọc/xóa bản nháp, cấm upload thêm hoặc xóa tệp sau khi hồ sơ đã chốt, metadata/đường dẫn chính xác, Unicode, định dạng được phép và chặn tệp thực thi.

### Live smoke trên giao diện

Đã chạy trực tiếp bằng trình duyệt với dữ liệu kiểm thử cô lập:

- Drawer đầu việc hiển thị đủ 5 tab, revision R2, audit và liên kết văn bản/revision.
- Ngày văn bản hiển thị đúng dạng ngày, không bị lệch múi giờ.
- Cập nhật realtime làm mới tiêu đề trạng thái và lịch biểu.
- Thu hồi quyền trong lúc drawer bận làm dialog biến mất khỏi accessibility tree ngay lập tức.
- Danh bạ hiển thị đúng số lượng và bộ lọc.
- Giao diện mobile 390 × 844 không tràn ngang; tab có thể cuộn.
- Modal thêm nhanh tổ chức khóa drawer phía sau; không có hai dialog cùng truy cập được.
- Console không ghi nhận lỗi.

Đây là live smoke thủ công; chưa phải bộ E2E tự động lưu trong repository.

## 4. Dry-run dữ liệu production

Dry-run migration bằng tài khoản Firebase CLI đã đăng nhập thành công, không ghi dữ liệu:

| Chỉ số | Số lượng |
|---|---:|
| Dự án | 11 |
| Đầu việc phát hiện | 594 |
| Có thể tự liên kết | 44 |
| Được đánh dấu hoàn thành theo dữ liệu cũ | 205 |
| Bản ghi đã tạo | 0 |

Lệnh apply có thể tạo tối đa 594 bản ghi đầu việc cùng các sự kiện migration tương ứng và dùng Firebase Admin SDK nên bỏ qua Security Rules. Vì đây là thay đổi production diện rộng, apply chưa được thực hiện khi chưa có xác nhận rõ ràng của chủ dự án.

## 5. Các lỗi/rủi ro đã xử lý trong audit

- Loại bỏ khả năng client tự truyền trạng thái khởi tạo không an toàn.
- Chặn phân công đầu việc hoàn thành từ dữ liệu legacy trước migration để tránh làm sai lịch sử.
- Khóa drawer trong lúc phân công và tải lại đúng bản ghi mục tiêu để tránh race/TOCTOU.
- Vô hiệu callback bất đồng bộ cũ của form Danh bạ bằng mutation token.
- Siết state machine: check-in chỉ từ `not_started`, `in_progress`, `revision_required`; mở lại chỉ từ `completed`.
- Buộc metadata Firestore/Storage và đường dẫn artifact khớp chính xác.
- Chặn tạo văn bản đầu việc nếu không đồng thời cập nhật `stateRevision` của đầu việc và tạo audit event trỏ đúng văn bản.
- Buộc snapshot Danh bạ phản ánh đầy đủ dữ liệu parent, ngoại trừ ba timestamp được chủ ý loại khỏi snapshot.
- Từ chối mã dự án không dùng an toàn được làm Storage path segment.
- Không cho xóa tệp đã được ghi vào revision/document bất biến.
- Không cho upload bổ sung vào một revision/document đã chốt.
- Làm mới projection realtime cho trạng thái dự án và lịch biểu.

## 6. Rủi ro còn lại và khuyến nghị

1. **Migration production chưa apply.** Không nên phát hành UI mới lên production trước migration vì đầu việc legacy đã hoàn thành sẽ chủ động bị khóa phân công. Trước apply cần chạy lại dry-run, xác nhận số lượng, apply một lần rồi đối soát sau migration.
2. **Giới hạn biểu thức Firestore Rules.** Snapshot Danh bạ đã được buộc khớp toàn bộ dữ liệu parent. Tuy vậy, Rules mới giới hạn số contact và kiểm tra con trỏ liên hệ chính; schema/độ dài/email/ID duy nhất của từng contact vẫn do client chuẩn hóa vì việc trải phẳng 10 contact vượt giới hạn 1.000 biểu thức. Bước cứng hóa tiếp theo nên chuyển contacts thành subcollection hoặc ghi qua backend RPC tin cậy.
3. **Tệp nháp mồ côi.** Luồng lỗi thông thường đã dọn tệp upload chưa chốt, nhưng nếu trình duyệt bị tắt đột ngột vẫn có thể còn tệp nháp. Nên bổ sung tác vụ TTL/sweeper định kỳ.
4. **Danh sách phân công tối đa 250 người.** API chỉ trả tối đa 250 thành viên active; cần phân trang nếu workspace vượt mức này.
5. **Liên kết tải file.** Client hiện dùng URL tải có token của Firebase Storage. Link có thể tiếp tục dùng như bearer link nếu bị sao chép ra ngoài; nên chuyển file `restricted` sang tải byte có xác thực hoặc backend tạo URL sống ngắn.
6. **Đối soát chéo Firestore/Storage.** Security Rules của Firestore không thể tự chứng minh object đã tồn tại trong Storage, nên một client tùy biến vẫn có thể ghi descriptor trỏ đến file không tồn tại. Nên bổ sung finalize RPC hoặc job reconciliation/checksum ở backend.
7. **Liên kết nghiệp vụ tùy chọn.** `repliesToDocumentId`, `relatedRevisionId` và `counterpartyOrganizationId` được giới hạn độ dài nhưng chưa xác minh tồn tại/cùng đầu việc ở server. Client chỉ đưa ra các lựa chọn hợp lệ; backend validation là bước cứng hóa tiếp theo.
8. **Lịch sử dự án đã xóa.** ID dự án được coi là không tái sử dụng để tránh trộn lịch sử; chưa có màn hình riêng tra cứu metadata dự án đã xóa.

## 7. Trình tự phát hành an toàn

1. Giữ mã trên nhánh tính năng, chưa merge vào production.
2. Sau khi được xác nhận: chạy lại dry-run và apply migration idempotent.
3. Đối soát số đầu việc, trạng thái hoàn thành và liên kết tự động.
4. Deploy Firestore Rules và Storage Rules đã qua emulator.
5. Merge/deploy ứng dụng, sau đó smoke test bằng tài khoản Owner/Admin, Editor được giao việc và Viewer.

Rollback giao diện/rules có thể thực hiện bằng phiên bản Git trước đó. Migration chỉ thêm dữ liệu mới, không sửa/xóa dữ liệu dự án cũ; ứng dụng cũ sẽ bỏ qua collection mới. Không nên xóa dữ liệu migration khi chưa có bản đối soát và kế hoạch rollback riêng.
