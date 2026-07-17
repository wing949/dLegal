# Runbook triển khai đăng nhập DLegal — Firebase Spark + Vercel

## 1. Mục tiêu và phạm vi

Runbook này áp dụng cho DLegal tại `https://legal.dacvn.top` với kiến trúc:

- Firebase Authentication lưu danh tính người dùng và xử lý email/mật khẩu.
- Firebase Authentication with Identity Platform cung cấp TOTP MFA.
- Cloud Firestore lưu danh sách được cấp quyền, vai trò, trạng thái và nhật ký quản trị.
- Vercel phục vụ giao diện và API quản trị dùng Firebase Admin SDK.
- Không dùng và không triển khai Firebase Cloud Functions.
- Không dùng Firebase Hosting để phục vụ webapp.
- Chỉ chấp nhận chính xác từng email do Owner/Admin thêm, thuộc một trong hai miền:
  - `@dacvn.com.vn`
  - `@dinco.com.vn`

Danh sách miền chỉ là điều kiện hợp lệ của email, **không phải** cơ chế tự động cho phép mọi người trong miền đăng nhập. Một email chỉ truy cập được DLegal sau khi đã được thêm vào allowlist và có bản ghi thành viên tương ứng.

## 2. Những gì người vận hành cần có

Người vận hành chỉ cần:

1. Danh sách email công ty cần cấp quyền.
2. Quyền quản trị dự án Firebase `dlegal-7678-c7a28`.
3. Quyền cấu hình dự án Vercel của `legal.dacvn.top`.
4. Một service account dành riêng cho API Vercel.

Không cần quyền quản trị Microsoft 365. DLegal không tạo user trong Microsoft 365, không đọc danh bạ công ty và không dùng Microsoft SSO. Outlook chỉ nhận email thiết lập/đặt lại mật khẩu do Firebase gửi.

## 3. Kiến trúc đích

```text
Trình duyệt
  ├─ đăng nhập email/mật khẩu + TOTP ──> Firebase Authentication
  ├─ đọc/ghi dữ liệu dự án ───────────> Firestore/Storage qua Security Rules
  └─ quản trị user ───────────────────> /api/auth-rpc trên Vercel
                                            │
                                            ├─ kiểm tra Firebase ID token
                                            ├─ kiểm tra App Check
                                            ├─ kiểm tra allowlist/role/status
                                            ├─ Firebase Admin SDK quản lý Auth
                                            └─ ghi member/audit vào Firestore
```

Các collection chính:

- `dlegal_workspace_members/{uid}`: email chính xác, vai trò, trạng thái, MFA.
- `dlegal_access_audit/{auditId}`: nhật ký thao tác quản trị.
- `dlegal_user_provision_jobs/{jobId}`: kết quả nhập danh sách và chống gửi trùng.

Các vai trò:

- `owner`: quản trị toàn bộ, kể cả Owner/Admin khác.
- `admin`: quản trị Editor/Viewer.
- `editor`: cập nhật dữ liệu nghiệp vụ trong phạm vi Rules cho phép.
- `viewer`: chỉ xem dữ liệu được cấp.

Trạng thái thành viên:

- `pending`: đã được mời, chưa hoàn tất kích hoạt.
- `active`: đang được phép sử dụng.
- `suspended`: bị khóa; phiên đăng nhập bị thu hồi và Auth user bị disable.

## 4. Giới hạn của gói Spark

Việc nâng Firebase Authentication lên **Authentication with Identity Platform** để dùng TOTP không đồng nghĩa với việc phải chuyển toàn bộ dự án sang Blaze.

Theo tài liệu chính thức, dự án dùng Spark sau khi nâng cấp Identity Platform có giới hạn **3.000 Tier 1 daily active users (DAU) mỗi ngày** cho phần lớn nhà cung cấp đăng nhập. Quy mô sử dụng nội bộ hiện tại phù hợp với giới hạn này, nhưng phải theo dõi quota trong Firebase Console.

Tài liệu tham chiếu:

- [Firebase Authentication](https://firebase.google.com/docs/auth)
- [Firebase Authentication limits](https://firebase.google.com/docs/auth/limits)
- [TOTP MFA cho ứng dụng web](https://firebase.google.com/docs/auth/web/totp-mfa)

Firebase và Vercel có quota độc lập. Spark không loại bỏ giới hạn của Vercel, Firestore, Storage hoặc App Check.

## 5. Nguyên tắc bảo mật bắt buộc

1. Không có chức năng tự đăng ký.
2. Không cấp quyền chỉ vì email có đuôi công ty.
3. Email phải tồn tại trong allowlist chính xác và thuộc một trong hai miền đã nêu.
4. Owner/Admin bắt buộc:
   - xác minh email;
   - đăng ký TOTP;
   - xác thực gần đây trước thao tác nhạy cảm.
5. Không đưa service account, API key máy chủ hoặc secret vào JavaScript trình duyệt, Git hoặc Firestore.
6. API Vercel phải xác minh cả Firebase ID token và trạng thái member ở mỗi yêu cầu.
7. Tài khoản `suspended` phải bị disable trong Firebase Auth và thu hồi refresh token.
8. Không được hạ quyền hoặc khóa Owner hoạt động cuối cùng.
9. Các thao tác cấp quyền, đổi role, khóa user, thu hồi phiên và reset MFA phải có audit.
10. Thao tác nhập hàng loạt phải dùng idempotency key để không tạo trùng user khi gửi lại.

## 6. Kiểm tra môi trường trước triển khai

Chạy trong thư mục repo:

```powershell
node --version
npx -y firebase-tools@latest --version
npx -y firebase-tools@latest login:list
npx -y firebase-tools@latest use
git status --short
```

Yêu cầu:

- Node.js 22.x (đồng bộ với runtime Vercel và Firebase Admin SDK hiện tại).
- Firebase CLI gọi bằng `npx -y firebase-tools@latest`.
- Đăng nhập đúng tài khoản có quyền với Firebase.
- Active project là `dlegal-7678-c7a28`.
- Đã ghi nhận các thay đổi local trước khi deploy; không ghi đè file chưa commit của người khác.

Nếu active project chưa đúng:

```powershell
npx -y firebase-tools@latest use dlegal-7678-c7a28
```

## 7. Cấu hình Firebase Authentication

Trong Firebase Console của `dlegal-7678-c7a28`:

1. Mở **Authentication → Sign-in method**.
2. Bật **Email/Password**.
3. Nâng Authentication lên **Authentication with Identity Platform**.
4. Bật **TOTP MFA**.
5. Trong **Authentication → Settings → Authorized domains**, xác nhận có:
   - `legal.dacvn.top`
   - domain preview Vercel dùng để nghiệm thu, nếu thực sự cần;
   - `localhost` cho phát triển local.
6. Tùy chỉnh mẫu email đặt lại mật khẩu bằng tên DLegal.
7. Xác nhận action URL quay về:
   - `https://legal.dacvn.top/auth/action`

Không thêm Google Sign-In hoặc Microsoft Sign-In trong đợt triển khai này. DLegal dùng email/mật khẩu riêng; hộp thư Microsoft 365 chỉ nhận link thiết lập và quên mật khẩu.

## 8. Service account dành riêng cho Vercel

Tạo một service account riêng, ví dụ `dlegal-vercel-auth-runtime`. Không dùng tài khoản cá nhân và không dùng service account mặc định có quyền rộng.

Nguyên tắc cấp quyền tối thiểu:

- quyền quản lý Firebase Authentication/Identity Platform user và MFA;
- quyền đọc/ghi dữ liệu Firestore cần cho member, audit và provision job;
- quyền xác minh App Check nếu runtime yêu cầu;
- không cấp `Owner`, `Editor`, Storage Admin, Firebase Hosting Admin hoặc Cloud Functions Admin.

Ưu tiên role dựng sẵn tương ứng với:

- Identity Platform Admin/Firebase Authentication Admin cho quản lý user;
- Cloud Datastore User cho đọc/ghi Firestore;
- Firebase App Check Token Verifier khi cần xác minh token App Check.

Sau khi chạy ổn định, rà soát Cloud Audit Logs và thay role rộng bằng custom role chỉ chứa các permission thực tế được gọi. Mỗi môi trường chỉ dùng một danh tính runtime riêng.

Quản lý khóa:

1. Tạo JSON key một lần cho service account runtime.
2. Đưa nguyên JSON vào secret `FIREBASE_SERVICE_ACCOUNT_JSON` của Vercel.
3. Không đặt file JSON trong repo, thư mục public, Firebase Storage hoặc Firestore.
4. Không in secret ra log.
5. Xóa file key khỏi máy sau khi xác nhận Vercel đã nhận secret, hoặc cất trong kho bí mật được mã hóa.
6. Luân chuyển key định kỳ và thu hồi ngay khi nghi ngờ lộ.

## 9. Biến môi trường Vercel

Thiết lập trong **Vercel → Project Settings → Environment Variables**:

| Biến | Bắt buộc | Giá trị/ý nghĩa |
| --- | --- | --- |
| `FIREBASE_PROJECT_ID` | Có | `dlegal-7678-c7a28` |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Có | JSON của service account runtime |
| `FIREBASE_WEB_API_KEY` | Có | Web API key dùng để gửi email thiết lập/đặt lại mật khẩu |
| `FIREBASE_AUTH_CONTINUE_URL` | Có | `https://legal.dacvn.top/auth/action` |
| `FIREBASE_APP_CHECK_ENFORCE` | Có | Bắt đầu bằng `false`, chỉ đổi thành `true` sau giai đoạn giám sát |
| `DLEGAL_ALLOWED_ORIGINS` | Khuyến nghị | Các origin hợp lệ, phân tách bằng dấu phẩy |

`DLEGAL_INITIAL_OWNER_EMAILS` chỉ dùng cục bộ với script bootstrap. Không cần đặt trên Vercel.

Sau khi thêm hoặc đổi biến môi trường, phải redeploy Vercel để runtime nhận giá trị mới. Không chụp màn hình có secret và không gửi JSON key qua email/chat.

## 10. Khởi tạo Owner đầu tiên

Script sử dụng:

```text
scripts/bootstrap-spark-owners.js
```

Script chỉ nhận email thuộc `@dacvn.com.vn` hoặc `@dinco.com.vn`, không tạo mật khẩu tạm, không dùng Cloud Functions và mặc định chạy dry-run.

### 10.1. Khuyến nghị: khởi tạo hai Owner

Chọn hai email công ty khác nhau để tránh mất quyền quản trị khi một người mất thiết bị TOTP hoặc nghỉ việc.

Dry-run:

```powershell
node scripts/bootstrap-spark-owners.js owner1@dacvn.com.vn owner2@dinco.com.vn
```

Kết quả dry-run phải hiển thị đúng project, đúng hai email và xác nhận chưa thay đổi Firebase.

Nạp credential vào phiên PowerShell hiện tại:

```powershell
$env:FIREBASE_PROJECT_ID = 'dlegal-7678-c7a28'
$env:FIREBASE_SERVICE_ACCOUNT_JSON = Get-Content -Raw -Encoding UTF8 '<đường-dẫn>\service-account.json'
$env:FIREBASE_WEB_API_KEY = '<firebase-web-api-key>'
$env:FIREBASE_AUTH_CONTINUE_URL = 'https://legal.dacvn.top/auth/action'
```

Thực hiện:

```powershell
node scripts/bootstrap-spark-owners.js --confirm owner1@dacvn.com.vn owner2@dinco.com.vn
```

Xóa secret khỏi phiên shell sau khi hoàn tất:

```powershell
Remove-Item Env:FIREBASE_SERVICE_ACCOUNT_JSON -ErrorAction SilentlyContinue
Remove-Item Env:FIREBASE_WEB_API_KEY -ErrorAction SilentlyContinue
```

### 10.2. Trường hợp bắt buộc chỉ có một Owner đầu tiên

Chỉ dùng khi chưa có email Owner thứ hai:

```powershell
node scripts/bootstrap-spark-owners.js --confirm --allow-single-owner owner@dacvn.com.vn
```

Đây là chế độ có rủi ro khóa hệ thống. Ngay sau khi Owner đầu tiên đăng nhập thành công, phải thêm và kích hoạt Owner thứ hai trước khi chuyển toàn bộ người dùng sang hệ thống mới.

### 10.3. Xác nhận kết quả bootstrap

Với từng Owner:

1. Firebase Authentication có đúng một user với email tương ứng.
2. Firestore có `dlegal_workspace_members/{uid}` với:
   - `role = owner`;
   - `status = pending` hoặc `active` nếu đã tồn tại;
   - `mfaRequired = true`.
3. Có audit `workspace_member.bootstrap_owner`.
4. Người dùng nhận email thiết lập mật khẩu.
5. Sau khi đặt mật khẩu, người dùng đăng nhập và đăng ký TOTP.
6. Sau khi kích hoạt/đổi custom claims, người dùng đăng xuất và đăng nhập lại nếu UI yêu cầu.

Script có tính idempotent theo email. Nếu email gửi thất bại, có thể chạy lại sau khi sửa cấu hình; không tự tạo trùng user. Nếu phát hiện cùng email gắn với UID/member khác, dừng và xử lý migration có kiểm soát, không ép ghi đè.

## 11. Thêm người dùng từ danh sách email

Owner/Admin có thể thêm từng người hoặc nhập danh sách. Người vận hành chỉ cần biết email.

### 11.1. Thêm một người

1. Owner/Admin mở **Quản lý người dùng**.
2. Nhập email chính xác.
3. Hệ thống kiểm tra email thuộc một trong hai miền cho phép.
4. Nếu không nhập tên, hệ thống suy ra tên hiển thị tạm từ phần trước dấu `@`.
5. Role mặc định là `viewer`; Owner/Admin đổi role sau nếu cần.
6. Vercel API tạo Auth user và member ở trạng thái `pending`.
7. Firebase gửi email thiết lập mật khẩu.

### 11.2. Nhập CSV email-only

Định dạng tối thiểu:

```csv
email
nguyenvana@dacvn.com.vn
tranthib@dinco.com.vn
```

Quy tắc:

- chỉ cần cột `email`;
- tối đa 500 dòng mỗi lần nhập;
- chuẩn hóa chữ thường và loại khoảng trắng;
- từ chối email ngoài hai miền;
- từ chối email trùng trong cùng tệp;
- mặc định role `viewer`;
- kết quả trả riêng từng dòng: đã tạo, đã tồn tại hoặc thất bại;
- gửi lại cùng lô không được tạo trùng user.

Nếu cần cấp `editor`, Owner/Admin thực hiện sau khi kiểm tra danh sách. Admin chỉ được cấp `editor` hoặc `viewer`; chỉ Owner được cấp `owner`/`admin`.

## 12. Luồng người dùng được mời

1. User nhận email từ Firebase tại hộp thư Outlook công ty.
2. User mở link và đặt mật khẩu DLegal.
3. User đăng nhập tại `https://legal.dacvn.top`.
4. Backend đối chiếu:
   - Auth UID/email;
   - member allowlist;
   - trạng thái;
   - role.
5. Lần kích hoạt đầu chuyển member từ `pending` sang `active`.
6. Owner/Admin phải đăng ký TOTP trước khi dùng thao tác quản trị.
7. Token được làm mới để nhận custom claims mới.

Nếu không nhận email:

- kiểm tra Spam/Junk và bộ lọc mail công ty;
- xác nhận email nhập đúng chính tả;
- Owner/Admin dùng chức năng gửi lại email thiết lập;
- không tạo thêm Auth user thứ hai.

## 13. Quên mật khẩu

Người dùng bấm **Quên mật khẩu?**, nhập email công ty và nhận link qua Outlook.

Yêu cầu bảo mật:

- giao diện luôn trả thông báo chung, không tiết lộ email có tồn tại hay không;
- giới hạn tần suất gửi;
- action URL chỉ trỏ về domain hợp lệ;
- đặt lại mật khẩu không tự xóa TOTP;
- nếu user mất TOTP, Owner/Admin phải xác minh danh tính nội bộ rồi dùng chức năng reset MFA có lý do và audit.

Không cần quản trị viên Microsoft 365 để gửi email reset. Chỉ cần hộp thư người dùng nhận được email từ Firebase.

## 14. Firestore Security Rules

Firebase Admin SDK trong Vercel bỏ qua Security Rules, vì vậy API phải tự kiểm tra ID token, exact allowlist, role, status, TOTP và recent authentication. Security Rules vẫn là lớp bắt buộc cho mọi truy cập trực tiếp từ trình duyệt.

Trước deploy:

```powershell
npm run test:firestore-rules
npm run test:storage-rules
```

Chỉ deploy Rules:

```powershell
npx -y firebase-tools@latest deploy --only firestore:rules --project dlegal-7678-c7a28
npx -y firebase-tools@latest deploy --only storage --project dlegal-7678-c7a28
```

Không chạy `deploy --only functions`. Không thêm block `functions` vào `firebase.json`. Không deploy webapp lên Firebase Hosting; webapp do Vercel phục vụ.

Sau deploy, kiểm tra:

- user chưa đăng nhập không đọc được dữ liệu dự án;
- user không có member active không đọc được dữ liệu;
- Viewer không ghi được;
- Editor chỉ ghi phạm vi nghiệp vụ được phép;
- client không tự sửa role/status/member/audit;
- Owner/Admin quản trị user qua Vercel API, không ghi trực tiếp member từ client.

## 15. Triển khai Vercel

1. Deploy preview từ commit cần nghiệm thu.
2. Cấu hình đầy đủ biến môi trường Preview.
3. Kiểm thử preview bằng tài khoản Owner thử nghiệm.
4. Xem log `/api/auth-rpc`; log không được chứa token, mật khẩu, TOTP, service account hoặc toàn bộ body.
5. Promote đúng deployment đã nghiệm thu lên Production.
6. Xác nhận `legal.dacvn.top` trỏ tới deployment Production mới.
7. Kiểm tra response header bảo mật và `Cache-Control: no-store` cho API.

Vercel API là backend quản trị duy nhất. Cloud Functions cũ, nếu còn trong source để tham chiếu/migration, không được deploy và không được xem là runtime Production.

## 16. App Check: monitor trước, enforce sau

Khuyến nghị dùng reCAPTCHA Enterprise cho web app mới.

### Giai đoạn 1 — Monitor

1. Đăng ký web app trong **Firebase Console → App Check**.
2. Cấu hình provider cho `legal.dacvn.top`.
3. Deploy client gửi `X-Firebase-AppCheck`.
4. Giữ:

```text
FIREBASE_APP_CHECK_ENFORCE=false
```

5. Theo dõi App Check metrics cho Authentication, Firestore, Storage và log Vercel.
6. Kiểm thử cả desktop, mobile, trình duyệt riêng tư và mạng công ty.

### Giai đoạn 2 — Enforce

Chỉ chuyển sang enforce khi phần lớn lưu lượng hợp lệ được ghi nhận là verified và không còn client cũ cần hỗ trợ:

```text
FIREBASE_APP_CHECK_ENFORCE=true
```

Sau đó redeploy Vercel và bật enforcement tương ứng trong Firebase Console theo từng dịch vụ đã kiểm chứng.

Nếu người dùng hợp lệ bị chặn:

1. đặt `FIREBASE_APP_CHECK_ENFORCE=false`;
2. redeploy Vercel;
3. tạm ngừng enforcement của dịch vụ Firebase bị ảnh hưởng;
4. kiểm tra domain, site key, clock, CSP và phiên bản client;
5. chỉ bật lại sau khi metrics ổn định.

Tham chiếu: [Monitor App Check request metrics](https://firebase.google.com/docs/app-check/monitor-metrics).

## 17. Bộ kiểm thử trước nghiệm thu

### 17.1. Kiểm thử tự động

```powershell
npm run test:auth-assets
npm run test:auth-ui
npm run test:api-auth
node scripts/test-auth-rpc.js
npm run test:firestore-rules
npm run test:storage-rules
```

Nếu `package.json` đã có script riêng cho RPC, ưu tiên chạy script đó thay cho lệnh `node` trực tiếp.

### 17.2. Smoke test local/preview

1. Trang đăng nhập hiển thị đúng CSS, font và tiếng Việt.
2. Email ngoài hai miền bị từ chối.
3. Email đúng miền nhưng chưa được thêm allowlist không truy cập được dự án.
4. Owner thêm một user chỉ bằng email.
5. Owner nhập CSV email-only, xem được kết quả từng dòng.
6. User nhận email, đặt mật khẩu và kích hoạt.
7. Owner/Admin bị yêu cầu TOTP khi thao tác quản trị.
8. Viewer không sửa được dữ liệu.
9. Khóa user làm phiên cũ mất quyền sau khi token bị thu hồi/Rules đánh giá lại.
10. Reset MFA cần lý do và có audit.
11. Không thể khóa/hạ quyền Owner hoạt động cuối cùng.
12. Đăng nhập trên máy khác vẫn thấy đúng dữ liệu dự án theo quyền.
13. Quên mật khẩu trả thông báo không làm lộ email tồn tại.
14. API từ origin lạ hoặc thiếu ID token bị từ chối.
15. App Check chạy monitor không làm gián đoạn user hợp lệ.

### 17.3. Kiểm tra dữ liệu

- Số Auth users khớp số member hợp lệ.
- Không có hai member dùng cùng normalized email.
- Không có member active trỏ tới Auth user bị disable.
- Owner/Admin có `mfaRequired = true`.
- Audit có actor, target, action, thời điểm và lý do khi bắt buộc.
- Không có secret/API key trong Firestore, log Vercel hoặc bundle trình duyệt.

## 18. Kế hoạch chuyển đổi

### Pha A — Chuẩn bị

- bật Email/Password và Identity Platform;
- cấu hình TOTP;
- tạo service account tối thiểu;
- đặt env Vercel;
- deploy Rules;
- bootstrap hai Owner.

### Pha B — Preview

- deploy Vercel preview;
- chạy toàn bộ kiểm thử tự động;
- Owner tạo user thử nghiệm;
- kiểm tra email thiết lập, kích hoạt, TOTP và quyền.

### Pha C — Production có giám sát

- promote deployment đã nghiệm thu;
- giữ App Check ở monitor;
- mời nhóm nhỏ người dùng;
- theo dõi lỗi đăng nhập, quota và audit trong ít nhất một chu kỳ làm việc đầy đủ.

### Pha D — Mở rộng

- nhập danh sách email còn lại;
- đối soát từng dòng thất bại;
- xác nhận tối thiểu hai Owner hoạt động;
- bật App Check enforce sau khi metrics đủ tin cậy.

## 19. Rollback

Rollback ứng dụng không được xóa Auth user, member hoặc dữ liệu dự án.

### 19.1. Lỗi Vercel

1. Promote deployment Vercel ổn định trước đó.
2. Nếu App Check gây lỗi, đặt `FIREBASE_APP_CHECK_ENFORCE=false` và redeploy.
3. Giữ nguyên Auth users và Firestore.

### 19.2. Lỗi Security Rules

1. Checkout đúng phiên bản `firestore.rules`/`storage.rules` đã nghiệm thu.
2. Chạy lại emulator test.
3. Deploy riêng Rules về phiên bản trước.
4. Không nới Rules thành public để xử lý nhanh.

### 19.3. Lỗi cấp quyền user

- khóa/suspend user sai thay vì xóa;
- thu hồi phiên nếu nghi ngờ lộ tài khoản;
- sửa role/status có lý do và audit;
- không xóa Owner cuối cùng;
- không dùng script bootstrap để ghi đè conflict UID/email.

### 19.4. Lộ service account

1. vô hiệu hóa/xóa key bị lộ ngay;
2. tạo key mới;
3. cập nhật secret Vercel và redeploy;
4. rà soát Cloud Audit Logs, Vercel logs và các thay đổi Auth/Firestore;
5. thu hồi phiên user bị ảnh hưởng;
6. không đưa key cũ trở lại sử dụng.

## 20. Điều kiện nghiệm thu

Chỉ nghiệm thu khi tất cả điều kiện sau đạt:

- Production dùng Firebase Auth + Identity Platform/TOTP và Vercel API.
- Không có Firebase Cloud Functions nào cần thiết cho luồng đăng nhập/quản trị.
- Chỉ exact email đã được thêm và thuộc hai miền công ty mới truy cập được.
- Owner có thể thêm từng email và nhập CSV email-only.
- User nhận được email thiết lập/quên mật khẩu qua Outlook mà không cần M365 admin.
- Có ít nhất hai Owner đã kích hoạt và đăng ký TOTP.
- Firestore/Storage Rules test đạt và đã deploy đúng project.
- App Check ít nhất đã ở chế độ monitor; kế hoạch enforce được ghi nhận.
- Đăng nhập trên máy khác hiển thị đúng dữ liệu dự án theo quyền.
- Không có secret trong source, client bundle, Firestore hoặc log.
- Có deployment Vercel và phiên bản Rules ổn định để rollback.
