-- Admin removal of a library ad.
-- adsboard export rows stay in ads with review_status rejected and a note.
-- Scout rows reject the candidate, drop the ads row, and keep the candidate as a negative taste example.
-- A removal can be undone from the toast. Inserts into ads stay revoked, so restore runs here.

create table if not exists public.library_removals (
  id uuid primary key default gen_random_uuid(),
  note text not null,
  actor text not null,
  items jsonb not null,
  created_at timestamptz not null default now(),
  undone_at timestamptz
);

alter table public.library_removals enable row level security;

create or replace function public.restore_removed_ad(snapshot jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  cols text;
  vals text;
begin
  select
    string_agg(quote_ident(attname), ', ' order by attnum),
    string_agg(format('r.%I', attname), ', ' order by attnum)
  into cols, vals
  from pg_attribute
  where attrelid = 'public.ads'::regclass
    and attnum > 0
    and not attisdropped
    and attgenerated = '';
  execute format(
    'insert into public.ads (%s) select %s from jsonb_populate_record(null::public.ads, $1) as r',
    cols,
    vals
  ) using snapshot;
end;
$$;

create or replace function public.remove_from_library(ad_ids text[], note text, actor text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  removal uuid := gen_random_uuid();
  adrow public.ads%rowtype;
  cand public.ad_candidates%rowtype;
  collected jsonb := '[]'::jsonb;
  item jsonb;
  shadow uuid;
  src text;
  plat text;
  new_notes text;
  prev_polarity text;
  found_cand boolean;
begin
  if actor is null or btrim(actor) = '' then
    raise exception 'Sign in as an admin to remove an ad';
  end if;
  if note is null or btrim(note) = '' then
    raise exception 'A removal note is required';
  end if;
  if ad_ids is null or cardinality(ad_ids) < 1 or cardinality(ad_ids) > 100 then
    raise exception 'Choose between 1 and 100 ads';
  end if;

  for adrow in
    select * from public.ads where id = any(ad_ids)
  loop
    if adrow.source_origin = 'adsboard_export' then
      if adrow.review_status = 'rejected' then
        continue;
      end if;
      new_notes := case
        when adrow.notes is null or btrim(adrow.notes) = '' then note
        when position(note in adrow.notes) > 0 then adrow.notes
        else adrow.notes || E'\n' || note
      end;
      update public.ads
      set review_status = 'rejected',
          notes = new_notes
      where id = adrow.id;

      src := 'brandkin:library:' || adrow.id;
      plat := case when adrow.platform in ('LinkedIn', 'Meta') then adrow.platform else 'LinkedIn' end;
      select id into shadow from public.ad_candidates where source_url = src;
      if not found then
        insert into public.ad_candidates (
          status, company, platform, source_url, storage_key, hook, intro_text, cta,
          format, media_type, width, height, archetype_no, hook_type, industry,
          found_by, review_note, reviewed_at, embedding_image
        ) values (
          'rejected', adrow.company, plat, src, adrow.storage_key, adrow.hook, adrow.intro_text, adrow.cta,
          adrow.format, adrow.media_type, adrow.width, adrow.height, adrow.archetype_no, adrow.hook_type, adrow.industry,
          'library-removal', note, now(), adrow.embedding_image
        )
        returning id into shadow;
      else
        update public.ad_candidates
        set status = 'rejected',
            review_note = note,
            reviewed_at = now(),
            company = adrow.company,
            embedding_image = coalesce(embedding_image, adrow.embedding_image)
        where id = shadow;
      end if;
      insert into public.taste_examples (candidate_id, polarity, company)
      values (shadow, 'negative', adrow.company)
      on conflict (candidate_id) do update
        set polarity = 'negative',
            company = excluded.company,
            recorded_at = now();
      item := jsonb_build_object(
        'kind', 'adsboard',
        'ad_id', adrow.id,
        'candidate_id', shadow,
        'previous_review_status', adrow.review_status,
        'previous_notes', adrow.notes
      );
    else
      found_cand := false;
      select * into cand from public.ad_candidates where promoted_ad_id = adrow.id limit 1;
      if found then
        found_cand := true;
      elsif adrow.id like 'scout-%' then
        begin
          select * into cand from public.ad_candidates where id = substring(adrow.id from 7)::uuid;
          found_cand := found;
        exception when invalid_text_representation then
          found_cand := false;
        end;
      end if;
      if not found_cand then
        raise exception 'Scout ad % has no candidate to reject', adrow.id;
      end if;
      select polarity into prev_polarity from public.taste_examples where candidate_id = cand.id;
      update public.ad_candidates
      set status = 'rejected',
          reviewed_at = now(),
          review_note = note,
          promoted_ad_id = null,
          embedding_image = coalesce(embedding_image, adrow.embedding_image)
      where id = cand.id;
      insert into public.taste_examples (candidate_id, polarity, company)
      values (cand.id, 'negative', cand.company)
      on conflict (candidate_id) do update
        set polarity = 'negative',
            company = excluded.company,
            recorded_at = now();
      delete from public.ads where id = adrow.id;
      item := jsonb_build_object(
        'kind', 'scout',
        'ad_id', adrow.id,
        'candidate_id', cand.id,
        'company', cand.company,
        'previous_status', cand.status,
        'previous_review_note', cand.review_note,
        'previous_reviewed_at', cand.reviewed_at,
        'previous_polarity', prev_polarity,
        'ad_snapshot', to_jsonb(adrow)
      );
    end if;
    collected := collected || jsonb_build_array(item);
  end loop;

  if jsonb_array_length(collected) = 0 then
    raise exception 'Nothing to remove';
  end if;

  insert into public.library_removals (id, note, actor, items)
  values (removal, note, actor, collected);
  perform public.refresh_taste_scores();
  return removal;
end;
$$;

create or replace function public.undo_library_removal(removal_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  rec public.library_removals%rowtype;
  item jsonb;
begin
  select * into rec from public.library_removals where id = removal_id and undone_at is null for update;
  if not found then
    raise exception 'Nothing to undo';
  end if;
  for item in select value from jsonb_array_elements(rec.items)
  loop
    if item->>'kind' = 'adsboard' then
      update public.ads
      set review_status = item->>'previous_review_status',
          notes = item->>'previous_notes'
      where id = item->>'ad_id';
      delete from public.ad_candidates where id = (item->>'candidate_id')::uuid;
    else
      perform public.restore_removed_ad(item->'ad_snapshot');
      update public.ad_candidates
      set status = coalesce(item->>'previous_status', 'approved'),
          review_note = item->>'previous_review_note',
          promoted_ad_id = item->>'ad_id',
          reviewed_at = case
            when item->>'previous_reviewed_at' is null then null
            else (item->>'previous_reviewed_at')::timestamptz
          end
      where id = (item->>'candidate_id')::uuid;
      if item->>'previous_polarity' is null then
        delete from public.taste_examples where candidate_id = (item->>'candidate_id')::uuid;
      else
        insert into public.taste_examples (candidate_id, polarity, company)
        values ((item->>'candidate_id')::uuid, item->>'previous_polarity', item->>'company')
        on conflict (candidate_id) do update
          set polarity = excluded.polarity,
              company = excluded.company,
              recorded_at = now();
      end if;
    end if;
  end loop;
  update public.library_removals set undone_at = now() where id = removal_id;
  perform public.refresh_taste_scores();
end;
$$;

revoke all on function public.restore_removed_ad(jsonb) from public, anon, authenticated, service_role;
revoke all on function public.remove_from_library(text[], text, text) from public, anon, authenticated;
revoke all on function public.undo_library_removal(uuid) from public, anon, authenticated;
grant execute on function public.remove_from_library(text[], text, text) to service_role;
grant execute on function public.undo_library_removal(uuid) to service_role;
