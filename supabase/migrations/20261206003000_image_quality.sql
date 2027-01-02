-- Computed image quality. Editorial quality_score (1-5) and quality_flags stay untouched.

alter table public.ad_candidates
  add column if not exists image_quality_score real;

alter table public.ad_candidates
  add column if not exists image_quality_flags text[] not null default '{}';

alter table public.ads
  add column if not exists image_quality_score real;

alter table public.ads
  add column if not exists image_quality_flags text[] not null default '{}';

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ad_candidates_image_quality_flags'
      and conrelid = 'public.ad_candidates'::regclass
  ) then
    alter table public.ad_candidates
      add constraint ad_candidates_image_quality_flags
      check (image_quality_flags <@ array['low_res', 'blurry', 'artefacts', 'upscaled']::text[]);
  end if;
  if not exists (
    select 1 from pg_constraint
    where conname = 'ads_image_quality_flags'
      and conrelid = 'public.ads'::regclass
  ) then
    alter table public.ads
      add constraint ads_image_quality_flags
      check (image_quality_flags <@ array['low_res', 'blurry', 'artefacts', 'upscaled']::text[]);
  end if;
end $$;

-- Resolution from stored pixels. Blur and artefacts are filled when the file is read.
update public.ad_candidates
set image_quality_flags = case
      when width is not null and height is not null
        and least(width, height) < case when platform = 'Meta' then 600 else 1000 end
      then array['low_res']::text[]
      else coalesce(image_quality_flags, '{}')
    end,
    image_quality_score = case
      when width is not null and height is not null
        and least(width, height) < case when platform = 'Meta' then 600 else 1000 end
      then 60
      else image_quality_score
    end
where image_quality_flags = '{}' or image_quality_flags is null;

update public.ads
set image_quality_flags = case
      when width is not null and height is not null
        and least(width, height) < case when platform = 'Meta' then 600 else 1000 end
      then array['low_res']::text[]
      else coalesce(image_quality_flags, '{}')
    end,
    image_quality_score = case
      when width is not null and height is not null
        and least(width, height) < case when platform = 'Meta' then 600 else 1000 end
      then 60
      else image_quality_score
    end
where image_quality_flags = '{}' or image_quality_flags is null;

create index if not exists ad_candidates_low_quality_idx
  on public.ad_candidates (found_at desc)
  where status = 'pending' and cardinality(image_quality_flags) > 0;
