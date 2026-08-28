# SO SÁNH KIẾN TRÚC WORKFLOW QUẢN LÝ DỰ ÁN LƯU TRỮ (HIỆN TẠI VS ĐỀ XUẤT CẢI TIẾN)

> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng DLegal**  
> *Tài liệu phân tích luồng hiện tại (Quá cứng nhắc) và luồng cải tiến thông minh (Smart Archival Protection)*

---

## 1. So sánh Luồng Cũ (Cứng nhắc) vs Luồng Mới (Thông minh)

```mermaid
flowchart TD
    subgraph OLD["❌ LUỒNG CŨ (QUÁ CỨNG NHẮC - 4 BƯỚC)"]
        O1[User muốn sửa Logo / Tên CĐT dự án lưu trữ] --> O2[Mở Modal Chỉnh sửa]
        O2 --> O3[Bấm Lưu thay đổi]
        O3 --> O4["❌ Bị chặn cứng: 'Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa'"]
        O4 --> O5[1. Đóng Modal]
        O5 --> O6[2. Bấm 'Khôi phục dự án' sang Active]
        O6 --> O7[3. Mở lại Modal & Lưu thay đổi]
        O7 --> O8[4. Bấm 'Lưu trữ' lại vào kho]
    end

    subgraph NEW["🌟 LUỒNG MỚI ĐỀ XUẤT (THÔNG MINH - 1 BƯỚC)"]
        N1[User muốn sửa Logo / Tên CĐT dự án lưu trữ] --> N2[Mở Modal Chỉnh sửa]
        N2 --> N3[Bấm Lưu thay đổi]
        N3 --> N4{Hệ thống phân loại vùng dữ liệu}
        N4 -- "Thông tin nhận diện (Metadata)" --> N5["✅ Cho phép lưu trực tiếp & Ghi Audit Log"]
        N4 -- "Dữ liệu vận hành (Gantt/Checkin/Pháp lý)" --> N6["🔒 Khóa bảo toàn lịch sử"]
        N5 --> N7["🎉 Lưu thành công tức thì - Không cần Unarchive!"]
    end
```

---

## 2. Sơ đồ Tuần tự Luồng Cải tiến Thông minh (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Người dùng (Admin / Editor)
    participant UI as 🖥️ Modal "Chỉnh sửa thông tin"
    participant Client as ⚙️ Frontend (tracker.js)
    participant Backend as 🛡️ Backend Server (functions/src/projects.js)
    participant DB as 🗄️ Database (Firestore)

    User->>UI: 1. Cập nhật Tên, Logo, Địa chỉ, Chủ đầu tư...
    User->>UI: 2. Nhấn nút [Lưu thay đổi]
    
    UI->>Client: 3. Gửi payload cập nhật
    Client->>Backend: 4. RPC updateProjectMetadata / syncProjects
    
    Note over Backend: PHÂN LOẠI VÙNG DỮ LIỆU THÔNG MINH
    Backend->>DB: 5. Đọc snapshot dự án hiện tại
    DB-->>Backend: 6. Trả về snapshot
    
    alt Trường hợp 1: Dự án đang Active (Đang hoạt động)
        Backend->>DB: 7a. Cho phép cập nhật toàn bộ trường & Audit Log
        DB-->>Backend: 8a. Ghi thành công
        Backend-->>Client: 9a. Trả về ok: true
        Client-->>UI: 10a. 🎉 Cập nhật thành công!
    else Trường hợp 2: Dự án đang Archived (Đã lưu trữ)
        alt Chỉ thay đổi Metadata (Tên, Logo, Địa chỉ, CĐT, Tỉnh thành, Quy mô)
            Note over Backend: VẪN GIỮ TRẠNG THÁI ARCHIVED<br/>Chỉ cập nhật thông tin nhận diện
            Backend->>DB: 7b. Cập nhật metadata & Ghi Audit Log "project.metadata_update_while_archived"
            DB-->>Backend: 8b. Ghi thành công
            Backend-->>Client: 9b. Trả về ok: true
            Client-->>UI: 10b. 🎉 Lưu thông tin nhận diện thành công mượt mà!
        else Cố tình sửa Tiến độ Gantt / Check-in đầu việc / Đợt pháp lý
            Backend-->>Client: ❌ 7c. Chặn: "Dữ liệu tiến độ của dự án lưu trữ được bảo toàn. Hãy khôi phục nếu muốn điều chỉnh tiến độ."
            Client-->>UI: 8c. Hiển thị thông báo hướng dẫn
        end
    end
```

---

## 3. Bảng Phân loại Vùng Dữ liệu Nghiệp vụ (Data Matrix)

| Nhóm Dữ liệu | Các trường thông tin | Trạng thái Dự án Active | Trạng thái Dự án Archived (Đề xuất mới) |
| :--- | :--- | :---: | :---: |
| **Nhóm 1: Metadata (Nhận diện)** | Tên dự án, Tên viết tắt, Chủ đầu tư, Địa chỉ, Khu công nghiệp, Tỉnh thành, Quy mô, Nhóm dự án, Cấp công trình, Logo, Ảnh phối cảnh | ✅ Cho phép sửa | 🌟 **✅ Cho phép sửa (Kèm Audit Log)** |
| **Nhóm 2: Schedule & Gantt (Tiến độ)** | Ngày bắt đầu, Ngày kết thúc, Mốc tuần (W1..W28), Thời lượng các bước, Ràng buộc FS/SS, Baseline, Revision | ✅ Cho phép sửa | 🔒 **Khóa bảo toàn lịch sử** *(Phải khôi phục mới được sửa)* |
| **Nhóm 3: Work Items (Đầu việc)** | Phân công nhân sự, Check-in tiến độ (%), Nhật ký công việc, Tệp minh chứng hoàn thành | ✅ Cho phép sửa | 🔒 **Khóa bảo toàn lịch sử** *(Phải khôi phục mới được sửa)* |
| **Nhóm 4: Legal Milestones (Kết quả)** | Số quyết định, Ngày ban hành giấy phép, Thêm/Xóa đợt điều chỉnh pháp lý | ✅ Cho phép sửa | 🔒 **Khóa bảo toàn lịch sử** *(Phải khôi phục mới được sửa)* |

---

## 4. Giá trị mang lại sau khi Cải tiến

1. **Trải nghiệm mượt mà (Zero Friction)**: Người dùng sửa lỗi chính tả, đổi ảnh logo hay cập nhật tên Chủ đầu tư của dự án cũ chỉ mất **1 cú nhấp chuột**, không còn bị lỗi đỏ chặn đường.
2. **Bảo mật & Chuẩn kiểm toán 100%**: Tiến độ Gantt và hồ sơ nghiệm thu gốc vẫn được đóng băng nguyên vẹn.
3. **Triệt tiêu hoàn toàn lỗi chặn chéo**: Các dự án lưu trữ không còn khả năng gây nghẽn cho các dự án đang hoạt động.
