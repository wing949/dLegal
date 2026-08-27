"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function deferred() {
  let resolve;
  const promise = new Promise((onResolve) => { resolve = onResolve; });
  return { promise, resolve };
}

function makeClassList() {
  const values = new Set();
  return {
    add(...names) { names.forEach((name) => values.add(name)); },
    remove(...names) { names.forEach((name) => values.delete(name)); },
    contains(name) { return values.has(name); },
    toggle(name, force) {
      const enabled = force === undefined ? !values.has(name) : Boolean(force);
      if (enabled) values.add(name); else values.delete(name);
      return enabled;
    },
  };
}

function makeElement(id = "") {
  const listeners = new Map();
  const queryElements = new Map();
  return {
    id,
    dataset: {},
    children: [],
    classList: makeClassList(),
    hidden: false,
    disabled: false,
    open: false,
    value: "",
    textContent: "",
    innerHTML: "",
    style: {},
    addEventListener(type, listener) { listeners.set(type, listener); },
    listener(type) { return listeners.get(type); },
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.children.push(item); return item; },
    replaceChildren(...items) { this.children = items; },
    setAttribute(name, value) { this[name] = value; },
    removeAttribute(name) { delete this[name]; },
    querySelector(selector) {
      if (selector !== "span") return null;
      if (!queryElements.has(selector)) queryElements.set(selector, makeElement(`${id}-span`));
      return queryElements.get(selector);
    },
    focus() {},
    click() {},
    reportValidity() { return true; },
    reset() {},
    showModal() { this.open = ""; },
    close() { this.open = false; },
  };
}

function makeHarness() {
  const elements = new Map();
  const domListeners = new Map();
  const authListeners = [];
  const bootstrapQueue = [];
  const listCalls = [];
  let importResult = {};
  let createMemberAttempts = 0;
  const createMemberPayloads = [];
  let reauthenticateCalls = 0;
  let reauthenticated = false;
  let reauthenticationError = null;
  let reauthenticationRequest = null;
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, makeElement(id));
      return elements.get(id);
    },
    createElement() { return makeElement(); },
    addEventListener(type, listener) { domListeners.set(type, listener); },
    querySelectorAll() { return []; },
  };
  const window = {
    DLegalAuthClient: {
      init() {},
      subscribeAuthState(next) { authListeners.push(next); return () => {}; },
      bootstrapSession() { return bootstrapQueue.shift().promise; },
      normalizeEmail(value) { return String(value || "").trim().toLowerCase(); },
      friendlyAuthError(error) { return String(error?.message || "error"); },
      isCompanyEmail() { return true; },
      validatePassword() { return { valid: true }; },
      signOut() { return Promise.resolve(); },
      async reauthenticateWithPassword(password) {
        reauthenticateCalls += 1;
        assert.equal(password, "mat-khau-owner");
        if (reauthenticationRequest) await reauthenticationRequest.promise;
        if (reauthenticationError) throw reauthenticationError;
        reauthenticated = true;
      },
      call(action, input) {
        if (action === "importWorkspaceMembers") return Promise.resolve(importResult);
        if (action === "createWorkspaceMember") {
          createMemberAttempts += 1;
          createMemberPayloads.push({ ...input });
          if (!reauthenticated) {
            return Promise.reject(Object.assign(
              new Error("Vui lòng xác thực lại trước khi thực hiện thao tác quản trị."),
              { code: "api/failed-precondition" },
            ));
          }
          return Promise.resolve({ initialPasswordSet: true });
        }
        if (action !== "listWorkspaceMembers") return Promise.resolve({});
        const request = deferred();
        listCalls.push(request);
        return request.promise;
      },
    },
    DLegalProfileAvatar: { loadOwnAvatar: async () => "" },
    setTimeout(callback) { callback(); return 0; },
    addEventListener() {},
    location: { replace() {} },
  };
  const context = {
    console: { warn() {}, error() {} },
    document,
    window,
    CustomEvent: class CustomEvent { constructor(type) { this.type = type; } },
    URL,
    Blob,
  };
  vm.runInNewContext(fs.readFileSync("assets/js/admin-users.js", "utf8"), context, {
    filename: "assets/js/admin-users.js",
  });
  domListeners.get("DOMContentLoaded")();
  return {
    document,
    authListeners,
    bootstrapQueue,
    listCalls,
    setImportResult(result) { importResult = result; },
    setReauthenticationError(error) { reauthenticationError = error; },
    setReauthenticationRequest(request) { reauthenticationRequest = request; },
    getCreateMemberAttempts() { return createMemberAttempts; },
    getCreateMemberPayloads() { return createMemberPayloads; },
    getReauthenticateCalls() { return reauthenticateCalls; },
    memberTableBody: document.getElementById("memberTableBody"),
    importMembersSubmit: document.getElementById("importMembersSubmit"),
    importMembersDialog: document.getElementById("importMembersDialog"),
    csvFileInput: document.getElementById("csvFileInput"),
    csvImportError: document.getElementById("csvImportError"),
  };
}

async function flush() {
  await Promise.resolve();
  await new Promise((resolve) => setImmediate(resolve));
}

async function run() {
  const harness = makeHarness();
  const bootstrapA = deferred();
  const bootstrapB = deferred();
  harness.bootstrapQueue.push(bootstrapA, bootstrapB);
  const authState = harness.authListeners[0];
  authState({ uid: "user-a", email: "a@dacvn.com.vn", displayName: "A" });
  bootstrapA.resolve({ member: { uid: "user-a", email: "a@dacvn.com.vn", displayName: "A", role: "owner", status: "active" } });
  await flush();
  authState({ uid: "user-b", email: "b@dacvn.com.vn", displayName: "B" });
  bootstrapB.resolve({ member: { uid: "user-b", email: "b@dacvn.com.vn", displayName: "B", role: "owner", status: "active" } });
  await flush();
  assert.equal(harness.listCalls.length, 2, "Hai phiên phải tạo hai yêu cầu tải danh sách để tái hiện race.");
  harness.listCalls[1].resolve({ members: [{ uid: "member-b", email: "b-member@dacvn.com.vn", displayName: "Member B", role: "viewer", status: "active" }] });
  await flush();
  harness.listCalls[0].resolve({ members: [{ uid: "member-a", email: "a-member@dacvn.com.vn", displayName: "Member A", role: "viewer", status: "active" }] });
  await flush();
  assert.equal(
    harness.memberTableBody.children[0]?.dataset?.uid,
    "member-b",
    "Kết quả của phiên cũ không được ghi đè danh sách người dùng của phiên mới."
  );

  harness.listCalls[1].resolve({ members: [] });
  await flush();
  harness.document.getElementById("openImportDialog").listener("click")();
  const csv = {
    name: "members.csv",
    size: 30,
    async text() { return "email\nfailed@example.com\n"; },
  };
  harness.csvFileInput.listener("change")({ target: { files: [csv] } });
  await flush();
  assert.equal(harness.importMembersSubmit.disabled, false, "CSV hợp lệ phải bật nút nhập.");
  harness.setImportResult({
    summary: { total: 1, created: 0, existing: 0, failed: 1 },
    results: [{ rowNumber: 2, email: "failed@example.com", status: "failed", errorCode: "already-exists" }],
  });
  harness.importMembersSubmit.listener("click")();
  await flush();
  assert.equal(harness.importMembersDialog.open, "", "Kết quả nhập lỗi phải giữ dialog để người dùng xem và xử lý.");
  assert.equal(harness.csvImportError.hidden, false, "Phải hiển thị lỗi từng dòng khi backend trả về kết quả thất bại.");
  assert.match(harness.csvImportError.querySelector("span").textContent, /failed@example\.com/);

  const createMemberForm = harness.document.getElementById("createMemberForm");
  harness.document.getElementById("createMemberEmail").value = "new@dacvn.com.vn";
  harness.document.getElementById("createMemberName").value = "Người dùng mới";
  harness.document.getElementById("createMemberPassword").value = "Password@123";
  harness.document.getElementById("createMemberPasswordConfirm").value = "Password@123";
  harness.document.getElementById("createMemberRole").value = "viewer";
  harness.document.getElementById("createMemberReauthenticatePanel").hidden = true;
  await createMemberForm.listener("submit")({ preventDefault() {} });
  await flush();
  const createReauthenticationPanel = harness.document.getElementById("createMemberReauthenticatePanel");
  assert.equal(createReauthenticationPanel.hidden, false, "Phiên cũ phải hiện ô nhập mật khẩu ngay trong form Thêm người dùng.");
  assert.equal(harness.document.getElementById("createMemberReauthenticatePassword").disabled, false, "Ô mật khẩu hiện tại phải được bật khi backend yêu cầu xác thực lại.");
  assert.equal(harness.getCreateMemberAttempts(), 1);
  assert.equal(harness.document.getElementById("createMemberEmail").value, "new@dacvn.com.vn", "Yêu cầu xác thực lại phải giữ nguyên email đang nhập.");
  assert.equal(harness.document.getElementById("createMemberName").value, "Người dùng mới", "Yêu cầu xác thực lại phải giữ nguyên họ tên đang nhập.");
  assert.equal(harness.document.getElementById("createMemberPassword").value, "Password@123", "Yêu cầu xác thực lại phải giữ nguyên mật khẩu khởi tạo.");
  assert.equal(harness.document.getElementById("createMemberRole").value, "viewer", "Yêu cầu xác thực lại phải giữ nguyên vai trò.");
  assert.deepEqual(
    Object.keys(harness.getCreateMemberPayloads()[0]).sort(),
    ["displayName", "email", "password", "role"],
    "Payload tạo người dùng không được chứa mật khẩu hiện tại của Owner."
  );

  harness.setReauthenticationError(Object.assign(new Error("Mật khẩu hiện tại không đúng."), { code: "auth/wrong-password" }));
  harness.document.getElementById("createMemberReauthenticatePassword").value = "mat-khau-owner";
  await createMemberForm.listener("submit")({ preventDefault() {} });
  assert.equal(harness.getReauthenticateCalls(), 1, "Form phải xác thực lại bằng mật khẩu hiện tại.");
  assert.equal(harness.getCreateMemberAttempts(), 1, "Sai mật khẩu hiện tại không được gọi lại thao tác tạo người dùng.");
  assert.equal(harness.document.getElementById("createMemberReauthenticatePassword").value, "", "Mật khẩu hiện tại phải được xóa khỏi DOM sau lần xác thực thất bại.");
  assert.equal(createReauthenticationPanel.hidden, false, "Sai mật khẩu phải giữ vùng xác thực để người dùng thử lại.");

  harness.document.getElementById("createMemberReauthenticatePassword").value = "mat-khau-owner";
  harness.document.getElementById("createMemberDialog").listener("close")();
  assert.equal(harness.document.getElementById("createMemberReauthenticatePassword").value, "", "Đóng hoặc bấm Escape phải xóa mật khẩu hiện tại khỏi DOM.");
  assert.equal(createReauthenticationPanel.hidden, true, "Đóng form phải thu vùng xác thực lại.");
  assert.equal(harness.document.getElementById("createMemberReauthenticatePassword").disabled, true, "Đóng form phải vô hiệu hóa ô xác thực đang ẩn.");

  harness.setReauthenticationError(null);
  const delayedReauthentication = deferred();
  harness.setReauthenticationRequest(delayedReauthentication);
  createReauthenticationPanel.hidden = false;
  harness.document.getElementById("createMemberReauthenticatePassword").disabled = false;
  harness.document.getElementById("createMemberReauthenticatePassword").value = "mat-khau-owner";
  const cancelledSubmit = createMemberForm.listener("submit")({ preventDefault() {} });
  await flush();
  assert.equal(harness.getReauthenticateCalls(), 2, "Test hủy phải dừng đúng lúc Firebase đang xác thực.");
  harness.document.getElementById("createMemberDialog").listener("close")();
  delayedReauthentication.resolve();
  await cancelledSubmit;
  assert.equal(harness.getCreateMemberAttempts(), 1, "Đóng hoặc Escape trong lúc xác thực không được tạo người dùng ngầm.");

  harness.setReauthenticationRequest(null);
  createReauthenticationPanel.hidden = false;
  harness.document.getElementById("createMemberReauthenticatePassword").disabled = false;
  harness.document.getElementById("createMemberReauthenticatePassword").value = "mat-khau-owner";
  const thirdSubmit = createMemberForm.listener("submit")({ preventDefault() {} });
  await flush();
  assert.equal(harness.getReauthenticateCalls(), 3, "Người dùng phải có thể xác thực lại sau lần nhập sai hoặc hủy.");
  assert.equal(harness.getCreateMemberAttempts(), 2, "Xác thực xong phải tự tiếp tục tạo người dùng.");
  assert.deepEqual(
    Object.keys(harness.getCreateMemberPayloads()[1]).sort(),
    ["displayName", "email", "password", "role"],
    "Payload gọi lại sau xác thực không được chứa mật khẩu hiện tại của Owner."
  );
  harness.listCalls.at(-1).resolve({ members: [] });
  await thirdSubmit;
  assert.equal(harness.document.getElementById("createMemberReauthenticatePassword").value, "", "Tạo thành công phải xóa mật khẩu hiện tại khỏi DOM.");
  assert.equal(createReauthenticationPanel.hidden, true, "Tạo thành công phải đóng vùng xác thực lại.");
  console.log("Admin users runtime checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
