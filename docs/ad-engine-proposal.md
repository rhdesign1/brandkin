# Adkin Ad Generation Engine: technical specification

For Claude, who is building Adkin (formerly Brandkin), Robin Holešínský's B2B ad generator.

Date: 24 December 2026.
Code reviewed: `rhdesign1/brandkin`, branch `cursor/brandkin-library-23d4`, commit `77692ee` (12:14 UTC). The diagnosis was made at `d0ec1e0`; the only change since is `components/ad-modal.tsx`, so the generation pipeline is the same.
Database reviewed (read only): Supabase project `awbrkxezkgqwgmkuzdbo`.

Section 2 is **verified facts**. Sections 3 onwards are **recommendations**. Check the current code before editing, since the branch moves quickly.

---

## 0. How to use this document

Start with **Phase 0** (section 11). It is self-contained: no new tables, no new models. Ship it as one batch, then stop and show Robin a before/after on the same brief and the same reference ad. Start Phase 1 after that.

Rules that stay in force:
- Work on `cursor/brandkin-library-23d4`. Do not merge to `main` unless Robin asks.
- Keys stay server side.
- A generated ad never reuses a reference's brand, wording, numbers or imagery.
- Ads with HDR effects stay out of the library.

## 1. Executive summary

Weak output comes mostly from the pipeline, not from the models.
- The layout of a reference ad is silently discarded.
- No model ever sees a reference ad.
- The one saved brand kit is nearly empty.
- There is no real quality check.

Robin's requirements:
1. Build on the roughly 1,100 curated ads.
2. Always take colours, fonts, logo and facts from `/brand`.
3. Every ad is grounded in other ads: the user picks at least a Type or specific reference ads.
4. Check competitors' ads from Radar.

The target: structured "Ad DNA" extracted once from the library, a deterministic renderer for everything that must be exact, image models only for pictures, and a real QA loop.

## 2. Current pipeline (verified)

### 2.1 Flow

Entry points: Ask Adkin (`lib/ask/runs.ts`, `lib/ask/prompt.ts`, `app/api/ask/route.ts`, `components/ask/run-setup.tsx`) and the `/home` composer (`components/home/home-view.tsx`). Both call `POST /api/generate/stream` (`app/api/generate/stream/route.ts`, `maxDuration = 60`, 4 variants).

| Step | File | Model | Input to output |
|---|---|---|---|
| Competitor references (first, up to 3) | `lib/generate/competitor-refs.ts`, `lib/radar/winners.ts`, `lib/radar/structure.ts` | text chain | headline and intro text, no image, to guessed structure codes |
| Library references (the rest) | `lib/generate/references.ts` | none | score on archetype, goal, platform, word overlap, plus `random() * 1.5` |
| Layout | `lib/generate/layouts.ts` | none | archetype and layout string to one of 6 templates |
| Headline | `lib/generate/run.ts` (`headlineStream`) | `gpt-6.3-astra`, then `gemini-4-neon`, then `claude-sonnet-4-5` (code defaults) | one line |
| Body and CTA | `lib/generate/run.ts` | same chain | JSON |
| Photo brief | `lib/generate/picture.ts` | same chain | headline to scene, up to 45 words |
| Image | `lib/generate/providers.ts` | Higgsfield `soul/v2/standard`, then `gemini-2.5-flash-image` | text prompt only |
| Render | `components/ad-face.tsx` | none | React; PNG built in the browser (`lib/generate/ad-image.tsx`) |
| "Critic" | `lib/generate/run.ts` | none | `0.92 - hash(headline) % 28 / 100` |

Production env overrides for model names were not checked.

Keep: text set in HTML rather than painted by an image model, the run logging tables, and the rule in `lib/radar/structure.ts` that competitor wording must not reach the generator.

### 2.2 Bugs and gaps

1. **`layoutFor()` never matches the database.** `lib/generate/layouts.ts` uses regexes such as `full[- ]bleed` and `\bsplit\b`. `ads.layout` holds codes such as `full_bleed_photo` and `split_text_visual`. None of the 18 codes in `facet_values` (facet `layout`) matches any regex. Every reference falls back to one layout per archetype.
2. **`planLayouts()` forces 4 different layouts, even on a single-ad remix.** A logged run on 24 Dec remixed a `full_bleed_photo` ad and produced stat, photo, type and split, all saying "196%".
3. **No model sees a reference image.** The reference reaches the prompt as a few words (`referenceBrief`, `structureBrief`).
4. **The best ads are the least described.** The 243 `ad-scout` rows (the ones with `quality_score`) have no `visual_description`, `ocr_text`, `background_style` or `typography_style`. In 564 of 1,128 `adsboard export` rows, `visual_description` equals `visual_elements`. `ads.embedding` and `ads.embedding_image` are empty on all 1,371 rows. `palette_hex` is empty everywhere.
5. **Type is optional** ("Any type" is the default in `run-setup.tsx`). Runs with a hook or follow-up send no `request` at all.
6. **Radar overrides the user.** On free-brief runs, up to 3 of 4 references are competitor "winners", whatever Type or goal was chosen.
7. **Wording leaks into prompts.** `structureBrief` passes `visualElements`. A logged prompt contains "'75% FEWER DROWSY ACCIDENTS', Samsara wordmark". `referenceBrief` falls back to `visualElements` too, and the Ask candidate `structure` string in `lib/ask/prompt.ts` includes it.
8. **The kit comes from the browser.** The stream route uses `body.kit`, not the `brand_kits` row.
9. **The saved kit (Cue) is nearly empty:** no headlines, claims, CTAs, audience, category, visual notes, products, buyers, problem or positioning. It has two proof lines and two quotes, so every number is "196%".
10. **Exact fonts are not guaranteed.** Self-hosted fonts get `cssUrl: null` (`fontSource` in `lib/generate/kit-shape.ts`) and fall back to Google or system fonts. There is no font upload.
11. **Uploaded assets are unused.** Product screenshots and customer logos are stored but never placed in an ad.
12. **Images get no aspect ratio.** Higgsfield receives only `{ prompt }` and returned 1536x1152, later cropped to 1:1, 4:5 or 9:16. Recent outputs included a plain stone, a plain cube and a photo with gibberish lettering and Apple logos. Those predate the current headline-to-scene prompt, whose one later image was better.
13. **"All sizes" makes 4 different ads,** one per size (`formats[index % formats.length]` in `streamBuild`), not one ad in 4 sizes.
14. **The critic score is fake** (a hash of the headline).
15. **No learning signal:** `generation_events` had 21 rows, all `opened`.
16. **Minor:** the log records the copy model as `gemini-4-neon` when OpenAI wrote the copy (`generationModel` in `lib/generate/log.ts` uses the reading backend). HTML export uses a second template (`lib/generate/templates.ts`, `archetypeHtml`) that differs from `AdFace`. The daily quota is held in process memory (`lib/generate/quota.ts`).

### 2.3 Data

- `ads`: 1,371 rows (1,128 `adsboard export`, 243 `ad-scout`), 103 rejected.
- **Static, non-video, not rejected: 1,080.** This is the indexing set.
- 1,058 LinkedIn and 313 Meta rows overall. 13 archetypes.
- `training_allowed` is false on every row.
- `radar_ads`: 80 rows (Cuedesk 40, Intercom 40), none with a stored `structure`. Cuedesk rows have no run days or dates.

## 3. Target architecture

```
ads (1,080) --batch vision--> ad_blueprints (Ad DNA) --> layout families (15-25)
                                        |
user: Type or 1-4 refs --> server retrieval --> planner + copy --> renderer --> QA --> user
                                        ^              ^              ^
                                     Radar        brand kit +     image model
                                   (advisory)     proof library   (pictures only)
```

Do not fine-tune model weights. It would not give exact fonts or logos, it is hard to inspect, and it sits badly with `training_allowed = false`. Structured extraction plus retrieval is inspectable and improves as the library grows.

## 4. Ad DNA

### 4.1 Table

New migration in `supabase/migrations/`, following the access rules used by the Radar tables.

```sql
create extension if not exists vector;

create table if not exists public.ad_blueprints (
  ad_id            text not null references public.ads(id) on delete cascade,
  schema_version   int  not null default 1,
  status           text not null default 'extracted'
                   check (status in ('extracted','verified','rejected','failed')),
  model            text not null,
  blueprint        jsonb,
  archetype_no     smallint,
  layout_code      text,
  render_family    text,                 -- assigned after clustering
  aspect           text,
  requires         text[] not null default '{}',
  craft_score      smallint check (craft_score between 1 and 10),
  reusability      smallint check (reusability between 1 and 10),
  defects          text[] not null default '{}',
  layout_embedding  vector(1536),
  concept_embedding vector(1536),
  embedding_model  text,
  error            text,
  reviewed_by      text,
  reviewed_at      timestamptz,
  extracted_at     timestamptz not null default now(),
  primary key (ad_id, schema_version)
);

create index if not exists ad_blueprints_pick
  on public.ad_blueprints (archetype_no, status, craft_score desc);
create index if not exists ad_blueprints_layout_vec
  on public.ad_blueprints using hnsw (layout_embedding vector_cosine_ops);
create index if not exists ad_blueprints_concept_vec
  on public.ad_blueprints using hnsw (concept_embedding vector_cosine_ops);

alter table public.ad_blueprints enable row level security;
revoke all on table public.ad_blueprints from anon, authenticated;
```

Use new columns. `ads.embedding_image` is `vector(512)` and was designed for the open_clip prototype; do not mix embedding models in one column. Ask `gemini-embedding-2` for 1536 dimensions and verify that the API returns that size.

### 4.2 Blueprint JSON

```json
{
  "canvas": { "aspect": "4:5", "background": { "type": "solid|gradient|photo|pattern", "colorRole": "bg" } },
  "zones": [
    {
      "id": "z1",
      "role": "eyebrow|headline|subhead|body|cta|logo|stat|stat_label|source|quote|attribution|ui_shot|photo|illustration|customer_logos|partner_logo|badge|list|comparison_column|chat_bubble|device|decoration",
      "box": { "x": 0.08, "y": 0.10, "w": 0.84, "h": 0.28 },
      "z": 2,
      "align": "left|center|right",
      "anchor": "top|middle|bottom",
      "colorRole": "bg|fg|accent|onAccent|muted",
      "type": { "sizeRatio": 0.085, "weight": "regular|medium|bold|black", "case": "as_typed|upper", "maxLines": 3, "tracking": "tight|normal|wide" }
    }
  ],
  "hierarchy": ["z1", "z3", "z2"],
  "whitespaceRatio": 0.42,
  "density": "minimal|medium|dense",
  "copy": {
    "hookType": "stat_number",
    "formula": "[NUMBER] [outcome verb] for [persona]",
    "slots": [ { "name": "NUMBER", "kind": "proof_number", "words": 1 }, { "name": "persona", "kind": "audience", "words": 2 } ],
    "headlineWords": [5, 9],
    "tone": "plain|urgent|playful|authoritative"
  },
  "visual": {
    "kind": "none|photo|illustration|ui|data_viz|device",
    "brief": "generic subject, crop, light, composition",
    "uiTreatment": { "zoom": 1.6, "frame": "none|card|browser|phone", "shadow": "none|soft|strong" }
  },
  "requires": ["proof_number","proof_source","quote","product_screenshot","customer_logos","partner_logo","person_photo"],
  "craftScore": 8,
  "reusability": 7,
  "defects": ["hdr","cluttered","illegible","low_contrast","cropped_text"]
}
```

Rules:
- Coordinates are fractions of the canvas, 0 to 1. `sizeRatio` is cap-line font size divided by canvas height.
- No source hex values, only colour roles.
- No brand names, product names, wording or numbers from the source ad, in any field. Enforce this in code after extraction, the way `cleanDescription` in `lib/radar/structure.ts` does.

### 4.3 Batch extraction

`scripts/extract-blueprints.ts`:
1. Select ads with `review_status <> 'rejected'` and `format <> 'video'` (1,080). Skip those already extracted for this `schema_version`, so reruns are safe.
2. Load the image from storage and apply the stored crop insets.
3. Call Claude Sonnet through the Batch API with the image, the taxonomy codes from `facet_values` and the JSON schema. Do not pass the company name.
4. Validate: schema, boxes inside the canvas, codes from the allowed lists, leak check against `hook`, `ocr_text` and `company`. Retry once, then store `status = 'failed'` with the error.
5. Compute the embeddings: one from a canonical text of the layout, one from hook type, formula, industry, persona and goal tags.
6. Support `--limit`, `--ids` and `--dry-run`, and print token cost. **Run 30 ads first and review them before the full batch.**

### 4.4 Spot check by Robin (about 100 ads)

An admin-only page: the original ad beside the blueprint drawn as labelled boxes, plus scores and `requires`. Buttons: correct, wrong (with a note), reject as reference. Sample across all 13 archetypes, weighted to `ad-scout`. Run a second pass with Claude Opus on the same 100 and show where the two disagree. Do not build families until at least 90 of 100 are accepted.

## 5. Renderer

| Option | Verdict |
|---|---|
| Image model draws the whole ad | Rich, but fonts, logo and UI are not exact and nothing is editable. Experiments only |
| Satori or SVG | Fast, limited CSS |
| HTML/CSS with Playwright | Exact and editable; `playwright-core` and `@sparticuz/chromium` are already dependencies |
| **Hybrid (chosen)** | Code sets text, logo, UI and layout. Image models make only photos, illustrations and backgrounds |

- **One React component** for preview and server PNG export. Replace the browser `foreignObject` export and `archetypeHtml`.
- **15 to 25 parametric layout families,** derived from blueprint clusters and ideally designed by Robin in Figma. Parameters: alignment, proportions, scale, decoration, background type. Do not let a model write free HTML for each ad.
- **Text fitting:** measure in the DOM, balance lines, step the size down to a minimum, then ask for shorter copy. Never clamp with an ellipsis.
- **Per-format reflow** for 1:1, 4:5, 9:16 and 1.2:1. Do not just scale.
- **9:16 safe zones** as config. Starting values: 14% top, 20% bottom, 6% sides. Check them against current platform guidance.
- Server renders wait for `document.fonts.ready` and fail if a brand font did not load.
- The server route needs its own time budget; rendering must not sit inside the 60 s stream.

### 5.1 Rendering mode per Type

| # | Type | Mode | Needs |
|---|---|---|---|
| 1 | Outcome scene | Hybrid: photo with coded message or result card | outcome line |
| 2 | Before / after | Code | two states |
| 3 | Number with a source | Code | verified number and source |
| 4 | Customer quote | Code; uploaded headshot optional, never a generated face | real quote with name and company |
| 5 | Large UI detail | Code with a real screenshot; never generated UI | product screenshot |
| 6 | Comparison | Code | checked facts; named competitors only if the user chooses |
| 7 | Problem and its cost | Hybrid: photo or illustration with coded overlay | problem; verified cost if a number is used |
| 8 | Operator view | Code with an uploaded real person; no invented speaker | person photo and real words |
| 9 | Feature checklist | Code | 3 to 6 capabilities |
| 10 | Announcement | Code; generated cover art optional | what, when, where |
| 11 | Typographic manifesto | Code | one strong line |
| 12 | Native post | Code | author and text from the user |
| 13 | Partnership / brand proof | Code; uploaded logos and badges only | real logos |

## 6. Brand kit and proof library

- **Load the kit server side** from `brand_kits` by user. Ignore `body.kit`.
- **Fonts:** upload WOFF2 or OTF per role and weight (new `BrandAssetKind` `font`), served only to the owner and embedded in server renders. If a font is missing, say so; do not substitute silently. Licensing stays the user's responsibility.
- **Logos:** light and dark variants, uploadable, checked against both grounds. The current kit has no dark variant.
- **Screenshots:** tag each with a feature name and a focus rectangle, so layouts can crop to one readable detail. Product screens and the rest of the brand's pictures live in the Visuals library below.
- **Proof library:**

```sql
create table if not exists public.brand_proofs (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null,
  kind        text not null check (kind in ('number','quote','customer','award','claim')),
  text        text not null,
  value       text,
  person      text,
  role        text,
  company     text,
  source_url  text,
  source_note text,
  verified    boolean not null default false,
  created_at  timestamptz not null default now()
);
alter table public.brand_proofs enable row level security;
revoke all on table public.brand_proofs from anon, authenticated;
```

Scraped proof arrives with `verified = false` and the user confirms it. Copy returns the proof IDs it used. A deterministic check extracts every number from the finished ad and rejects the ad if a number is not in a referenced, verified proof.

### Brand Visuals library (`/brand` -> Visuals tab)

A brand's reusable pictures sit on `/brand` under a Visuals tab (Products & Visuals is an acceptable label). Product screens, product photos and other brand imagery live here, ready for generation.

- **UI and workflow:** website onboarding and a later rescan fill the tab automatically. The user can also upload PNG, JPG, WebP or SVG at any time, to add extra product screens, product photos or brand graphics. Files go to the private `ads` bucket under `brand/<user>/`, served only to the owner, the same path as today's brand files.
- **Approval:** website-extracted visuals arrive as suggested (`verified = false`, `status = 'suggested'`). The tab shows the top 8 to 12 pre-selected candidates. One click approves or removes a candidate; the user can also change its category or caption. This matches the proof-library pattern: ads use only approved visuals. Manual uploads default to approved (`verified = true`).

**Two-stage website visual extraction**

Junk from a marketing site (icons, tracking pixels, stock fluff) must never reach the tab. Filter first, then classify.

*Stage 1: deterministic pre-filter, before any AI call.*
- Crawl the homepage plus key product and feature pages, capped at 5 to 8 pages.
- Collect candidate images from `<img>`, `<picture>`, OG and hero visuals, and optionally Playwright captures of rendered UI mockups.
- Reject assets under 400 px on the short edge (customer logos collected separately may be smaller), extreme aspect ratios over 4:1, favicons, small icons, avatars, tracking pixels, blog thumbnails, low-res or blurry files, and duplicate hashes.
- Deduplicate and cap the set sent to vision at the top 25 to 30 by size and prominence.

*Stage 2: vision classifier and tagger.*
- Run a cheap vision pass (Gemini Flash or Claude Haiku) over the remaining candidates.
- Classify each as `product_ui`, `product_photo`, `hero_photo`, `customer_logo`, `person_photo`, `illustration` or `junk`.
- Drop `junk`: generic stock fluff, decorative blobs and gradients, badges, unreadable collages, watermarked or low-craft images.
- For kept assets extract `title` (short description), `feature_tag`, `surface_tone` (`light` | `dark` | `transparent`), `has_baked_text` (boolean), `focus_rect` (normalized crop box around the readable detail) and `quality_score` (1 to 10).
- Surface only assets with `quality_score >= 6`.

**Data model**

A dedicated table is the clean store. Extending `brand_assets` is acceptable if that JSON stays the file of record; either way, access rules match `brand_proofs`.

```sql
create table if not exists public.brand_visuals (
  id             uuid primary key default gen_random_uuid(),
  user_id        text not null,
  source         text not null check (source in ('website_scrape','upload')),
  source_url     text,
  storage_path   text not null,
  kind           text not null check (kind in (
                   'product_ui','product_photo','hero_photo',
                   'customer_logo','person_photo','illustration')),
  title          text,
  feature_tag    text,
  surface_tone   text check (surface_tone in ('light','dark','transparent')),
  has_baked_text boolean not null default false,
  focus_rect     jsonb,
  width          int,
  height         int,
  quality_score  smallint check (quality_score between 1 and 10),
  verified       boolean not null default false,
  created_at     timestamptz not null default now()
);
alter table public.brand_visuals enable row level security;
revoke all on table public.brand_visuals from anon, authenticated;
```

`junk` is dropped and never stored. `focus_rect` uses the same 0 to 1 shares as screenshot `focus` on `BrandAsset`.

**How the generation engine uses Brand Visuals**

- The planner receives approved visuals metadata alongside `brand_proofs`. It matches blueprints whose `requires[]` includes `product_screenshot`, `product_photo`, `photo`, `person_photo`, `illustration` or `customer_logos` by `kind`, `feature_tag` relevance to the brief, and `surface_tone` contrast with the layout ground.
- Hard rule: when an approved `product_ui` or `product_photo` asset exists, an image model never invents product UI and never substitutes generic floating icons. The renderer places the real asset, cropped to `focus_rect`, inside the hybrid HTML/CSS layout.
- The user can pin one or more visuals from `/brand` Visuals in the generation brief, or leave the planner to pick.
- The readiness gate links straight to `/brand` Visuals when the chosen Type or blueprint needs a product visual the brand does not have.

- **Readiness gate:** before a run, compare the Type's needs (table 5.1 and `requires[]`) with the kit and say what is missing, with a link to fix it. A missing product visual links to `/brand` Visuals. Hide layouts the brand cannot fill.

## 7. Reference-driven flow

The server rejects a run that has neither a Type nor 1 to 4 reference ads.

**Type path**
1. Filter blueprints: archetype, not rejected, craft score at least 7, `requires` covered by the brand.
2. Rank: craft score, curated bonus, format and platform fit, similarity of concept embedding to the brand (industry, persona, goal), user feedback later.
3. Diversify so results are not near duplicates or one advertiser.
4. Show about 8 thumbnails, 4 preselected; the user can swap them.
5. One concept per chosen reference.

**Explicit reference path**
- The reference layout family is binding.
- With one reference, the 4 variants change angle, copy and picture, not layout.
- **Close:** same zones and proportions. **Inspired:** same family and hierarchy, free parameters.

**Both**
- A concept is generated once, then rendered in every requested size.
- Follow-ups ("more like 2", "bolder") inherit the parent concept's references and layout.
- Show "Based on" with the reference on each result.
- Radar never replaces the user's choice.
- Store concept, references, proof IDs and render parameters in `generation_variants.output`.

## 8. Competition Radar

- Read competitor **images** with vision into the same blueprint shape (today only text is read).
- Per Type, show what watched competitors use: hook types, layout families, colours, longest running ads.
- A toggle: **Follow the category** (lean to common patterns) or **Counter-angle** (avoid the most common hook, layout and dominant colour).
- **Saturation warning** only with at least 20 matching ads from at least 2 competitors, when one hook type or layout has 40% or more. These are starting thresholds.
- **Similarity guard:** reject a headline that shares any 4-word run with a competitor headline, or whose embedding similarity is above about 0.85 (tune this).
- **Anti-leak:** competitor images, wording, names and numbers never reach the generator. Only codes and checked generic descriptions do.
- LinkedIn gives no performance data for other companies' ads. Present run length and reach as signals, not proof.

## 9. Model routing

| Job | Model |
|---|---|
| Batch blueprint extraction | Claude Sonnet (Batch API) |
| Creative director: angles, slot filling, copy shortlist choice | Claude Opus |
| Visual critic | Claude (vision), never the model that wrote the copy |
| Copy: 10 to 15 headline candidates, body, CTA | OpenAI `gpt-6.3-astra` |
| Optional A/B for pictures | OpenAI `gpt-image-2.6` |
| Embeddings | `gemini-embedding-2` |
| Pictures | Gemini Nano Banana 3 (drafts), Nano Banana Pro `gemini-3-pro-image` (finals), **always with an explicit aspect ratio** |
| Brand manual reading | Gemini (as today) |
| Website visual classification | Gemini Flash or Claude Haiku (cheap vision) |

Verify exact API model IDs before wiring them, and keep them in env variables. Retire Higgsfield for stills unless a blind A/B test favours it. Picture prompts keep `NO_TEXT_RULE` and pass the zone that must stay calm for text.

## 10. QA loop

1. **Code checks first:** no overflow or clipped text; contrast at least 4.5:1 for body and 3:1 for large text; at 1080 px width, body at least 28 px and source lines at least 22 px; logo present and loaded; brand fonts loaded; 9:16 safe zones respected; every number traced to a verified proof; no competitor or reference company names.
2. **Vision critic** on the rendered PNG beside the reference. Score 1 to 5 on hierarchy, legibility, brand fit, fidelity to the reference structure, clarity of the message, and artefacts in pictures. Return concrete fixes.
3. **At most one automatic revision.**
4. **Show only what passes** (start at: no score below 3, average at least 4). If fewer than 4 pass, show fewer and say so.
5. Log every check result. Remove the hash score.

## 11. Phased plan

### Phase 0: fix the current pipeline (start here)

- [ ] `layoutFor()`: map `ads.layout` codes explicitly before any regex.

| Code | Current template |
|---|---|
| `full_bleed_photo`, `portrait_row`, `video_frame_other` | photo |
| `split_text_visual`, `comparison_columns`, `device_frame` | split |
| `centered_headline`, `poster_type`, `centered_lockup` | type |
| `left_text_block`, `floating_card`, `ui_fullbleed_crop`, `modular_grid`, `card_stack_list`, `chat_thread`, `document_cover`, `steps_timeline`, `native_post_mimic` | stack |

  Archetype overrides: 3 with a number in the headline uses stat; 4 with a real quote uses quote. These are stopgaps until Phase 2.
- [ ] Single reference or remix: all 4 variants keep that layout (skip `planLayouts`).
- [ ] Require a Type or a reference, in both composers and in the stream route. Follow-ups inherit the parent's.
- [ ] Radar winners are used only if the user picks them.
- [ ] Remove `visualElements` from `structureBrief`, from the `referenceBrief` fallback and from the Ask `structure` string. Run the leak check on `visualDescription`.
- [ ] Load the brand kit server side.
- [ ] One concept rendered into all selected sizes.
- [ ] Pass the aspect ratio to the image model. If Higgsfield cannot take it, use Gemini for stills.
- [ ] Remove the fake score from data and UI.
- [ ] Log the model that actually wrote the copy.
- [ ] Add tests: every `facet_values` layout code maps deliberately; a remix yields one layout; a run without Type or reference is refused; no prompt contains the reference's company or `visualElements`. Add them to the `test` script in `package.json`.

**Accept when:** remixing 5 different ads visibly follows each one's layout; 4 variants of a remix share it; "All sizes" shows the same ad in every size; `npm test` passes.

### Phase 1: Ad DNA

- [ ] Migration, extraction script, validation and leak check.
- [ ] 30-ad pilot, then the full 1,080.
- [ ] Spot-check page.
- [ ] Cluster blueprints and propose the family list with example ads.

**Accept when:** at least 95% of the 1,080 extract successfully, Robin accepts at least 90 of 100, and he approves the family list.

### Phase 2: renderer and families

- [ ] Shared component, text fitting, reflow, safe zones.
- [ ] 12 to 15 families first.
- [ ] Server PNG export with Playwright.
- [ ] Code QA checks.
- [ ] Retrieval by Type with thumbnails.
- [ ] Set up the blind evaluation set (section 12).

**Accept when:** every family renders in all sizes with long and short copy without failing a code check, preview equals export, and Robin rates at least 70% of the evaluation set usable.

### Phase 2b: drawing in the followed ad's places (built 25 December)

The families draw a clean ad, but every ad of one family has the same structure, and the critic marked how well an ad follows its reference at 2 or 3 of 5. An ad that follows a read library ad is now drawn in that ad's own places.

- `lib/render/layout.ts` turns a blueprint's zones into a layout kept with the ad (`design.layout`): boxes as shares of the canvas, the part each holds, its type size from the cap height. No words or pictures of the followed ad.
- `arrange()` places the new ad's parts on a canvas. Texts that stand under one another form a group, and a group gets all the room up to the next thing in its way, so a longer line than the followed ad had still fits. What the writer wrote and the followed ad has no place for (a body, a source line, a button) joins the main group. A picture goes in the largest place meant for one; text set on it gets a darkened picture behind it.
- The renderer (`zoned()` in `lib/render/ad.tsx`) uses the same texts, names, fitting and checks as the families, so editing and export work unchanged.
- It is used only where it is sound: for ten families (the ones whose content is a table, a list or a conversation keep their own layout), for sizes close in shape to the followed ad (1:1, 4:5 and 1.2:1 from a square; never a story from a square), and when the words fit at a size worth reading. Otherwise the family draws the ad.
- The check falls back too: text that does not fit, a main line that came out too small, unreadable text, or a critic who finds no order in it, and the ad is drawn as its family and looked at again.
- A layout without a picture gets one made where the followed ad has a place for it.

It needs a read blueprint of the followed ad. On 25 December 12 library ads are read; reading the rest is the paid step of Phase 1.

### Phase 3: critic, brand assets, Radar

- [ ] Vision critic and one auto-revision.
- [ ] Font upload, logo variants.
- [ ] `/brand` Visuals tab: two-stage website visual extractor, manual uploads, approval of suggested visuals, planner integration.
- [ ] Proof library, number check, readiness gate (missing product visuals link to `/brand` Visuals).
- [ ] Radar vision reading, category summary, toggle, warnings, similarity guard.

**Accept when:** no unverified number or substituted font can reach the user, and the evaluation score beats Phase 2.

### Phase 4: editing and learning

- [ ] In-app editor on zones.
- [ ] Figma export as editable layers.
- [ ] Hooks x layouts x sizes matrix, campaign sets.
- [ ] Ranking boosted by likes, edits and exports (respect `generation_preferences.training_allowed`).
- [ ] Persist the daily quota.

**Accept when:** an exported ad opens in Figma with live text and correct fonts, and feedback measurably changes ranking.

## 12. Blind evaluation

20 briefs across 3 brands with filled kits, covering all Types and sizes. For each engine change, generate the set and let Robin rate it without knowing which version made it: usable as is, usable with small edits, or not usable. Keep briefs and references fixed. Record pass rate, cost and latency per version. No "better" claim without this.

## 13. Cost estimates

List prices checked on 24 December 2026. Token counts are assumptions, so log real usage.

| Item | Estimate |
|---|---|
| Index 1,080 ads, Claude Sonnet Batch | about $12 to $30 |
| Opus second pass on 100 ads | about $5 |
| Embeddings | under $1 |
| **Indexing budget** | **$20 to $50 once** |
| Set of 4 concepts without pictures (planning, copy, critic, one revision) | about $0.25 to $0.35 |
| Same with Nano Banana 3 pictures (about $0.05 per 2K image) | about $0.55 |
| Same with Nano Banana Pro pictures (about $0.134 per image) | up to about $1.10 |
| Extra sizes from code layouts | close to zero |

Sources: https://ai.google.dev/gemini-api/docs/pricing, https://developers.openai.com/api/docs/pricing, https://platform.claude.com/docs/en/about-claude/pricing

## 14. Fastlane.ai notes

Based on `docs/fastlane-research-for-claude.md` (logged-in test, 20 December) and quick searches.

**Adopt:** a plan card before spending, with the on-image text editable; "real proof, never invented"; "show the original" on remix; free text edits and paid new pictures; native formats (email, chat thread, whiteboard); a stated reason for each competitor.

**Avoid:** letting an image model draw the whole ad with text and logo (its static-ad prompt does this, though that ad was not generated in the test); stock-looking photos with white text (seen in the generated slideshow); B2C-first formats; keyword-only competitor matching.

### Brand Visuals: what is built (25 Dec 2026)

- **Reading a site's pictures** (`lib/visuals/`): `scan.ts` opens the homepage and up to four product pages (pages named for the product, the shop on its own address, then what the menu leads to), collects images, video stills and large backgrounds, and photographs the parts of the page that look like a product screen built in HTML. `shortlist.ts` sorts them without a model (no icons, logos, badges, thumbnails or slivers; one picture once, fetched in the largest version the site keeps). `classify.ts` has the reader model look at up to 28 together and say what each is, what it shows, its ground, whether words are set into it, the part worth showing alone and its quality; only 6 of 10 and better are kept, twelve at most. Kept pictures are brand files with `source: "website"` and `verified: false`. Product screens are `screenshot` files; photos and drawings are the new kinds `photo` and `illustration`.
- **In the ads** (`lib/generate/visuals.ts`): an ad shows the brand's own picture as it is, with its focus kept in view. A layout with a photo takes one of the brand's photos when one is sharp enough for it, becomes `split` when only smaller ones are, `ui_crop` when the brand has screens and no photo, and type alone (`poster`, `headline`) when it has neither. The planner is given the pictures by key (S for screens, V for photos and drawings) and names the one each ad shows; the writer is told what stands beside the words. With any picture of the brand's own, no icons stand in for the product.
- **No picture is made by an image model** unless `MADE_PICTURES=on`. A made photo of people at work says nothing about the product.
- **Not built yet**: the Visuals tab on `/brand` (designed in Figma first), reading the pictures during onboarding and "Read website again", pinning a picture in the brief, and the readiness link to the tab. Until the tab exists only the tester's route (`/api/runner/visuals`) reads a site's pictures, and a picture read off a site is used only once it is marked verified.
