# LUỒNG WORKFLOW CHỈNH SỬA THÔNG TIN DỰ ÁN & CƠ CHẾ BẢO VỆ DỰ ÁN LƯU TRỮ

> **Hệ thống Quản lý Pháp lý & Tiến độ Dự án Đầu tư Xây dựng DLegal**  
> *Tài liệu phân tích kiến trúc luồng dữ liệu khi chỉnh sửa thông tin dự án và giải thích cơ chế xử lý lỗi lưu trữ*

---

## 1. Sơ đồ Luồng Nghiệp vụ (Sequence Diagram)

```mermaid
sequenceDiagram
    autonumber
    actor User as 👤 Người dùng (Kỹ sư / QLDA)
    participant Modal as 🖥️ Modal "Chỉnh sửa thông tin"
    participant Client as ⚙️ Frontend Client (tracker.js)
    participant Backend as 🛡️ Backend RPC (functions/src/projects.js)
    participant DB as 🗄️ Database (Firestore)

    User->>Modal: 1. Mở form & chỉnh sửa thông tin dự án (Tên, Địa chỉ, Quy mô, Logo...)
    User->>Modal: 2. Nhấn nút [Lưu thay đổi]
    
    Modal->>Client: 3. Validate dữ liệu đầu vào (Tên, Tỉnh thành, Mã dự án trùng lặp...)
    alt Dữ liệu không hợp lệ
        Client-->>Modal: ❌ Báo lỗi form nhập liệu
    else Dữ liệu hợp lệ
        Client->>Client: 4. Cập nhật object dự án cục bộ (saveProjectsState)
        Client->>Backend: 5. Gửi yêu cầu đồng bộ (flushDLegalProjectChanges / RPC syncProjects)
        
        Note over Backend: KIỂM TRA TRẠNG THÁI VẬN HÀNH (LIFECYCLE)
        Backend->>DB: 6. Đọc snapshot dự án hiện tại trong cơ sở dữ liệu
        DB-->>Backend: 7. Trả về thông tin dự án gốc
        
        alt Dự án có lifecycleStatus == "archived" (Đã lưu trữ)
            Backend-->>Client: ❌ Từ chối: "Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa."
            Client-->>Modal: 8. Hiển thị thanh cảnh báo đỏ
            Modal-->>User: 🛑 Người dùng nhìn thấy lỗi và không thể lưu
        else Dự án đang Active (Đang hoạt động)
            Backend->>Backend: 9. Kiểm tra quyền sửa (assertProjectUpdateAccess)
            Backend->>DB: 10. Ghi nhận thông tin mới & lưu Audit Log
            DB-->>Backend: 11. Ghi thành công
            Backend-->>Client: ✅ Trả về ok: true
            Client-->>Modal: 12. Đóng Modal & Thông báo cập nhật thành công
            Modal-->>User: 🎉 Hoàn tất lưu thông tin dự án
        end
    end
```

---

## 2. Sơ đồ Cây Xử lý Tình huống (Decision Flowchart)

```mermaid
flowchart TD
    Start([Bắt đầu: Chỉnh sửa thông tin dự án]) --> CheckStatus{Dự án có đang<br/>ở trạng thái Lưu trữ<br/>Archived không?}
    
    CheckStatus -- Có (Archived) --> Error["❌ Bị chặn bởi Backend:<br/>'Dự án đã lưu trữ chỉ được<br/>khôi phục trước khi chỉnh sửa.'"]
    Error --> Action1["Bước 1: Đóng Modal chỉnh sửa"]
    Action1 --> Action2["Bước 2: Bấm nút 'Khôi phục dự án' (Restore)<br/>để chuyển về trạng thái Đang hoạt động (Active)"]
    Action2 --> Action3["Bước 3: Mở lại Modal Chỉnh sửa thông tin"]
    Action3 --> FormEdit["Cập nhật Tên, Địa chỉ, Quy mô, Tỉnh thành..."]
    
    CheckStatus -- Không (Active) --> FormEdit
    FormEdit --> Submit[Bấm nút 'Lưu thay đổi']
    Submit --> SaveDB[(Ghi nhận Firestore & Đồng bộ)]
    SaveDB --> Success([✅ Lưu dự án thành công])
    Success -.-> Optional["(Tùy chọn) Nhấn 'Lưu trữ' lại nếu dự án đã đóng gói"]
```

---

## 3. Nguyên nhân Kỹ thuật

* **Mục đích thiết kế**: Đảm bảo **tính toàn vẹn dữ liệu lịch sử (Data Immutability)**. Hồ sơ đã lưu trữ (Archived) được xem là dữ liệu đóng băng để nghiệm thu/kiểm toán.
* **Mã nguồn thực thi**:
  * **Frontend**: `assets/js/tracker.js` (hàm `saveProjectEditModal`).
  * **Backend**: `functions/src/projects.js` (dòng 1015–1025).
