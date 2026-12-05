-- Neighbours of rejected or blocked examples. Taste ignores a candidate's own vector.

create or replace function public.similar_pending(example_ids uuid[], min_similarity double precision)
returns table(id uuid, similarity double precision)
language sql
stable
as $$
  select c.id,
         max(1 - (c.embedding_image <=> e.embedding_image))::double precision as similarity
  from public.ad_candidates c
  join public.ad_candidates e on e.id = any(example_ids)
  where c.status = 'pending'
    and c.embedding_image is not null
    and e.embedding_image is not null
    and not (c.id = any(example_ids))
  group by c.id
  having max(1 - (c.embedding_image <=> e.embedding_image)) >= min_similarity
  order by similarity desc
  limit 200;
$$;

revoke all on function public.similar_pending(uuid[], double precision) from public, anon, authenticated;
grant execute on function public.similar_pending(uuid[], double precision) to service_role;

insert into public.taste_examples (candidate_id, polarity, company)
select c.id, 'negative', c.company
from public.ad_candidates c
where c.status = 'rejected'
   or public.company_key(c.company) in ('gitguardian', 'ss&c blue prism', 'moengage')
on conflict (candidate_id) do update
  set polarity = 'negative',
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
    update public.ad_candidates set taste_score = null where status = 'pending' and taste_score is not null;
    return;
  end if;

  update public.ad_candidates a
  set taste_score = (
    select max(1 - (a.embedding_image <=> p.embedding_image))
    from public.taste_examples t
    join public.ad_candidates p on p.id = t.candidate_id
    where t.polarity = 'positive' and p.embedding_image is not null and p.id <> a.id
  ) - (
    select max(1 - (a.embedding_image <=> n.embedding_image))
    from public.taste_examples t
    join public.ad_candidates n on n.id = t.candidate_id
    where t.polarity = 'negative' and n.embedding_image is not null and n.id <> a.id
  )
  where a.status = 'pending' and a.embedding_image is not null;
end;
$$;

revoke all on function public.refresh_taste_scores() from public, anon, authenticated;
grant execute on function public.refresh_taste_scores() to service_role;
