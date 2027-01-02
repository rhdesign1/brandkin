# Access control Robin still has to set

The app fails closed. Until the values below exist, visitors are sent to sign-in and API calls return 401. Nothing in this file is a secret. Do not commit key values.

## Clerk

Set these on the Vercel project (Production and Preview):

- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`
- `CLERK_SECRET_KEY`

Plan for each person, in Clerk public metadata:

- Field: `plan`
- Values: `trial`, `pro`, or `admin`

`trial` can open the gallery only. `pro` can filter, search, create similar, generate, and call the API. `admin` can also open Inbox, Tag, and Add. Robin's own user should be `admin`. A signed-in user with no plan is treated as `trial`, unless `ADMIN_EMAILS` or `ADMIN_USER_IDS` names them.

Bootstrap admins without a stored plan. Set either variable on the Vercel project (Production and Preview). A match is plan `admin` and overrides the trial fallback:

- `ADMIN_EMAILS`: comma-separated addresses, compared with the Clerk user's verified emails, ignoring case.
- `ADMIN_USER_IDS`: comma-separated Clerk user ids.

The signed-in admin can see their id and plan at `/account`.

If public metadata has no plan, the `entitlements` table is the fallback. One row per Clerk user id:

```sql
insert into public.entitlements (user_id, plan)
values ('user_...', 'admin')
on conflict (user_id) do update set plan = excluded.plan, updated_at = now();
```

Public metadata wins when it is set.

## Supabase

Already required for the library:

- `NEXT_PUBLIC_SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`

Applied migrations this work depends on:

- `public.entitlements`
- `public.api_keys`
- `public.api_access_log`

The service role is the only role that can read those tables. Do not add a public policy.

## API keys

A pro or admin user creates a key while signed in:

- `POST /api/v1/keys` with `{ "name": "MCP" }`
- The response includes `secret` once. Only the SHA-256 hash is stored.
- `GET /api/v1/keys` lists the prefix, never the secret.
- `DELETE /api/v1/keys?id=` revokes it.

Scripts call `GET /api/v1/library` with `Authorization: Bearer <secret>`. A key whose user id is listed in `ADMIN_USER_IDS` is treated as admin even when `entitlements` has no row.

Limits, in code:

- 60 requests per minute per key
- 2,000 requests per day per key
- Page size defaults to 24 and rejects anything above 24
- Image links expire after 180 seconds
- A key that touches more than 400 distinct ads in an hour is flagged `anomaly` on the access log
- There is no bulk export route

Trial accounts receive 403 on both the key routes and the library route.

## Web media

- Gallery cards load `/api/media/preview/<file>`: WebP or AVIF, long edge at most 960px, no stamp (the "Adkin" watermark was taken off on 2 Jan 2027: the server has no fonts and drew it as five small squares).
- The detail modal loads `/api/media/<file>`, which redirects to a signed Storage URL that lasts 180 seconds.
- Each signed-in user is limited to 120 media or preview requests per minute, and 60 library list requests per minute, on that server instance.
- Right-click and drag are disabled on creatives. That is cosmetic. The expiry and the preview size are the real limits.
- Video files are not transcoded. The card still requests the signed original for video.

## BotID and the firewall

BotID is installed. The browser challenge covers `GET /api/library`, which is how the gallery asks for the next page. The server calls `checkBotId` at the basic level, which does not turn on Deep Analysis. Local development treats the request as a person.

Image and video tags cannot send the BotID header, so `/api/media` is not checked that way. Add a firewall rule on the Vercel project instead:

1. Open the project, then Firewall, then Configure, then Add New, then Rule.
2. Name it `Limit media downloads`.
3. Condition: Request Path starts with `/api/media`.
4. Action: Log. Save, watch about ten minutes of traffic, then change the action to a rate limit of 120 requests per minute per IP with a 429 response.
5. On a Priority project, add a second rule named `Deny media scrapers`: path starts with `/api/media` AND `bot_category` is `scanner` or `automated_browser`, action Deny. Those bot conditions stay inactive on other plans.

Do not put BotID on `/api/v1`. That route is for API keys, and a script cannot solve the browser challenge. Leave Deep Analysis off unless you accept Vercel's per-check price. The code stays on `checkLevel: "basic"` until that decision changes.

The Vercel project was not linked from this environment. Apply the rule on the project that deploys `cursor/brandkin-library-23d4`.
