-- Positive and negative examples for taste.
-- taste = nearest approved cosine similarity minus nearest rejected cosine similarity.
-- Editorial quality_score (1-5) is left untouched. Image embeddings fill in later.

create extension if not exists vector;

alter table public.ad_candidates
  add column if not exists embedding_image vector(512);

alter table public.ad_candidates
  add column if not exists embedding_model text;

alter table public.ad_candidates
  add column if not exists taste_score real;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'ad_candidates_taste_score_range'
      and conrelid = 'public.ad_candidates'::regclass
  ) then
    alter table public.ad_candidates
      add constraint ad_candidates_taste_score_range
      check (taste_score is null or (taste_score >= -1 and taste_score <= 1));
  end if;
end $$;

create table if not exists public.taste_examples (
  candidate_id uuid primary key references public.ad_candidates (id) on delete cascade,
  polarity text not null check (polarity in ('positive', 'negative')),
  company text,
  recorded_at timestamptz not null default now()
);

create index if not exists taste_examples_polarity_idx
  on public.taste_examples (polarity);

create index if not exists ad_candidates_pending_taste_idx
  on public.ad_candidates (taste_score desc nulls last, found_at desc)
  where status = 'pending';

alter table public.taste_examples enable row level security;

insert into public.taste_examples (candidate_id, polarity, company)
select id,
       case when status = 'approved' then 'positive' else 'negative' end,
       company
from public.ad_candidates
where status in ('approved', 'rejected')
on conflict (candidate_id) do update
  set polarity = excluded.polarity,
      company = excluded.company,
      recorded_at = now();

create or replace function public.refresh_taste_scores()
returns void
language plpgsql
as $$
declare
  positive_n integer;
  negative_n integer;
begin
  if not exists (select 1 from public.ad_candidates where embedding_image is not null) then
    update public.ad_candidates set taste_score = null where taste_score is not null;
    return;
  end if;

  select
    count(*) filter (where t.polarity = 'positive' and c.embedding_image is not null),
    count(*) filter (where t.polarity = 'negative' and c.embedding_image is not null)
  into positive_n, negative_n
  from public.taste_examples t
  join public.ad_candidates c on c.id = t.candidate_id;

  if positive_n < 4 or negative_n < 4 then
    update public.ad_candidates
    set taste_score = null
    where status = 'pending' and taste_score is not null;
    return;
  end if;

  update public.ad_candidates a
  set taste_score = (
    select max(1 - (a.embedding_image <=> p.embedding_image))
    from public.taste_examples t
    join public.ad_candidates p on p.id = t.candidate_id
    where t.polarity = 'positive' and p.embedding_image is not null
  ) - (
    select max(1 - (a.embedding_image <=> n.embedding_image))
    from public.taste_examples t
    join public.ad_candidates n on n.id = t.candidate_id
    where t.polarity = 'negative' and n.embedding_image is not null
  )
  where a.status = 'pending' and a.embedding_image is not null;

  update public.ad_candidates
  set taste_score = null
  where status = 'pending' and embedding_image is null and taste_score is not null;
end;
$$;

revoke all on function public.refresh_taste_scores() from public, anon, authenticated;
grant execute on function public.refresh_taste_scores() to service_role;
