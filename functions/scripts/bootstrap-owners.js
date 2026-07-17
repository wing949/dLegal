"use strict";

const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");
const { normalizeEmail } = require("../src/validation");
const { COLLECTIONS } = require("../src/constants");
const {
  provisionMember,
  dispatchPasswordSetupEmail,
} = require("../src/provisioning");

function usage() {
  process.stdout.write([
    "Khởi tạo đúng hai Owner đầu tiên cho DLegal.",
    "",
    "Dry-run:",
    "  node scripts/bootstrap-owners.js --dry-run owner1@dacvn.com.vn owner2@dinco.com.vn",
    "",
    "Thực hiện:",
    "  node scripts/bootstrap-owners.js --confirm owner1@dacvn.com.vn owner2@dinco.com.vn",
    "",
    "Biến môi trường bắt buộc khi thực hiện:",
    "  GOOGLE_CLOUD_PROJECT, AUTH_WEB_API_KEY",
    "Biến tùy chọn:",
    "  AUTH_CONTINUE_URL (mặc định https://legal.dacvn.top/auth/action)",
    "",
  ].join("\n"));
}

async function main() {
  const args = process.argv.slice(2);
  if (args.includes("--help")) {
    usage();
    return;
  }
  const dryRun = args.includes("--dry-run");
  const confirmed = args.includes("--confirm");
  const emails = args.filter((arg) => !arg.startsWith("--")).map(normalizeEmail);
  if (emails.length !== 2 || new Set(emails).size !== 2) {
    throw new Error("Phải cung cấp đúng hai email Owner khác nhau thuộc miền công ty.");
  }
  if (dryRun === confirmed) {
    throw new Error("Chọn duy nhất một chế độ: --dry-run hoặc --confirm.");
  }

  process.stdout.write(`Owner 1: ${emails[0]}\nOwner 2: ${emails[1]}\n`);
  if (dryRun) {
    process.stdout.write("Dry-run hợp lệ; chưa thay đổi Firebase.\n");
    return;
  }
  if (!process.env.GOOGLE_CLOUD_PROJECT || !process.env.AUTH_WEB_API_KEY) {
    throw new Error("Thiếu GOOGLE_CLOUD_PROJECT hoặc AUTH_WEB_API_KEY.");
  }

  if (!getApps().length) initializeApp({ projectId: process.env.GOOGLE_CLOUD_PROJECT });
  const auth = getAuth();
  const db = getFirestore();
  const actor = { uid: "system-bootstrap", email: "system@dacvn.com.vn", role: "owner" };
  const continueUrl = process.env.AUTH_CONTINUE_URL || "https://legal.dacvn.top/auth/action";

  for (const email of emails) {
    const displayName = email.split("@")[0].replace(/[._-]+/g, " ");
    const result = await provisionMember({
      db,
      auth,
      actor,
      input: { email, displayName, role: "owner" },
      apiKey: process.env.AUTH_WEB_API_KEY,
      continueUrl,
    });
    let setupEmailSent = result.setupEmailSent;
    if (!setupEmailSent && result.status === "existing") {
      const member = await db.collection(COLLECTIONS.members).doc(result.uid).get();
      if (member.exists && member.data().status === "pending") {
        await dispatchPasswordSetupEmail({
          apiKey: process.env.AUTH_WEB_API_KEY,
          continueUrl,
          email,
        });
        setupEmailSent = true;
      }
    }
    process.stdout.write(`${email}: ${result.status}; email thiết lập: ${setupEmailSent ? "đã gửi" : "chưa gửi"}\n`);
  }
  process.stdout.write(
    "Đã tạo allowlist Owner ở trạng thái pending. Chỉ tắt tài khoản Google cũ sau khi cả hai Owner đăng nhập, đặt mật khẩu và hoàn tất TOTP trên môi trường live.\n",
  );
}

main().catch((error) => {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
});
