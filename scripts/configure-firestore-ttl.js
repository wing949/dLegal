"use strict";

const { createFirebaseCliCredential } = require("./firebase-cli-admin-credential");

function parseArguments(argv) {
  const options = {
    apply: false,
    projectId: "dlegal-7678-c7a28",
    databaseId: "(default)",
    collectionGroup: "dlegal_file_integrity_findings",
    field: "expiresAt",
    confirmProject: "",
    firebaseCliAuth: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--project-id") options.projectId = String(argv[index += 1] || "").trim();
    else if (argument === "--database-id") options.databaseId = String(argv[index += 1] || "").trim();
    else if (argument === "--collection-group") options.collectionGroup = String(argv[index += 1] || "").trim();
    else if (argument === "--field") options.field = String(argv[index += 1] || "").trim();
    else if (argument === "--confirm-project") options.confirmProject = String(argv[index += 1] || "").trim();
    else if (argument === "--firebase-cli-auth") options.firebaseCliAuth = true;
    else throw new Error(`Tham số không được hỗ trợ: ${argument}`);
  }
  for (const [label, value] of [
    ["project", options.projectId],
    ["database", options.databaseId],
    ["collection group", options.collectionGroup],
    ["field", options.field],
  ]) {
    if (!value || value.length > 180 || /[\/\u0000-\u001F\u007F]/.test(value)) {
      throw new Error(`${label} không hợp lệ.`);
    }
  }
  if (options.apply && options.confirmProject !== options.projectId) {
    throw new Error(`Apply yêu cầu --confirm-project ${options.projectId}.`);
  }
  return options;
}

function fieldUrl(options) {
  const base = "https://firestore.googleapis.com/v1";
  return `${base}/projects/${encodeURIComponent(options.projectId)}` +
    `/databases/${encodeURIComponent(options.databaseId)}` +
    `/collectionGroups/${encodeURIComponent(options.collectionGroup)}` +
    `/fields/${encodeURIComponent(options.field)}`;
}

async function responseJson(response) {
  const value = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(String(value?.error?.message || `Firestore Admin HTTP ${response.status}`));
    error.status = response.status;
    throw error;
  }
  return value;
}

async function configureTtl(options, dependencies = {}) {
  const fetchImpl = dependencies.fetch || fetch;
  const tokenProvider = dependencies.getAccessToken || (async () => {
    if (!options.firebaseCliAuth) {
      throw new Error("Hãy dùng --firebase-cli-auth để xác thực an toàn bằng Firebase CLI.");
    }
    return (await createFirebaseCliCredential().getAccessToken()).access_token;
  });
  const accessToken = await tokenProvider();
  const headers = { Authorization: `Bearer ${accessToken}` };
  const url = fieldUrl(options);
  let current = null;
  const currentResponse = await fetchImpl(url, { headers });
  if (currentResponse.ok) current = await currentResponse.json();
  else if (currentResponse.status !== 404) await responseJson(currentResponse);
  const currentState = String(current?.ttlConfig?.state || "DISABLED");
  if (!options.apply || ["ACTIVE", "CREATING"].includes(currentState)) {
    return {
      mode: options.apply ? "apply" : "dry-run",
      collectionGroup: options.collectionGroup,
      field: options.field,
      previousState: currentState,
      requested: false,
    };
  }
  const operation = await responseJson(await fetchImpl(`${url}?updateMask=ttlConfig`, {
    method: "PATCH",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify({ ttlConfig: {} }),
  }));
  return {
    mode: "apply",
    collectionGroup: options.collectionGroup,
    field: options.field,
    previousState: currentState,
    requested: true,
    operationAccepted: Boolean(operation?.name),
  };
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const result = await configureTtl(options);
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { configureTtl, fieldUrl, parseArguments };
