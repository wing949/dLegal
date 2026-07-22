# Báo cáo kiểm thử và audit — Nâng cấp Tổng quan dự án

Ngày kiểm tra: 22/07/2026
Phạm vi: đầu việc theo thủ tục, phân công trách nhiệm, check-in/revision, tài liệu đầu vào/kết quả, văn bản đến/đi, tiến độ tổng hợp và Danh bạ tổ chức trong Dữ liệu nội bộ.

## 1. Kết quả triển khai

- Mỗi đầu việc có người phụ trách riêng; chỉ Owner/Admin được phân công.
- Drawer đầu việc chỉ có bốn tab chính `Tổng quan`, `Hồ sơ`, `Phiên bản`, `Văn bản`; `Đầu vào/Kết quả` là bộ chuyển nhỏ trong tab Hồ sơ để tránh rườm rà.
- Người được phân công có thể check-in nhiều lần. Mỗi lần tạo một revision bất biến, có ghi chú và một tệp; hồ sơ đầu vào/kết quả qua backend hỗ trợ tối đa 10 tệp.
- Đầu việc cần kết quả chuyển sang `awaiting_result` sau check-in; chỉ kết quả liên kết đúng revision hiện hành mới chuyển sang `completed`. Đầu việc đã check-in hoặc hoàn thành đều có thể mở lại để xử lý revision mới.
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
- Owner/Admin/Editor có thể tạo và sửa; chỉ Owner/Admin được lưu trữ hoặc khôi phục; người dùng hợp lệ trong workspace có thể đọc.

## 3. Kiểm thử đã chạy

### Regression và contract

| Bộ kiểm thử | Kết quả |
|---|---:|
| Auth RPC, gồm pagination, audit tải file, check-in và RPC Danh bạ | 25/25 đạt |
| Project RPC integration (save/delete/document/signed URL) | Đạt |
| Backend Danh bạ | 8/8 đạt |
| Backend finalize upload + signed URL | 11/11 đạt |
| Backend check-in/xác minh file revision | 9/9 đạt |
| Backend lưu văn bản/liên kết nghiệp vụ | 19/19 đạt |
| Backend dự án đã xóa + active marker | 6/6 đạt |
| Backend aggregate dự án | 6/6 đạt |
| Job maintenance Firestore/Storage | 14/14 đạt |
| Đồng bộ Firebase dự án | Đạt |
| Migration đầu việc dự án | Đạt |
| Contract và projection Tổng quan dự án | Đạt |
| Schedule engine | Đạt |
| Kiểm tra cú pháp JavaScript | Đạt |
| Kiểm tra UTF-8 nghiêm ngặt, không BOM | Đạt |
| Kiểm tra whitespace của diff | Đạt |

### Firebase Emulator

- Firestore Rules: toàn bộ tình huống đạt, gồm xác thực miền/tài khoản, RBAC, khóa tên người phụ trách theo UID, active-project marker, phân công, check-in, mở lại, chặn client ghi aggregate/document/Danh bạ, bất biến và default-deny. Validation sâu Danh bạ/văn bản đã chuyển sang unit test backend để không vượt giới hạn 1.000 biểu thức Rules.
- Storage Rules: toàn bộ tình huống đạt, gồm active marker Base64URL với mã dự án Unicode, finalize token, quyền upload/xóa bản nháp, chặn ghi sau khi dự án bị xóa, cấm upload thêm hoặc xóa tệp sau khi hồ sơ đã chốt, metadata/đường dẫn chính xác, định dạng được phép và chặn tệp thực thi.

### Live smoke trước phát hành

Đã chạy trực tiếp bằng trình duyệt trên môi trường kiểm thử cô lập trước khi merge production:

- Drawer đầu việc hiển thị 4 tab chính `Tổng quan`, `Hồ sơ`, `Phiên bản`, `Văn bản`; trong `Hồ sơ` có bộ chuyển gọn `Đầu vào/Kết quả`.
- Ngày văn bản hiển thị đúng dạng ngày, không bị lệch múi giờ.
- Cập nhật realtime làm mới tiêu đề trạng thái và lịch biểu.
- Thu hồi quyền trong lúc drawer bận làm dialog biến mất khỏi accessibility tree ngay lập tức.
- Danh bạ hiển thị đúng số lượng và bộ lọc.
- Giao diện mobile 390 × 844 không tràn ngang; tab có thể cuộn.
- Modal thêm nhanh tổ chức khóa drawer phía sau; không có hai dialog cùng truy cập được.
- Console không ghi nhận lỗi.

Đây là live smoke thủ công; chưa phải bộ E2E tự động lưu trong repository. Kết quả production và commit/deployment ID được bổ sung sau khi Vercel Ready.

## 4. Migration dữ liệu production

Migration được chạy bằng access token ngắn hạn từ phiên Firebase CLI đã đăng nhập. Script tiền kiểm toàn bộ collection trước khi ghi, dừng nếu gặp xung đột và hậu kiểm cả bản ghi đầu việc lẫn sự kiện migration.

| Chỉ số | Số lượng |
|---|---:|
| Dự án | 11 |
| Đầu việc phát hiện | 594 |
| Có thể tự liên kết | 44 |
| Được đánh dấu hoàn thành theo dữ liệu cũ | 205 |
| Bản ghi đầu việc đã tạo | 594 |
| Sự kiện migration đã tạo | 594 |
| Hậu kiểm hợp lệ | 594/594 |
| Active-project marker đã tạo | 11/11 |
| Đầu việc đã liên kết marker | 594/594 |
| Xung đột | 0 |
| Thiếu sự kiện migration | 0 |

Sau apply marker, dry-run idempotent trả `missing = 0`, `verifiedExisting = 594`, `activeMarkersMissing = 0`, `activeMarkersVerifiedExisting = 11`, `workItemsMissingMarkerLink = 0`, `conflicts = 0`. Aggregate dự án cũ không bị sửa hoặc xóa; migration chỉ bổ sung liên kết marker vào collection đầu việc mới.

## 5. Các lỗi/rủi ro đã xử lý trong audit

- Loại bỏ khả năng client tự truyền trạng thái khởi tạo không an toàn.
- Chặn phân công đầu việc hoàn thành từ dữ liệu legacy trước migration để tránh làm sai lịch sử.
- Khóa drawer trong lúc phân công và tải lại đúng bản ghi mục tiêu để tránh race/TOCTOU.
- Vô hiệu callback bất đồng bộ cũ của form Danh bạ bằng mutation token.
- Siết state machine: check-in chỉ từ `not_started`, `in_progress`, `revision_required`; đầu việc cần kết quả chuyển sang `awaiting_result`; mở lại chỉ từ `awaiting_result` hoặc `completed`.
- Buộc metadata Firestore/Storage và đường dẫn artifact khớp chính xác.
- Chặn tạo văn bản đầu việc nếu không đồng thời cập nhật `stateRevision` của đầu việc và tạo audit event trỏ đúng văn bản.
- Buộc snapshot Danh bạ phản ánh đầy đủ dữ liệu parent, ngoại trừ ba timestamp được chủ ý loại khỏi snapshot.
- Từ chối mã dự án không dùng an toàn được làm Storage path segment.
- Không cho xóa tệp đã được ghi vào revision/document bất biến.
- Không cho upload bổ sung vào một revision/document đã chốt.
- Finalize mọi upload đầu việc qua backend, thu hồi `firebaseStorageDownloadTokens`, khóa `finalized=true` bằng generation/metageneration precondition và chỉ cấp signed URL 2 phút khi audit ghi thành công. Mỗi lần cấp URL đều xác minh lại active marker của đầu việc, nên dự án đã xóa không thể tiếp tục tải tệp.
- Khóa `assigneeName` theo hồ sơ member của `assigneeUid`; event phải khớp parent đã xác thực.
- Loại bỏ hoàn toàn nhánh client tạo document transition/event giả; backend tái xác minh object Storage trước transaction văn bản.
- Xóa dự án đồng thời xóa active marker; Firestore, Storage và backend chặn mọi mutation/upload tiếp theo. Marker dùng Base64URL UTF-8/NFC để hỗ trợ an toàn mã dự án tiếng Việt.
- Làm mới projection realtime cho trạng thái dự án và lịch biểu.
- Kết quả cuối cùng bắt buộc là văn bản đến, liên kết đúng revision hiện hành và chỉ có một kết quả được xác nhận cho mỗi revision.
- Check-in revision đã chuyển hoàn toàn sang backend; server xác minh quyền, active-project marker, metadata/checksum/generation của object Storage rồi mới tạo revision + event + parent update trong một transaction.
- Descriptor giả hoặc object không tồn tại không thể được ghi thành revision. Tệp finalized của revision/document bất biến không bao giờ bị client xóa.
- Cleanup sau tranh chấp chỉ xóa khi đã đọc được một record bất biến hiện hữu và chứng minh object không được record đó tham chiếu. Nếu record chưa tồn tại hoặc không thể xác minh, hệ thống giữ tệp cho sweeper 72 giờ thay vì mạo hiểm xóa dữ liệu của request đồng thời.

## 6. Kết quả xử lý tám khuyến nghị

1. **Migration production — đã xử lý.** Apply và hậu kiểm đủ 594/594, không xung đột.
2. **Validation Danh bạ — đã xử lý.** Client không còn quyền ghi; backend RPC kiểm tra toàn bộ contact, ID duy nhất, email, liên hệ chính, revision và tạo snapshot bất biến trong transaction.
3. **Tệp nháp mồ côi — code đã xử lý, hạ tầng đang bị chặn.** Cron 02:00 giờ Việt Nam, ngưỡng 72 giờ, mặc định report-only và chỉ xóa khi metadata + generation khớp. Endpoint có công tắc `DLEGAL_MAINTENANCE_ENABLED=false` nên production trả trạng thái disabled mà không chạm Firebase/Storage, tránh lỗi định kỳ khi bucket chưa tồn tại.
4. **Danh sách phân công — đã xử lý.** API phân trang tối đa 100 người/trang theo UID; client tải hết trang, chống cursor lặp, lọc active và không trả email.
5. **Bearer download URL — code đã xử lý.** Upload được finalize ngay qua backend cho cả revision/document; token Firebase dài hạn bị xóa và object được khóa theo generation/metageneration. Client bị chặn đọc trực tiếp artifact; backend xác minh member active, descriptor, metadata, checksum/generation/finalized, ghi audit bắt buộc rồi mới cấp signed URL V4 sống 2 phút. Maintenance cũng phát hiện và thu hồi token nếu tái xuất hiện. Chưa thể live-test file thật hoặc thu hồi token cũ do project chưa có bucket.
6. **Đối soát Firestore/Storage — code đã xử lý, hạ tầng đang bị chặn.** Job quét hai chiều theo cursor, giới hạn batch/concurrency, findings TTL 90 ngày và audit TTL 365 ngày. Storage/TTL production đều chưa thể kích hoạt khi billing tắt.
7. **Liên kết nghiệp vụ — đã xử lý.** Lưu văn bản chuyển sang backend RPC; server xác minh organization đang active, văn bản phản hồi và revision thuộc đúng cùng đầu việc trước khi commit parent + document + event nguyên tử. Firestore client bị chặn tạo document trực tiếp.
8. **Lịch sử dự án đã xóa — đã xử lý.** Xóa tạo tombstone metadata-only và xóa active marker trong cùng transaction, chặn reuse ID/xóa vòng qua save aggregate, đồng thời khóa mọi ghi/upload/tải tệp còn sót trên đầu việc; Owner/Admin có màn hình phân trang “Dự án đã xóa”. Ngay khi mất quyền Admin, modal bị đóng, callback đang tải bị vô hiệu và dữ liệu lịch sử cùng danh sách phân công đặc quyền được xóa khỏi state/DOM thay vì chỉ ẩn giao diện.

### Blocker hạ tầng còn lại

- API Cloud Storage trả danh sách bucket rỗng cho project `dlegal-7678-c7a28`.
- Cloud Billing API xác nhận `billingEnabled = false`.
- Yêu cầu bật TTL cũng bị Google từ chối với thông báo billing đang tắt.
- Không tự bật billing hoặc tạo bucket vì đây là quyết định có thể phát sinh chi phí của chủ dự án.

### Rủi ro thấp được chấp nhận

- URL tải đã cấp có thể tiếp tục hoạt động tối đa 2 phút nếu tài khoản hoặc dự án bị thu hồi ngay sau thời điểm cấp. URL được khóa theo generation và không thể thu hồi nguyên tử giữa Firestore với Cloud Storage; yêu cầu thu hồi tức thời trong tương lai cần chuyển sang proxy tải byte qua backend.

## 7. Trình tự phát hành an toàn

1. Migration production và hậu kiểm — hoàn tất.
2. Unit/contract tests, UTF-8, syntax và Firebase Emulator — hoàn tất trước merge.
3. Deploy Firestore Rules tương thích hai chiều trước: Rules nhận cả wire note cũ/mới và cả transition `awaiting_result` mới lẫn `completed` của client cũ.
4. Merge nhánh tính năng vào `main` để Vercel Git Integration phát hành đúng source đã audit.
5. Smoke test public/auth boundary, fingerprint và luồng role trên production bằng phiên người dùng hợp lệ.
6. Ngay sau khi app mới đã Ready và smoke test đạt, deploy Rules nghiêm ngặt: chặn client tạo revision trực tiếp; đầu việc bắt buộc kết quả không thể đi thẳng sang `completed`. Đồng thời gỡ RPC `finalizeWorkItemUpload` cũ để không tạo finalized orphan ngoài transaction check-in/document mới.
7. Sau khi chủ dự án bật Blaze và tạo bucket tại `asia-southeast1`: cấu hình `FIREBASE_STORAGE_BUCKET`, deploy Storage Rules, chạy token dry-run/apply, bật TTL findings, đặt `DLEGAL_MAINTENANCE_ENABLED=true`, chạy maintenance report-only tối thiểu một vòng rồi mới cân nhắc `DLEGAL_MAINTENANCE_APPLY=true`.

Rollback giao diện/rules có thể thực hiện bằng phiên bản Git trước đó. Migration không sửa/xóa aggregate dự án cũ; ngoài collection mới, nó chỉ thêm `projectMarkerId` vào 594 đầu việc đã migration. Không nên xóa dữ liệu migration khi chưa có bản đối soát và kế hoạch rollback riêng.

## 8. Bổ sung UX phân công và vòng đời Revision

Phạm vi bổ sung được kiểm tra ngày 22/07/2026:

- Owner/Admin có thể chuyển một đầu việc đang thực hiện từ người A sang người B mà không làm mất trạng thái, số revision hoặc lịch sử; thao tác chuyển giao tạo audit event riêng.
- Owner/Admin có thể chọn **Bỏ phân công**. Đầu việc giữ nguyên dữ liệu nhưng bị khóa check-in cho đến khi được giao lại.
- Nếu workspace chưa có thành viên Owner/Admin/Editor khác đang hoạt động, picker nói rõ chưa có người khác đủ điều kiện thay vì tạo cảm giác giao diện bị lỗi.
- Danh sách người có thể nhận việc tự hết hạn sau 60 giây, có lựa chọn **Làm mới danh sách** và tự làm mới quyền/danh sách sau lỗi phân công; không còn bắt buộc tải lại toàn trang khi vừa thêm hoặc đổi trạng thái thành viên.
- Nếu họ tên hiển thị của người đang được giao thay đổi, đầu việc vẫn có thể bắt đầu/check-in/mở lại; tên trong sự kiện cũ được giữ làm snapshot lịch sử, còn lần giao mới dùng tên hiện hành.
- Đầu việc chưa phát sinh thay đổi có luồng **Check-in nhanh Rn** ngay trong revision hiện hành. Người dùng xác nhận inline; hệ thống vẫn tạo revision bất biến và audit event, nhưng không yêu cầu ghi chú hoặc tệp.
- Revision phát sinh từ phản hồi chỉnh sửa bắt buộc dùng check-in đầy đủ, không được đi đường check-in nhanh.
- Bảng đầu việc và drawer cùng dùng một cách diễn giải: `Rn dự kiến`, `Rn đang thực hiện`, `Rn cần chỉnh sửa`, `Rn đã check-in`. Trường **Đánh giá đầu việc** chỉ xác nhận hoàn thành khi đáp ứng chính sách của đầu việc.
- Mỗi lần bắt đầu, check-in, mở lại, giao lại hoặc bỏ phân công đều dùng `stateRevision` để phát hiện thay đổi đồng thời.
- Khi check-in đầy đủ hoặc mở lại gặp xung đột, metadata mới được nạp vào drawer nhưng nội dung người dùng đang nhập vẫn được giữ để sửa/gửi lại.

Kiểm thử bổ sung:

| Tình huống | Kết quả |
|---|---:|
| UI đổi người phụ trách A → B, giữ trạng thái/revision | Đạt |
| UI bỏ phân công, giữ trạng thái/revision | Đạt |
| Check-in nhanh R1 từ dự kiến/đang thực hiện | Đạt |
| Chặn check-in nhanh khi R2 phát sinh từ yêu cầu sửa | Đạt |
| Bắt đầu R1/R2 và hiển thị revision đang thực hiện | Đạt |
| Check-in đầy đủ R2 và xác minh revision đã check-in | Đạt |
| Chặn event có ghi chú khác revision | Đạt |
| Chặn Editor giao lại; cho Admin giao A → B | Đạt |
| Chặn bắt đầu/check-in khi chưa phân công | Đạt |
| Check-in chuẩn với giới hạn một tệp/revision | Đạt |
| Chặn cả client và Firestore Rules khi revision có hai tệp | Đạt |
| Thành viên đổi tên vẫn tiếp tục lifecycle | Đạt |
| Member có envelope thừa/không canonical bị chặn đọc và mutation | Đạt |
| Firestore Emulator sau tối ưu ngân sách Rules | Đạt |
| Storage Emulator kiểm tra hồi quy quyền tệp | Đạt |

Trong lần chạy đầu, Emulator phát hiện việc lặp kiểm tra toàn bộ hồ sơ thành viên và tối đa 10 descriptor tệp trong cùng atomic write vượt giới hạn 1.000 biểu thức của Firestore Rules, có thể làm giao việc/check-in hợp lệ bị trả 403 hoặc khiến test âm pass sai nguyên nhân. Rules đã được tối ưu theo ba lớp: actor phải có envelope đúng chính xác 16 khóa cùng các trường danh tính/quyền hợp lệ; target assignee dùng các trường bất biến trên collection chỉ Admin SDK được ghi; đường đọc hồ sơ và backend tiếp tục kiểm tra schema đầy đủ. Revision trực tiếp giới hạn một tệp (có thể dùng ZIP nếu cần gộp), còn hồ sơ đầu vào/kết quả qua backend vẫn tối đa 10 tệp. Test runner hiện từ chối cả pass lẫn fail nếu phản hồi chứa lỗi `maximum of 1000 expressions`; vòng Emulator cuối đạt toàn bộ allowlist/RBAC và không còn pass giả do cạn ngân sách.

## 9. Bổ sung UX xác nhận kết quả

- Trạng thái revision chỉ hiển thị version `Rn`; trạng thái công việc nằm ở cột riêng để các cột không trộn nghĩa.
- Sau check-in, đầu việc cần phê duyệt hiển thị `Chờ kết quả`, chưa được tính hoàn thành và có nút đi thẳng tới biểu mẫu `Ghi nhận kết quả Rn` đang mở sẵn.
- Biểu mẫu kết quả chỉ giữ hai trường chính: trích yếu và file. Số/ký hiệu, ngày và đối tác nằm trong phần thông tin tùy chọn.
- Kết quả đã xác nhận được gắn nhãn `Kết quả hiện hành · Rn`, kết quả thuộc revision cũ gắn nhãn `Lịch sử`; bảng đầu việc có liên kết `Xem kết quả` tới đúng thẻ tài liệu.
- Revision đã có kết quả hiện hành không thể mở lại biểu mẫu tạo kết quả trùng. Mở lại đầu việc tạo revision mới và tách kết quả cũ thành lịch sử.
- Thẻ kết quả có accessible name từ tiêu đề; cuộn và focus tôn trọng `prefers-reduced-motion`.
- Bản ghi `completed` phát sinh trong cửa sổ rollout nhưng chưa có summary kết quả vẫn có CTA để hoàn tất dữ liệu, không bị kẹt giữa hai phiên bản client.
- Biểu mẫu hồ sơ chỉ còn một trường `Cơ quan/đối tác`: chọn trực tiếp từ Danh bạ hoặc mở thao tác thêm mới ngay bên cạnh; không còn lặp thêm trường tên tự do. Tổ chức vừa lưu được tự động chọn lại trong biểu mẫu đang mở.
- Trên desktop, `Loại luân chuyển` nằm cùng hàng với `Tiêu đề / trích yếu`; `Ngày nhận` nằm cùng hàng với `Ngày ban hành`. Trên màn hình nhỏ, lưới tự chuyển về một cột để giữ vùng chạm và khả năng đọc.

Kiểm thử bổ sung đã đạt: contract giao diện gồm thứ tự hàng và trường Danh bạ gộp, Functions 9/9 cho check-in và 19/19 cho lưu văn bản/kết quả, Firestore Emulator Rules tương thích, Storage Emulator khóa tệp đã commit. Commit, PR, deployment ID và live smoke production được bổ sung ở checkpoint phát hành cuối.
