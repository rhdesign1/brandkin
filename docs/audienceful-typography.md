# Audienceful app typography: mini design system

Source: `https://app.audienceful.com/`, build `5020d0279c31` (HTML last modified 2026-11-25), inspected 2026-12-25.

Every value below comes from the app's own CSS, JS bundle, font file, or from computed styles produced by loading that CSS in Chrome. Nothing is estimated. Where a value is the browser result of a declared value (for example `-.025rem` computing to `-0.4px`), both are shown.

---

## 1. What was inspected

| Source | URL | What it gave |
| --- | --- | --- |
| App HTML shell | `https://app.audienceful.com/` | Vite/React SPA shell, one stylesheet, one JS entry |
| App stylesheet | `/assets/index-dkRivXqC.css` (846 KB) | `@font-face`, tokens, Bootstrap 5.3.8 layer, app layer, Tailwind v4 utilities with `tw:` prefix |
| App JS bundle | `/assets/index-8pQwc8Qf.js` (8.7 MB) | Component class lists (shadcn-style components), styled-components rules, inline styles |
| Lazy chunks | `EmbedAgentPage-*.css/js`, `NotFoundPage-*.css/js` | A few extra type rules (404 page uses weight 650) |
| Font file | `/assets/InterVariable-DiVDrmQJ.woff2` (352 KB) | Inter Variable 4.001, axes and OpenType features |
| Rendered pages | `/unsubscribe`, `/preferences`, `/embed/agent` | Computed styles on the few pages that render without login |

Login note: `/`, `/login` and `/register` redirect to `auth.audienceful.com`, which is a hosted WorkOS AuthKit page. That page is not Audienceful's own UI and is not used as a source here. The full app CSS and JS are public, so the logged-in UI's typography rules are all readable from the bundles. Source maps return 404.

The app has two styling generations side by side:

1. **Legacy layer** (`@layer app`): Bootstrap 5.3.8 plus Audienceful overrides. Headings are bold (700), buttons are 600.
2. **Newer layer** (Tailwind utilities prefixed `tw:`, shadcn-style components marked with `data-slot`): headings are semibold (600) or medium (500), buttons and nav are 500.

Cascade layer order declared in the CSS: `shadcn-reset, app-important, bootstrap, app, theme, base, components, utilities`.

---

## 2. Font setup

### 2.1 @font-face (exact)

```css
@font-face {
  font-family: Inter;
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url(/assets/InterVariable-DiVDrmQJ.woff2) format("woff2");
}
```

- This is the only `@font-face` in the app stylesheet. There is no italic face, so italic text is synthetically slanted by the browser.
- The font is self-hosted. There is no Google Fonts link for the UI. (The JS bundle does contain a Google Fonts loader, but it belongs to the newsletter/website font picker, not the app UI.)
- The HTML does not preload the font.

### 2.2 Font file facts (read from the woff2)

| Item | Value |
| --- | --- |
| Name | Inter Variable, version 4.001 (git-9221beed3) |
| `wght` axis | 100 to 900, default 400 |
| `opsz` axis | 14 to 32, default 14 |
| Named instances | Thin 100, ExtraLight 200, Light 300, Regular 400, Medium 500, SemiBold 600, Bold 700, ExtraBold 800, Black 900 |
| GSUB features present | aalt, calt, case, ccmp, cv01 to cv14, dlig, dnom, frac, locl, numr, ordn, pnum, salt, sinf, ss01 to ss08, subs, sups, tnum, zero |

### 2.3 Font stack (exact)

```css
:root {
  --font-family-ui: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";
}
```

- Bootstrap's `--bs-font-sans-serif` is set to `var(--font-family-ui)`.
- `html, body` set `font-family: var(--font-family-ui)`.
- Monospace: `--bs-font-monospace: SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`.
- Tailwind `tw:font-mono`: `ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace`.
- Tailwind `tw:font-sans` is the system stack without Inter. It is used once. Do not use it for UI text.
- Editor code blocks use `JetBrainsMono, monospace`, but no `@font-face` for JetBrainsMono exists in the stylesheet.

### 2.4 Rendering settings (exact)

```css
html, body {
  font-family: var(--font-family-ui);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: var(--bs-gray-800);
}
.Editor {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

Computed on the live public pages: `font-optical-sizing: auto`, `text-rendering: auto`, `font-kerning: auto`, `-webkit-font-smoothing: antialiased`.

Not set anywhere in the app CSS or JS:

- `font-variation-settings` (never used)
- `font-optical-sizing` (left at browser default `auto`, so the `opsz` axis follows font size automatically)
- `text-rendering`
- `font-feature-settings` on the body

### 2.5 OpenType features

The app UI does **not** turn on `cv01`, `cv11`, `ss01`, `tnum` or any other feature globally. `font-feature-settings` appears once in the app CSS, only on the editor toolbar button:

```css
.tiptap-button {
  font-size: .875rem;
  font-weight: 500;
  font-feature-settings: "salt" on, "cv01" on;
  line-height: 1.15;
}
```

The ProseMirror library default (inside the JS bundle) disables ligatures in the editor: `font-variant-ligatures: none; font-feature-settings: "liga" 0;`.

Tabular numbers are done with `font-variant-numeric: tabular-nums` (Tailwind `tw:tabular-nums`, 87 uses in the JS bundle), not with `tnum` in `font-feature-settings`.

Conclusion: the crisp look comes from Inter Variable itself, antialiased smoothing, medium weights, small sizes and a restrained gray hierarchy, not from custom character variants.

---

## 3. Weights

### 3.1 Weights actually used

| Weight | Where |
| --- | --- |
| 400 | Body default (`--bs-body-font-weight: 400`), inputs, captions, list-page sidebar items (`tw:font-normal`), table cells |
| 500 | Most common weight in the CSS (40 declarations) and JS (405 uses of `tw:font-medium`). Labels, newer buttons, nav, list row titles, table heads, card titles, dialog titles, module headings, stat numbers |
| 600 | Legacy buttons, legacy tabs, h4, card titles, newer page titles and section headings (`tw:font-semibold`, 136 uses), tags |
| 650 | Intermediate variable weight. Only in the AI chat markdown (`strong`, headings), `.ai-chat__compact-see-more`, `.ai-chat__starter-hint kbd`, and the 404 page (`.not-found-page__mark`, `.not-found-page__eyebrow`) |
| 700 | Legacy h1, h2, h3, `.page-title`, `.modal-title`, `.captiontitle`, Bootstrap `strong` (`bolder`), a few `tw:font-bold` (21 uses) |
| 800 | `.f-800`, one `tw:font-extrabold` (a settings row label), styled-component theme `h1` (2.5rem) |
| 900 | `.f-900` utility only |

Not used: 450, 550, or any other intermediate weight besides 650.

### 3.2 Pattern

- Legacy screens: titles 700, controls 600, labels 500, body 400.
- Newer screens: titles 600, almost everything interactive or emphasized 500, body 400. Bold 700 is rare.
- 500 is the workhorse. Hierarchy is made mostly by color and size, not by heavy weights.

---

## 4. Base text

| Property | Declared | Computed |
| --- | --- | --- |
| Body font size | `--bs-body-font-size: 1rem` | 16px |
| Body line height | `--bs-body-line-height: 1.5` | 24px |
| Body weight | 400 | 400 |
| Body color (light) | `--bs-body-color: #383838` (= `--bs-gray-800`) | rgb(56, 56, 56) |
| Body background (light) | `#ffffff` | |
| Body color (dark) | `#d0d0d0` | rgb(204, 204, 204) |
| Body background (dark) | `#1c1c1d` | rgb(28, 28, 29) |
| Root font size | browser default | 16px |

Dark mode is opt-in only (`data-bs-theme="darkmode"`), never from `prefers-color-scheme`.

---

## 5. Type scale

### 5.1 Legacy headings (`@layer app`)

| Element | font-size | line-height | weight | letter-spacing | color |
| --- | --- | --- | --- | --- | --- |
| `h1, .h1` | 2rem (32px) | 1.2 from Bootstrap (computed 38.4px) | 700 | `-.025rem` (computed -0.4px) | `--bs-gray-900` |
| `h2, .h2` | 24px | 33px | 700 | normal | `--bs-gray-900` |
| `h3, .h3` | 19px | 30px | 700 | normal | `--bs-gray-900` |
| `h4, .h4` | 18px | 28px | 600 | normal | `--bs-gray-900` |
| `h5, .h5` | 1.25rem (20px, Bootstrap) | 1.2 (computed 24px) | 500 (Bootstrap) | normal | `--bs-gray-900` |
| `h6, .h6` | 1.1rem (computed 17.6px) | 1.2 (computed 21.12px) | 500 (Bootstrap) | normal | `--bs-gray-900` |
| `.page-title` | 24px | inherits from element (30px on `h3`) | 700 | normal | `--bs-gray-900` |
| `.modal-title` | 20px | 20px | 700 | `-.02rem` (computed -0.32px) | inherited |
| `.hub-title` | 15px | inherited | 700 | normal | `--bs-gray-900` |
| `.HomeHeading` | 18px | inherited | 700 | normal | inherited |
| `.marketing-headline` | 46px | 48px | not set | `-.1px` | not set |

### 5.2 Newer headings (Tailwind classes in the JS bundle)

| Role | Classes | Computed size / line-height | Weight | Tracking |
| --- | --- | --- | --- | --- |
| Page title (`h1`) | `tw:text-xl tw:font-semibold tw:text-foreground` | 20px / 28px | 600 | inherits `h1` rule: -0.4px |
| Page title (`h1`) | `tw:text-xl tw:leading-7 tw:font-semibold tw:tracking-normal` | 20px / 28px | 600 | normal |
| Page title (`h1`) | `tw:text-[22px] tw:font-semibold tw:tracking-normal` | 22px / 26.4px | 600 | normal |
| Page title (`h1`) | `tw:text-2xl tw:font-semibold tw:tracking-normal` | 24px / 32px | 600 | normal |
| Upgrade / plan dialog title (`h2`) | `tw:text-2xl/tight tw:font-semibold tw:tracking-tight` | 24px / 30px | 600 | `-.025em` (computed -0.6px) |
| Big stat | `tw:text-3xl tw:leading-9 tw:font-semibold tw:tracking-tight` | 30px / 36px | 600 | -0.75px |
| Section heading (`h2`) | `tw:text-base tw:font-semibold` | 16px / 24px | 600 | normal |
| Small section heading (`h2`, `h3`) | `tw:text-sm tw:font-semibold` or `tw:text-sm tw:font-bold` | 14px / 20px | 600 or 700 | normal |
| Module heading | `tw:text-sm tw:font-medium` | 14px / 20px | 500 | normal |
| AI agent hero (`h1`) | `tw:text-[26px] tw:font-medium`, `max-sm:text-[22px]` | 26px | 500 | normal |
| Limit dialog title (`h1`) | `tw:text-[2rem] tw:leading-tight tw:font-bold tw:tracking-[-2px]` | 32px | 700 | -2px (one-off) |

Important cascade detail: an `h1` keeps the legacy `letter-spacing: -.025rem` unless it also has a `tw:tracking-*` class. Many newer `h1` elements add `tw:tracking-normal` to cancel it.

### 5.3 Tailwind size tokens (exact)

| Utility | font-size | default line-height |
| --- | --- | --- |
| `tw:text-xs` | .75rem (12px) | calc(1 / .75) = 16px |
| `tw:text-sm` | .875rem (14px) | calc(1.25 / .875) = 20px |
| `tw:text-base` | 1rem (16px) | 1.5 = 24px |
| `tw:text-lg` | 1.125rem (18px) | calc(1.75 / 1.125) = 28px |
| `tw:text-xl` | 1.25rem (20px) | calc(1.75 / 1.25) = 28px |
| `tw:text-2xl` | 1.5rem (24px) | calc(2 / 1.5) = 32px |
| `tw:text-3xl` | 1.875rem (30px) | 1.2 = 36px |
| `tw:text-4xl` | 2.25rem (36px) | calc(2.5 / 2.25) = 40px |
| `tw:text-6xl` | 3.75rem (60px) | 1 |

`tw:text-4xl`, `tw:text-6xl`, `tw:text-[56px]` and `tw:text-[62px]` are used only for emoji in empty/error states, not for text.

Arbitrary sizes used in the JS bundle: 9px, 10px, 10.5px, 11px, 11.5px, 12px, 12.5px, 13px, 13.5px, 14px, 14.5px, 15px, 17px, 19px, 20px, 22px, 26px, 28px. Arbitrary sizes do not set line-height, so they inherit (usually 1.5 from body). `tw:text-[13px]` is very common (346 uses), mostly for secondary text.

Leading utilities: `leading-none` 1, `leading-tight` 1.25, `leading-snug` 1.375, `leading-normal` 1.5, `leading-relaxed` 1.625, `leading-5` 20px, `leading-6` 24px, `leading-7` 28px, `leading-9` 36px.

### 5.4 Legacy size utilities

`f-11` 11px, `f-12` 12px, `f-125` 12.5px, `f-13` 13px, `f-14` 14px, `f-15` 15px, `f-16` 16px, `f-18` 18px/26px. Weight utilities: `f-400`, `f-500`, `f-600`, `f-700`, `f-800`, `f-900`.

---

## 6. Letter spacing (tracking)

Audienceful barely tracks body text. Tracking is used in three ways only: slight negative on large legacy titles, slight positive on small captions, and wider positive on uppercase labels.

| Value | Where |
| --- | --- |
| `-.025rem` (-0.4px) | legacy `h1, .h1`; inherited by newer `h1` without a tracking class |
| `-.02rem` (-0.32px) | `.modal-title` |
| `-.1px` | `.marketing-headline` |
| `-0.018em` | styled `h1` (24px / 700 / line-height 1.2) |
| `-0.01em` | styled title (20px / 600) |
| `-.025em` (`tw:tracking-tight`) | 24px upgrade titles, 22px stat numbers, 30px stat |
| `-.05rem` (-0.8px) | 28px stat number, with `tabular-nums` |
| `-2px` | one limit dialog `h1` at 2rem / 700 |
| `.1px` | `.description` (20px), `.Editor .editor2-description` (18px) |
| `.01em` | `.caption` (12px), `.caption2` (14px), `.Editor .bookmark-url` (12px), `.theme-zone-badge` (11px) |
| `.2px` | hex value in color picker field (12px) |
| `.3px` | `.EditorPanelTabs__beta` (8px, uppercase) |
| `.5px` | `.captiontitle` (11px, uppercase, 700) |
| `.025em` (`tw:tracking-wide`) | uppercase eyebrow `tw:text-xs tw:font-medium tw:uppercase tw:tracking-wide` (computed 0.3px) |
| `.05em` (`tw:tracking-wider`) | uppercase dropdown label "More actions" |
| `2px` | monospace pairing code, 22px / 600 |
| `0.02em` | inline style on editor "filled from event data" badges (10px / 600) |
| `0.04em` | styled uppercase section label (11px / 600) |
| `0.06em` | styled uppercase label (12px / 500) |

Uppercase labels in the legacy CSS: `.captiontitle` is 11px, 700, uppercase, `letter-spacing: .5px`, color `--bs-gray-500`.

---

## 7. Text colors and hierarchy

### 7.1 Tokens

| Token | Light | Dark (`darkmode`) | Role |
| --- | --- | --- | --- |
| `--bs-gray-900` / `--foreground` | `#222222` | `#fafafa` | Headings, newer primary text, list row titles, table heads |
| `--bs-gray-800` / `--bs-body-color` | `#383838` | `#cccccc` / body `#d0d0d0` | Default body text |
| `--bs-gray-700` | `#666666` | `#afafaf` | Labels, legacy sidebar, inactive nav text, secondary copy |
| `--bs-gray-600` / `--muted-foreground` | `#929292` | `#797979` | Muted text, captions, descriptions, placeholders in newer inputs |
| `--bs-gray-500` | `#a6a6a6` | `#636363` | Faint text, uppercase caption titles, hints, timestamps |
| `--bs-secondary-color` | `rgba(56, 56, 56, .75)` | `#afafaf` | `.text-muted`, `.form-text` |
| `--bs-tertiary-color` | `rgba(56, 56, 56, .5)` | not redefined in darkmode block | Tertiary |
| `--bs-link-color` | `#0b56ff` | `#60adff` | Links |
| `--bs-primary` | `#2370ed` | `#6e8ff3` | Active tabs, primary accents |
| `--bs-danger` / `--destructive` | `#ff2d55` | `#ff2d55` | Errors |
| `--bs-success` / `--success` | `#09ae4e` | `#09ae4e` | Positive deltas |

The gray scale is neutral (no blue tint): light `#f6f6f6`, `#efefef`, `#e3e3e3`, `#dddddf`, `#a6a6a6`, `#929292`, `#666666`, `#383838`, `#222222` for 100 to 900.

### 7.2 Placeholders

- Legacy `.form-control::placeholder`: `color: var(--bs-gray-900); opacity: .5`.
- Newer input `placeholder:text-muted-foreground`: `#929292`, opacity 1.
- AI chat inputs: `color: var(--bs-gray-500)`, opacity 1.

### 7.3 Disabled

Disabled state is mostly opacity, not a separate text color: `.btn:disabled { opacity: .3 }` (dark `opacity: .2`), `.btn-primary:disabled { opacity: .5 }`, `.disabled { opacity: .5 }`, newer buttons and inputs `disabled:opacity-50`.

### 7.4 Hierarchy pattern

- Primary content and titles: `#222222`.
- Body copy: `#383838`.
- Labels and secondary: `#666666`.
- Muted descriptions and metadata: `#929292`.
- Faint hints: `#a6a6a6`.
- Color is never pure black for text in the light theme.

---

## 8. Component typography map

Computed values are from loading the app CSS in Chrome at 1440px width, light theme.

### 8.1 Navigation and sidebar

| Component | Size | Weight | Line height | Color |
| --- | --- | --- | --- | --- |
| App nav rail label (`app-nav-row` span) | 14px (`tw:text-sm`) | 500 | 20px | inactive `--bs-gray-700` (#666666), active `--foreground` (#222222) |
| List page sidebar item | 14px | 400 (`tw:font-normal`) | label span `leading-[18px]` | `--foreground`, active background `--bs-gray-100` |
| Legacy `.f-sidebar` | 14px | 500 | 21px | `--bs-gray-700` |
| Sidebar count (`tot`) | 12px (`tw:text-xs`) | 500 | 16px | `--bs-gray-500`, `tabular-nums` |
| Breadcrumb | 14px | inherited | | `--bs-gray-700` |

### 8.2 Tabs

| Component | Size | Weight | Color |
| --- | --- | --- | --- |
| Legacy `.nav-tabs .nav-link` | 14px | 600 | `--bs-gray-600`, active `--bs-primary` |
| Newer `tabs-trigger` | 14px | 500 | `text-foreground/60`, hover `text-foreground` |
| Pill tabs | small button size: 0.8rem (12.8px) | 500 | active `--foreground`, inactive `--muted-foreground` |
| `.paneltab` | 14px | 500 | `--bs-gray-500` |
| `EditorPanelTabs__tab` | 13px | 500 | `--bs-gray-600` |

### 8.3 Buttons

| Component | Size | Weight | Line height |
| --- | --- | --- | --- |
| Legacy `.btn` | 14px | 600 | 1.25rem (20px) |
| Legacy `.btn-sm` | 14px | 600 computed (the rule also writes 700, but `.btn:not(.btn-link)` wins on specificity) | 1.5rem (24px) |
| Legacy `.btn-link` | 14px | 600 | 20px |
| Legacy `.btn-invis`, `.toggleswitch .btn` | | 500 | |
| Newer button, default and lg | 14px (`tw:text-sm`) | 500 | 20px |
| Newer button, sm | 0.8rem (12.8px) | 500 | computed 18.2857px |
| Newer button, xs | 12px (`tw:text-xs`) | 500 | 16px |
| Editor toolbar `.tiptap-button` | .875rem (14px) | 500 | 1.15, features `"salt" on, "cv01" on` |

### 8.4 Titles in cards, dialogs, popovers

| Component | Size | Weight | Line height | Color |
| --- | --- | --- | --- | --- |
| Newer dialog title | 16px (`tw:text-base`) | 500 | 1 (`leading-none`) | inherited body #383838 |
| Newer dialog description | 14px | 400 | 20px | `--muted-foreground` |
| Newer card title | 16px | 500 | `leading-snug` 1.375 (22px) | inherited |
| Newer card description | 14px | 400 | 20px | `--muted-foreground` |
| Legacy `.modal-title` | 20px | 700 | 20px | inherited, tracking -0.32px |
| Legacy `.card-title` | 20px (h5) | 600 | 24px | #222222 |
| Legacy `.card-body` | .9rem (14.4px) | 400 | 1.2rem | |
| Popover title | 14px | 500 | `leading-5` (20px) | |
| Toast title | 14px | 600 | | |
| Toast description | 14px | 400 | | `--muted-foreground` |
| Alert title | inherited | 500 | | |
| Module heading + caption | 14px / 500, caption 13px | | | caption `--muted-foreground` |

### 8.5 Lists and tables

| Component | Size | Weight | Line height | Color |
| --- | --- | --- | --- | --- |
| List row title | 14px | 500 | 20px | `--foreground` |
| List row subtitle | 12px | 400 | 16px | `--muted-foreground` |
| List row meta / metric | 12px | 400 | 16px | `--muted-foreground`, `tabular-nums` |
| Newer table | 14px | 400 | 20px | |
| Newer table head | 14px | 500 | 20px | `--foreground` |
| Newer table cell | 14px | 400 | 20px | inherited |
| Legacy Bootstrap `th` | 16px | 700 (Bootstrap `bolder`) | 24px | |
| Dropdown item (legacy) | 14px | 500 | 21px | `--bs-gray-800` |
| Dropdown item (newer) | 14px | 400 | 20px | |
| Dropdown label (newer) | 12px | 500 | 16px | `--muted-foreground` |
| Select item (legacy `.SelectItem`) | 14px | 500 | 18px | `--bs-gray-800` |
| Select label (`.SelectLabel`) | 11px | 500 | 1 | `--bs-gray-600` |

### 8.6 Forms

| Component | Size | Weight | Line height | Color |
| --- | --- | --- | --- | --- |
| `label` | 14px | 500 | 21px | `--bs-gray-700` |
| `.form-label` | 13px (a later rule overrides an earlier 14px) | 500 | 19.5px | `--bs-gray-700` |
| `.form-control`, `.form-select` | 14px | 400 | 21px | `--bs-gray-900` / `--bs-gray-800` |
| Newer input / textarea | 16px (`tw:text-base`), 14px from `md` up (`md:text-sm`) | 400 | 20px at 14px | placeholder `--muted-foreground` |
| Newer label | 14px | 500 | 20px | `--foreground` |
| `.formdesc` (help) | 14px | | 19px | `--bs-gray-700` |
| `.invalid-feedback` | 13px | 400 | 19.5px | `--bs-danger` #ff2d55 |
| Newer error text | 13px (`tw:text-[13px] tw:text-destructive`) | 400 | 19.5px | #ff2d55 |
| Mobile inputs (< 768px) | 16px | | | prevents iOS zoom |

### 8.7 Badges, tags, pills

| Component | Size | Weight | Notes |
| --- | --- | --- | --- |
| Legacy `.tag` | 10px | 600 | padding 3px 6px, radius 4px |
| Bootstrap `.badge` | .75em | 700 | line-height 1 |
| Delta chip | 12px | 500 | `tabular-nums`, success or destructive tint |
| Pills | 11px or 12px | 500 or 600 | often `tabular-nums` |
| `.EditorPanelTabs__beta` | 8px | 700 | uppercase, `letter-spacing: .3px` |

### 8.8 Captions and descriptions (legacy)

| Class | Size | Weight | Line height | Tracking | Color |
| --- | --- | --- | --- | --- | --- |
| `.caption` | 12px | 400 | 1.4 (16.8px) | `.01em` | `--bs-gray-700` |
| `.caption2` | 14px | 400 | 21px | `.01em` | `--bs-gray-600` |
| `.text-caption` | 14px | 500 | 21px | normal | `--bs-gray-600` |
| `.description` | 20px | 400 | 28px | `.1px` | `--bs-gray-600` |
| `.subtitle` | 16px | 400 | 24px | normal | `--bs-gray-600` |
| `.subtitle2` | 16px | 400 | 24px | normal | `--bs-gray-700` |
| `.captiontitle` | 11px | 700 | 16.5px | `.5px`, uppercase | `--bs-gray-500` |
| Tooltip | 13px | 400 | 19px | | |
| Newer tooltip | 12px | 400 | 16px | | |

### 8.9 Stats and numbers

| Component | Size | Weight | Line height | Tracking | Numbers |
| --- | --- | --- | --- | --- | --- |
| Stat bar value | 22px, 20px under `sm` | 500 | 1 | `tracking-tight` (-0.55px) | `tabular-nums` |
| Stat value (label under) | 28px | 500 | `leading-tight` 1.25 (35px) | `-.05rem` (-0.8px) | `tabular-nums` |
| Big stat | 30px | 600 | 36px | `tracking-tight` (-0.75px) | |
| Delta chip | 12px | 500 | | | `tabular-nums` |

### 8.10 Editor and AI chat

| Component | Size | Weight | Line height | Notes |
| --- | --- | --- | --- | --- |
| `.Editor .ProseMirror` | 16px inherited | 400 | 24px | UI font, color `--bs-gray-800` |
| Editor description | 18px | 400 | 28px | `letter-spacing: .1px`, `--bs-gray-500` |
| Editor blockquote | 16px | | | |
| Editor inline code | 15px | 500 | | `#f03636` |
| Editor code block | 12px | | 20px | `JetBrainsMono, monospace` |
| AI hero title | 26px (22px under 639.98px) | 500 | | `--bs-gray-900` |
| AI user bubble | 14px | 400 | 1.45 | `--bs-gray-900` |
| AI assistant text | 14px | 400 | 1.6 | `--bs-body-color` |
| AI assistant `strong` and headings | | 650 | | |
| AI hints, timestamps | 12px to 13px | | | `--bs-gray-500` |

### 8.11 Not app UI (do not copy into the UI system)

- Newsletter/website content defaults in the JS bundle use `font: "sans"` (system sans), for example body 16px/24px/400, h1 32px/38px/700/`-0.6px`, h2 24px/30px/700/`-0.2px`, caption 13px/19px/400/`.15px`. These are user content styles.
- Device preview mockups use SF Pro stacks to imitate phones.
- The hosted sign-in page on `auth.audienceful.com` is WorkOS AuthKit.

---

## 9. Ready-to-use CSS

This reproduces the verified Audienceful values. Token names are descriptive; the values are Audienceful's.

```css
@font-face {
  font-family: Inter;
  font-style: normal;
  font-weight: 100 900;
  font-display: swap;
  src: url("/fonts/InterVariable.woff2") format("woff2");
}

:root {
  --font-family-ui: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif, "Apple Color Emoji", "Segoe UI Emoji", "Segoe UI Symbol", "Noto Color Emoji";

  /* light text hierarchy */
  --text-heading: #222222;   /* gray-900, foreground */
  --text-body: #383838;      /* gray-800, body color */
  --text-label: #666666;     /* gray-700 */
  --text-muted: #929292;     /* gray-600, muted-foreground */
  --text-faint: #a6a6a6;     /* gray-500 */
  --text-link: #0b56ff;
  --text-danger: #ff2d55;
  --surface: #ffffff;

  --weight-regular: 400;
  --weight-medium: 500;
  --weight-semibold: 600;
  --weight-strong: 650;
  --weight-bold: 700;
}

[data-theme="dark"] {
  --text-heading: #fafafa;
  --text-body: #cccccc;
  --text-label: #afafaf;
  --text-muted: #797979;
  --text-faint: #636363;
  --text-link: #60adff;
  --surface: #1c1c1d;
}

html, body {
  font-family: var(--font-family-ui);
  font-size: 16px;
  font-weight: 400;
  line-height: 1.5;
  color: var(--text-body);
  background: var(--surface);
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

/* Titles, newer style (preferred) */
.t-page-title { font-size: 20px; line-height: 28px; font-weight: 600; letter-spacing: normal; color: var(--text-heading); }
.t-page-title-lg { font-size: 24px; line-height: 32px; font-weight: 600; letter-spacing: normal; color: var(--text-heading); }
.t-dialog-title { font-size: 16px; line-height: 1; font-weight: 500; }
.t-card-title { font-size: 16px; line-height: 1.375; font-weight: 500; }
.t-section-title { font-size: 16px; line-height: 24px; font-weight: 600; letter-spacing: normal; color: var(--text-heading); }
.t-module-title { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--text-heading); }

/* Titles, legacy bold style */
.t-legacy-h1 { font-size: 2rem; line-height: 1.2; font-weight: 700; letter-spacing: -.025rem; color: var(--text-heading); }
.t-legacy-h2 { font-size: 24px; line-height: 33px; font-weight: 700; color: var(--text-heading); }
.t-legacy-h3 { font-size: 19px; line-height: 30px; font-weight: 700; color: var(--text-heading); }
.t-legacy-modal-title { font-size: 20px; line-height: 20px; font-weight: 700; letter-spacing: -.02rem; }

/* Body and secondary */
.t-body { font-size: 14px; line-height: 20px; font-weight: 400; color: var(--text-body); }
.t-secondary { font-size: 13px; font-weight: 400; color: var(--text-muted); }
.t-meta { font-size: 12px; line-height: 16px; font-weight: 400; color: var(--text-muted); }
.t-caption { font-size: 12px; line-height: 1.4; font-weight: 400; letter-spacing: .01em; color: var(--text-label); }
.t-eyebrow { font-size: 11px; font-weight: 700; letter-spacing: .5px; text-transform: uppercase; color: var(--text-faint); }

/* Controls */
.t-label { font-size: 14px; font-weight: 500; color: var(--text-heading); }
.t-label-legacy { font-size: 13px; font-weight: 500; color: var(--text-label); }
.t-input { font-size: 14px; line-height: 20px; font-weight: 400; }
.t-input::placeholder { color: var(--text-muted); opacity: 1; }
.t-button { font-size: 14px; line-height: 20px; font-weight: 500; }
.t-button-sm { font-size: 0.8rem; font-weight: 500; }
.t-button-xs { font-size: 12px; line-height: 16px; font-weight: 500; }
.t-nav { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--text-label); }
.t-nav[aria-current="page"] { color: var(--text-heading); }
.t-tab { font-size: 14px; line-height: 20px; font-weight: 500; }

/* Lists and tables */
.t-row-title { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--text-heading); }
.t-row-subtitle { font-size: 12px; line-height: 16px; font-weight: 400; color: var(--text-muted); }
.t-table-head { font-size: 14px; line-height: 20px; font-weight: 500; color: var(--text-heading); }
.t-table-cell { font-size: 14px; line-height: 20px; font-weight: 400; }

/* Numbers */
.t-stat { font-size: 22px; line-height: 1; font-weight: 500; letter-spacing: -.025em; font-variant-numeric: tabular-nums; }
.t-stat-lg { font-size: 28px; line-height: 1.25; font-weight: 500; letter-spacing: -.05rem; font-variant-numeric: tabular-nums; }
.t-num { font-variant-numeric: tabular-nums; }
```

Tailwind v4 equivalent:

```css
@theme {
  --font-sans: "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif;
}
```

---

## 10. Rules for Claude

Do:

1. Load Inter Variable once with `font-weight: 100 900` and `font-display: swap`, and set the UI stack to `"Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, ...`.
2. Set `-webkit-font-smoothing: antialiased` and `-moz-osx-font-smoothing: grayscale` on `html, body`.
3. Use 14px as the default UI size for controls, rows, tables, nav and buttons, with 20px line height in the newer components.
4. Use weight 500 for labels, buttons, nav, row titles, table heads, card and dialog titles. Use 600 for page titles and section headings. Keep 400 for body and descriptions.
5. Build hierarchy with the gray ramp: headings #222222, body #383838, labels #666666, muted #929292, faint #a6a6a6.
6. Keep letter-spacing normal for most text. Use slight negative tracking only on large numbers and large titles (`-.025em`, `-.025rem`), and slight positive tracking on small captions (`.01em`) and uppercase labels (`.5px`, `.025em`).
7. Use `font-variant-numeric: tabular-nums` for stats, counts, metrics and deltas.
8. Keep dialog titles small and medium: 16px / 500 / line-height 1. Keep card titles 16px / 500.
9. Use 16px inputs on mobile and 14px from the `md` breakpoint up.
10. Show disabled controls with opacity (around .5, legacy buttons .3), not with a new gray.

Don't:

1. Don't add `font-feature-settings` globally. Audienceful does not enable `cv01`, `cv11`, `ss01` or `tnum` on body text. The only feature setting is on editor toolbar buttons.
2. Don't set `font-variation-settings` or `font-optical-sizing`. Audienceful leaves both at defaults.
3. Don't use 450 or 550. They do not appear. The only intermediate weight is 650, and only in AI chat markdown and the 404 page.
4. Don't make page titles 700 in new screens. The newer Audienceful screens use 600, and many titles are only 20px to 22px.
5. Don't use pure black (#000000) for text in light mode.
6. Don't apply wide tracking to normal text. Wide tracking appears only on uppercase labels and a monospace code.
7. Don't mix the newsletter content defaults (system sans, 32px h1) into the app UI.
8. Don't copy the hosted sign-in page styles. That page is WorkOS AuthKit, not Audienceful's UI.
9. Don't use `tw:font-sans` for UI text. It is the system stack without Inter.

---

## 11. Why it feels crisp (observed, tied to the values above)

- One variable font for the whole UI, rendered antialiased.
- Small base sizes: 13px and 14px dominate, titles are often only 20px to 24px.
- Medium weights (500) do most of the emphasis, so text looks even rather than heavy.
- Neutral gray steps separate roles without extra sizes or colors.
- Tight line heights on controls (20px on 14px) keep dense lists compact, while reading text (AI assistant) uses 1.6.
- Numbers in stats are tabular and slightly tightened, so columns of figures line up.
