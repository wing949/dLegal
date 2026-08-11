"use strict";

const assert = require("node:assert/strict");
const { parseArguments, parseCsv } = require("./import-industrial-zones");

assert.deepEqual(parseCsv('\uFEFFname,province\r\n"KCN A, mở rộng",Tỉnh A\r\n'), [
  ["name", "province"],
  ["KCN A, mở rộng", "Tỉnh A"],
]);
assert.equal(parseArguments(["--file", "baseline.csv"]).apply, false);
assert.equal(parseArguments(["--file", "baseline.csv", "--apply", "--firebase-cli-auth"]).firebaseCliAuth, true);
assert.throws(() => parseArguments([]), /--file/);
console.log("Industrial-zone import checks passed.");
