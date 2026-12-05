-- Slop scores are filled by the vision check. Nothing is deleted from these columns.

alter table public.ad_candidates add column if not exists slop_score real;
alter table public.ad_candidates add column if not exists slop_traits text[] not null default '{}';
alter table public.ads add column if not exists slop_score real;
alter table public.ads add column if not exists slop_traits text[] not null default '{}';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'ad_candidates_slop_score_range' and conrelid = 'public.ad_candidates'::regclass) then
    alter table public.ad_candidates add constraint ad_candidates_slop_score_range check (slop_score is null or (slop_score >= 0 and slop_score <= 1));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'ads_slop_score_range' and conrelid = 'public.ads'::regclass) then
    alter table public.ads add constraint ads_slop_score_range check (slop_score is null or (slop_score >= 0 and slop_score <= 1));
  end if;
end $$;
