-- Library ads whose idea is near a brief. Used to rank ads of a type; without it the ranking goes by craft and fit alone.
-- `query` is the brief's embedding as text, because the REST call sends JSON.
create or replace function public.match_ad_blueprints(query text, wanted_type integer default null, how_many integer default 60)
returns table (ad_id text, similarity double precision)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select b.ad_id, 1 - (b.concept_embedding <=> query::vector) as similarity
  from public.ad_blueprints b
  where b.concept_embedding is not null
    and b.status in ('extracted', 'verified')
    and (wanted_type is null or b.archetype_no = wanted_type)
  order by b.concept_embedding <=> query::vector
  limit least(greatest(how_many, 1), 200)
$$;

revoke all on function public.match_ad_blueprints(text, integer, integer) from public, anon, authenticated;
grant execute on function public.match_ad_blueprints(text, integer, integer) to service_role;
