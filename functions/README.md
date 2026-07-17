# Mã backend cũ — không triển khai

Thư mục này giữ lại lõi kiểm tra dữ liệu, RBAC và các bài unit test đã có để đối chiếu trong giai đoạn chuyển đổi. Các wrapper Firebase Functions trong `handlers.js` là mã legacy và **không thuộc runtime Production**.

Kiến trúc đang dùng:

- Firebase Authentication quản lý tài khoản Email/Password; không yêu cầu Authenticator/MFA.
- Firestore lưu allowlist, vai trò và nhật ký.
- `api/auth-rpc.js` chạy trên Vercel thực hiện các thao tác quản trị bằng Firebase Admin SDK.
- `firebase.json` không khai báo Functions; không chạy `firebase deploy --only functions`.

Hai miền email duy nhất được phép là `@dacvn.com.vn` và `@dinco.com.vn`. Không có chức năng tự đăng ký.

Các module thuần trong `functions/src` đang được Vercel API tái sử dụng để tránh thay đổi hành vi trong lúc migration. Có thể chạy kiểm thử lõi bằng:

```powershell
npm --prefix functions test
npm --prefix functions run check
```

Hướng dẫn Production và bootstrap Owner nằm trong `AUTH_ROLLOUT.md` ở thư mục gốc.
