'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const {
    buildClaims,
    deterministicUid,
    displayNameFromEmail,
    normalizeEmail,
    parseArguments
} = require('./bootstrap-spark-owners');

assert.equal(normalizeEmail(' USER@DACVN.COM.VN '), 'user@dacvn.com.vn');
assert.equal(normalizeEmail('user@dinco.com.vn'), 'user@dinco.com.vn');
assert.throws(() => normalizeEmail('user@gmail.com'), /không thuộc miền/);
assert.throws(() => normalizeEmail('user@sub.dacvn.com.vn'), /không thuộc miền/);

assert.equal(displayNameFromEmail('nguyen.van-a@dacvn.com.vn'), 'nguyen van a');
assert.match(deterministicUid('owner@dacvn.com.vn'), /^dlegal_[a-f0-9]{40}$/);
assert.equal(
    deterministicUid('owner@dacvn.com.vn'),
    deterministicUid('owner@dacvn.com.vn'),
    'UID phải ổn định theo email'
);

const dryRun = parseArguments([
    'owner1@dacvn.com.vn',
    'owner2@dinco.com.vn'
]);
assert.equal(dryRun.dryRun, true);
assert.equal(dryRun.confirmed, false);
assert.deepEqual(dryRun.emails, [
    'owner1@dacvn.com.vn',
    'owner2@dinco.com.vn'
]);

const single = parseArguments([
    '--confirm',
    '--allow-single-owner',
    'owner@dacvn.com.vn'
]);
assert.equal(single.confirmed, true);
assert.equal(single.allowSingleOwner, true);
assert.throws(
    () => parseArguments(['--confirm', 'owner@dacvn.com.vn']),
    /ít nhất hai Owner/
);
assert.throws(
    () => parseArguments(['owner@dacvn.com.vn', 'owner@dacvn.com.vn']),
    /bị lặp/
);

assert.deepEqual(buildClaims({
    existingClaim: true,
    dlegalFutureFlag: 'preserved',
    dlegalRiskEditor: true
}, 'pending'), {
    existingClaim: true,
    dlegalFutureFlag: 'preserved',
    dlegalWorkspaceMember: true,
    dlegalRole: 'owner',
    dlegalStatus: 'pending'
});

const bootstrapSource = fs.readFileSync('scripts/bootstrap-spark-owners.js', 'utf8');
assert.match(bootstrapSource, /mfaRequired:\s*false/);
assert.doesNotMatch(bootstrapSource, /mfaRequired:\s*true/);

console.log('Spark Owner bootstrap validation checks passed.');
