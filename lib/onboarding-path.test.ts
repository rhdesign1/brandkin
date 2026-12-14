import assert from "node:assert/strict";
import { continueAccount, nextBrandStep, previousBrandStep, previewStepLabels, previewSteps, shouldPersistBrandKit, switchAccount } from "./onboarding-path";

assert.equal(continueAccount("signup", false), "verify");
assert.equal(continueAccount("signup", true), "verify");
assert.equal(continueAccount("verify", false), "source");
assert.equal(continueAccount("signin", false), "source");
assert.equal(continueAccount("signin", true), "library");
assert.equal(switchAccount("signup"), "signin");
assert.equal(switchAccount("signin"), "signup");
assert.equal(switchAccount("verify"), "signup");
assert.equal(previewSteps.some((step) => (step.id as string) === "signin"), false);
assert.equal(previewStepLabels.includes("Sign in" as never), false);
assert.deepEqual(previewStepLabels.slice(0, 2), ["Sign up", "Verify"]);
assert.equal(shouldPersistBrandKit(undefined), true);
assert.equal(shouldPersistBrandKit(false), true);
assert.equal(shouldPersistBrandKit(true), false);

assert.equal(nextBrandStep("source", false), "about");
assert.equal(nextBrandStep("about", false), "reading");
assert.equal(nextBrandStep("about", true), "profile");
assert.equal(nextBrandStep("reading", false), null);
assert.equal(nextBrandStep("reading", true), "profile");
assert.equal(nextBrandStep("visual", true), "assets");
assert.equal(nextBrandStep("assets", true), "competitors");
assert.equal(nextBrandStep("competitors", true), "done");
assert.equal(nextBrandStep("done", true), null);
assert.equal(previousBrandStep("profile"), "about");
assert.equal(previousBrandStep("logo"), "profile");
assert.equal(previousBrandStep("source"), null);
assert.deepEqual(previewStepLabels.slice(2, 5), ["Source", "About you", "Reading"]);

console.log("onboarding path ok");
