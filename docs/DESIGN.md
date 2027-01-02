# Design

Wideset is the design base: [https://wideset.co/](https://wideset.co/).

Use Wideset for components, spacing, type, and tokens. The React package is `@wideset/react`. `components/ws.tsx` is the app's import point for those components, and `app/globals.css` loads the Wideset theme. Wideset does not ship an icon set of its own.

Hugeicons is the icon set for the whole app. Robin decided this on 2026-12-10. Use `@hugeicons/react` and `@hugeicons/core-free-icons` (stroke-rounded) through `HugeiconsIcon`. Where a Wideset component takes an `icon` prop, wrap the Hugeicon in a small component. The Adkin logo mark stays as it is. Colour swatches stay swatches.

Anything that is not from Wideset needs Robin's approval before it is used. That includes a custom icon, a custom control, a custom badge, a one-off color, or a type treatment that is not a Wideset token. Do not add it while waiting for an answer. Leave the element that is already there.

The Figma libraries (Core and Sand) are paid and are not in this repo. Do not copy from them unless Robin has licensed them.

Screens built before this rule stay as they are until a change touches them. A change should not add a new non-Wideset piece.

No Tag page. The left rail has no Tag icon, and `/tag` redirects to the library. Admins correct an ad's classification (archetype, hook, industry, format, and the rest) in the ad detail, with Wideset form controls.

No Add ad. The left rail has no Add ad icon, and `/ads/new` redirects to the library. New ads are added to the Inbox by script, not from the app.

The logo is the library. The left rail has no Library icon. The Adkin logo at the top of the rail links to `/`, and that is the way back to the library. The filter toggle uses the Hugeicons funnel in both states. The open column is shown by the button's selected background. The admin Inbox button, with its count, sits at the bottom of the rail directly above the profile. There is no divider above the profile.

Saved ads. A bookmark button under the filter toggle opens `/saved`. The button is active on that page. Every signed-in person, including trial, can save an ad from the card (bookmark on hover, top right) and from the ad detail. The choice is stored for that account. The saved page uses the library grid. Filters apply to the saved set when the plan has filters.

Empty states sit in the center of the content area. They use one component: an illustration, a short heading, one line of help, and a Wideset button when there is a next step. The saved and library illustration is three neutral cards, fanned, with no badge.

Brand kit lives in the profile, not the rail. The left rail has no Brand kit icon. The profile menu at the bottom of the rail opens it: the current kit's name, or Add a brand kit when there is none. Returning people review and edit the kit at `/account/brand-kit`. First-time onboarding stays at `/onboarding`. `/kit` and `/onboarding/done` redirect to `/account/brand-kit`.
