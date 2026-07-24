"use strict";

const crypto = require("node:crypto");
const { Timestamp } = require("firebase-admin/firestore");
const { COLLECTIONS } = require("./constants");
const { roleRequiresTotp, buildDlegalClaims } = require("./policy");
const { fail } = require("./errors");

function deterministicUid(email) {
  const digest = crypto.createHash("sha256").update(email, "utf8").digest("hex").slice(0, 40);
  return `dlegal_${digest}`;
}

function undisclosedPassword() {
  return `D!${crypto.randomBytes(32).toString("base64url")}9a`;
}

async function findAuthUser(auth, email) {
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    if (error?.code === "auth/user-not-found") return null;
    throw error;
  }
}

async function findMembersByEmail(db, email) {
  const snapshot = await db.collection(COLLECTIONS.members)
    .where("normalizedEmail", "==", email)
    .limit(2)
    .get();
  return snapshot.docs;
}

async function dispatchPasswordSetupEmail({ apiKey, continueUrl, email }) {
  if (!apiKey || !continueUrl) {
    fail("failed-precondition", "Chưa cấu hình dịch vụ gửi email thiết lập mật khẩu.");
  }
  const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${encodeURIComponent(apiKey)}`;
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
    // Không ghi response body vì có thể chứa thông tin nhạy cảm từ nhà cung cấp.
    fail("unavailable", "Không thể gửi email thiết lập mật khẩu lúc này.");
  }
}

async function provisionMember({ db, auth, actor, input, apiKey, continueUrl }) {
  const existingAuth = await findAuthUser(auth, input.email);
  const uid = existingAuth?.uid || deterministicUid(input.email);
  const memberRef = db.collection(COLLECTIONS.members).doc(uid);
  const [existingMember, matchingMembers] = await Promise.all([
    memberRef.get(),
    findMembersByEmail(db, input.email),
  ]);

  const conflictingMember = matchingMembers.find((snapshot) => snapshot.id !== uid);
  if (conflictingMember) {
    fail(
      "already-exists",
      "Email đã được cấp quyền bằng một mã người dùng khác. Owner cần rà soát trước khi tiếp tục.",
    );
  }

  if (existingMember.exists) {
    const data = existingMember.data();
    if (data.normalizedEmail !== input.email) {
      fail("already-exists", "Mã người dùng đã tồn tại với email khác.");
    }
    return {
      uid,
      email: input.email,
      status: "existing",
      setupEmailSent: false,
      initialPasswordSet: false,
    };
  }

  const now = Timestamp.now();
  const memberData = {
    schemaVersion: 1,
    uid,
    email: input.email,
    normalizedEmail: input.email,
    displayName: input.displayName,
    role: input.role,
    status: "pending",
    emailVerified: false,
    mfaRequired: roleRequiresTotp(input.role),
    mfaEnrolled: false,
    createdAt: now,
    createdBy: actor.uid,
    updatedAt: now,
    updatedBy: actor.uid,
    activatedAt: null,
    lastSignInAt: null,
  };

  let memberCreated = false;
  let provisioningStage = "member-record";
  try {
    await memberRef.create(memberData);
    memberCreated = true;
    if (!existingAuth) {
      provisioningStage = "auth-user";
      await auth.createUser({
        uid,
        email: input.email,
        displayName: input.displayName,
        emailVerified: false,
        disabled: false,
        password: input.password || undisclosedPassword(),
      });
    }
    provisioningStage = "auth-claims";
    const claimsWithoutRetiredRisk = Object.fromEntries(
      Object.entries(existingAuth?.customClaims || {})
        .filter(([key]) => key !== "dlegalRiskEditor"),
    );
    await auth.setCustomUserClaims(uid, {
      ...claimsWithoutRetiredRisk,
      ...buildDlegalClaims(input.role, "pending"),
    });
  } catch (error) {
    if (memberCreated) await memberRef.delete().catch(() => undefined);
    // Chỉ ghi nhận chặng xử lý để chẩn đoán production; không đưa email,
    // mật khẩu hoặc nội dung credential vào log.
    if (!error.runtimeStage) error.runtimeStage = `provision-${provisioningStage}`;
    throw error;
  }

  // Mật khẩu khởi tạo chỉ được dùng cho thao tác thêm từng người dùng. Không gửi
  // mật khẩu qua email và không ghi vào Firestore/audit/log. Danh sách CSV vẫn
  // dùng luồng email đặt lại mật khẩu như trước.
  if (input.password) {
    return {
      uid,
      email: input.email,
      status: "created",
      setupEmailSent: false,
      initialPasswordSet: !existingAuth,
    };
  }

  try {
    await dispatchPasswordSetupEmail({ apiKey, continueUrl, email: input.email });
    return {
      uid,
      email: input.email,
      status: "created",
      setupEmailSent: true,
      initialPasswordSet: false,
    };
  } catch (error) {
    return {
      uid,
      email: input.email,
      status: "created",
      setupEmailSent: false,
      initialPasswordSet: false,
      warningCode: error.code || "unavailable",
    };
  }
}

module.exports = {
  deterministicUid,
  undisclosedPassword,
  dispatchPasswordSetupEmail,
  provisionMember,
};
