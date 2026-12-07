-- Training log for generated ads. Service role only. training_allowed defaults off.
create table if not exists public.generation_preferences (
  user_id text primary key,
  training_allowed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.generations (
  id uuid primary key default gen_random_uuid(),
  user_id text not null,
  brief text not null,
  reference_ad_id text,
  archetype_no integer,
  hook text,
  brand_kit jsonb not null default '{}'::jsonb,
  provider text,
  model text,
  prompt text,
  training_allowed boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists generations_user_idx on public.generations (user_id, created_at desc);

create table if not exists public.generation_variants (
  id uuid primary key default gen_random_uuid(),
  generation_id uuid not null references public.generations (id) on delete cascade,
  slot integer not null,
  headline text,
  body text,
  cta text,
  archetype_no integer,
  image_prompt text,
  output jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists generation_variants_generation_idx on public.generation_variants (generation_id, slot);

create table if not exists public.generation_events (
  id bigint generated always as identity primary key,
  generation_id uuid not null references public.generations (id) on delete cascade,
  variant_id uuid not null references public.generation_variants (id) on delete cascade,
  user_id text not null,
  kind text not null check (kind in ('opened', 'edited', 'more_like_this', 'regenerated', 'exported', 'liked', 'disliked')),
  diff jsonb,
  created_at timestamptz not null default now()
);

create index if not exists generation_events_variant_idx on public.generation_events (variant_id, created_at desc);

alter table public.generation_preferences enable row level security;
alter table public.generations enable row level security;
alter table public.generation_variants enable row level security;
alter table public.generation_events enable row level security;

revoke all on table public.generation_preferences from anon, authenticated;
revoke all on table public.generations from anon, authenticated;
revoke all on table public.generation_variants from anon, authenticated;
revoke all on table public.generation_events from anon, authenticated;
