# Generation prototype

The composer at the bottom of the library is a chat. Submitting a prompt grows the bar into the thread, with status lines while four variants appear as the first row of the library grid (the grid scrolls them into view). While they build, the composer folds into a status pill with a turning star, the latest step (Card 2 · Writing headline) and a 2/4 count; a click opens the thread, and when the run ends the pill says how many ads are ready until the person reaches for it again. Library ads can also be dragged onto the composer: it opens while the drag runs, and dropping on it sets that ad as the reference, like Create similar; a video reference shows its first frame, and any reference whose file does not load shows the company's initial. Each card builds as a fluid, turning gradient with a matrix of white dots twinkling in the corner; nothing of the ad shows until it is finished, then the whole ad comes in at once. Once the session has generated ads, the left rail gains a Generated icon with their count; it opens /generated, the session's generated ads without the library. Further messages stay in that thread. The brand kit is a separate onboarding window that renders the site in a headless browser.

## What runs today

Each chat step names its provider. Hooks say Gemini, Claude, or Mock copy. Variants say Higgsfield image or Mock visual, and Gemini, Claude, or Mock copy, separately. The critic score stays a stand-in. Extraction of the logo, computed colors, fonts, screenshots, headlines, and calls to action does not need a model key. A Gemini summary of voice and audience is added when `GEMINI_API_KEY` is set. Claude writes that summary only when Gemini is unset and `ANTHROPIC_API_KEY` is present.

The kit is stored on the account in `brand_kits` (one row per Clerk user, written with the service role) and in the browser. A local session without a Clerk user only keeps the browser copy. The chat lasts for the browser session. While a run is in progress the server streams construction steps for each card: an empty frame, the brand color, wireframe blocks, the headline word by word, the body and call to action, the logo, then the visual. The same status line is written in the chat. With a Gemini key the headline words are model tokens. Without one, and without an Anthropic fallback, the finished mock headline is sent a word at a time. Higgsfield, when the key is set, is awaited on the first card and the slot shimmers until the image arrives.

The critic score is a deterministic stand-in. A vision pass is not wired, because the mock path has no generated image to send. When Higgsfield returns an image, the template uses it as a background only.

Export downloads PNG and HTML for every format in `AD_FORMATS` (Meta 1:1, 4:5, 9:16 and LinkedIn 1.2:1, 1:1). The PNG is drawn on a canvas from the same colors and copy. It is not a screenshot of the HTML, and it does not embed a remote Higgsfield image.

Plans: trial cannot generate. Pro gets 8 runs a day. Admin gets 40. The count lives in the server process. A restart clears it. In local development the generate routes skip the sign-in wall so the mock flow can be tried without a session. Production still requires a signed-in pro or admin.

The composer has two ways in. Create similar, on a library card or an open ad, puts that ad into the composer's reference slot and generates nothing yet. The person can add a note and presses Generate. All four variants follow the reference's structure (archetype, layout, hook type, visual notes), and the note is passed along. "Closer" or "looser" in the note reruns at a different distance. The model never receives the reference brand, its lines, or its image. If there is no brand kit, onboarding opens first and the run continues after the kit is saved.

Without a reference, the composer's bottom row holds three quiet dropdowns with no box around them and a dark menu: Type (archetype), Goal and format. Type and goal must both be picked before Generate works from a prompt (the triggers read Type and Goal until then); a reference ad from Create similar brings its own, and follow-ups on the last set (bolder, more like 2) need none. Format lists every Meta and LinkedIn size, plus All formats, which gives the four variants Meta 1:1, Meta 4:5, Meta 9:16 and LinkedIn 1.2:1. It starts from the platforms chosen in Settings (both on starts on All formats). Generate runs straight away; the chat no longer asks for them. In the grown composer, the Add an ad slot runs the full height on the left. `lib/generate/references.ts` then ranks the library against the brief, the goal, the type, the format's platform, and the kit's category and audience, and picks one ad per variant: one per brand, spread across archetypes when the type is open, rejected ads skipped. Each variant is written on its reference's structure, the chat shows the four references, and each card says which ad it is based on. Rankings use tags and text overlap. Embeddings will replace the text overlap once they are filled.

The composer stays dark glass with the gradient edge. It is a pill at the top of the page and grows into the box (reference slot, prompt, platform icons, Generate) only when someone clicks into it. The page behind it fades as soon as the pointer reaches it.

Every run is written to `generations`, each card to `generation_variants`, and later signals to `generation_events`: opened, edited (with the field diff), more like this, regenerated, exported, liked, and disliked. Thumbs sit on the card and in the editor. `generation_preferences.training_allowed` is false until an account opts in. These tables have row level security on and no policies for anonymous or signed-in clients. The service role writes them. Logo and screenshot data URLs are not copied into the kit snapshot.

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
- `ANTHROPIC_API_KEY` is an optional fallback for those same text calls, used only when Gemini is unset or a Gemini call returns nothing. Optional `ANTHROPIC_MODEL` (default `claude-sonnet-4-5`). Optional `ANTHROPIC_WORKSPACE_ID` is sent as `anthropic-workspace-id`.
- `FIGMA_ACCESS_TOKEN` to read a Figma file link (color styles, text styles, and components named button or logo). A website crawl does not need it. Create a personal access token in Figma with file content read access, and set it on the server. OAuth is not wired.
- `GEMINI_IMAGE_MODEL` optional, for Nano Banana image generation when Higgsfield is not set. It defaults to `gemini-2.5-flash-image` and uses the same `GEMINI_API_KEY`. It is not the copy model. Higgsfield is used first when its key is present.
- Higgsfield credentials, as either:
  - `HIGGSFIELD_API_KEY` as `keyId:keySecret`, or
  - `HIGGSFIELD_KEY_ID` and `HIGGSFIELD_KEY_SECRET` (their docs call these `HF_API_KEY_ID` and `HF_API_KEY_SECRET`).

Do not commit the values. Website extraction does not need a Figma token. A Figma file link is read only when `FIGMA_ACCESS_TOKEN` is set.

## Higgsfield API

Base URL `https://api.higgsfield.ai`. Auth header `Authorization: Key <key id>:<key secret>`. Legacy `hf-api-key` and `hf-secret` headers also work. Generation is asynchronous.

Image prototype endpoint: `POST /higgsfield-ai/soul/v2/standard` with `{ "prompt": "..." }`. The response is `{ status: "queued", request_id, status_url, cancel_url }`. Poll `GET /requests/{request_id}/status` until `completed`, `failed`, `nsfw`, or `canceled`. A completed image returns `images[].url`. Output files last at least seven days.

Motion uses the same lifecycle on a different model path, for example `POST /higgsfield/genjutsu/motion-transfer/v1.0`. The catalog lists about 17 image models and 67 video models (SOUL, Recraft, Seedance, Kling, Wan, and others). Successful generations are charged. Failed and NSFW requests are refunded. Pricing is per image or per second and is shown in the console for the account. This prototype does not call Higgsfield unless the key is set, and then only for the first variant so a run does not fan out into many paid images.

The image client lives in `lib/generate/providers.ts` behind `generateSupportingImage`. Higgsfield is used when its key is set. The Gemini image model is the other implementation, used only when `GEMINI_API_KEY` is set and Higgsfield is not. Copy is a separate call to `gemini-4-neon`.

## Visuals

Every card gets its own generated visual. All image jobs start together at the beginning of a run and stream in while the copy is written; each card waits for its own at the visual phase, within a 50 s budget so the 60 s stream function never times out. Higgsfield is tried first when its key is set (polled for up to 28 s), and Gemini image generation takes over when Higgsfield fails or is slow. The visual is a block between the body and the button, in the card and in the exported HTML, never a faint wash behind the text. Brand tracking from the site is clamped (px turned into em at the measured size, then kept between -0.03em and 0.08em), so headlines at a smaller size keep their word spaces. The reference slot reuses the exact file the library card shows when an ad is dragged in; the Based on line and the vote buttons appear on hover.
