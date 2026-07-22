# Báo cáo loại bỏ Sổ đăng ký rủi ro

Ngày kiểm tra: 22/07/2026
Phạm vi: giao diện Dữ liệu nội bộ, mã chạy phía trình duyệt, tích hợp Tổng quan dự án, quyền Firebase, custom claim xác thực và bộ kiểm thử.

## 1. Kết quả

- Đã xóa hoàn toàn module giao diện, stylesheet, vùng gắn module và script khởi tạo Sổ đăng ký rủi ro.
- Dữ liệu nội bộ chỉ còn hai tab con: **Biểu mẫu** và **Đối tác & cơ quan**.
- Đã xóa tích hợp cảnh báo khẩn từ Sổ đăng ký rủi ro trong Tổng quan dự án.
- Đã xóa collection rule, validator và mô hình `dlegal_risks` khỏi Firestore Rules. Collection cũ hiện rơi vào rule mặc định từ chối mọi truy cập phía client.
- Đã ngừng phát hành custom claim `dlegalRiskEditor`. Khi phiên của người dùng đang hoạt động được đồng bộ lại, claim cũ này được gỡ nhưng các custom claim không liên quan vẫn được giữ nguyên.
- Đã xóa bộ kiểm thử chuyên dụng của module và thay bằng kiểm thử hồi quy xác nhận module không còn được tải, không còn vùng hiển thị và collection cũ bị khóa.

Các chỉ báo “rủi ro” chung còn lại trong sức khỏe/điểm nghẽn dự án được giữ nguyên vì chúng được tính từ quá hạn, thiếu người phụ trách hoặc tiến độ thấp; đây không phải Sổ đăng ký rủi ro.

## 2. Kiểm thử

| Kiểm thử | Kết quả |
|---|---:|
| Auth RPC | 20/20 đạt |
| Đồng bộ claim phiên, policy, provisioning và bootstrap Owner | Đạt |
| Contract Tổng quan dự án và Dữ liệu nội bộ | Đạt |
| Đồng bộ Firebase dự án | Đạt |
| Schedule engine | Đạt |
| Kiểm tra cú pháp Cloud Functions | Đạt |
| Firestore Rules Emulator | 94/94 đạt |

### Live smoke trên trình duyệt

- Bản chạy cục bộ tải mã `assets/js/internal-data.js` thật.
- Tab **Biểu mẫu** hiển thị 17 biểu mẫu và chuyển được sang **Đối tác & cơ quan**.
- DOM chỉ có hai tab con nêu trên; không có `internalRiskRegister`.
- Không có script hoặc stylesheet `risk-register` được tải.
- Không còn chuỗi “Sổ đăng ký rủi ro” trên giao diện kiểm thử.
- Console không ghi nhận lỗi.

## 3. Dữ liệu lịch sử

Việc loại bỏ tính năng không tự xóa vật lý dữ liệu lịch sử. Dữ liệu cũ, nếu từng được tạo, có thể vẫn tồn tại tại:

- Firestore: `dlegal_risks/{riskId}` và `snapshots` bên dưới.
- LocalStorage trên từng trình duyệt: `dlegal.project-risk-register.v1`.
- Trường legacy trong app state: `riskRegister` hoặc `projectRiskRegister`.

Ứng dụng mới không còn đọc/ghi các vị trí này và Firestore Rules chặn collection cũ. Không có đường dẫn Firebase Storage riêng dành cho module nên không thực hiện xóa tệp dự án theo suy đoán.

Xóa vật lý dữ liệu production là thao tác không thể hoàn tác và phải xóa đệ quy cả document lẫn subcollection. Vì yêu cầu hiện tại không xác nhận hủy dữ liệu lịch sử, thao tác purge chưa được thực hiện.

## 4. Phát hành

Thay đổi đang nằm trên nhánh tính năng. Khi phát hành production, cần triển khai ứng dụng và Firestore Rules mới cùng đợt để giao diện biến mất và collection cũ bị khóa nhất quán. Không triển khai production hoặc purge dữ liệu trong lần thay đổi này.
