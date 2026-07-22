"use strict";

const { buildDlegalClaims } = require("./policy");

function hasMatchingDlegalClaims(source, role, status) {
  const claims = source && typeof source === "object" ? source : {};
  const expected = buildDlegalClaims(role, status);
  const hasRetiredRiskClaim = Object.prototype.hasOwnProperty.call(claims, "dlegalRiskEditor");
  return !hasRetiredRiskClaim &&
    Object.entries(expected).every(([key, value]) => claims[key] === value);
}

async function ensureDlegalClaims(auth, member, token) {
  if (member.status !== "active" || hasMatchingDlegalClaims(token, member.role, member.status)) {
    return { claimsUpdated: false, refreshTokenRequired: false };
  }

  const expected = buildDlegalClaims(member.role, member.status);
  const authUser = await auth.getUser(member.uid);
  const persistedClaims = authUser.customClaims && typeof authUser.customClaims === "object"
    ? authUser.customClaims
    : {};
  const claimsUpdated = !hasMatchingDlegalClaims(persistedClaims, member.role, member.status);
  if (claimsUpdated) {
    const claimsWithoutRetiredRisk = Object.fromEntries(
      Object.entries(persistedClaims).filter(([key]) => key !== "dlegalRiskEditor"),
    );
    await auth.setCustomUserClaims(member.uid, {
      ...claimsWithoutRetiredRisk,
      ...expected,
    });
  }
  return { claimsUpdated, refreshTokenRequired: true };
}

module.exports = { ensureDlegalClaims, hasMatchingDlegalClaims };
