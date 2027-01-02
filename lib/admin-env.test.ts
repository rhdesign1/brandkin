import assert from "node:assert/strict";
import { isEnvAdmin, isEnvPro, verifiedEmails } from "./admin-env";

const env = { ADMIN_EMAILS: " Robin@Example.com , other@example.com ", ADMIN_USER_IDS: "user_a, user_b" };

assert.equal(isEnvAdmin({ userId: "user_a" }, env), true);
assert.equal(isEnvAdmin({ userId: "user_z", emails: ["robin@example.com"] }, env), true);
assert.equal(isEnvAdmin({ userId: "user_z", emails: [" ROBIN@example.com "] }, env), true);
assert.equal(isEnvAdmin({ userId: "user_z", emails: ["stranger@example.com"] }, env), false);
assert.equal(isEnvAdmin({ userId: "user_z" }, {}), false);

assert.deepEqual(verifiedEmails({
  emailAddresses: [
    { emailAddress: "robin@example.com", verification: { status: "verified" } },
    { emailAddress: "old@example.com", verification: { status: "unverified" } },
  ],
}), ["robin@example.com"]);

const pro = { PRO_EMAILS: "Kevin@Example.com", PRO_USER_IDS: "user_p" };
assert.equal(isEnvPro({ userId: "user_z", emails: ["kevin@example.com"] }, pro), true);
assert.equal(isEnvPro({ userId: "user_p" }, pro), true);
assert.equal(isEnvPro({ userId: "user_z", emails: ["robin@example.com"] }, pro), false);
assert.equal(isEnvPro({ userId: "user_z" }, {}), false);

console.log("admin-env ok");
