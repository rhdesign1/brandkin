-- Bookmarks for a signed-in account, including trial. The app writes with the service role.
create table if not exists public.saved_ads (
  user_id text not null,
  ad_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, ad_id)
);

alter table public.saved_ads enable row level security;

revoke all on table public.saved_ads from anon, authenticated;
