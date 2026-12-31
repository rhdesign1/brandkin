/**
 * Which brand setup the app uses. "new" is the centred setup (components/welcome), in use since 31 Dec 2026. "classic" is
 * the one before it (components/onboarding-kit.tsx), kept whole so it can come back: set this to "classic" and /onboarding
 * shows it again, and a set of ads that needs a brand opens it in place as it used to. Either way the other one stays
 * reachable by its own address: /onboarding/classic, or /onboarding/next.
 */
export const SETUP: "new" | "classic" = "new";
