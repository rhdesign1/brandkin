-- How a radar sync run searched the LinkedIn Ad Library: by advertiser name or slug, or by keyword.
-- A keyword run follows an advertiser run that found nothing: companies often advertise under
-- another page name (Cuedesk runs its ads as "Cue").
alter table public.radar_sync_runs
  add column if not exists search text not null default 'advertiser';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'radar_sync_runs_search_check') then
    alter table public.radar_sync_runs
      add constraint radar_sync_runs_search_check check (search in ('advertiser', 'keyword'));
  end if;
end $$;
