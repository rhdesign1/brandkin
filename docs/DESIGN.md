# Design

Wideset is the design base: [https://wideset.co/](https://wideset.co/).

Use Wideset for components, icons, spacing, type, and tokens. The React package is `@wideset/react`. `components/ws.tsx` is the app's import point for those components, and `app/globals.css` loads the Wideset theme. Its docs say it does not ship an icon set of its own, and that icons come from Remix Icon (`@remixicon/react`), passed into Wideset components.

Filter column icons are Hugeicons. Robin approved this exception to the Remix rule for the filter column only: section headers, facet values, the search field, and the section chevrons use `@hugeicons/react` and `@hugeicons/core-free-icons` (stroke-rounded). Colour swatches stay swatches. The left rail, the top bar, and the rest of the app stay on Remix Icon.

Anything that is not from Wideset needs Robin's approval before it is used. That includes a custom icon, a custom control, a custom badge, a one-off color, or a type treatment that is not a Wideset token. Do not add it while waiting for an answer. Leave the element that is already there.

The Figma libraries (Core and Sand) are paid and are not in this repo. Do not copy from them unless Robin has licensed them.

Screens built before this rule stay as they are until a change touches them. A change should not add a new non-Wideset piece.

No Tag page. The left rail has no Tag icon, and `/tag` redirects to the library. Admins correct an ad's classification (archetype, hook, industry, format, and the rest) in the ad detail, with Wideset form controls.

No Add ad. The left rail has no Add ad icon, and `/ads/new` redirects to the library. New ads are added to the Inbox by script, not from the app.

The logo is the library. The left rail has no Library icon. The Adkin logo at the top of the rail links to `/`, and that is the way back to the library. The rail keeps the filter toggle and, for an admin, the Inbox button.

Brand kit lives in the profile, not the rail. The left rail has no Brand kit icon. The profile menu at the bottom of the rail opens it: the current kit's name, or Add a brand kit when there is none. Returning people review and edit the kit at `/account/brand-kit`. First-time onboarding stays at `/onboarding`. `/kit` and `/onboarding/done` redirect to `/account/brand-kit`.
