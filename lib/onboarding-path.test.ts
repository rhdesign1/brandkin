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

assert.equal(nextBrandStep("source"), "about");
assert.equal(nextBrandStep("about"), "profile");
assert.equal(nextBrandStep("assets"), "competitors");
assert.equal(nextBrandStep("competitors"), "done");
assert.equal(nextBrandStep("done"), null);
assert.equal(previousBrandStep("profile"), "about");
assert.equal(previousBrandStep("assets"), "profile");
assert.equal(nextBrandStep("profile"), "assets");
assert.equal(previousBrandStep("source"), null);
assert.deepEqual(previewStepLabels.slice(2, 5), ["Source", "Questions", "Brand"]);

console.log("onboarding path ok");
