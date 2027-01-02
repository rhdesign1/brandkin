-- One brand kit per Clerk account. The app writes it with the service role.
create table if not exists public.brand_kits (
  user_id text primary key,
  kit jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.brand_kits enable row level security;

revoke all on table public.brand_kits from anon, authenticated;
