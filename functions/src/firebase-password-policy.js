"use strict";

const IDENTITY_TOOLKIT_BASE_URL = "https://identitytoolkit.googleapis.com/admin/v2";

function policyEndpoint(projectId) {
  return `${IDENTITY_TOOLKIT_BASE_URL}/projects/${encodeURIComponent(projectId)}/config`;
}

function policyError(message, {
  status = null,
  reason = null,
  stage = "firebase-password-policy",
} = {}) {
  const error = new Error(message);
  error.runtimeStage = stage;
  if (Number.isInteger(status)) error.upstreamHttpStatus = status;
  if (typeof reason === "string" && reason.trim()) error.upstreamReason = reason.trim();
  return error;
}

async function accessTokenForApp(app) {
  const credential = app?.options?.credential;
  if (!credential || typeof credential.getAccessToken !== "function") {
    throw policyError("Firebase Admin credential không hỗ trợ cập nhật Password Policy.", {
      stage: "firebase-password-policy-credential",
    });
  }
  const tokenResult = await credential.getAccessToken();
  const accessToken = String(tokenResult?.access_token || "").trim();
  if (!accessToken) {
    throw policyError("Không lấy được access token để cập nhật Password Policy.", {
      stage: "firebase-password-policy-credential",
    });
  }
  return accessToken;
}

function summarizePolicy(config) {
  const policy = config?.passwordPolicyConfig && typeof config.passwordPolicyConfig === "object"
    ? config.passwordPolicyConfig
    : {};
  const constraints = policy.constraints && typeof policy.constraints === "object"
    ? policy.constraints
    : {};
  return {
    enforcementState: String(
      policy.enforcementState || policy.passwordPolicyEnforcementState || "UNSPECIFIED",
    ),
    forceUpgradeOnSignin: policy.forceUpgradeOnSignin === true,
    minLength: Number.isInteger(constraints.minLength) ? constraints.minLength : null,
  };
}

async function disableFirebasePasswordPolicyEnforcement({
  app,
  projectId,
  fetchImpl = global.fetch,
}) {
  const normalizedProjectId = String(projectId || "").trim();
  if (!normalizedProjectId) {
    throw policyError("Thiếu Firebase project ID để cập nhật Password Policy.");
  }
  if (typeof fetchImpl !== "function") {
    throw policyError("Môi trường không hỗ trợ kết nối Firebase Password Policy.");
  }

  const accessToken = await accessTokenForApp(app);
  const response = await fetchImpl(
    `${policyEndpoint(normalizedProjectId)}?updateMask=passwordPolicyConfig.passwordPolicyEnforcementState`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Goog-User-Project": normalizedProjectId,
      },
      body: JSON.stringify({
        passwordPolicyConfig: { passwordPolicyEnforcementState: "OFF" },
      }),
    },
  );
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    throw policyError("Firebase từ chối cập nhật Password Policy.", {
      status: response.status,
      reason: String(payload?.error?.status || ""),
      stage: "firebase-password-policy-update",
    });
  }
  return summarizePolicy(payload);
}

module.exports = {
  disableFirebasePasswordPolicyEnforcement,
  summarizePolicy,
};
