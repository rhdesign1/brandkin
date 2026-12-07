# Generation prototype

The composer at the bottom of the library is the generator. There is no separate page.

## What runs today

Without API keys the whole flow still works. Each panel names the provider that step actually uses. Hooks say Claude or Mock copy. Variants say Higgsfield image or Mock visual, and Claude or Mock copy, separately. The brand kit step is a page read, so it carries no model label. A missing color or logo on that page is marked Mock fill. The critic score stays a stand-in. The website step still fetches a public page and reads the title, description, theme color, icon, and Open Graph image.

The kit is stored on the account in `brand_kits` (one row per Clerk user, written with the service role) and also in the browser under `brandkin.kit` so the composer can reopen it. A local session without a Clerk user only keeps the browser copy.

The critic score is a deterministic stand-in. A Claude vision pass is not wired, because the mock path has no generated image to send. When Higgsfield returns an image, the template uses it as a background only.

Export downloads PNG and HTML for every format in `AD_FORMATS` (Meta 1:1, 4:5, 9:16 and LinkedIn 1.2:1, 1:1). The PNG is drawn on a canvas from the same colors and copy. It is not a screenshot of the HTML, and it does not embed a remote Higgsfield image.

Plans: trial cannot generate. Pro gets 8 runs a day. Admin gets 40. The count lives in the server process. A restart clears it. In local development the generate routes skip the sign-in wall so the mock flow can be tried without a session. Production still requires a signed-in pro or admin.

## Keys Robin has to provide

This checkout does not have the keys. Production can have one without the other. The panels follow whichever key that server process can see.

- `ANTHROPIC_API_KEY` for brief understanding, hooks, copy, and the critic. Optional `ANTHROPIC_MODEL` (default `claude-sonnet-4-5`).
- Higgsfield does not use a single token. Create a key in the Higgsfield console (https://docs.higgsfield.ai/docs/quickstart). Then set either:
  - `HIGGSFIELD_API_KEY` as `keyId:keySecret`, or
  - `HIGGSFIELD_KEY_ID` and `HIGGSFIELD_KEY_SECRET` (their docs call these `HF_API_KEY_ID` and `HF_API_KEY_SECRET`).

Do not commit the values. A Figma brand file is stored as a link only. Reading the file needs a Figma token, which is not part of this prototype.

## Higgsfield API

Base URL `https://api.higgsfield.ai`. Auth header `Authorization: Key <key id>:<key secret>`. Legacy `hf-api-key` and `hf-secret` headers also work. Generation is asynchronous.

Image prototype endpoint: `POST /higgsfield-ai/soul/v2/standard` with `{ "prompt": "..." }`. The response is `{ status: "queued", request_id, status_url, cancel_url }`. Poll `GET /requests/{request_id}/status` until `completed`, `failed`, `nsfw`, or `canceled`. A completed image returns `images[].url`. Output files last at least seven days.

Motion uses the same lifecycle on a different model path, for example `POST /higgsfield/genjutsu/motion-transfer/v1.0`. The catalog lists about 17 image models and 67 video models (SOUL, Recraft, Seedance, Kling, Wan, and others). Successful generations are charged. Failed and NSFW requests are refunded. Pricing is per image or per second and is shown in the console for the account. This prototype does not call Higgsfield unless the key is set, and then only for the first variant so a run does not fan out into many paid images.

The client lives in `lib/generate/providers.ts` behind `higgsfieldImage`. Swap that function to change vendors.
