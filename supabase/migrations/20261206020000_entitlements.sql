-- Plan for a Clerk user. publicMetadata.plan wins when it is set; this table is the fallback.
create table if not exists public.entitlements (
  user_id text primary key,
  plan text not null check (plan in ('trial', 'pro', 'admin')),
  updated_at timestamptz not null default now()
);

alter table public.entitlements enable row level security;
