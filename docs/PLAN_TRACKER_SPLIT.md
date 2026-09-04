# Kế hoạch hiệu chỉnh theo review Sol Ultra: Tách `tracker.js` an toàn

## 1. Trạng thái và phạm vi

- Ngày hiệu chỉnh: 05/09/2026.
- Phạm vi: chỉ refactor tổ chức mã nguồn của pipeline Tracker/Tổng quan dự án.
- Không đổi business logic, schema dữ liệu, quyền, UI/CSS, Storage path hoặc nội dung pháp lý.
- Không tạo hoặc public-load một file `tracker-legacy.js` tổng thể.
- Không live-test thao tác ghi trên Firebase Production.
- Mọi file mã nguồn mới phải dưới 2.000 dòng.

**Trạng thái phê duyệt:** chỉ được triển khai Giai đoạn 0 (công cụ, môi trường cô lập, manifest và browser harness). Chưa được di chuyển business logic khỏi `tracker.js` cho đến khi toàn bộ điều kiện chặn ở Mục 6 đạt yêu cầu.

Không có phương án refactor nào bảo đảm rủi ro bằng 0. Mục tiêu của kế hoạch là giới hạn phạm vi thay đổi, phát hiện sai lệch trước Production và bảo đảm có đường rollback đã diễn tập.

## 2. Baseline thực tế tại thời điểm hiệu chỉnh

### 2.1. Mốc Production hiện tại

```text
Git commit đang phục vụ ứng dụng: 12719da
Vercel deployment: dpl_74Nef4Vrr3qy2V8eYvDxFWSGy2TB
Production aliases:
- https://legal.dacvn.top
- https://legal.dinco.app
tracker.js cache-buster: 20260905-02
```

Các giá trị trên chỉ là ảnh chụp tại ngày hiệu chỉnh. Ngay trước khi bắt đầu refactor phải đo lại và ghi mốc mới; không được mặc định chúng vẫn là Production hiện hành.

### 2.2. Quy mô mã nguồn hiện tại

```text
assets/js/tracker.js: 16.508 dòng, 951.309 byte
Khai báo function đo bằng regex: 586
Lệnh addEventListener trong tracker.js: 63
Inline handler được sinh trong markup: 212
Test đọc trực tiếp hoặc phụ thuộc tên tracker.js: 15 file
```

Các con số chỉ dùng để theo dõi xu hướng. Manifest tương thích phải được sinh lại bằng công cụ tự động ở mỗi gate; không dùng số cứng làm bằng chứng đã bao phủ đủ dependency.

### 2.3. Các module đã tồn tại và phải được đưa vào manifest

```text
assets/js/schedule-engine.js
assets/js/schedule-template.js
assets/js/schedule-manager.js
assets/js/project-create-fast-path.js
assets/js/data/project-creation-modes.js
assets/js/data/project-notification-scope.js
assets/js/tracker-deleted-projects-tab.js
```

Phân loại ban đầu:

- `schedule-engine.js`, `schedule-template.js`: service/helper lịch đã tách, không viết lại trong lô Foundation.
- `schedule-manager.js`: UI/service lịch đang gọi các global của Tracker; phải được ghi nhận là external consumer.
- `project-create-fast-path.js`: điều phối tạo dự án active theo cơ chế optimistic.
- `project-creation-modes.js`: tạo snapshot rỗng cho dự án tạo trực tiếp trong tab “Dự án đã thực hiện”.
- `project-notification-scope.js`: lọc cảnh báo của dự án active/archived.
- `tracker-deleted-projects-tab.js`: sidecar đang tự đăng ký listener/observer khi tải; không được coi là module thuần theo hợp đồng mới nếu chưa chuyển vòng đời listener.

### 2.4. Trạng thái Schema v2 phải được giữ nguyên

Theo trạng thái triển khai đã ghi nhận:

```text
DLEGAL_PROJECT_DATA_SPLIT=true
DLEGAL_PROJECT_DATA_SPLIT_READY=true
DLEGAL_PROJECT_DATA_SPLIT_WRITE=true
DLEGAL_PROJECT_DATA_SPLIT_CUTOVER=false hoặc không được cấu hình
```

Production đang canary đọc Schema v2 và dual-write, còn `app_state` chưa cut-over thành index-only. Refactor Tracker phải kiểm thử cả nhánh v1 fallback và v2; tuyệt đối không thay đổi các cờ này trong cùng PR với việc tách module.

### 2.5. Ranh giới ảnh hưởng giữa code local và dữ liệu Production

File mã nguồn chỉ được sửa trên máy, chưa commit và chưa deploy thì không thể tự thay đổi artifact đang chạy trên Vercel. Rủi ro đối với Production ở giai đoạn này gần như bằng 0 nếu chỉ sửa file hoặc chạy unit test dùng dữ liệu giả.

Tuy nhiên, commit không phải ranh giới của dữ liệu. Request gửi tới Firebase mới là ranh giới có thể làm thay đổi dữ liệu. Hiện `firebase-config.js` đang cấu hình trực tiếp project `dlegal-7678-c7a28` và runtime trình duyệt chưa gọi Firestore/Auth/Storage Emulator. Vì vậy code chạy tại localhost hoặc Vercel Preview vẫn có thể đọc/ghi Firebase Production.

```text
Chỉ sửa file, chưa chạy ứng dụng                 → không ảnh hưởng Production
Syntax/unit test với mock hoặc fixture            → không ảnh hưởng Production
Mở localhost/Preview và chỉ xem                   → đọc Production, không sửa nhưng có phát sinh read/listener
Tạo/sửa/lưu/check-in/archive/upload/xóa           → có thể ghi/xóa dữ liệu Production
```

Kế hoạch chỉ được coi là “local an toàn” sau khi cả frontend, backend RPC, Firestore, Auth và Storage đã được cô lập theo Mục 5.4. Tiền tố tên dự án `[TEST]` hoặc việc chưa commit code không được xem là biện pháp cô lập dữ liệu.

## 3. Kiến trúc chuyển tiếp đã hiệu chỉnh

### 3.1. Nguồn feature flag

Không dùng flag nhận từ `bootstrapSession()` để kích hoạt module Tracker. `app-session-entry.mjs` là module deferred, trong khi các script classic phía sau được thực thi ngay khi parser đi qua; vì vậy `tracker-activate.js` không thể dựa vào Auth flag mà vẫn kích hoạt đồng bộ trước thao tác đầu tiên.

Thay bằng cấu hình cố định theo deployment:

```text
tracker-rollout-config.js
├── buildId
├── apiVersion
└── groups: { foundation: false, projectDomain: false, ... }
```

Yêu cầu:

- Là classic script, tải đồng bộ trước `tracker-runtime.js`.
- Cấu hình được `Object.freeze()` ngay khi tải và không thay đổi trong suốt vòng đời trang.
- Runtime không cung cấp cơ chế ghi đè bằng query string, `localStorage` hoặc dữ liệu Auth. Cấu hình được công bố bằng property không ghi lại trong luồng ứng dụng; quyền bảo mật vẫn do backend kiểm tra, không dựa vào feature flag phía client.
- Vercel Preview dùng commit/config của nhánh Preview; Production tiếp tục dùng deployment cũ cho đến khi chủ động promote/merge.
- Mỗi artifact có `buildId` và cache-buster riêng. Runtime từ chối kích hoạt khi `buildId`/`apiVersion` không khớp.

Nếu sau này cần cohort canary theo người dùng, phải có thiết kế allowlist server riêng. Deployment-scoped flag không được gọi là canary theo người dùng.

### 3.2. Thứ tự script đích

Nguồn chuẩn duy nhất vẫn là `app.html` thực tế. Thứ tự dự kiến sau khi hoàn tất Giai đoạn 0:

```text
Firebase compat SDK
i18n và catalog
firebase-config.js
app-session-entry.mjs                         # module deferred
firebase-sync.js
auth-ui.js
data modules và legal data
schedule-engine.js
schedule-template.js
schedule-manager.js
ui-state.js
core.js
project-create-fast-path.js
desktop-notifications.js
tracker-rollout-config.js                    # classic, đồng bộ
tracker-runtime.js                           # registry/fail-closed
tracker.js                                   # state, legacy chưa chuyển, façade
tracker-modules/<group>-<slice>.js           # danh sách tường minh
tracker-activate.js                          # kích hoạt đồng bộ đúng một lần
tracker-deleted-projects-tab.js              # sidecar hiện hữu, cho đến khi được hợp nhất
roadmap.js
library.js và các module còn lại
chatbot.js
```

Không dùng wildcard trong `src`. Browser harness phải kiểm tra cả source order và execution order thực tế của script module deferred/classic.

### 3.3. Hợp đồng runtime và façade

`tracker-runtime.js` chịu trách nhiệm:

- `registerGroup({ groupId, apiVersion, buildId, exports, requires })` idempotent.
- Phát hiện thiếu export, trùng tên, sai phiên bản, dependency vòng hoặc script load lỗi.
- `activateGroup(groupId)` chỉ kích hoạt nguyên nhóm khi mọi slice và dependency đã hợp lệ.
- Một nhóm lỗi phải fail-closed về legacy nếu legacy của nhóm vẫn còn.
- Sau khi legacy của nhóm đã được xóa, lỗi tải module phải dừng chức năng liên quan, hiển thị lỗi rõ ràng và yêu cầu rollback deployment; không gọi implementation không đầy đủ.
- Không tự render, không tự gọi Firebase và không tự gắn listener.

Với mỗi hàm được chuyển:

```text
Hàm global X              → façade cố định, tồn tại trước listener sử dụng X
Implementation hiện tại   → legacyX trong giai đoạn quan sát của chính nhóm
Implementation module     → đăng ký vào runtime với cùng hợp đồng vào/ra
```

Route của mỗi nhóm được chốt đồng bộ tại `tracker-activate.js` và bất biến đến khi reload trang. Không dùng “current invocation context” toàn cục cho async call vì các thao tác đồng thời có thể làm lẫn route. Lời gọi lồng nhau luôn đi qua façade của route đã đóng băng cho toàn page.

Module mới:

- Dùng IIFE/namespace riêng; không tạo `const`/`let` top-level trùng tên giữa classic script.
- Chỉ đăng ký implementation; không có top-level render, listener, subscription hoặc mutation.
- Không capture snapshot state qua lần đổi project, logout hoặc refresh token.
- Nhận dependency qua context/service contract có version, không đọc tự do mọi global.
- Không được gọi trực tiếp implementation của nhóm khác; chỉ gọi façade hoặc service contract đã khai báo.

### 3.4. Consumer ngoài Tracker

Mọi global đang được module khác đọc phải được đưa vào manifest, bao gồm tối thiểu:

```text
STEP_DOCUMENTS
getTrackerSteps
getProjectWorkItemRecord
window.dLegalProjectWorkflowProjection
window.getProjectById
window.getProjectSlug
```

Quy tắc:

- Các global function phải là `window.*` ổn định hoặc façade tương thích.
- Object API chứa function reference phải chuyển thành dynamic façade; không `Object.freeze()` trực tiếp các hàm legacy rồi kỳ vọng chúng tự đổi implementation.
- `STEP_DOCUMENTS` phải dùng `assets/js/data/project-workflow-catalog.js` làm nguồn canonical. Fallback literal trong `tracker.js` chỉ được bỏ sau khi toàn bộ script/test đã ngừng regex trực tiếp khối này.
- `chatbot.js`, `schedule-manager.js`, `core.js`, `roadmap.js`, `firebase-sync.js` và tất cả script test là consumer bắt buộc phải quét.

## 4. Quyền sở hữu state và listener

### 4.1. State owner

`core.js` tiếp tục sở hữu:

```text
projects
currentActiveProjectId
currentActiveStepId
trackerDashboardScope
project access/auth state
```

`tracker.js` tiếp tục sở hữu:

```text
projectWorkflowState
drawer/modal state của Tracker
subscription token và unsubscribe handle thuộc Tracker
state hiển thị cục bộ chưa thuộc core.js
```

Module chỉ truy cập qua accessor có hợp đồng tường minh:

- `getProjects()` trả cùng object identity hiện tại, không tạo store thứ hai.
- `get/setActiveProjectId()`, `get/setActiveStepId()` và `get/setDashboardScope()` chuyển tiếp đến state owner.
- Accessor ghi phải kiểm tra lifecycle và không bỏ qua guard dirty-state.
- Không module nào được giữ bản sao `projects` hoặc `projectWorkflowState` qua một lượt event.

`saveProjectsState()`/`flushDLegalProjectChanges()` vẫn thuộc lớp đồng bộ hiện tại; không chuyển vào Tracker façade trong đợt refactor này.

### 4.2. Listener owner

- Listener cấp ứng dụng chỉ đăng ký tại một bootstrap owner.
- Listener modal/drawer chỉ nằm trong implementation đang active và phải được dispose khi đóng.
- Subscription project/work-item/schedule phải giữ token, projectId và unsubscribe hiện có.
- Không cho legacy và module cùng đăng ký cùng listener trong shadow mode.
- Shadow parity chỉ chạy pure calculation, render vào detached DOM hoặc ghi nhận payload giả lập; không chạy song song mutation/subscription thật.
- `tracker-deleted-projects-tab.js` được giữ nguyên như sidecar trong các lô đầu. Trước khi hợp nhất vào nhóm Lifecycle phải chuyển listener/observer của nó sang bootstrap/dispose contract và kiểm thử riêng.

## 5. Manifest và công cụ bắt buộc

### 5.1. Manifest tương thích

Tạo generator deterministic, ưu tiên AST kết hợp runtime instrumentation. Regex chỉ là lớp cảnh báo bổ sung.

Manifest phải chứa:

- Function/variable top-level và global property.
- Inline handler và mọi function name được gọi bên trong handler.
- `addEventListener`, `onSnapshot`, observer, timer và unsubscribe owner.
- External consumer và object API giữ function reference.
- Free variable của từng hàm dự kiến chuyển.
- RPC/Firebase/service được gọi, kể cả tên action và thứ tự payload.
- Ranh giới nhóm/slice, dependency và buildId.
- Số dòng từng file để bảo đảm file mới dưới 2.000 dòng.

CI phải sinh lại manifest và fail khi:

- Manifest committed khác kết quả generator.
- Có global/dynamic reference chưa phân loại.
- Có module vượt 2.000 dòng.
- Có dependency vòng không được phê duyệt.
- Có listener/mutation top-level trong module đăng ký thuần.

### 5.2. Loại bỏ test phụ thuộc vị trí mã nguồn

Hiện có 15 test đọc hoặc phụ thuộc trực tiếp tên `tracker.js`. Trước lô Foundation phải:

- Chuyển test dữ liệu sang catalog/API canonical.
- Chuyển test hành vi sang gọi façade/module qua harness.
- Chỉ giữ static source assertion cho các contract thực sự cần tĩnh như cache-buster hoặc cấm pattern.
- Không dùng `sliceSource`, regex thân hàm hoặc marker vị trí làm bằng chứng duy nhất.

Các script đang đọc trực tiếp `STEP_DOCUMENTS` từ `tracker.js`, đặc biệt `migrate-project-work-items.js` và `test-roadmap-localization.js`, phải được chuyển sang `project-workflow-catalog.js` trước khi xóa fallback literal.

### 5.3. Browser harness thực tế

Tạo Playwright harness tải nguyên `app.html` qua dev server, không chỉ fixture cắt nhỏ.

Harness phải:

- Thực thi đúng classic script và `app-session-entry.mjs` deferred.
- Ghi lại script load error, `ReferenceError`, unhandled rejection và console error.
- Xác nhận façade đã tồn tại trước khi listener/inline handler gọi nó.
- Mô phỏng thiếu một slice, cache-buster lệch và apiVersion/buildId lệch.
- Đếm listener, subscription, RPC và request Firebase trước/sau chuyển project/tab.
- Chạy cả route legacy và module trên cùng bộ fixture dữ liệu.
- Chạy ở 1920×1080, 1366×768, 390×844 và 360×800.

### 5.4. Cô lập Localhost/Preview và khóa ghi nhầm Production

Thực hiện bằng PR hạ tầng riêng trước PR đầu tiên tách business logic. Không gộp thay đổi môi trường với một activation group của Tracker.

Hợp đồng môi trường bắt buộc:

```text
Production  → Firebase Production; chỉ deployment/domain Production được phép ghi
Preview     → Firebase staging riêng; không fallback sang project Production
Localhost   → Firebase Emulator mặc định; staging chỉ khi được cấu hình tường minh
Node test   → mock/fixture hoặc Emulator; không dùng credential Production
```

Frontend:

- Public Firebase config phải được cấp theo môi trường bởi dev server/deployment; không dùng một config Production hard-code cho mọi hostname.
- Localhost/Preview phát hiện `projectId` hoặc bucket Production phải chuyển sang chế độ fail-closed trước khi người dùng có thể mutation.
- Khóa ghi phải nằm tại các cổng dùng chung: lưu aggregate/project, Auth RPC mutation wrapper và Storage upload/delete; không chỉ disable nút UI.
- Có chỉ báo rõ `LOCAL EMULATOR` hoặc `STAGING` trong môi trường không phải Production để người kiểm thử nhận biết dữ liệu đang dùng.
- Frontend guard chỉ phòng thao tác nhầm; backend vẫn là nơi quyết định quyền và môi trường hợp lệ.

Backend/Preview:

- Preview và Development phải có `FIREBASE_PROJECT_ID`, service account, Storage bucket và allowed origins của staging riêng.
- Không được dùng fallback `dlegal-7678-c7a28` khi runtime không phải Production. Thiếu cấu hình staging phải trả lỗi cấu hình và từ chối mutation.
- RPC phải xác nhận project/bucket đích khớp môi trường trước khi thực hiện mutation.
- Không đưa service-account secret vào JavaScript trình duyệt hoặc artifact tĩnh.

Gate tự động phải chứng minh:

- Localhost mặc định kết nối Emulator và không gửi request tới Firebase Production.
- Vercel Preview kết nối đúng staging cho frontend, RPC và Storage.
- Cố tình cấu hình Localhost/Preview về project Production sẽ bị chặn trước write/upload/delete.
- Production kết nối đúng project/bucket Production và vẫn giữ toàn bộ kiểm tra quyền hiện hành.
- Network trace của các flow tạo/sửa/check-in/archive/upload/xóa trên staging không chứa endpoint hoặc project ID Production.

## 6. Điều kiện chặn trước refactor

Toàn bộ điều kiện sau phải đạt trước khi chuyển một hàm business khỏi `tracker.js`:

1. Đưa kế hoạch này vào Git bằng commit/PR tài liệu riêng.
2. Tạo worktree sạch từ commit đang phục vụ Production; không triển khai trên working tree đang có thay đổi của người dùng.
3. Tạo tag/checkpoint và ghi:
   - Git SHA Production.
   - Vercel deployment ID.
   - Cache-buster toàn bộ chuỗi Tracker.
   - Kết quả baseline test.
4. Chuẩn bị Firebase Emulator và Firebase staging project riêng cho Auth, Firestore và Storage; staging có dữ liệu seed có thể xóa/tạo lại.
5. Hoàn tất PR cô lập môi trường theo Mục 5.4. Localhost/Preview không còn fallback sang Firebase Production ở cả frontend và backend.
6. Bổ sung khóa fail-closed tại cổng mutation dùng chung và test cấu hình sai môi trường.
7. Chứng minh bằng network trace rằng các flow mutation trên Localhost/Preview không gửi request tới project/bucket Production.
8. Tạo `tracker-rollout-config.js`, runtime skeleton, manifest generator và browser harness với mọi group flag tắt.
9. Chứng minh flag-off parity: DOM, state, listener, request và RPC không đổi so với baseline.
10. Chụp backup Firestore cùng metadata Storage ngay trước lần bật nhóm đầu tiên trên Production.
11. Chốt người được bật flag, người duyệt rollback và runbook phục hồi dữ liệu.
12. Xác nhận tiêu chí dừng: `ReferenceError`, listener/request trùng, parity mismatch, mutation ngoài dự kiến hoặc dữ liệu v1/v2 lệch đều dừng rollout.

## 7. Trình tự tách đã cập nhật

### Giai đoạn 0 — Tooling và cô lập môi trường

- Hoàn thành toàn bộ Mục 5 và Mục 6.
- Triển khai và kiểm chứng PR cô lập Localhost/Preview trước khi thêm runtime/façade Tracker.
- Chỉ sau khi network gate đạt mới được chạy thao tác tạo/sửa/lưu/check-in/archive/upload/xóa trong quá trình refactor.
- Không di chuyển business logic.
- Không thay đổi flag Schema v2.
- Triển khai Preview với tất cả group flag tắt để xác nhận parity.

### Nhóm 1 — Foundation thuần

- Chuẩn hóa dữ liệu, ngày, định dạng, predicate và mapping thuần.
- Xử lý `getLocalToday()` và `parseDateInput()` đang có bản riêng trong `core.js`, `tracker.js`, `chatbot.js` bằng shared API có test parity cho ISO, `dd/MM/yyyy`, timezone và ngày không hợp lệ.
- Không chuyển state, listener, Firebase hoặc DOM mutation.

### Nhóm 2 — Project domain và projection

- Lookup project.
- Lifecycle predicate.
- Permission predicate theo `projectId`.
- Workflow projection.
- Media descriptor resolver thuần.

### Nhóm 3 — Results và activity

- Kết quả thủ tục.
- Tài liệu kết quả và SharePoint descriptor.
- Acceptance result/iteration.
- Activity/history read/render.

### Nhóm 4 — Schedule

- Deadline, baseline và revision.
- Schedule calculation/persistence.
- Tích hợp rõ với `schedule-engine.js`, `schedule-template.js` và `schedule-manager.js`; không tạo bản sao engine mới.
- Listener lịch vẫn do một owner quản lý.

### Nhóm 5 — Workflow

- Work item, assignment, drawer, check-in và document.
- Các hàm có vòng phụ thuộc phải ở cùng activation group hoặc gọi qua façade.
- Không tách mutation khỏi permission/lifecycle guard của nó.

### Nhóm 6 — Project mutation và lifecycle

Đây là một activation group nguyên tử nhưng có thể chia thành nhiều file slice dưới 2.000 dòng:

- Tạo dự án active bằng fast path.
- Tạo trực tiếp dự án đã thực hiện với snapshot đầu việc rỗng.
- Sửa metadata.
- Upload logo/ảnh phối cảnh.
- Archive/restore.
- Khu vực “Dự án đã thực hiện”.
- Tích hợp “Dự án đã xóa” và xóa vĩnh viễn.

Không tách riêng `createNewProject()` khỏi nhánh completed/archive vì cùng một flow hiện phục vụ cả hai scope. Các API trong `project-create-fast-path.js`, `project-creation-modes.js` và `tracker-deleted-projects-tab.js` phải được khai báo trong manifest của nhóm này.

### Nhóm 7 — Điều hướng và dashboard

- `renderTracker`, dashboard scopes và tab state.
- `selectProject`, deep link, Back/Forward và chuyển project.
- Vòng đời listener khi đổi tab/project.
- Thực hiện gần cuối vì có phạm vi state/listener lớn nhất.

### Nhóm 8 — Report/export và adapter cuối

- Report/export.
- External adapters còn lại.
- Quét cuối để bảo đảm không consumer nào phụ thuộc implementation legacy.

Sau khi hoàn thành, `tracker.js` chỉ giữ state owner hợp lệ, façade, bootstrap tối thiểu và adapter chưa thể chuyển. Không giữ business logic đã được module hóa.

## 8. Chu kỳ triển khai của mỗi nhóm

Mỗi nhóm đi qua ba mốc độc lập:

### Mốc A — Shadow, flag tắt

- Thêm module/slice và đăng ký runtime.
- Legacy vẫn là implementation hoạt động.
- Chạy parity thuần hoặc detached DOM; không chạy mutation/subscription kép.
- Preview phải không khác baseline khi group flag tắt.

### Mốc B — Kích hoạt có fallback

- Bật group bằng `tracker-rollout-config.js` trên Preview/staging.
- Chạy đầy đủ test và mutation trên Emulator/staging.
- Sau khi đạt gate mới promote/merge Production.
- Giữ `legacyX` của riêng nhóm trong thời gian theo dõi tối thiểu 48 giờ.
- Runtime có thể fail-closed về legacy trước khi module bắt đầu mutation.
- Nếu module đã bắt đầu mutation rồi lỗi, trả lỗi; không tự chạy lại legacy vì có thể ghi hai lần.

### Mốc C — Dọn legacy của nhóm

- Sau tối thiểu 48 giờ ổn định và không còn consumer trực tiếp, tạo PR riêng xóa thân `legacyX` của nhóm khỏi `tracker.js`.
- Façade và implementation module vẫn giữ nguyên hợp đồng.
- Sau khi xóa legacy, rollback là chuyển alias Vercel về deployment đã xác nhận trước đó; không còn same-page fallback cho nhóm đó.
- Chỉ bắt đầu nhóm tiếp theo sau khi `tracker.js` đã giảm đúng phần logic của nhóm vừa hoàn thành.

Cơ chế này thay thế yêu cầu cũ “giữ toàn bộ legacy đến cuối”, vì yêu cầu đó làm `tracker.js` không thể nhỏ dần.

## 9. Gate kiểm thử cho từng nhóm

### 9.1. Static và dependency

- Syntax check tất cả script.
- Manifest deterministic và không còn reference chưa phân loại.
- Từng module dưới 2.000 dòng.
- Không có top-level mutation/listener trong registration module.
- Script order và cache-buster khớp manifest/buildId.
- Không có `ReferenceError`, duplicate global hoặc dependency vòng ngoài danh sách được duyệt.

### 9.2. Parity

So sánh legacy/module về:

- State fingerprint.
- DOM quan trọng và focus/keyboard behavior.
- Tên, thứ tự và payload RPC.
- Listener/subscription/request Firebase.
- Error path: permission-denied, timeout, retry, cancel, module thiếu, module lỗi tải và mutation đang dở.

### 9.3. Ma trận dữ liệu và lifecycle

Chạy tối thiểu:

```text
Legacy implementation + schema v1 fallback
Legacy implementation + schema v2 read
Module implementation + schema v1 fallback
Module implementation + schema v2 read
```

Kiểm tra cả:

- Active project tạo mới vẫn khởi tạo danh sách đầu việc theo catalog hiện hành.
- Dự án tạo trực tiếp trong “Dự án đã thực hiện” không sinh ngầm 54 đầu việc.
- Archived project không phát cảnh báo deadline.
- Owner/Admin và user thường giữ đúng quyền.
- Logo/media, lịch, kết quả, SharePoint, assignment, check-in và revision không mất dữ liệu.
- Archive/restore và danh sách dự án đã xóa giữ đúng deep link, selection và listener lifecycle.

### 9.4. Bộ test tối thiểu

```text
node scripts/test-project-overview-workflow.js
npm run test:ui-state
npm run test:ui-design
npm run test:project-create-fast-path
npm run test:completed-project-creation-mode
npm run test:archived-notifications
npm run test:project-archive
npm run test:firebase-sync
npm run test:schedule-template
npm run test:roadmap-ui
npm run test:roadmap-legal
npm run check:functions
```

Chạy Rules/Storage/Functions test tương ứng khi nhóm chạm API hoặc Firebase adapter. Repo không có `npm run build` tổng thể; build phải được xác nhận bằng Vercel Preview thực tế.

### 9.5. Live smoke

Trên Production chỉ kiểm tra đọc:

- Tải trang và không có lỗi script/console.
- Mở Dashboard, dự án active, dự án đã thực hiện và deep link.
- Kiểm tra cả `https://legal.dacvn.top/app` và `https://legal.dinco.app/app`.
- Kiểm tra 1920×1080, 1366×768, 390×844 và 360×800 khi nhóm ảnh hưởng render.

Mọi thao tác tạo/sửa/lưu/check-in/archive/upload/xóa phải thực hiện trên Emulator hoặc staging.

Trên Localhost/Preview phải lưu bằng chứng môi trường cùng kết quả test:

- `environment`, Firebase `projectId` và Storage bucket đích, không chứa secret.
- Network trace không có endpoint/project Production.
- Kết quả kiểm tra khóa fail-closed khi cố tình cấu hình sai.
- Dữ liệu staging trước/sau test; không dùng dữ liệu Production làm fixture.

## 10. Cache-buster và artifact integrity

- Mỗi lần kích hoạt nhóm phải bump đồng bộ:
  - `tracker-rollout-config.js`.
  - `tracker-runtime.js`.
  - `tracker.js`.
  - Tất cả slice của nhóm.
  - `tracker-activate.js`.
- Manifest ghi chính xác URL và buildId của từng file.
- Runtime từ chối partial registration hoặc buildId lệch.
- Vercel Preview phải chứng minh mọi asset trả HTTP 200 và đúng buildId trước promote.
- Alias rollback về artifact cũ không cần và không thể thay cache-buster của artifact đã tồn tại.

## 11. Rollback và bảo vệ dữ liệu

### Trước khi xóa legacy của nhóm

- Tắt group trong config của deployment kế tiếp hoặc chuyển alias về deployment trước.
- Không đổi route giữa phiên; người dùng reload sau rollback.

### Sau khi xóa legacy của nhóm

- Chuyển alias Vercel về deployment đã xác nhận trước cleanup.
- Không cố chạy fallback từ module thiếu hoặc cache lệch.

### Nếu dữ liệu đã bị ghi sai

- Dừng mutation.
- Xác định phạm vi từ audit log/fingerprint.
- Revert deployment chỉ phục hồi code, không phục hồi dữ liệu.
- Khôi phục dữ liệu theo runbook từ Firestore backup/Storage metadata đã được duyệt.

Giữ Git tag/bundle và deployment ổn định trước refactor ít nhất 30 ngày sau khi nhóm cuối được cleanup. Không deploy Firestore Rules, Cloud Functions hoặc thay đổi Schema v2 trong cùng PR kích hoạt module Tracker.

## 12. Tiêu chí hoàn tất

Chỉ tuyên bố hoàn tất tách `tracker.js` khi:

- Mọi nhóm đã qua đủ Mốc A, B và C.
- `tracker.js` không còn business logic đã khai báo thuộc các module.
- Không còn test/tool regex trực tiếp thân hàm đã chuyển.
- Không còn consumer trực tiếp gọi legacy implementation.
- Listener, request, RPC và state parity đạt trên browser harness.
- Ma trận Schema v1/v2 đạt.
- Rollback deployment và phục hồi dữ liệu đã được diễn tập.
- Production smoke đọc đạt trên cả hai domain.
- UTF-8 validation và `git diff --check` đạt cho toàn bộ file đã sửa.

## 13. Giả định đã khóa

- Đây là refactor tổ chức mã nguồn, không phải dịp sửa business logic.
- Không tạo store state thứ hai.
- Không public-load `tracker-legacy.js`.
- Không dùng query string, `localStorage` hoặc Auth flag để bật nhóm Tracker.
- Route module bất biến trong toàn bộ vòng đời trang.
- Không chạy song song hai mutation để so sánh parity.
- Không test mutation trên Firebase Production.
- Code chưa commit/chưa deploy không ảnh hưởng artifact Production, nhưng mọi request từ Localhost/Preview tới Firebase Production vẫn được coi là tác động Production.
- Localhost/Preview phải fail-closed nếu thiếu cấu hình Emulator/staging hoặc phát hiện project/bucket Production.
- Không bắt đầu nhóm tiếp theo khi legacy của nhóm trước chưa được cleanup khỏi `tracker.js`.
- Khi dependency chưa rõ hoặc parity không đạt, dừng tại nhóm hiện tại và báo cáo; không tự mở rộng phạm vi refactor.
