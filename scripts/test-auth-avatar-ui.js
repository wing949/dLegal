"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });
  return { promise, resolve, reject };
}

function classList() {
  const values = new Set();
  return {
    add: (...names) => names.forEach((name) => values.add(name)),
    remove: (...names) => names.forEach((name) => values.delete(name)),
    contains: (name) => values.has(name),
    toggle(name, force) {
      const enabled = force === undefined ? !values.has(name) : Boolean(force);
      if (enabled) values.add(name);
      else values.delete(name);
      return enabled;
    },
  };
}

function createElement(id) {
  const listeners = new Map();
  return {
    id,
    hidden: false,
    disabled: false,
    textContent: "",
    innerHTML: "",
    title: "",
    value: "",
    src: "",
    classList: classList(),
    listeners,
    addEventListener(type, listener) {
      listeners.set(type, listener);
    },
    removeAttribute(name) {
      if (name === "src") this.src = "";
    },
    setAttribute(name, value) {
      this[name] = value;
    },
    focus() {},
    click() {},
  };
}

function createHarness() {
  const elements = new Map();
  const byId = (id) => {
    if (!elements.has(id)) elements.set(id, createElement(id));
    return elements.get(id);
  };
  const loadCalls = [];
  const loadResults = new Map();
  const saveCalls = [];
  const removeCalls = [];
  let prepareResult = Promise.resolve("data:image/webp;base64,PREPARED");
  const document = {
    body: { classList: classList() },
    getElementById: byId,
    addEventListener() {},
  };
  const window = {
    DLegalProfileAvatar: {
      loadOwnAvatar(uid) {
        loadCalls.push(uid);
        const result = loadResults.get(uid);
        return result?.promise || Promise.resolve(result || "");
      },
      prepareImage() {
        return prepareResult;
      },
      async saveOwnAvatar(imageData, uid) {
        saveCalls.push({ imageData, uid });
      },
      async removeOwnAvatar(uid) {
        removeCalls.push(uid);
      },
    },
    dLegalCloudStore: { async signOut() {} },
    dLegalProjectSync: { async retry() {} },
    location: { assign() {}, replace() {} },
    setTimeout(callback) { callback(); },
  };
  const context = {
    console: { warn() {} },
    document,
    window,
  };
  vm.runInNewContext(fs.readFileSync("assets/js/auth-ui.js", "utf8"), context, {
    filename: "assets/js/auth-ui.js",
  });
  return {
    byId,
    loadCalls,
    loadResults,
    saveCalls,
    removeCalls,
    setPrepareResult(value) { prepareResult = value; },
    ui: window.dLegalAuthUI,
  };
}

function readyState(uid, displayName) {
  return {
    phase: "ready",
    canRead: true,
    canEdit: true,
    canAdmin: true,
    role: "owner",
    user: { uid, email: `${uid}@dacvn.com.vn`, displayName },
  };
}

async function flush() {
  await Promise.resolve();
  await new Promise((resolve) => setImmediate(resolve));
}

async function run() {
  const harness = createHarness();
  const firstLoad = deferred();
  const secondLoad = deferred();
  harness.loadResults.set("owner-a", firstLoad);
  harness.loadResults.set("owner-b", secondLoad);

  harness.ui.setState(readyState("owner-a", "Trần Văn A"));
  harness.ui.setState(readyState("owner-a", "Trần Văn A"));
  assert.deepEqual(harness.loadCalls, ["owner-a"], "Không tải avatar trùng khi request đang chạy");

  harness.ui.setState(readyState("owner-b", "Trần Văn B"));
  firstLoad.resolve("data:image/webp;base64,AAAA");
  await flush();
  assert.notEqual(harness.byId("headerAccountAvatarImage").src, "data:image/webp;base64,AAAA");

  secondLoad.resolve("data:image/webp;base64,BBBB");
  await flush();
  assert.equal(harness.byId("headerAccountAvatarImage").src, "data:image/webp;base64,BBBB");
  assert.equal(harness.byId("headerAccountAvatarFallback").hidden, true);
  assert.equal(harness.byId("authAvatarEditor").hidden, false);

  const failedLoad = deferred();
  harness.loadResults.set("owner-c", failedLoad);
  harness.ui.setState(readyState("owner-c", "Trần Văn C"));
  failedLoad.reject(new Error("network"));
  await flush();
  harness.loadResults.set("owner-c", "data:image/webp;base64,CCCC");
  harness.ui.openModal();
  await flush();
  assert.equal(harness.loadCalls.filter((uid) => uid === "owner-c").length, 2,
    "Mở lại hộp tài khoản phải thử tải lại sau lỗi tạm thời");

  harness.ui.setState({
    phase: "forbidden",
    canRead: false,
    canEdit: false,
    canAdmin: false,
    user: { uid: "pending", email: "pending@dacvn.com.vn", displayName: "Pending" },
  });
  assert.equal(harness.byId("authAvatarEditor").hidden, true);
  assert.equal(harness.loadCalls.includes("pending"), false);

  harness.ui.setState(readyState("owner-a", "Trần Văn A"));
  const prepare = deferred();
  harness.setPrepareResult(prepare.promise);
  const uploadPromise = harness.byId("authAvatarInput").listeners.get("change")({
    target: { files: [{ type: "image/png" }] },
  });
  harness.ui.setState(readyState("owner-b", "Trần Văn B"));
  prepare.resolve("data:image/webp;base64,NEWIMAGE");
  await uploadPromise;
  assert.equal(harness.saveCalls.length, 0, "Không lưu ảnh của phiên cũ sang tài khoản mới");

  harness.setPrepareResult(Promise.resolve("data:image/webp;base64,OWNERB"));
  await harness.byId("authAvatarInput").listeners.get("change")({
    target: { files: [{ type: "image/png" }] },
  });
  assert.deepEqual(harness.saveCalls.at(-1), {
    imageData: "data:image/webp;base64,OWNERB",
    uid: "owner-b",
  });

  await harness.byId("authAvatarRemoveBtn").listeners.get("click")();
  assert.equal(harness.removeCalls.at(-1), "owner-b");
  assert.equal(harness.byId("headerAccountAvatarImage").hidden, true);

  console.log("Auth avatar UI behavior checks passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
