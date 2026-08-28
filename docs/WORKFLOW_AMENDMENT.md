# Workflow: Luồng Thêm & Xóa Đợt Điều Chỉnh Kết Quả Thủ Tục

Tài liệu mô tả chi tiết kiến trúc vận hành hệ thống:
1. **Luồng Thêm đợt điều chỉnh (Production Workflow - Hoạt động ổn định)**.
2. **Luồng Xóa đợt điều chỉnh (Production Workflow - An toàn & Chuẩn xác)**.
3. **Luồng Tồn lưu dữ liệu khi F5 Reload (Two-Layer Persistence - Bảo toàn 100%)**.
4. **Bảng so sánh cơ chế an toàn & các điểm ràng buộc nghiệp vụ**.
5. **Danh sách file mã nguồn sở hữu luồng**.
6. **Phụ lục: Phân tích nguyên nhân lỗi lịch sử đã khắc phục**.

---

## 1. Sơ đồ Luồng Thêm Đợt Điều Chỉnh (Production Workflow)

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant UI as Modal "Cập nhật kết quả thủ tục"<br/>(Dự án đang làm & Dự án đã thực hiện)
    participant Tracker as Frontend Tracker<br/>(assets/js/tracker.js)
    participant RPC_Add as addProjectAcceptanceResultIteration RPC<br/>(Backend Cloud Function)
    participant DB as Firestore State Doc<br/>(dlegal/app_state)
    participant State as Local State / Cache

    User->>UI: Nhấp nút "+ Thêm đợt điều chỉnh"
    UI->>Tracker: handleAddProjectAcceptanceResultAmendment()
    Tracker->>UI: Disable nút "+" (chống double-click)
    
    rect rgb(235, 255, 235)
        Note over Tracker,RPC_Add: 🎯 Bỏ qua flushProjects chung, gọi thẳng RPC nguyên tử
        Tracker->>RPC_Add: addProjectAcceptanceResultIteration({ projectId, stepId })
        RPC_Add->>DB: Transaction: Đọc state, sinh đợt mới (amendment_N), tăng revision
        DB-->>RPC_Add: Commit thành công vào dlegal/app_state
        RPC_Add-->>Tracker: Trả về { ok: true, project, revision, iterationId }
    end

    rect rgb(240, 248, 255)
        Note over Tracker,UI: Cập nhật State cục bộ & mở ngay tab mới
        Tracker->>State: applyDLegalProjectAggregateMutation(mutation)
        Tracker->>UI: openProjectAcceptanceResultDialog(projectId, newItemId)
        Tracker->>UI: Chuyển active tab sang đợt mới & focus ô nhập
    end

    UI-->>User: ✅ "Đã thêm đợt Điều chỉnh N. Vui lòng nhập thông tin kết quả."
``` rgb(240, 248, 255)
        Note over Tracker,UI: Cập nhật State cục bộ & mở ngay tab mới
        Tracker->>State: applyDLegalProjectAggregateMutation(mutation)
        Tracker->>UI: openProjectAcceptanceResultDialog(projectId, newItemId)
        Tracker->>UI: Chuyển active tab sang đợt mới & focus ô nhập
    end

    UI-->>User: ✅ "Đã thêm đợt Điều chỉnh N. Vui lòng nhập thông tin kết quả."
```

---

## 2. Sơ đồ Luồng Xóa Đợt Điều Chỉnh

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant UI as Modal "Cập nhật kết quả thủ tục"<br/>(Tab Điều chỉnh N)
    participant Tracker as Frontend Tracker<br/>(assets/js/tracker.js)
    participant RPC_Remove as removeProjectAcceptanceResultIteration RPC<br/>(Backend)
    participant DB as Firestore State Doc<br/>(APP_STATE_PATH)
    participant State as Local State / Cache

    User->>UI: Nhấp icon [x] trên tab "Điều chỉnh N"
    UI->>Tracker: handleDeleteProjectAcceptanceResultAmendment(projectId, stepId, iterationId)
    
    rect rgb(255, 245, 230)
        Note over Tracker,UI: Bước 1: Xác thực tiền điều kiện ở Client
        Tracker->>Tracker: Kiểm tra: Không được xóa "CP lần đầu" (isBaseProcedureIteration)
        Tracker->>Tracker: Kiểm tra quyền quản lý (canManageProjectResults)
        Tracker->>UI: window.confirm("Bạn có chắc chắn muốn xóa Điều chỉnh N?")
    end

    alt Người dùng hủy xác nhận
        UI-->>User: Đóng hộp thoại, giữ nguyên tab
    else Người dùng đồng ý
        rect rgb(235, 255, 235)
            Note over Tracker,RPC_Remove: Bước 2: Gọi RPC nguyên tử qua Firestore Transaction
            Tracker->>RPC_Remove: removeProjectAcceptanceResultIteration({ projectId, stepId, iterationId })
            
            RPC_Remove->>DB: Transaction: Loại bỏ iterationId khỏi step_X_iterations
            Note over DB: Giữ nguyên sequence counter cao nhất<br/>(đảm bảo đợt sau tạo mới không bị trùng ID)
            RPC_Remove->>DB: Cập nhật step_X_active_iteration về đợt liền trước (hoặc initial)
            DB-->>RPC_Remove: Commit Firestore thành công & tăng revision
            RPC_Remove-->>Tracker: Trả về { ok: true, project, revision, iterationId }
        end

        rect rgb(240, 248, 255)
            Note over Tracker,UI: Bước 3: Cập nhật giao diện & điều hướng
            Tracker->>State: applyDLegalProjectAggregateMutation(mutation)
            Tracker->>UI: openProjectAcceptanceResultDialog(projectId, fallbackItemId)
            Note over UI: Tự động chuyển active sang tab đợt còn lại (VD: CP lần đầu)
            Tracker->>UI: Cập nhật lại ma trận tổng quan (nếu đang ở tab Dự án đã thực hiện)
            Tracker->>UI: Hiển thị Toast thông báo thành công
        end
        UI-->>User: ✅ "Đã xóa Điều chỉnh N."
    end
```

---

## 3. Sơ Đồ Luồng Tồn Lưu Dữ Liệu Khi Tải Lại Trang (F5 Reload Page Workflow)

### 3.1. Phân Tích Cơ Chế Lưu Trữ 2 Tầng (Two-Layer Persistence)

Hệ thống quản lý đợt điều chỉnh kết quả thủ tục theo **2 tầng dữ liệu độc lập** trên Firestore:

1. **Tầng 1 - Khung đợt điều chỉnh (Iteration Slot)**:
   - Lưu tại: `dlegal/app_state` (trong mảng `projects[i].step_${stepId}_iterations`).
   - Thời điểm lưu: Ngay khi bấm `+ Thêm đợt điều chỉnh`, Backend thực thi `addProjectAcceptanceResultIteration` RPC ghi nhận Transaction vào Firestore `dlegal/app_state`.
   - Hành vi khi F5: `loadProjects()` nạp lại `dlegal/app_state` -> **Tab đợt điều chỉnh trong Modal KHÔNG BAO GIỜ BIẾN MẤT**.

2. **Tầng 2 - Nội dung tài liệu kết quả (Acceptance Result Document)**:
   - Lưu tại: Collection `dlegal_project_acceptance_results` (ID: `${projectId}__procedure-${stepId}-${iterationId}`).
   - Thời điểm lưu: Khi người dùng điền thông tin (Số hiệu, Link SharePoint, Tệp) và bấm **"Lưu kết quả"** (`submitProjectAcceptanceResultForm`).
   - Hành vi hiển thị ngoài Ma trận: Ô Ma trận trên Dashboard Dự án đã thực hiện chỉ lọc render các đợt **đã có kết quả thực tế** (`Boolean(r.group?.result)`).
     - *Nếu mới tạo đợt nhưng chưa lưu kết quả*: Ngoài ô ma trận chưa hiện chip, nhưng mở modal ra vẫn có đủ tab đợt điều chỉnh.
     - *Nếu đã bấm lưu kết quả*: Sau F5, ô ma trận hiển thị đầy đủ chip liên kết của đợt điều chỉnh.

### 3.2. Sơ Đồ Trình Tự Khi F5 Tải Lại Trang

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant Browser as Trình duyệt (F5 Reload)
    participant Core as Core Sync (assets/js/core.js)
    participant FS as Firebase Firestore
    participant Tracker as Tracker & Matrix UI (assets/js/tracker.js)
    participant Modal as Modal "Cập nhật kết quả"

    User->>Browser: Nhấn F5 (Tải lại trang)
    Browser->>Core: Khởi tạo ứng dụng & initProjectCloudSync()
    
    rect rgb(235, 255, 235)
        Note over Core,FS: TẦNG 1: Nạp danh sách dự án & khung đợt điều chỉnh
        Core->>FS: loadProjects() đọc doc "dlegal/app_state"
        FS-->>Core: Trả về projects[] (chứa step_X_iterations = ['initial', 'amendment_1'])
        Core->>Core: normalizeProjectData() bảo toàn nguyên vẹn step_X_iterations
        Core->>Tracker: applyProjectsSnapshot(projects)
    end

    rect rgb(240, 248, 255)
        Note over Tracker,FS: TẦNG 2: Nạp tài liệu kết quả đã lưu
        Tracker->>FS: loadProjectAcceptanceResults(projectId)
        FS-->>Tracker: Trả về collection dlegal_project_acceptance_results
        Tracker->>Tracker: getProjectResultPortfolioRows(project, docs, acceptanceResults)
    end

    alt Trường hợp 1: Đợt điều chỉnh ĐÃ BẤM "Lưu kết quả" trước khi F5
        Tracker->>Tracker: r.group.result có dữ liệu kết quả
        Tracker->>Browser: Render ô ma trận: Hiển thị cả chip [CP lần đầu] và [Điều chỉnh 1]
    else Trường hợp 2: Đợt điều chỉnh MỚI TẠO nhưng CHƯA BẤM "Lưu kết quả"
        Tracker->>Tracker: r.group.result của đợt mới là null
        Tracker->>Browser: Render ô ma trận: Hiển thị chip [CP lần đầu] (hoặc "Chưa có kết quả")
        Note over Browser: Người dùng bấm icon [Sửa/Thêm] trên ô ma trận
        Browser->>Modal: openProjectAcceptanceResultDialog()
        Modal->>Modal: renderProjectAcceptanceResultIterationTabs() đọc step_X_iterations
        Modal-->>User: ✅ Hiển thị đầy đủ tab [CP lần đầu] và [Điều chỉnh 1] (không bị mất đợt)
    end
```

---

## 4. Bảng So Sánh & Ràng Buộc Nghiệp Vụ

| Nghiệp vụ | Quy tắc & Hành vi | Ràng buộc bảo vệ |
| :--- | :--- | :--- |
| **Đợt cấp phép ban đầu (`CP lần đầu`)** | Luôn tồn tại mặc định (slot: `initial`). Không thể xóa. | Nút [x] bị ẩn; Client & Server đều chặn `isBaseProcedureIteration`. |
| **Đợt điều chỉnh (`Điều chỉnh N`)** | Tự động sinh mã `amendment_1`, `amendment_2`, ... theo bộ đếm sequence tăng dần. | Sequence counter không bị giảm khi xóa đợt cũ, tránh trùng ID tài liệu và lịch sử. |
| **Dự án đã thực hiện (`archived`)** | Cho phép thêm/xóa đợt điều chỉnh kết quả pháp lý thông qua Transaction chuyên biệt. | Không gọi `saveProjects` chung nhằm giữ nguyên tính bất biến của tiến độ/đầu việc gốc. |
| **Chuyển tab sau khi xóa** | Khi xóa đợt đang mở, hệ thống tự động fallback về đợt liền kề cuối cùng còn lại (hoặc `CP lần đầu`). | Đảm bảo người dùng không bị kẹt ở màn hình trống hoặc tab không còn tồn tại. |
| **Tồn lưu sau F5 (Reload)** | Slot đợt lưu ở `dlegal/app_state`, nội dung kết quả lưu ở `dlegal_project_acceptance_results`. | Cả hai tầng đều ghi Firestore Transaction trước khi trả thông báo thành công cho Client. |

---

## 5. Các File Mã Nguồn Sở Hữu Luồng

1. **Frontend**:
   - `assets/js/tracker.js`:
     - `handleAddProjectAcceptanceResultAmendment()` (Khởi tạo đợt mới qua Transaction)
     - `handleDeleteProjectAcceptanceResultAmendment()` (Xóa đợt điều chỉnh)
     - `renderProjectAcceptanceResultIterationTabs()` (Render tabs đợt trong Modal)
     - `getStepIterations()` & `getStepActiveIteration()` (Đọc cấu trúc đợt của thủ tục)
     - `submitProjectAcceptanceResultForm()` (Lưu tài liệu kết quả đợt)
     - `renderTrackerCompletedResultCell()` (Render ma trận kết quả dự án đã thực hiện)
   - `assets/js/core.js`:
     - `normalizeProjectData()` (Bảo toàn các trường `step_${stepId}_iterations` khi F5)
     - `applyDLegalProjectAggregateMutation()` (Áp dụng mutation nguyên tử từ RPC)
     - `loadProjects()` (Nạp dữ liệu dự án từ `dlegal/app_state`)
   - `assets/js/firebase-sync.js`:
     - `addProjectAcceptanceResultIteration()` (Gọi RPC backend thêm đợt)
     - `removeProjectAcceptanceResultIteration()` (Gọi RPC backend xóa đợt)
     - `loadProjectAcceptanceResults()` (Nạp collection kết quả)
2. **Backend**:
   - `functions/src/project-acceptance-results.js`:
     - `addProjectAcceptanceResultIteration()` (Transaction thêm đợt)
     - `removeProjectAcceptanceResultIteration()` (Transaction xóa đợt)
     - `saveProjectAcceptanceResult()` (Transaction lưu kết quả)
   - `api/auth-rpc.js`: Định tuyến RPC HTTP xác thực quyền.

---

## 6. Phụ Lục: Lịch Sử Sự Cố Đã Khắc Phục (AS-IS Bug Analysis)

> [!NOTE]
> Đây là phân tích nguyên nhân sự cố ban đầu trước khi hệ thống được chuẩn hóa sang kiến trúc Atomic RPC Transaction. **Hiện tại sự cố này đã được khắc phục 100%.**

```mermaid
sequenceDiagram
    autonumber
    actor User as Người dùng
    participant UI as Modal "Cập nhật kết quả thủ tục"<br/>(Tab Dự án đã thực hiện)
    participant Tracker as Frontend Tracker<br/>(assets/js/tracker.js)
    participant CoreSync as Bộ đồng bộ ngầm<br/>(assets/js/core.js)
    participant RPC_Save as saveProjects RPC<br/>(functions/src/projects.js)
    participant RPC_Add as addProjectAcceptanceResultIteration RPC<br/>(functions/src/project-acceptance-results.js)

    User->>UI: Nhấp nút "+ Thêm đợt điều chỉnh"
    UI->>Tracker: handleAddProjectAcceptanceResultAmendment()
    
    rect rgb(255, 235, 235)
        Note over Tracker,CoreSync: ⚠️ NÚT THẮT CŨ: Frontend cố ép lưu toàn bộ mảng projects[]
        Tracker->>CoreSync: flushDLegalProjectChanges()
        CoreSync->>RPC_Save: saveProjects(projects[])
        
        Note over RPC_Save: Backend kiểm tra thấy project có<br/>lifecycleStatus === "archived" (Dự án đã lưu trữ)
        RPC_Save-->>CoreSync: ❌ Lỗi: "Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa."
        CoreSync-->>Tracker: Throw Error (Đồng bộ thất bại)
    end

    rect rgb(255, 220, 220)
        Note over Tracker,RPC_Add: ⚠️ NÚT THẮT 2: Luồng chuyên biệt bị chặn đứng hoàn toàn
        Tracker--xRPC_Add: Bị chặn, RPC thêm đợt không bao giờ được thực thi
        Tracker->>UI: Hiển thị Toast lỗi màu đỏ
    end
    
    UI-->>User: ❌ "Dự án đã lưu trữ chỉ được khôi phục trước khi chỉnh sửa."
```

