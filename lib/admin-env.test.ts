import assert from "node:assert/strict";
import { isEnvAdmin, verifiedEmails } from "./admin-env";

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

console.log("admin-env ok");
