-- Hashed API keys and an access log. The raw key is shown once at creation and never stored.
create table if not exists public.api_keys (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  name text not null,
  prefix text not null,
  key_hash text not null unique,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists api_keys_user_idx on public.api_keys (user_id) where revoked_at is null;

create table if not exists public.api_access_log (
  id bigint generated always as identity primary key,
  user_id text not null,
  key_id uuid,
  route text not null,
  ad_id text,
  ip text,
  anomaly boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists api_access_log_key_time_idx on public.api_access_log (key_id, created_at desc);

alter table public.api_keys enable row level security;
alter table public.api_access_log enable row level security;
