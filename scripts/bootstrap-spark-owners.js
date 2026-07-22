"use strict";

const crypto = require("node:crypto");
const {
  applicationDefault,
  cert,
  getApps,
  initializeApp,
} = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore, Timestamp } = require("firebase-admin/firestore");

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID ||
  process.env.GOOGLE_CLOUD_PROJECT ||
  "dlegal-7678-c7a28";
const MEMBER_COLLECTION = "dlegal_workspace_members";
const AUDIT_COLLECTION = "dlegal_access_audit";
const ALLOWED_DOMAINS = new Set(["dacvn.com.vn", "dinco.com.vn"]);
const BOOTSTRAP_ACTOR = Object.freeze({
  uid: "system-bootstrap-spark",
  email: "bootstrap@dacvn.com.vn",
  role: "owner",
});
const DEFAULT_CONTINUE_URL = "https://legal.dacvn.top/auth/action";
const AUDIT_TTL_DAYS = 365;

function usage() {
  process.stdout.write([
    "Khởi tạo Owner DLegal bằng Firebase Admin SDK (không dùng Cloud Functions).",
    "",
    "Dry-run là mặc định, không thay đổi Firebase:",
    "  node scripts/bootstrap-spark-owners.js owner1@dacvn.com.vn owner2@dinco.com.vn",
    "",
    "Thực hiện sau khi đã kiểm tra danh sách:",
    "  node scripts/bootstrap-spark-owners.js --confirm owner1@dacvn.com.vn owner2@dinco.com.vn",
    "",
    "Chỉ khởi tạo một Owner đầu tiên (có rủi ro khóa hệ thống):",
    "  node scripts/bootstrap-spark-owners.js --confirm --allow-single-owner owner@dacvn.com.vn",
    "",
    "Có thể đặt danh sách qua DLEGAL_INITIAL_OWNER_EMAILS, phân tách bằng dấu phẩy,",
    "dấu chấm phẩy hoặc xuống dòng. Email chỉ được thuộc @dacvn.com.vn hoặc",
    "@dinco.com.vn.",
    "",
    "Biến môi trường khi chạy --confirm:",
    "  FIREBASE_PROJECT_ID (mặc định dlegal-7678-c7a28)",
    "  FIREBASE_SERVICE_ACCOUNT_JSON (khuyến nghị) hoặc Application Default Credentials",
    "  FIREBASE_WEB_API_KEY (để Firebase gửi email đặt mật khẩu)",
    "  FIREBASE_AUTH_CONTINUE_URL (mặc định https://legal.dacvn.top/auth/action)",
    "",
    "Script không tạo, in hoặc lưu mật khẩu tạm.",
    "",
  ].join("\n"));
}

function normalizeEmail(value) {
  const email = String(value || "").trim().toLowerCase().normalize("NFC");
  if (!email || email.length > 254 || email.includes("..")) {
    throw new Error(`Email không hợp lệ: ${value || "(trống)"}`);
  }
  const at = email.lastIndexOf("@");
  if (at <= 0 || at !== email.indexOf("@")) {
    throw new Error(`Email không hợp lệ: ${value}`);
  }
  const local = email.slice(0, at);
  const domain = email.slice(at + 1);
  if (
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) ||
    !ALLOWED_DOMAINS.has(domain)
  ) {
    throw new Error(
      `Email ${email} không thuộc miền @dacvn.com.vn hoặc @dinco.com.vn.`,
    );
  }
  return email;
}

function emailsFromEnvironment() {
  return String(process.env.DLEGAL_INITIAL_OWNER_EMAILS || "")
    .split(/[,;\r\n]+/)
    .map((value) => value.trim())
    .filter(Boolean);
}

function parseArguments(argv) {
  const knownFlags = new Set([
    "--allow-single-owner",
    "--confirm",
    "--dry-run",
    "--help",
  ]);
  const unknownFlag = argv.find((value) => value.startsWith("--") && !knownFlags.has(value));
  if (unknownFlag) throw new Error(`Tham số không được hỗ trợ: ${unknownFlag}`);

  const help = argv.includes("--help");
  const confirmed = argv.includes("--confirm");
  const explicitDryRun = argv.includes("--dry-run");
  if (confirmed && explicitDryRun) {
    throw new Error("Không dùng đồng thời --confirm và --dry-run.");
  }

  const positionalEmails = argv.filter((value) => !value.startsWith("--"));
  const rawEmails = positionalEmails.length ? positionalEmails : emailsFromEnvironment();
  const emails = rawEmails.map(normalizeEmail);
  if (!help && !emails.length) {
    throw new Error("Chưa cung cấp email Owner.");
  }
  if (new Set(emails).size !== emails.length) {
    throw new Error("Danh sách Owner có email bị lặp.");
  }

  const allowSingleOwner = argv.includes("--allow-single-owner");
  if (!help && emails.length === 1 && !allowSingleOwner) {
    throw new Error(
      "Cần ít nhất hai Owner để tránh khóa hệ thống. Nếu buộc phải khởi tạo Owner đầu tiên, dùng --allow-single-owner.",
    );
  }

  return {
    allowSingleOwner,
    confirmed,
    dryRun: !confirmed,
    emails,
    help,
  };
}

function deterministicUid(email) {
  const digest = crypto.createHash("sha256").update(email, "utf8").digest("hex").slice(0, 40);
  return `dlegal_${digest}`;
}

function displayNameFromEmail(email) {
  const local = email.slice(0, email.lastIndexOf("@"));
  const displayName = local.replace(/[._-]+/g, " ").replace(/\s+/g, " ").trim();
  return (displayName || "DLegal Owner").slice(0, 120);
}

function parseServiceAccount() {
  const raw = String(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  if (!raw) return null;
  try {
    const serviceAccount = JSON.parse(raw);
    if (!serviceAccount || typeof serviceAccount !== "object") {
      throw new Error("not-an-object");
    }
    return serviceAccount;
  } catch {
    throw new Error("FIREBASE_SERVICE_ACCOUNT_JSON không phải JSON hợp lệ.");
  }
}

function getBootstrapApp() {
  const existing = getApps().find((app) => app.name === "dlegal-spark-bootstrap");
  if (existing) return existing;
  const serviceAccount = parseServiceAccount();
  return initializeApp({
    credential: serviceAccount ? cert(serviceAccount) : applicationDefault(),
    projectId: PROJECT_ID,
  }, "dlegal-spark-bootstrap");
}

async function findAuthUser(auth, email) {
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    if (error?.code === "auth/user-not-found") return null;
    throw error;
  }
}

function buildClaims(existingClaims, status) {
  const claimsWithoutRetiredRisk = Object.fromEntries(
    Object.entries(existingClaims || {}).filter(([key]) => key !== "dlegalRiskEditor"),
  );
  return {
    ...claimsWithoutRetiredRisk,
    dlegalWorkspaceMember: true,
    dlegalRole: "owner",
    dlegalStatus: status,
  };
}

function auditPayload(email, uid, createdAuthUser) {
  const now = Date.now();
  return {
    actorUid: BOOTSTRAP_ACTOR.uid,
    actorEmail: BOOTSTRAP_ACTOR.email,
    actorRole: BOOTSTRAP_ACTOR.role,
    action: "workspace_member.bootstrap_owner",
    targetUid: uid,
    targetEmail: email,
    metadata: {
      architecture: "spark-vercel",
      authUserCreated: createdAuthUser,
      source: "scripts/bootstrap-spark-owners.js",
    },
    createdAt: Timestamp.fromMillis(now),
    expiresAt: Timestamp.fromMillis(now + AUDIT_TTL_DAYS * 24 * 60 * 60 * 1000),
    schemaVersion: 1,
  };
}

async function assertNoConflictingMember(db, email, expectedUid) {
  const matches = await db.collection(MEMBER_COLLECTION)
    .where("normalizedEmail", "==", email)
    .limit(2)
    .get();
  const conflicts = matches.docs.filter((document) => document.id !== expectedUid);
  if (conflicts.length) {
    throw new Error(
      `Email ${email} đã có member với UID khác (${conflicts[0].id}); cần migration có kiểm soát trước khi bootstrap.`,
    );
  }
}

async function sendPasswordSetupEmail(email) {
  const apiKey = String(process.env.FIREBASE_WEB_API_KEY || "").trim();
  if (!apiKey) {
    throw new Error("Thiếu FIREBASE_WEB_API_KEY để gửi email đặt mật khẩu.");
  }
  const continueUrl = String(
    process.env.FIREBASE_AUTH_CONTINUE_URL || DEFAULT_CONTINUE_URL,
  ).trim();
  let parsedContinueUrl;
  try {
    parsedContinueUrl = new URL(continueUrl);
  } catch {
    throw new Error("FIREBASE_AUTH_CONTINUE_URL không phải URL hợp lệ.");
  }
  if (parsedContinueUrl.protocol !== "https:" && parsedContinueUrl.hostname !== "localhost") {
    throw new Error("FIREBASE_AUTH_CONTINUE_URL phải dùng HTTPS.");
  }

  const endpoint =
    `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`;
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json; charset=utf-8" },
    body: JSON.stringify({
      requestType: "PASSWORD_RESET",
      email,
      continueUrl,
      canHandleCodeInApp: false,
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!response.ok) {
    throw new Error(`Firebase không gửi được email thiết lập (HTTP ${response.status}).`);
  }
}

async function provisionOwner({ auth, db, email }) {
  let authUser = await findAuthUser(auth, email);
  let createdAuthUser = false;
  if (authUser?.disabled) {
    throw new Error(
      `Tài khoản Authentication ${email} đang bị vô hiệu hóa; cần rà soát thủ công trước khi cấp Owner.`,
    );
  }

  if (!authUser) {
    authUser = await auth.createUser({
      uid: deterministicUid(email),
      email,
      displayName: displayNameFromEmail(email),
      emailVerified: false,
      disabled: false,
    });
    createdAuthUser = true;
  }

  const uid = authUser.uid;
  const memberRef = db.collection(MEMBER_COLLECTION).doc(uid);
  const memberSnapshot = await memberRef.get();
  const existingMember = memberSnapshot.exists ? memberSnapshot.data() : null;
  if (
    existingMember &&
    existingMember.normalizedEmail &&
    existingMember.normalizedEmail !== email
  ) {
    if (createdAuthUser) await auth.deleteUser(uid).catch(() => undefined);
    throw new Error(`UID ${uid} đang được liên kết với email member khác.`);
  }
  await assertNoConflictingMember(db, email, uid);

  if (existingMember?.status === "suspended") {
    if (createdAuthUser) await auth.deleteUser(uid).catch(() => undefined);
    throw new Error(
      `Member ${email} đang bị khóa; script không tự mở khóa tài khoản đã bị đình chỉ.`,
    );
  }

  const now = Timestamp.now();
  const status = existingMember?.status === "active" ? "active" : "pending";
  const memberData = {
    schemaVersion: 1,
    uid,
    email,
    normalizedEmail: email,
    displayName: String(
      existingMember?.displayName || authUser.displayName || displayNameFromEmail(email),
    ).slice(0, 120),
    role: "owner",
    status,
    emailVerified: Boolean(existingMember?.emailVerified || authUser.emailVerified),
    mfaRequired: false,
    mfaEnrolled: Boolean(existingMember?.mfaEnrolled),
    createdAt: existingMember?.createdAt || now,
    createdBy: existingMember?.createdBy || BOOTSTRAP_ACTOR.uid,
    updatedAt: now,
    updatedBy: BOOTSTRAP_ACTOR.uid,
    activatedAt: existingMember?.activatedAt || null,
    lastSignInAt: existingMember?.lastSignInAt || null,
  };
  const originalClaims = { ...(authUser.customClaims || {}) };

  try {
    await auth.setCustomUserClaims(uid, buildClaims(originalClaims, status));
    const batch = db.batch();
    batch.set(memberRef, memberData);
    batch.set(
      db.collection(AUDIT_COLLECTION).doc(),
      auditPayload(email, uid, createdAuthUser),
    );
    await batch.commit();
  } catch (error) {
    if (createdAuthUser) {
      await auth.deleteUser(uid).catch(() => undefined);
    } else {
      await auth.setCustomUserClaims(uid, originalClaims).catch(() => undefined);
    }
    throw error;
  }

  let setupEmailSent = false;
  let setupEmailWarning = "";
  try {
    await sendPasswordSetupEmail(email);
    setupEmailSent = true;
  } catch (error) {
    setupEmailWarning = error.message;
  }

  return {
    authUserCreated: createdAuthUser,
    email,
    setupEmailSent,
    setupEmailWarning,
    status,
    uid,
  };
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  if (options.help) {
    usage();
    return;
  }

  process.stdout.write(`Dự án: ${PROJECT_ID}\n`);
  process.stdout.write(`Chế độ: ${options.dryRun ? "DRY-RUN (không thay đổi dữ liệu)" : "CONFIRM"}\n`);
  for (const [index, email] of options.emails.entries()) {
    process.stdout.write(`Owner ${index + 1}: ${email}\n`);
  }

  if (options.emails.length === 1) {
    process.stderr.write(
      "CẢNH BÁO: Chỉ có một Owner. Hãy thêm Owner thứ hai ngay sau khi tài khoản đầu tiên hoạt động để tránh mất quyền quản trị.\n",
    );
  }
  if (options.dryRun) {
    process.stdout.write(
      "Danh sách hợp lệ. Chưa kết nối hoặc thay đổi Firebase; chạy lại với --confirm khi sẵn sàng.\n",
    );
    return;
  }

  const app = getBootstrapApp();
  const auth = getAuth(app);
  const db = getFirestore(app);
  const results = [];
  for (const email of options.emails) {
    const result = await provisionOwner({ auth, db, email });
    results.push(result);
    process.stdout.write(
      `${email}: Auth ${result.authUserCreated ? "đã tạo" : "đã liên kết"}; ` +
      `member ${result.status}; email thiết lập ${result.setupEmailSent ? "đã gửi" : "chưa gửi"}.\n`,
    );
    if (result.setupEmailWarning) {
      process.stderr.write(
        `Cảnh báo ${email}: ${result.setupEmailWarning} Có thể chạy lại script để gửi lại email; không tạo trùng user.\n`,
      );
    }
  }

  const sentCount = results.filter((item) => item.setupEmailSent).length;
  process.stdout.write(
    `Hoàn tất ${results.length} Owner, đã gửi ${sentCount} email thiết lập. ` +
    "Mỗi Owner cần đặt mật khẩu và đăng nhập trước khi ngừng cơ chế cũ.\n",
  );
}

if (require.main === module) {
  main().catch((error) => {
    process.stderr.write(`${error.message}\n`);
    process.exitCode = 1;
  });
}

module.exports = {
  buildClaims,
  deterministicUid,
  displayNameFromEmail,
  normalizeEmail,
  parseArguments,
};
