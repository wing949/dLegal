"use strict";

const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = path.resolve(__dirname, "..");
const folders = [root, path.join(root, "src"), path.join(root, "scripts"), path.join(root, "test")];
const files = [];

for (const folder of folders) {
  if (!fs.existsSync(folder)) continue;
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    if (entry.isFile() && entry.name.endsWith(".js")) files.push(path.join(folder, entry.name));
  }
}

for (const file of files) {
  try {
    new vm.Script(fs.readFileSync(file, { encoding: "utf8" }), { filename: file });
  } catch (error) {
    process.stderr.write(`${error.stack || error.message}\n`);
    process.exit(1);
  }
}

process.stdout.write(`Đã kiểm tra cú pháp ${files.length} file JavaScript.\n`);
