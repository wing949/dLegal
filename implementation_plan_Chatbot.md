# Kế hoạch Tích hợp Chatbot AI (NVIDIA NIM / z-ai/glm-5.2) - Phương án Vercel Serverless

> Trạng thái cập nhật: đã rà soát theo cấu trúc repo hiện tại và đã triển khai các file nền tảng. UI chính vẫn host bằng Vercel; Firebase tiếp tục chỉ giữ Firestore/Auth cho dữ liệu người dùng.

Tài liệu này phác thảo kế hoạch chi tiết để tích hợp AI Chatbot sử dụng mô hình **z-ai/glm-5.2** qua **NVIDIA NIM** vào Cổng thông tin pháp lý dự án đầu tư. Vì dự án đã được deploy UI sẵn qua liên kết GitHub & Vercel, chúng ta sẽ áp dụng **Vercel Serverless Functions** làm phương thức chính thức. Phương án này giúp bảo mật API Key tuyệt đối ở phía server.

---

## 1. Cơ chế hoạt động của Vercel Serverless

Chúng ta sẽ viết mã nguồn Node.js chạy trên hạ tầng của Vercel dưới dạng hàm Serverless nằm ở thư mục `api/`.

```mermaid
sequenceDiagram
    participant User as Trình duyệt (Client)
    participant Vercel as Vercel Serverless (api/chat.js)
    participant env as Vercel Env (Bảo mật)
    participant NIM as NVIDIA NIM API Service

    User->>Vercel: POST /api/chat (Gửi câu hỏi + Ngữ cảnh)
    Vercel->>env: Lấy biến môi trường NVIDIA_API_KEY
    env-->>Vercel: Trả về API Key bí mật
    Vercel->>ZAI: POST /api/coding/paas/v4/chat/completions (Đính kèm API Key Coding Plan)
    ZAI-->>Vercel: Trả về kết quả JSON (Text + Thinking)
    Vercel-->>User: Trả dữ liệu sạch về trình duyệt (Không lộ API Key)
```

### Các bước bạn cần thực hiện trên Vercel Dashboard (Một lần duy nhất):
1. Truy cập trang quản lý dự án này trên Vercel Dashboard.
2. Vào mục **Settings** -> **Environment Variables**.
3. Thêm các biến sau:
   *   **Key**: `NVIDIA_API_KEY`
   *   **Value**: *Dán chuỗi API Key của NVIDIA NIM vào đây*
   *   **Key tùy chọn**: `NVIDIA_AI_MODEL`
   *   **Value mặc định**: `z-ai/glm-5.2`
   *   **Key tùy chọn**: `NVIDIA_API_URL`
   *   **Value mặc định**: `https://integrate.api.nvidia.com/v1/chat/completions`
   *   **Tương thích cấu hình cũ**: nếu production đang có `Z_AI_API_KEY` chứa NVIDIA NIM key, hệ thống vẫn dùng được biến này trong giai đoạn chuyển đổi. `NVIDIA_API_KEY` được ưu tiên khi cả hai cùng tồn tại.
4. Bấm **Save**. Giá trị này sẽ được bảo mật và tự động nạp vào hàm `api/chat.js` khi chạy.

---

## 2. Chi tiết Thiết kế & Cấu trúc Giao diện Chatbot (UI/UX)

Theo đúng bộ quy tắc thiết kế giao diện thống nhất trong [AGENTS.md](file:///c:/Users/Mr.Chuong/Desktop/AI/Legal/AGENTS.md):

### A. Cấu trúc HTML đã triển khai (Thêm vào cuối thẻ `<body>` trong `index.html`)

```html
Markup thực tế dùng các ID/class:

* `#legalChatBubble`
* `#legalChatWindow`
* `#legalChatMessages`
* `#legalChatInput`
* `#legalChatSendBtn`
* `#legalChatClearBtn`
* `#legalChatCloseBtn`

Toàn bộ event được gắn trong `assets/js/chatbot.js`, không dùng inline handler để tránh tăng coupling với `index.html`.
```

---

### B. Phong cách Giao diện (CSS tokens) trong `70-chatbot.css`

*   **Bong bóng Chat nổi (`.legal-chat-bubble`)**:
    *   Bo góc tròn hoàn toàn, kích thước desktop `54px x 54px`.
    *   Dùng `var(--accent-blue)` để đồng bộ với giao diện hiện tại thay vì thêm màu vàng mới gây lệch hệ màu.
*   **Cửa sổ Chat (`.legal-chat-window`)**:
    *   Bo góc lớn `16px`, nền theo `var(--panel-bg)`, viền `var(--panel-border)`.
    *   Desktop: rộng tối đa `390px`, cao tối đa `580px`.
    *   Mobile: nâng lên trên bottom nav để không che điều hướng.
*   **Ô nhập liệu & Nút gửi (`.chat-input-area`)**:
    *   Ô nhập liệu: Dạng `textarea` co giãn chiều cao tự động theo dòng, bo góc `rounded-lg` (`8px`), nền tối trong suốt (`rgba(255, 255, 255, 0.03)`), viền mỏng (`border: 1px solid rgba(255, 255, 255, 0.1)`).
    *   Nút gửi: Bo góc `rounded-lg` (`8px`), màu nền vàng chủ đạo, chuyển màu mượt mà khi hover.
*   **Hộp suy nghĩ của AI (`.thinking-block`)**:
    *   Thiết kế dạng hộp thẻ co giãn (`details/summary`) gọn gàng.
    *   Bo góc: `rounded-lg` (`8px`).
    *   Nền xám mờ nhẹ (`rgba(255, 255, 255, 0.04)`), viền mảnh bên trái màu xám/vàng để phân biệt với phần trả lời chính.
    *   Chữ nghiêng nhẹ, kích thước chữ nhỏ hơn (`0.8rem`) và có màu nhạt hơn (`rgba(255, 255, 255, 0.6)`) để thể hiện trạng thái suy nghĩ của AI.
*   **Khoảng hở & Spacing**:
    *   Padding tiêu đề: `16px px-4`.
    *   Khoảng hở giữa tiêu đề và danh sách tin nhắn: `12px` (gap-3).
    *   Khoảng hở giữa các nút bấm cài đặt và các dòng text: `8px`.

---

## 3. Các File cần Chỉnh sửa & Tạo mới

### 1. Serverless Backend (Vercel API)
#### [NEW] [api/chat.js](file:///c:/Users/Mr.Chuong/Desktop/AI/Legal/api/chat.js)
*   Hàm Node.js xử lý yêu cầu `POST /api/chat`.
*   Đọc API Key bí mật từ `process.env.NVIDIA_API_KEY`.
*   Gọi API NVIDIA NIM và trả kết quả sạch về cho trình duyệt.
*   Khi người dùng bật **Tra cứu web**, gọi Tavily qua `WEB_SEARCH_API_KEY` hoặc `TAVILY_API_KEY`. Đây là luồng độc lập với NVIDIA NIM và không dùng chung API key.

### 2. Giao diện và Phong cách (CSS)
#### [NEW] [assets/css/70-chatbot.css](file:///c:/Users/Mr.Chuong/Desktop/AI/Legal/assets/css/70-chatbot.css)
*   Định nghĩa toàn bộ CSS cho nút chat nổi, khung chat, danh sách tin nhắn, khu vực hiển thị tư duy (thinking log).

#### [MODIFY] [index.html](file:///c:/Users/Mr.Chuong/Desktop/AI/Legal/index.html)
*   Thêm liên kết CSS của chatbot và mã HTML khung chat vào cuối thẻ `<body>`.

### 3. Logic Xử lý (JavaScript)
#### [NEW] [chatbot.js](file:///c:/Users/Mr.Chuong/Desktop/AI/Legal/assets/js/chatbot.js)
*   Quản lý đóng/mở chat, render hội thoại, gửi câu hỏi đến `/api/chat`.
*   **Nhúng tài liệu tự động (Context Injection)**: Tự động gom dữ liệu từ `legal-docs.js` và `legal-basis-extracts.js` làm ngữ cảnh gửi kèm trong prompt để AI trả lời đúng chuẩn dự án.
*   Bổ sung ngữ cảnh dự án hiện tại từ dữ liệu `projects` nếu người dùng đang xem dự án.
*   Lưu lịch sử hội thoại ngắn trong `localStorage`, giới hạn số tin nhắn để tránh request quá nặng.

---

## 4. Kế hoạch Kiểm thử & Xác minh

### Kiểm thử cục bộ & Triển khai
1.  Chạy kiểm tra cú pháp JavaScript: `node --check api/chat.js` và `node --check assets/js/chatbot.js`.
2.  Truy cập local qua HTTP server để kiểm tra UI mở/đóng chatbot.
3.  Trên Vercel, cấu hình `NVIDIA_API_KEY` rồi deploy qua GitHub.
4.  Truy cập trang web Vercel, mở chatbot, gửi câu hỏi thử nghiệm để xác nhận AI trả lời chuẩn.
5.  Nếu model trả về trường suy nghĩ (`reasoning_content`, `reasoningContent` hoặc `thinking`), UI sẽ hiển thị trong khối co giãn "Tiến trình suy nghĩ".

---

## 5. Lưu ý vận hành

* Khi mở trực tiếp `index.html` bằng `file://`, chatbot vẫn hiển thị nhưng không gọi được `/api/chat`. Cần chạy qua Vercel hoặc HTTP server có API tương ứng.
* Không đưa API key vào `index.html`, `chatbot.js` hoặc bất kỳ file frontend nào.
* Firebase/Firestore không lưu API key và không dùng để host API chatbot.
