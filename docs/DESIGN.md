# Design

Wideset is the design base: [https://wideset.co/](https://wideset.co/).

Use Wideset for components, icons, spacing, type, and tokens. The React package is `@wideset/react`. `components/ws.tsx` is the app's import point for those components, and `app/globals.css` loads the Wideset theme. Its docs say it does not ship an icon set of its own, and that icons come from Remix Icon (`@remixicon/react`), passed into Wideset components.

Anything that is not from Wideset needs Robin's approval before it is used. That includes a custom icon, a custom control, a custom badge, a one-off color, or a type treatment that is not a Wideset token. Do not add it while waiting for an answer. Leave the element that is already there.

The Figma libraries (Core and Sand) are paid and are not in this repo. Do not copy from them unless Robin has licensed them.

Screens built before this rule stay as they are until a change touches them. A change should not add a new non-Wideset piece.
