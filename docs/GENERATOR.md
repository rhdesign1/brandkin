# Generation

Ads are made in two places: Ask Adkin (the chat on the right, `lib/ask/runs.ts`) and the composer on Home (`components/home/home-view.tsx`). Both call `POST /api/generate/stream`, which makes four ads and streams their construction steps. Finished ads live in the browser's canvas store (`lib/generate/canvas-store.ts`), in Recents and on /generated.

## What a run starts from

A run needs an ad type or one to four ads to follow. Without either the route answers 400 with `needs_type`, and both places ask for the type (`lib/generate/run-source.ts`).

- **One ad (Remix).** All four new ads keep that ad's layout and differ in what they say.
- **Two to four ads.** Each new ad follows one of them, in its layout.
- **A type.** `pickReferences` takes four of the library's best ads of that type, one per brand, with different layouts where the match stays good.
- **Uploads on Home.** `/api/generate/style` reads the style they share and how each one is built, in the library's codes; the new ads follow those layouts.
- **A change** ("bolder", "more like 2", "More like this") starts from the ads the finished ones were built on, in the same layouts, and keeps their messages. "Try a stat" is a new run of type 3.

`LAYOUT_OF_CODE` in `lib/generate/layouts.ts` maps every layout code of the library to a template. A number ad whose reference leads with a number becomes `stat`, and a quote ad becomes `quote` when the brand has a customer's real words. Radar ads are used only when the person picks them.

The server reads the reference itself; the browser sends ids only. What reaches a model is the type, the layout, the hook type, the text density and a description of the look that went through `safeDescription` (`lib/generate/leak.ts`): the advertiser's name is replaced, and every part with a number, quoted words or four words of the ad's own copy is dropped.

**All sizes** means one ad in every size: one text and one picture, drawn in Meta 1:1, 4:5, 9:16 and LinkedIn 1.2:1. The sizes are kept in `variant.formats`; the detail switches between them.

## What runs today

Extraction of the logo, computed colors, fonts, screenshots, headlines, and calls to action does not need a model key. A Gemini summary of voice and audience is added when `GEMINI_API_KEY` is set. Claude writes that summary only when Gemini is unset and `ANTHROPIC_API_KEY` is present. Without any copy model the ads use lines from the brand kit and say so.

The kit is stored on the account in `brand_kits` (one row per Clerk user, written with the service role) and in the browser. A run is made from the server's copy; the one the browser sends counts only where none is saved (`runKit` in `lib/generate/store.ts`). While a run is in progress the server streams construction steps for each card: an empty frame, the brand color, wireframe blocks, the headline word by word, the body and call to action, the logo, then the visual.

Pictures are asked for in the shape the layout gives them (`pictureRatio`), and are kept as JPEGs in the person's private files (`lib/generate/keep-picture.ts`). There is no critic yet, and no score is shown or stored.

Export downloads PNG and HTML for every format in `AD_FORMATS` (Meta 1:1, 4:5, 9:16 and LinkedIn 1.2:1, 1:1). The PNG is drawn on a canvas from the same colors and copy. It is not a screenshot of the HTML, and it does not embed a remote Higgsfield image.

Plans: trial cannot generate. Pro gets 8 runs a day. Admin gets 40. The count lives in the server process. A restart clears it. In local development the generate routes skip the sign-in wall so the mock flow can be tried without a session. Production still requires a signed-in pro or admin.

Every run is written to `generations` with the models that answered, not the ones first in line, each card to `generation_variants`, and later signals to `generation_events`: opened, edited (with the field diff), more like this, regenerated, exported, liked, and disliked. Thumbs sit on the card and in the editor. `generation_preferences.training_allowed` is false until an account opts in. These tables have row level security on and no policies for anonymous or signed-in clients. The service role writes them. Logo and screenshot data URLs are not copied into the kit snapshot.

## Onboarding

The brand onboarding learns the business as well as the look. Steps, in order: Source, About you, Reading, Business, Logo, Colors, Fonts, Buttons, Visual, Files, Competitors, Done (`brandSteps` in `lib/onboarding-path.ts`).

- **Source and About you.** The person pastes the website and the crawl starts in the background. While it runs they pick ad goals (up to three; the first picked is the main goal), platforms (LinkedIn, Meta) and whether they sell to companies, people or both. A status line shows the crawl. Reading is only a waiting room: it is skipped when the site is already read.
- **Business.** The crawl also opens a pricing, a product and a customers page, collects the alt text of logo images outside the header and footer (the "trusted by" strip), and asks the copy model for a business profile: one-line summary, products with prices as written, buyer segments with a rough share, problem, positioning, edge, claims, proof and named customers. The model is told to leave a field empty rather than guess. Every field is editable on "Here's X, as we read it". Without a model key only the customer names from logo alt text are filled.
- **Files.** Brand manual (PDF up to 60 MB), past ads, product screenshots and customer logos, plus Figma links. The browser asks `POST /api/brand/assets` for a key and a one-time signed upload URL and sends the file straight to the private `ads` bucket under `brand/<user>/`, so large files never pass through a function body. `GET /api/brand/assets/<key>` serves a file only to its owner. A manual is then read by Gemini (`POST /api/brand/assets/read`, inline up to 14 MB, through the Gemini Files API above that) into a summary, voice, dos, don'ts, colors and fonts. Uploaded files are stored but not yet used as ad visuals.
- **Competitors.** `POST /api/generate/competitors` asks the copy model for 10 to 12 direct competitors with a domain and a reason, and counts each one's ads in the library by name or domain. Suggestions start ticked; unticking marks them rejected. The person can add one by name or website. Without a model key the list is empty and the person adds their own.

Everything lands in `kit.business` (`BusinessProfile` in `lib/generate/types.ts`, always passed through `coerceBusiness`) and is saved with the kit. Copy prompts get the summary, products, buyers, problem, positioning, edge, goals, named customers and the manual's tone and don'ts (`brandFacts` in `lib/generate/run.ts`).

## Keys Robin has to provide

This checkout does not have the keys. Production can have one without the other. The panels follow whichever key that server process can see.

- `GEMINI_API_KEY` for brief understanding, hooks, copy, layout, the brand-kit summary and business profile, competitor suggestions, and reading a brand manual PDF. The model is `gemini-4-neon` (`GEMINI_MODEL` can override it). Requests send `thinkingLevel` `HIGH`. `GEMINI_THINKING_LEVEL=XHIGH` is the maximum and is opt-in, because a generate route stops at 60 seconds. Structured calls send `responseMimeType: application/json`. The key is sent as `x-goog-api-key` and is not written into the request URL.
- `ANTHROPIC_API_KEY` is an optional fallback for those same text calls, used only when Gemini is unset or a Gemini call returns nothing. Optional `ANTHROPIC_MODEL` (default `claude-sonnet-5-6`; a model set here must take `effort`). Optional `ANTHROPIC_WORKSPACE_ID` is sent as `anthropic-workspace-id`.
- `FIGMA_ACCESS_TOKEN` to read a Figma file link (color styles, text styles, and components named button or logo). A website crawl does not need it. Create a personal access token in Figma with file content read access, and set it on the server. OAuth is not wired.
- `GEMINI_IMAGE_MODEL` optional, the picture model. It defaults to `gemini-nano-banana-3` and uses the same `GEMINI_API_KEY`. `GEMINI_IMAGE_SIZE` (default `1K`) sets how fine the picture is; `2K` costs half as much again. Gemini is asked first, because it draws to the exact shape.
- Higgsfield credentials, optional. It steps in only when Gemini does not answer, and takes no shape here. Either:
  - `HIGGSFIELD_API_KEY` as `keyId:keySecret`, or
  - `HIGGSFIELD_KEY_ID` and `HIGGSFIELD_KEY_SECRET` (their docs call these `HF_API_KEY_ID` and `HF_API_KEY_SECRET`).

Do not commit the values. Website extraction does not need a Figma token. A Figma file link is read only when `FIGMA_ACCESS_TOKEN` is set.

## Higgsfield API

Base URL `https://api.higgsfield.ai`. Auth header `Authorization: Key <key id>:<key secret>`. Legacy `hf-api-key` and `hf-secret` headers also work. Generation is asynchronous.

Image prototype endpoint: `POST /higgsfield-ai/soul/v2/standard` with `{ "prompt": "..." }`. The response is `{ status: "queued", request_id, status_url, cancel_url }`. Poll `GET /requests/{request_id}/status` until `completed`, `failed`, `nsfw`, or `canceled`. A completed image returns `images[].url`. Output files last at least seven days.

Motion uses the same lifecycle on a different model path, for example `POST /higgsfield/genjutsu/motion-transfer/v1.0`. The catalog lists about 17 image models and 67 video models (SOUL, Recraft, Seedance, Kling, Wan, and others). Successful generations are charged. Failed and NSFW requests are refunded. Pricing is per image or per second and is shown in the console for the account.

The image client lives in `lib/generate/providers.ts` behind `generateSupportingImage`. Copy is a separate call (`composeText`, `composeDeltas`).

## Visuals

Every card gets its own generated visual. All image jobs start together at the beginning of a run and stream in while the copy is written; each card waits for its own at the visual phase, within a 50 s budget so the 60 s stream function never times out. Higgsfield is tried first when its key is set (polled for up to 28 s), and Gemini image generation takes over when Higgsfield fails or is slow. The visual is a block between the body and the button, in the card and in the exported HTML, never a faint wash behind the text. Brand tracking from the site is clamped (px turned into em at the measured size, then kept between -0.03em and 0.08em), so headlines at a smaller size keep their word spaces. The reference slot reuses the exact file the library card shows when an ad is dragged in; the Based on line and the vote buttons appear on hover.
