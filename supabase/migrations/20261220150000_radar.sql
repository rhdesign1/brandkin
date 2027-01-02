-- Competition Radar: competitors' ads, kept apart from the curated library (public.ads).
-- The app reads and writes these with the service role only; signed-in browsers never reach them.

create table if not exists public.radar_competitors (
  id uuid primary key default gen_random_uuid(),
  -- Same normalisation as nameKey() in lib/generate/competitors.ts.
  company_key text not null unique,
  name text not null,
  domain text,
  -- The slug or number from linkedin.com/company/<slug>, the most exact search for the ad library.
  linkedin_slug text,
  linkedin_url text,
  last_synced_at timestamptz,
  sync_status text not null default 'idle' check (sync_status in ('idle', 'syncing', 'ok', 'error')),
  sync_error text,
  created_at timestamptz not null default now()
);

create table if not exists public.user_radar_competitors (
  user_id text not null,
  competitor_id uuid not null references public.radar_competitors(id) on delete cascade,
  origin text not null default 'brand_kit' check (origin in ('brand_kit', 'manual')),
  created_at timestamptz not null default now(),
  primary key (user_id, competitor_id)
);

create index if not exists user_radar_competitors_competitor on public.user_radar_competitors (competitor_id);

create table if not exists public.radar_ads (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.radar_competitors(id) on delete cascade,
  platform text not null default 'linkedin' check (platform in ('linkedin', 'meta', 'google')),
  platform_ad_id text not null,
  ad_library_url text,
  advertiser_name text not null default '',
  payer_name text,
  format text not null default 'other' check (format in ('single_image', 'video', 'carousel', 'document', 'text', 'other')),
  headline text,
  intro_text text,
  cta text,
  media_type text check (media_type in ('image', 'video', 'carousel')),
  media_url text,
  -- Our copy of the preview in the private ads bucket; LinkedIn's CDN links expire.
  storage_key text,
  width int,
  height int,
  first_seen_at date,
  last_seen_at date,
  run_days int,
  is_active boolean,
  eu_impressions_range text,
  eu_impressions_by_country jsonb,
  eu_targeting jsonb,
  details_fetched_at timestamptz,
  hdr_flagged boolean not null default false,
  -- Structure for Remix (archetype, hook type, layout, visual approach), read once on demand. Never wording or numbers.
  structure jsonb,
  source_kind text not null default 'apify' check (source_kind in ('apify', 'manual_import', 'searchapi', 'scrapecreators', 'library_match')),
  raw_payload jsonb,
  fetched_at timestamptz not null default now(),
  unique (platform, platform_ad_id)
);

create index if not exists radar_ads_competitor on public.radar_ads (competitor_id, fetched_at desc);

create table if not exists public.radar_sync_runs (
  id uuid primary key default gen_random_uuid(),
  competitor_id uuid not null references public.radar_competitors(id) on delete cascade,
  provider text not null,
  -- The provider's own run id (Apify run), so a later request can collect the result.
  provider_run_id text,
  status text not null default 'running' check (status in ('running', 'collecting', 'ok', 'error')),
  ads_found int not null default 0,
  ads_new int not null default 0,
  api_calls_used int not null default 0,
  cost_usd numeric(10, 4),
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

create index if not exists radar_sync_runs_open on public.radar_sync_runs (status, started_at desc);

alter table public.radar_competitors enable row level security;
alter table public.user_radar_competitors enable row level security;
alter table public.radar_ads enable row level security;
alter table public.radar_sync_runs enable row level security;

revoke all on table public.radar_competitors from anon, authenticated;
revoke all on table public.user_radar_competitors from anon, authenticated;
revoke all on table public.radar_ads from anon, authenticated;
revoke all on table public.radar_sync_runs from anon, authenticated;
