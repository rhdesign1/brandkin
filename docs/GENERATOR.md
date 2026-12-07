# Generation prototype

The composer at the bottom of the library is a chat. Submitting a prompt grows the bar into the thread: a clarifying question, hook chips, then status lines while four variants appear in the top of the library grid. Further messages stay in that thread. The brand kit is a separate onboarding window that renders the site in a headless browser.

## What runs today

Each chat step names its provider. Hooks say Claude or Mock copy. Variants say Higgsfield image or Mock visual, and Claude or Mock copy, separately. The critic score stays a stand-in. Extraction of the logo, computed colors, fonts, screenshots, headlines, and calls to action does not need a model key. A Claude summary of voice and audience is added only when `ANTHROPIC_API_KEY` is set. Optional `ANTHROPIC_WORKSPACE_ID` is sent as `anthropic-workspace-id` when a workspace-scoped key needs it.

The kit is stored on the account in `brand_kits` (one row per Clerk user, written with the service role) and in the browser under `brandkin.kit`. A local session without a Clerk user only keeps the browser copy. The chat lasts for the browser session. While a run is in progress the server streams construction steps for each card: an empty frame, the brand color, wireframe blocks, the headline word by word, the body and call to action, the logo, then the visual. The same status line is written in the chat. With an Anthropic key the headline words are model tokens. Without one, the finished mock headline is sent a word at a time. Higgsfield, when the key is set, is awaited on the first card and the slot shimmers until the image arrives.

The critic score is a deterministic stand-in. A Claude vision pass is not wired, because the mock path has no generated image to send. When Higgsfield returns an image, the template uses it as a background only.

Export downloads PNG and HTML for every format in `AD_FORMATS` (Meta 1:1, 4:5, 9:16 and LinkedIn 1.2:1, 1:1). The PNG is drawn on a canvas from the same colors and copy. It is not a screenshot of the HTML, and it does not embed a remote Higgsfield image.

Plans: trial cannot generate. Pro gets 8 runs a day. Admin gets 40. The count lives in the server process. A restart clears it. In local development the generate routes skip the sign-in wall so the mock flow can be tried without a session. Production still requires a signed-in pro or admin.

Generate similar, on an open library ad, closes the modal and starts four variants immediately. The model receives the ad's archetype, layout, hook type, and visual notes, plus an instruction to keep that structure and write new copy in the saved brand kit. The reference brand, its lines, and its image are not part of that prompt. The chat shows the reference with a thumbnail. "Closer to the reference" and "looser" rerun the same structure at a different distance. If there is no brand kit, onboarding opens first and the run continues after the kit is saved.

Every run is written to `generations`, each card to `generation_variants`, and later signals to `generation_events`: opened, edited (with the field diff), more like this, regenerated, exported, liked, and disliked. Thumbs sit on the card and in the editor. `generation_preferences.training_allowed` is false until an account opts in. These tables have row level security on and no policies for anonymous or signed-in clients. The service role writes them. Logo and screenshot data URLs are not copied into the kit snapshot.

## Keys Robin has to provide

This checkout does not have the keys. Production can have one without the other. The panels follow whichever key that server process can see.

- `ANTHROPIC_API_KEY` for brief understanding, hooks, copy, and the critic. Optional `ANTHROPIC_MODEL` (default `claude-sonnet-4-5`).
- `FIGMA_ACCESS_TOKEN` to read a Figma file link (color styles, text styles, and components named button or logo). A website crawl does not need it. Create a personal access token in Figma with file content read access, and set it on the server. OAuth is not wired.
- `GEMINI_API_KEY` optional, for Nano Banana image generation when Higgsfield is not set. Optional `GEMINI_IMAGE_MODEL` defaults to `gemini-2.5-flash-image`. Higgsfield is used first when its key is present.
- Higgsfield credentials, as either:
  - `HIGGSFIELD_API_KEY` as `keyId:keySecret`, or
  - `HIGGSFIELD_KEY_ID` and `HIGGSFIELD_KEY_SECRET` (their docs call these `HF_API_KEY_ID` and `HF_API_KEY_SECRET`).

Do not commit the values. Website extraction does not need a Figma token. A Figma file link is read only when `FIGMA_ACCESS_TOKEN` is set.

## Higgsfield API

Base URL `https://api.higgsfield.ai`. Auth header `Authorization: Key <key id>:<key secret>`. Legacy `hf-api-key` and `hf-secret` headers also work. Generation is asynchronous.

Image prototype endpoint: `POST /higgsfield-ai/soul/v2/standard` with `{ "prompt": "..." }`. The response is `{ status: "queued", request_id, status_url, cancel_url }`. Poll `GET /requests/{request_id}/status` until `completed`, `failed`, `nsfw`, or `canceled`. A completed image returns `images[].url`. Output files last at least seven days.

Motion uses the same lifecycle on a different model path, for example `POST /higgsfield/genjutsu/motion-transfer/v1.0`. The catalog lists about 17 image models and 67 video models (SOUL, Recraft, Seedance, Kling, Wan, and others). Successful generations are charged. Failed and NSFW requests are refunded. Pricing is per image or per second and is shown in the console for the account. This prototype does not call Higgsfield unless the key is set, and then only for the first variant so a run does not fan out into many paid images.

The client lives in `lib/generate/providers.ts` behind `generateSupportingImage`. Higgsfield is used when its key is set. Gemini is the other implementation, used only when `GEMINI_API_KEY` is set and Higgsfield is not.
