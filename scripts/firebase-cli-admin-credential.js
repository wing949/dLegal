"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { execFileSync } = require("node:child_process");

const CLOUD_PLATFORM_SCOPE = "https://www.googleapis.com/auth/cloud-platform";

function resolveFirebaseToolsRoot(options = {}) {
  const explicitRoot = String(options.firebaseToolsRoot || process.env.FIREBASE_TOOLS_ROOT || "").trim();
  if (explicitRoot) return explicitRoot;

  if (process.platform === "win32") {
    const roamingRoot = String(process.env.APPDATA || "").trim();
    const windowsCandidate = roamingRoot
      ? path.join(roamingRoot, "npm", "node_modules", "firebase-tools")
      : "";
    if (windowsCandidate && fs.existsSync(path.join(windowsCandidate, "lib", "auth.js"))) {
      return windowsCandidate;
    }
  }

  const npmExecutable = process.platform === "win32" ? "npm.cmd" : "npm";
  let globalModulesRoot = "";
  try {
    globalModulesRoot = String(execFileSync(npmExecutable, ["root", "--global"], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      windowsHide: true,
    }) || "").trim();
  } catch (_error) {
    throw new Error("Không xác định được thư mục Firebase CLI. Hãy kiểm tra lại lệnh firebase.");
  }
  const firebaseToolsRoot = path.join(globalModulesRoot, "firebase-tools");
  if (!fs.existsSync(path.join(firebaseToolsRoot, "lib", "auth.js"))) {
    throw new Error("Không tìm thấy Firebase CLI đã cài đặt toàn cục.");
  }
  return firebaseToolsRoot;
}

function tokenLifetimeSeconds(token) {
  const directLifetime = Number(token?.expires_in);
  if (Number.isFinite(directLifetime) && directLifetime > 0) {
    return Math.max(60, Math.floor(directLifetime));
  }
  const expiryMillis = Number(token?.expires_at);
  if (Number.isFinite(expiryMillis) && expiryMillis > Date.now()) {
    return Math.max(60, Math.floor((expiryMillis - Date.now()) / 1000));
  }
  return 3000;
}

function createFirebaseCliCredential(options = {}) {
  const firebaseToolsRoot = resolveFirebaseToolsRoot(options);
  // Firebase CLI quản lý refresh token trong kho cấu hình riêng. Module này chỉ
  // yêu cầu access token ngắn hạn và không ghi/in thông tin xác thực ra ngoài.
  const firebaseToolsAuth = require(path.join(firebaseToolsRoot, "lib", "auth.js"));
  const account = firebaseToolsAuth.getGlobalDefaultAccount?.();
  const refreshToken = String(account?.tokens?.refresh_token || "").trim();
  if (!refreshToken) {
    throw new Error("Firebase CLI chưa đăng nhập. Hãy chạy firebase login trước.");
  }

  return {
    async getAccessToken() {
      const token = await firebaseToolsAuth.getAccessToken(refreshToken, [CLOUD_PLATFORM_SCOPE]);
      const accessToken = String(token?.access_token || "").trim();
      if (!accessToken) throw new Error("Firebase CLI không cấp được access token ngắn hạn.");
      return {
        access_token: accessToken,
        expires_in: tokenLifetimeSeconds(token),
      };
    },
  };
}

function createFirebaseCliGoogleCredentials(options = {}) {
  const firebaseToolsRoot = resolveFirebaseToolsRoot(options);
  const firebaseToolsAuth = require(path.join(firebaseToolsRoot, "lib", "auth.js"));
  const firebaseToolsApi = require(path.join(firebaseToolsRoot, "lib", "api.js"));
  const account = firebaseToolsAuth.getGlobalDefaultAccount?.();
  const refreshToken = String(account?.tokens?.refresh_token || "").trim();
  if (!refreshToken) {
    throw new Error("Firebase CLI chưa đăng nhập. Hãy chạy firebase login trước.");
  }
  return {
    type: "authorized_user",
    client_id: firebaseToolsApi.clientId(),
    client_secret: firebaseToolsApi.clientSecret(),
    refresh_token: refreshToken,
  };
}

module.exports = {
  CLOUD_PLATFORM_SCOPE,
  createFirebaseCliCredential,
  createFirebaseCliGoogleCredentials,
  resolveFirebaseToolsRoot,
  tokenLifetimeSeconds,
};
