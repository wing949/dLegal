# AGENTS.md

## 1. Khởi động session

Trước khi sửa mã:

1. Đọc `docs/SESSION_HANDOFF.md`.
2. Chạy `git status --short --branch` và `git log -15 --oneline`.
3. Chỉ đọc các file thuộc phân hệ được chỉ ra trong bản đồ repo; không dò lại toàn bộ dự án nếu tài liệu đã đủ.
4. Không sửa, xóa hoặc đưa vào commit các thay đổi không thuộc yêu cầu hiện tại.

## 2. Encoding Safety

Mọi tác vụ đọc hoặc sửa file văn bản phải dùng skill `vietnamese-utf8-guard`.

- Luôn đọc và ghi UTF-8.
- Giữ nguyên tiếng Việt có dấu.
- Xác thực UTF-8 cho mọi file văn bản đã sửa trước khi hoàn thành.
- Nếu phát hiện mojibake, dừng sửa thông thường và phục hồi từ nguồn đáng tin cậy.

## 3. UI/UX bắt buộc

Mọi thay đổi HTML, CSS, giao diện sinh từ JavaScript, responsive, bảng, form, modal hoặc typography phải dùng skill `dlegal-ui-consistency`.

- Khi người dùng yêu cầu sửa giao diện Desktop, chỉ sửa riêng giao diện Desktop, tuyệt đối không làm ảnh hưởng hoặc thay đổi giao diện Mobile; ngược lại, khi yêu cầu sửa giao diện Mobile, chỉ sửa giao diện Mobile, tuyệt đối không làm ảnh hưởng hoặc thay đổi giao diện Desktop.
- Dùng token trong `assets/css/00-design-tokens.css`; không tạo cỡ chữ, độ đậm hoặc bán kính tùy ý.
- **Đồng bộ Form Controls & Buttons trên cùng hàng**: BẮT BUỘC cùng chiều cao `--control-height-md: 38px` (compact: `32px`, touch: `44px`) với `box-sizing: border-box;`.
- **Viền Focus Ô Nhập Liệu (Single Sharp Focus Ring)**: Mọi ô input, select, textarea khi `:focus`/`:focus-visible` BẮT BUỘC chỉ hiển thị 1 viền xanh duy nhất, sắc nét, đồng bộ (`outline: 2px solid transparent; outline-offset: 0; border-color: var(--accent-blue); box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent-blue) 15%, transparent);`). Tuyệt đối không để xảy ra hiện tượng 2 viền (chồng chéo giữa browser native focus outline và custom box-shadow).
- **Dải tiêu đề phân vùng (Section Header Strips)**: BẮT BUỘC gom vào `.section-header` với `border-top`, `border-bottom: 1px solid var(--panel-border)`, `padding: 6px 0; margin: 2px 0;`. Không để `<hr>` và `<h4>` tách rời trong CSS Grid/Flex.
- **Nút hành động con**: Nút thêm mục (+ Thêm tài liệu, + Thêm liên hệ, + Thêm hồ sơ) BẮT BUỘC dùng chung kiểu `.btn.btn-outline` (`color-mix` xanh 10%, padding `6px 14px`).
- **Nhịp dọc Form**: `8px` giữa các control/item con, `12px` giữa các form-group, `16px` giữa các section lớn.
- **Định dạng ngày hiển thị**: **Ngày hiển thị cho người dùng**: BẮT BUỘC dùng `dd/MM/yyyy`. Dữ liệu ngày kỹ thuật/RPC vẫn dùng ISO `yyyy-MM-dd`; khi cần lịch chọn ngày, dùng ô hiển thị `dd/MM/yyyy` đi kèm native picker ẩn, không để native date input tự quyết định định dạng theo máy người dùng.
- `assets/css/60-mobile.css` chỉ thay đổi bố cục responsive, không thay đổi typography.
- Sửa tại stylesheet sở hữu thành phần; không thêm override rộng ở cuối file nếu chưa xác định nguyên nhân cascade.
- Không dùng `transition: all` và không dùng `!important` cho typography.
- Trước khi kết luận, kiểm tra ít nhất desktop 1920/1366 px và mobile 390/360 px khi thay đổi có liên quan.
- Chạy `npm run test:ui-design` cho mọi thay đổi UI.
- Tuân thủ quy tắc component dùng chung tại `.agents/rules/ui-consistency-rules.md`.

Chi tiết kỹ thuật và catalog component nằm trong:
- `/.agents/skills/dlegal-ui-consistency/references/ui-contract.md`
- `/.agents/skills/dlegal-ui-consistency/references/component-catalog.md`

## 4. Giới hạn kích thước file và nguyên tắc tách mã

- **Giới hạn kích thước**: Mọi file mã nguồn mới hoặc đang phát triển KHÔNG ĐƯỢC vượt quá **2.000 dòng code**.
- **Xử lý file cũ đã vượt quá 2.000 dòng**:
  - Đối với các file cũ hiện hữu đã vượt quá 2.000 dòng (ví dụ `tracker.js`, `core.js`, `internal-data.js`...), tuyệt đối không tiếp tục nhồi nhét mã nguồn làm phình to file.
  - Khi có yêu cầu điều chỉnh, sửa đổi hoặc bổ sung tính năng tại các file này: BẮT BUỘC **tách phần điều chỉnh/bổ sung thành các file module mới liên kết**, sau đó kết nối với file cũ qua cơ chế façade, module registry, global export hoặc imports phù hợp.

## 5. Kiểm thử theo phạm vi

Chạy bộ test nhỏ nhất bao phủ thay đổi, sau đó mới mở rộng khi có rủi ro:

- UI chung: `npm run test:ui-design`
- Thư viện văn bản: `npm run test:document-catalog`
- AI BOT: `npm run test:app-intelligence` và `npm run test:chat-api`
- Xác thực: `npm run test:auth-ui`, `npm run test:api-auth`, `npm run test:auth-rpc`
- Tổng quan dự án/đầu việc: `node scripts/test-project-overview-workflow.js`
- Quy trình đầu tư: `npm run test:roadmap-ui` và `npm run test:roadmap-legal`
- Firebase: chọn test Rules/Storage/Sync tương ứng trong `package.json`

Không tuyên bố “đã nghiệm thu” chỉ dựa trên test tĩnh nếu giao diện hoặc luồng Production chưa được live test.

## 6. Bàn giao và triển khai

Trước khi kết thúc một thay đổi:

1. Xác thực UTF-8 và chạy `git diff --check`.
2. Cập nhật `docs/SESSION_HANDOFF.md` nếu thay đổi kiến trúc, luồng nghiệp vụ, schema, quyền, API, biến môi trường, quy tắc UI hoặc trạng thái triển khai quan trọng.
3. Commit đúng phạm vi, push, tạo PR, merge `main`, triển khai Vercel Production và kiểm tra trực tiếp `https://legal.dacvn.top/app` sau mỗi thay đổi sản phẩm đã hoàn tất.
   Đây là chỉ dẫn thường trực của người dùng; không hỏi lại cho các bước GitHub/Vercel thông thường. Chỉ xin xác nhận riêng khi thao tác có thể xóa dữ liệu thực, thay đổi quyền truy cập, cấu hình bí mật hoặc ảnh hưởng hệ thống ngoài phạm vi repo.
4. Ghi rõ commit/PR, test đã chạy, kết quả live test và rủi ro còn lại.
