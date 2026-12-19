# Adkin

Curated library of B2B ads (Meta and LinkedIn) for Robin Holešínský. This prototype is the library: faceted search, a detail view, fast tagging, and an add-ad flow. The generator that composes ads in a client’s brand system comes later. The library is the reference set it will draw from.

UI copy is English. shadcn/ui is a temporary component layer. Colour, type, and radius live in `app/globals.css`. Screens import controls from `components/primitives.ts`, not from `components/ui`, so a custom design system can replace the wrappers without a sweep through every page.

## What runs with no credentials

```bash
npm install
npm run dev
```

Open http://localhost:3000. The seed in `data/library.json` is 1,177 records: 1,128 from the adsboard index plus 49 richer LinkedIn ads. Facet tags are empty except the fields that were already in `ads.json` (archetype, hook, company, and so on). Platform and format are derived from the filename and the adsboard link. Without a Supabase service role key the grid shows designed placeholders instead of the creatives.

## Stack

- Next.js App Router, TypeScript, React
- Tailwind CSS and shadcn/ui (temporary)
- Clerk for sign-in, wired in `middleware.ts`
- Supabase Postgres with pgvector, and private Storage bucket `ads`
- Local JSON seed when `DATABASE_URL` is unset

## Environment

Copy `.env.example` to `.env.local`.

| Variable | Required for |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` | Gating the whole app. Both empty means preview mode. |
| `NEXT_PUBLIC_SUPABASE_URL` | Already `https://awbrkxezkgqwgmkuzdbo.supabase.co` |
| `SUPABASE_SERVICE_ROLE_KEY` | Signed URLs for the 1,128 files already in bucket `ads`, and uploads |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Reserved. The server does not send it to the browser. |
| `DATABASE_URL` | Reading and writing the library in Postgres instead of `data/library.json` |

The service role stays on the server. Media responses redirect to a short-lived signed URL (`/api/media/[filename]`, object key = filename).

## Database

`supabase/migrations/20261204160000_library.sql` is the fixed v0.3 schema.

Changes from the draft:

- `source_origin = 'adsboard_export'` is allowed. The column is informational.
- `training_allowed` is a plain boolean, default false, with no extra lock.
- Facet validation no longer calls `to_jsonb(row)`, which fails on `vector` columns.
- `platform_ad_id`, `storage_key`, `media_available`, and English archetype names.
- `search_ads()` covers the sidebar (any / all / none, untagged, collapse, max per brand, substring search).
- `facet_counts()` and `facet_untagged()` back the disjunctive counts.
- Row level security is on and there is no anon policy. The app uses the database owner or the service role, both of which bypass RLS.
- The storage block inserts bucket `ads` only when the storage schema exists, with `on conflict (id) do nothing`. The live project already has this private bucket.

Apply it on a fresh database:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/migrations/20261204160000_library.sql
```

Check the contract (needs local Postgres 15+ with pgvector):

```bash
npm run db:verify
```

Then load the catalogue. Re-running is safe: identity fields refresh, and empty facet values do not wipe tags you already saved.

```bash
python3 scripts/import.py --dry-run
python3 scripts/import.py --database "$DATABASE_URL"
# optional, if the files are on disk as well as in Storage:
python3 scripts/import.py --database "$DATABASE_URL" --media ./creatives
```

`--dry-run` prints counts and writes nothing. `--media` uploads each filename into bucket `ads` when `SUPABASE_SERVICE_ROLE_KEY` is set, or copies it to `data/media` otherwise.

## Filters

The URL is the filter state.

- Across facets: AND. Inside a facet: OR, unless the mode is All or None.
- Archetype and hook match the primary or the secondary value. A primary match sorts first.
- Counts for a facet ignore that facet’s own selection.
- Each facet has an Untagged row.
- Search matches the hook, brand, intro, industry, and notes. It never adds ads from outside the filters.
- “More like this” (structure, visual, text) only reorders the filtered set.
- Brief mode returns six references chosen to differ in archetype, background, and brand.
- Collapse variants and max two per brand are display limits.

Examples: `/?plat=LinkedIn&fmt=video`, `/?arch=11`, `/?q=figma`, `/?brief=1&arch=10`.

## Tagging and adding

There is no Tag page and no Add ad form. `/tag` and `/ads/new` redirect to the library. Admins correct classification in the open ad. New ads are added to the Inbox by script. Edits go to Postgres when `DATABASE_URL` is set, otherwise to the Supabase `ads` table through the REST API with `SUPABASE_SERVICE_ROLE_KEY`. Only with neither are they written to `data/added.json` and `data/overrides.json` (gitignored), which does not work on Vercel’s read-only disk.

## Deploy on Vercel

1. Import the Git repository. Framework preset: Next.js.
2. Set the environment variables above. Use the Supabase connection string for `DATABASE_URL` if the library should persist.
3. Apply the migration in the Supabase SQL editor (the bucket insert will no-op).
4. Run `python3 scripts/import.py --database "$DATABASE_URL"` once from a machine that can reach the database.
5. Deploy. Clerk keys turn preview mode off and protect every route except sign-in and sign-up.

## Still needs real credentials

- **Clerk keys**, or the app stays in preview mode and anyone with the URL can open it.
- **`SUPABASE_SERVICE_ROLE_KEY`**, or the 1,128 uploaded creatives cannot be signed and the grid keeps the placeholders. The project URL is known; the key is not in this repo.
- **`DATABASE_URL`** is optional. Without it, classification edits are saved through the Supabase REST API with the service role.
- **`NEXT_PUBLIC_SUPABASE_ANON_KEY`** is unused. Add it later if a browser client should talk to Supabase directly. Do not use it for the private bucket.

Embeddings (`embedding`, `embedding_image`) are empty. `search_ads()` will re-rank with them once they are filled. The app’s “more like this” uses archetype, layout, tags, and text overlap until then.
