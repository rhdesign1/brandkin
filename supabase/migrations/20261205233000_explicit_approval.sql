-- Library admission: only the adsboard export, or a row published by
-- publish_inbox_approval, may sit in ads. Allow-listed brands are fast-track
-- flags on candidates. They are not published.

create or replace function public.company_key(name text)
returns text
language sql
immutable
as $$
  select lower(regexp_replace(trim(coalesce(name, '')), '\s+', ' ', 'g'));
$$;

create table if not exists public.advertiser_reviews (
  company_key text primary key,
  company text not null,
  status text not null check (status in ('allow', 'block', 'unknown')),
  note text,
  reviewed_at timestamptz not null default now()
);

alter table public.advertiser_reviews enable row level security;

insert into public.advertiser_reviews (company_key, company, status, note) values
  ('mews', 'Mews', 'allow', 'Benchmark. Fast-track only.'),
  ('infisical', 'Infisical', 'allow', 'Benchmark. Fast-track only.'),
  ('numeric', 'Numeric', 'allow', 'Benchmark. Fast-track only.'),
  ('foundever', 'Foundever', 'allow', 'Benchmark. Fast-track only.'),
  ('trustpilot', 'Trustpilot', 'allow', 'Benchmark. Fast-track only.'),
  ('labelbox', 'Labelbox', 'allow', 'Benchmark. Fast-track only.'),
  ('conga', 'Conga', 'allow', 'Benchmark. Fast-track only.'),
  ('mailchimp', 'Mailchimp', 'allow', 'Benchmark. Fast-track only.'),
  ('hubspot', 'HubSpot', 'allow', 'Benchmark. Fast-track only.'),
  ('truelayer', 'TrueLayer', 'allow', 'Benchmark. Fast-track only.'),
  ('expensify', 'Expensify', 'allow', 'Benchmark. Fast-track only.'),
  ('ebanx', 'EBANX', 'allow', 'Benchmark. Fast-track only.'),
  ('rapyd', 'Rapyd', 'allow', 'Benchmark. Fast-track only.'),
  ('benchling', 'Benchling', 'allow', 'Benchmark. Fast-track only.'),
  ('certara', 'Certara', 'allow', 'Benchmark. Fast-track only.'),
  ('uipath', 'UiPath', 'allow', 'Benchmark. Fast-track only.'),
  ('gitguardian', 'GitGuardian', 'block', 'Blocked advertiser. Do not collect.'),
  ('ss&c blue prism', 'SS&C Blue Prism', 'block', 'Blocked advertiser. Do not collect.'),
  ('moengage', 'MoEngage', 'block', 'Blocked advertiser. Do not collect.')
on conflict (company_key) do update
  set company = excluded.company,
      status = excluded.status,
      note = excluded.note,
      reviewed_at = now();

alter table public.ad_candidates
  add column if not exists fast_track boolean not null default false;

create index if not exists ad_candidates_fast_track_idx
  on public.ad_candidates (found_at desc)
  where status = 'pending' and fast_track;

-- Return anything that was not the original export to the inbox.
insert into public.ad_candidates (
  status, company, platform, source_url, platform_ad_id, format, media_type, storage_key,
  hook, intro_text, cta, archetype_no, hook_type, industry, width, height,
  crop_top, crop_right, crop_bottom, crop_left, found_by, review_note, tags
)
select distinct on (a.source_url)
  'pending',
  a.company,
  case when a.platform = 'Meta' then 'Meta' else 'LinkedIn' end,
  a.source_url,
  coalesce(a.platform_ad_id, a.linkedin_ad_id),
  a.format,
  a.media_type,
  a.storage_key,
  a.hook,
  a.intro_text,
  a.cta,
  a.archetype_no,
  a.hook_type,
  a.industry,
  a.width,
  a.height,
  coalesce(a.crop_top, 0),
  coalesce(a.crop_right, 0),
  coalesce(a.crop_bottom, 0),
  coalesce(a.crop_left, 0),
  'returned-from-library',
  'Was in the library without an explicit inbox approval.',
  '{}'::jsonb
from public.ads a
where a.source_origin <> 'adsboard_export'
  and a.source_url is not null
  and not exists (
    select 1 from public.ad_candidates c where c.source_url = a.source_url
  )
order by a.source_url, a.id;

update public.ad_candidates c
set status = 'pending',
    reviewed_at = null,
    promoted_ad_id = null,
    review_note = 'Was in the library without an explicit inbox approval.'
where c.promoted_ad_id in (select id from public.ads where source_origin <> 'adsboard_export')
   or c.source_url in (select source_url from public.ads where source_origin <> 'adsboard_export' and source_url is not null);

delete from public.taste_examples t
using public.ad_candidates c
where t.candidate_id = c.id
  and t.polarity = 'positive'
  and public.company_key(c.company) not in (select company_key from public.advertiser_reviews where status = 'allow');

insert into public.taste_examples (candidate_id, polarity, company)
select c.id, 'positive', c.company
from public.ad_candidates c
where public.company_key(c.company) in (select company_key from public.advertiser_reviews where status = 'allow')
on conflict (candidate_id) do update
  set polarity = 'positive',
      company = excluded.company,
      recorded_at = now();

update public.ad_candidates c
set fast_track = true
where public.company_key(c.company) in (select company_key from public.advertiser_reviews where status = 'allow');

delete from public.ads where source_origin <> 'adsboard_export';

alter table public.ads
  add column if not exists approved_by text;

alter table public.ads
  add column if not exists approved_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ads_explicit_approval' and conrelid = 'public.ads'::regclass
  ) then
    alter table public.ads
      add constraint ads_explicit_approval check (
        source_origin = 'adsboard_export'
        or (approved_by is not null and approved_at is not null)
      );
  end if;
end $$;

create or replace function public.ads_require_explicit_approval()
returns trigger
language plpgsql
as $$
begin
  if new.source_origin = 'adsboard_export' then
    return new;
  end if;
  if new.approved_by is null or btrim(new.approved_by) = '' or new.approved_at is null then
    raise exception 'An ad enters the library only after an explicit inbox approval';
  end if;
  return new;
end;
$$;

drop trigger if exists ads_require_explicit_approval on public.ads;
create trigger ads_require_explicit_approval
  before insert or update on public.ads
  for each row execute function public.ads_require_explicit_approval();

create or replace function public.publish_inbox_approval(
  candidate_id uuid,
  ad jsonb,
  approver text,
  note text
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if approver is null or btrim(approver) = '' then
    raise exception 'Sign in is required to publish an ad';
  end if;
  if not exists (
    select 1 from public.ad_candidates c
    where c.id = candidate_id and c.status <> 'approved'
  ) then
    raise exception 'Candidate is not waiting for approval';
  end if;

  insert into public.ads (
    id, source, source_origin, source_url, ad_platform_url, linkedin_ad_id, platform_ad_id,
    source_file, storage_key, media_available, rights_note, training_allowed,
    company, platform, format, media_type, width, height,
    crop_top, crop_right, crop_bottom, crop_left,
    archetype_no, secondary_archetype, archetype_confidence,
    hook, intro_text, cta, visual_description, visual_elements, industry, notes,
    hook_type, hook_type_2, offer_type, funnel_stage, layout, background_style,
    typography_style, text_density, cta_type, industry_code, advertiser_stage,
    video_style, aspect_ratio,
    persona_tags, proof_tags, visual_tags, color_tags, tone_tags, quality_flags, palette_hex,
    verified_visually, quality_score, review_status, tagged_by, date_added,
    approved_by, approved_at
  ) values (
    ad->>'id',
    'ad-scout',
    coalesce(nullif(ad->>'source_origin', ''), 'unknown'),
    nullif(ad->>'source_url', ''),
    nullif(ad->>'ad_platform_url', ''),
    nullif(ad->>'linkedin_ad_id', ''),
    nullif(ad->>'platform_ad_id', ''),
    nullif(ad->>'source_file', ''),
    nullif(ad->>'storage_key', ''),
    coalesce((nullif(ad->>'media_available', ''))::boolean, false),
    nullif(ad->>'rights_note', ''),
    false,
    ad->>'company',
    ad->>'platform',
    ad->>'format',
    nullif(ad->>'media_type', ''),
    nullif(ad->>'width', '')::integer,
    nullif(ad->>'height', '')::integer,
    coalesce(nullif(ad->>'crop_top', '')::integer, 0),
    coalesce(nullif(ad->>'crop_right', '')::integer, 0),
    coalesce(nullif(ad->>'crop_bottom', '')::integer, 0),
    coalesce(nullif(ad->>'crop_left', '')::integer, 0),
    nullif(ad->>'archetype_no', '')::smallint,
    nullif(ad->>'secondary_archetype', '')::smallint,
    nullif(ad->>'archetype_confidence', ''),
    nullif(ad->>'hook', ''),
    nullif(ad->>'intro_text', ''),
    nullif(ad->>'cta', ''),
    nullif(ad->>'visual_description', ''),
    nullif(ad->>'visual_elements', ''),
    nullif(ad->>'industry', ''),
    nullif(ad->>'notes', ''),
    nullif(ad->>'hook_type', ''),
    nullif(ad->>'hook_type_2', ''),
    nullif(ad->>'offer_type', ''),
    nullif(ad->>'funnel_stage', ''),
    nullif(ad->>'layout', ''),
    nullif(ad->>'background_style', ''),
    nullif(ad->>'typography_style', ''),
    nullif(ad->>'text_density', ''),
    nullif(ad->>'cta_type', ''),
    nullif(ad->>'industry_code', ''),
    nullif(ad->>'advertiser_stage', ''),
    nullif(ad->>'video_style', ''),
    nullif(ad->>'aspect_ratio', ''),
    case when jsonb_typeof(ad->'persona_tags') = 'array' then array(select jsonb_array_elements_text(ad->'persona_tags')) else '{}'::text[] end,
    case when jsonb_typeof(ad->'proof_tags') = 'array' then array(select jsonb_array_elements_text(ad->'proof_tags')) else '{}'::text[] end,
    case when jsonb_typeof(ad->'visual_tags') = 'array' then array(select jsonb_array_elements_text(ad->'visual_tags')) else '{}'::text[] end,
    case when jsonb_typeof(ad->'color_tags') = 'array' then array(select jsonb_array_elements_text(ad->'color_tags')) else '{}'::text[] end,
    case when jsonb_typeof(ad->'tone_tags') = 'array' then array(select jsonb_array_elements_text(ad->'tone_tags')) else '{}'::text[] end,
    case when jsonb_typeof(ad->'quality_flags') = 'array' then array(select jsonb_array_elements_text(ad->'quality_flags')) else '{}'::text[] end,
    case when jsonb_typeof(ad->'palette_hex') = 'array' then array(select jsonb_array_elements_text(ad->'palette_hex')) else '{}'::text[] end,
    coalesce((nullif(ad->>'verified_visually', ''))::boolean, false),
    nullif(ad->>'quality_score', '')::smallint,
    'curated',
    btrim(approver),
    coalesce(nullif(ad->>'date_added', '')::date, current_date),
    btrim(approver),
    now()
  );

  update public.ad_candidates
  set status = 'approved',
      reviewed_at = now(),
      review_note = note,
      promoted_ad_id = ad->>'id'
  where id = candidate_id;
end;
$$;

revoke all on function public.publish_inbox_approval(uuid, jsonb, text, text) from public, anon, authenticated;
grant execute on function public.publish_inbox_approval(uuid, jsonb, text, text) to service_role;

revoke insert on table public.ads from public, anon, authenticated, service_role;

create or replace view public.scout_advertiser_reviews
with (security_invoker = true) as
select company_key, company, status, note, reviewed_at
from public.advertiser_reviews
where status in ('allow', 'block');

revoke all on public.scout_advertiser_reviews from public, anon, authenticated;
grant select on public.scout_advertiser_reviews to service_role;
