"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { COLLECTIONS } = require("../functions/src/constants");
const { normalizeZoneSaveInput } = require("../functions/src/industrial-zones");

const DEFAULT_ACTOR_UID = "baseline-industrial-zones-import-v1";

function runtimeModule(name) {
  try {
    return require(name);
  } catch (error) {
    if (error?.code !== "MODULE_NOT_FOUND") throw error;
    return require(`../functions/node_modules/${name}`);
  }
}

function parseArguments(argv) {
  const options = { apply: false, file: "", projectId: "", firebaseCliAuth: false };
  for (let index = 0; index < argv.length; index += 1) {
    const argument = argv[index];
    if (argument === "--apply") options.apply = true;
    else if (argument === "--dry-run") options.apply = false;
    else if (argument === "--file") options.file = String(argv[index += 1] || "").trim();
    else if (argument === "--project-id") options.projectId = String(argv[index += 1] || "").trim();
    else if (argument === "--firebase-cli-auth") options.firebaseCliAuth = true;
    else throw new Error(`Tham số không được hỗ trợ: ${argument}`);
  }
  if (!options.file) throw new Error("Cần chỉ định --file cho danh mục CSV UTF-8.");
  return options;
}

function parseCsv(text) {
  const rows = [];
  let field = "";
  let row = [];
  let quoted = false;
  const source = String(text || "").replace(/^\uFEFF/, "");
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (character === '"') {
      if (quoted && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((character === "\n" || character === "\r") && !quoted) {
      if (character === "\r" && source[index + 1] === "\n") index += 1;
      row.push(field);
      if (row.some(value => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }
  if (quoted) throw new Error("CSV có dấu nháy kép chưa đóng.");
  row.push(field);
  if (row.some(value => value.trim())) rows.push(row);
  return rows;
}

function readBaselineCsv(filePath) {
  const absolutePath = path.resolve(filePath);
  const rows = parseCsv(fs.readFileSync(absolutePath, "utf8"));
  if (!rows.length) throw new Error("CSV danh mục đang rỗng.");
  const headers = rows.shift().map(value => value.trim().toLocaleLowerCase("vi"));
  const requiredHeaders = ["name", "province"];
  if (requiredHeaders.some(header => !headers.includes(header))) {
    throw new Error("CSV phải có header name,province; có thể thêm kind,aliases.");
  }
  const indexFor = header => headers.indexOf(header);
  const byId = new Map();
  rows.forEach((row, index) => {
    const aliases = row[indexFor("aliases")] || "";
    const normalized = normalizeZoneSaveInput({
      expectedRevision: 0,
      name: row[indexFor("name")],
      province: row[indexFor("province")],
      kind: row[indexFor("kind")] || undefined,
      status: "approved",
      aliases: aliases.split(/[;|]/).map(value => value.trim()).filter(Boolean),
    });
    if (byId.has(normalized.id)) {
      throw new Error(`CSV có KCN/CCN trùng định danh tại dòng ${index + 2}: ${normalized.name}.`);
    }
    byId.set(normalized.id, normalized);
  });
  return [...byId.values()];
}

function databaseFor(options) {
  const { Firestore } = runtimeModule("@google-cloud/firestore");
  if (!options.firebaseCliAuth) {
    throw new Error("Import production yêu cầu --firebase-cli-auth để dùng access token ngắn hạn của Firebase CLI.");
  }
  const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");
  return new Firestore({
    projectId: options.projectId || "dlegal-7678-c7a28",
    credentials: createFirebaseCliGoogleCredentials(),
    preferRest: true,
  });
}

function baselineRecord(zone, now) {
  return {
    schemaVersion: 1,
    id: zone.id,
    name: zone.name,
    searchName: zone.name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLocaleLowerCase("vi"),
    province: zone.province,
    provinceKey: zone.province.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLocaleLowerCase("vi"),
    kind: zone.kind,
    status: "approved",
    aliases: zone.aliases,
    aliasKeys: zone.aliases.map(alias => alias.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLocaleLowerCase("vi")),
    source: "baseline-import",
    revision: 1,
    createdAt: now,
    createdBy: DEFAULT_ACTOR_UID,
    updatedAt: now,
    updatedBy: DEFAULT_ACTOR_UID,
    approvedAt: now,
    approvedBy: DEFAULT_ACTOR_UID,
  };
}

async function importBaseline(options, dependencies = {}) {
  const zones = dependencies.zones || readBaselineCsv(options.file);
  const now = dependencies.now || new Date();
  if (!options.apply && !dependencies.db) {
    return { mode: "dry-run", total: zones.length, create: zones.length, skip: 0 };
  }
  const db = dependencies.db || databaseFor(options);
  const existing = await Promise.all(zones.map(zone => db.collection(COLLECTIONS.industrialZones).doc(zone.id).get()));
  const create = zones.filter((zone, index) => !existing[index].exists);
  const summary = { mode: options.apply ? "apply" : "dry-run", total: zones.length, create: create.length, skip: zones.length - create.length };
  if (!options.apply || !create.length) return summary;
  for (let offset = 0; offset < create.length; offset += 400) {
    const batch = db.batch();
    create.slice(offset, offset + 400).forEach(zone => {
      batch.create(db.collection(COLLECTIONS.industrialZones).doc(zone.id), baselineRecord(zone, now));
    });
    await batch.commit();
  }
  return { ...summary, created: create.length };
}

async function main() {
  const options = parseArguments(process.argv.slice(2));
  const summary = await importBaseline(options);
  console.log(JSON.stringify(summary, null, 2));
  if (!options.apply) console.log("Dry-run hoàn tất. Kiểm tra nguồn dữ liệu rồi chạy lại với --apply.");
}

if (require.main === module) {
  main().catch(error => {
    console.error(error.message || error);
    process.exitCode = 1;
  });
}

module.exports = { baselineRecord, importBaseline, parseArguments, parseCsv, readBaselineCsv };
