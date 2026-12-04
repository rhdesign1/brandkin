-- Contract tests for the Brandkin library migration. Fails the session on mismatch.

do $$
declare
  n int;
begin
  select count(*) into n from facets;
  if n <> 19 then
    raise exception 'expected 19 facets, got %', n;
  end if;
  select count(*) into n from facet_values;
  if n <> 187 then
    raise exception 'expected 187 facet values, got %', n;
  end if;
  select count(*) into n from archetypes;
  if n <> 13 then
    raise exception 'expected 13 archetypes, got %', n;
  end if;
  if exists (
    select 1 from pg_constraint
    where conrelid = 'ads'::regclass and pg_get_constraintdef(oid) like '%adsboard_export%'
      and pg_get_constraintdef(oid) like '%<>%'
  ) then
    raise exception 'adsboard_export is still locked out';
  end if;
end $$;

insert into ads (
  id, source, source_origin, company, platform, format, date_added, training_allowed, storage_key
) values (
  'lock-1', 'adsboard export', 'adsboard_export', 'Lock Test', 'LinkedIn', 'single image', current_date, true, 'lock-1.jpg'
);

do $$
begin
  begin
    insert into ads (id, source, source_origin, company, platform, format, date_added, hook_type)
    values ('bad-hook', 't', 'unknown', 'X', 'LinkedIn', 'single image', current_date, 'not_a_hook');
    raise exception 'invalid hook was accepted';
  exception
    when others then
      if position('invalid value' in SQLERRM) = 0 then raise; end if;
  end;

  begin
    insert into ads (id, source, source_origin, company, platform, format, date_added, visual_tags)
    values ('bad-typo', 't', 'unknown', 'X', 'LinkedIn', 'single image', current_date, array['typography_only','person_single']);
    raise exception 'typography_only conflict was accepted';
  exception
    when others then
      if position('typography_only' in SQLERRM) = 0 then raise; end if;
  end;

  begin
    insert into ads (id, source, source_origin, company, platform, format, date_added, persona_tags)
    values ('bad-max', 't', 'unknown', 'X', 'LinkedIn', 'single image', current_date, array['marketing','legal','engineering','founder_exec']);
    raise exception 'persona max was ignored';
  exception
    when others then
      if position('at most' in SQLERRM) = 0 then raise; end if;
  end;
end $$;

insert into ads (
  id, source, source_origin, company, platform, format, media_type, date_added,
  archetype_no, hook, hook_type, industry_code, persona_tags, visual_tags, background_style, text_density,
  offer_type, tone_tags, quality_score, review_status, first_seen, last_seen
) values
  ('fx-quartr', 'fixture', 'own_collection', 'Quartr', 'LinkedIn', 'single image', 'image', current_date,
    10, 'Webinar for CFOs', 'event_invite', 'finance_spend', array['finance_cfo'], array['people_group'], 'dark_solid', 'medium',
    'webinar_event', array['authoritative_expert'], 4, 'reviewed', current_date - 10, current_date),
  ('fx-deel', 'fixture', 'own_collection', 'Deel', 'LinkedIn', 'single image', 'image', current_date,
    13, 'Trusted by teams', 'social_proof_brag', 'hr_payroll', array['hr_people'], array['logo_wall'], 'light_solid', 'minimal',
    'none_brand', array['calm_minimal'], 5, 'reviewed', current_date - 20, current_date),
  ('fx-deel-var', 'fixture', 'own_collection', 'Deel', 'LinkedIn', 'single image', 'image', current_date,
    13, 'Trusted by teams, blue', 'social_proof_brag', 'hr_payroll', array['hr_people'], array['logo_wall'], 'light_solid', 'minimal',
    'none_brand', array['calm_minimal'], 3, 'reviewed', current_date - 20, current_date),
  ('fx-ut', 'fixture', 'own_collection', 'UserTesting', 'Meta', 'video', 'video', current_date,
    7, 'Stop guessing. Start watching.', 'contrast_pair', 'data_analytics', array['marketing'], array['ui_screenshot'], 'brand_color_flood', 'minimal',
    'free_trial', array['provocative_bold'], 4, 'reviewed', current_date - 50, current_date),
  ('fx-ramp', 'fixture', 'own_collection', 'Ramp', 'LinkedIn', 'single image', 'image', current_date,
    4, 'We cut close to three days', 'customer_quote', 'finance_spend', array['finance_cfo'], array['quote_card'], 'light_solid', 'medium',
    'free_trial', array['warm_human'], 5, 'reviewed', current_date - 70, current_date),
  ('fx-hidden', 'fixture', 'own_collection', 'Hidden Co', 'LinkedIn', 'single image', 'image', current_date,
    11, 'Rejected line', 'feature_statement', 'other', '{}', array['typography_only'], 'light_solid', 'minimal',
    'none_brand', '{}', 1, 'rejected', null, null),
  ('fx-low', 'fixture', 'own_collection', 'Blurry Co', 'Meta', 'single image', 'image', current_date,
    11, 'Can you read this', 'feature_statement', 'other', '{}', array['typography_only'], 'light_solid', 'minimal',
    'none_brand', '{}', 2, 'needs_review', null, null),
  ('fx-secondary', 'fixture', 'own_collection', 'Side Co', 'LinkedIn', 'single image', 'image', current_date,
    5, 'A UI aside', 'feature_statement', 'dev_infra', '{}', array['ui_closeup'], 'dark_solid', 'minimal',
    'demo', '{}', 3, 'reviewed', null, null);

update ads set variant_of = 'fx-deel' where id = 'fx-deel-var';
update ads set quality_flags = array['low_res'] where id = 'fx-low';
update ads set secondary_archetype = 10 where id = 'fx-secondary';

do $$
declare
  n int;
  first_id text;
begin
  select count(*) into n from search_ads(
    p_archetypes := array[13]::smallint[],
    p_visual_all := array['logo_wall'],
    p_backgrounds := array['light_solid'],
    p_text_densities := array['none','minimal']
  );
  if n <> 2 then
    raise exception 'brand-proof query expected 2, got %', n;
  end if;

  select count(*) into n from search_ads(
    p_archetypes := array[10]::smallint[],
    p_persona_any := array['finance_cfo'],
    p_visual_any := array['people_group','person_single']
  );
  if n <> 1 then
    raise exception 'webinar query expected Quartr only, got %', n;
  end if;

  select count(*) into n from search_ads(
    p_hook_types := array['contrast_pair','contrarian_claim'],
    p_persona_any := array['marketing'],
    p_visual_any := array['ui_screenshot','ui_closeup','ai_prompt_ui'],
    p_tone_none := array['corporate_safe'],
    p_min_run_days := 45
  );
  if n <> 1 then
    raise exception 'contrast query expected UserTesting, got %', n;
  end if;

  select count(*) into n from search_ads(p_query := 'three days');
  if n < 1 then
    raise exception 'full text missed the Ramp line';
  end if;

  select count(*) into n from search_ads(p_query := 'deel');
  if n <> 2 then
    raise exception 'substring company search expected 2 Deel rows, got %', n;
  end if;

  select count(*) into n from search_ads() s where s.id in ('fx-hidden', 'fx-low');
  if n <> 0 then
    raise exception 'rejected or low-res rows leaked into default search';
  end if;

  select count(*) into n from search_ads(p_include_flagged := true) s where s.id = 'fx-low';
  if n <> 1 then
    raise exception 'include_flagged should reveal the low-res row';
  end if;

  select count(*) into n from search_ads(p_archetypes := array[10]::smallint[]) s where s.id = 'fx-secondary';
  if n <> 1 then
    raise exception 'secondary archetype should match';
  end if;

  select s.id into first_id from search_ads(p_archetypes := array[10]::smallint[], p_limit := 5) s limit 1;
  if first_id <> 'fx-quartr' then
    raise exception 'primary archetype should sort ahead of secondary, got %', first_id;
  end if;

  select count(*) into n from search_ads(p_company := 'Deel', p_collapse_variants := true);
  if n <> 1 then
    raise exception 'collapse variants expected 1, got %', n;
  end if;

  select count(*) into n from search_ads(p_company := 'Deel', p_max_per_company := 1);
  if n <> 1 then
    raise exception 'max per company expected 1, got %', n;
  end if;

  select (facet_counts('hook_type', array['fx-quartr','fx-ramp'])).value into first_id;
  select count(*) into n from facet_counts('hook_type', array['fx-quartr','fx-ramp']);
  if n <> 2 then
    raise exception 'facet_counts expected 2 hook values, got %', n;
  end if;

  if facet_untagged('layout', array['fx-quartr','fx-deel']) <> 2 then
    raise exception 'untagged layout count mismatch';
  end if;

  select count(*) into n from search_ads(
    p_visual_all := array['logo_wall'],
    p_visual_none := array['person_single']
  ) s where s.id = 'fx-deel';
  if n <> 1 then
    raise exception 'visual all/none should keep Deel';
  end if;
end $$;
