-- Curation inbox. The live Supabase project already has public.ad_candidates.
-- CREATE TABLE IF NOT EXISTS makes this a no-op there. RLS stays on with no
-- policies; the Next.js server uses the service role, which bypasses RLS.
-- `curated` is added to ads.review_status so an approval can be inserted.

create table if not exists public.ad_candidates (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  company text not null,
  company_url text,
  platform text not null check (platform in ('LinkedIn', 'Meta')),
  source_url text not null unique,
  platform_ad_id text,
  format text,
  media_type text,
  storage_key text,
  hook text,
  intro_text text,
  cta text,
  archetype_no smallint,
  hook_type text,
  industry text,
  visual_elements text[] not null default '{}',
  tags jsonb not null default '{}',
  quality_score smallint check (quality_score is null or quality_score between 1 and 5),
  why_good text,
  b2b_saas_evidence text,
  found_by text,
  found_at timestamptz not null default now(),
  reviewed_at timestamptz,
  review_note text,
  promoted_ad_id text
);

create index if not exists ad_candidates_status_idx on public.ad_candidates (status);
create index if not exists ad_candidates_platform_idx on public.ad_candidates (platform);

alter table public.ad_candidates enable row level security;

do $$
declare
  constraint_name text;
begin
  if to_regclass('public.ads') is null then
    return;
  end if;
  for constraint_name in
    select con.conname
    from pg_constraint con
    join pg_attribute att
      on att.attrelid = con.conrelid
     and att.attnum = any (con.conkey)
    where con.conrelid = 'public.ads'::regclass
      and con.contype = 'c'
      and att.attname = 'review_status'
  loop
    execute format('alter table public.ads drop constraint %I', constraint_name);
  end loop;
  alter table public.ads
    add constraint ads_review_status_check
    check (review_status in ('untagged', 'auto_tagged', 'needs_review', 'reviewed', 'rejected', 'curated'));
end $$;
