-- Blind evaluation: the same twenty briefs made by every version of the generator, rated without knowing which one made them.
create table if not exists public.eval_versions (
  id         uuid primary key default gen_random_uuid(),
  user_id    text not null,
  label      text not null check (char_length(label) between 1 and 120),
  commit     text,
  models     jsonb not null default '{}'::jsonb,
  -- The account's own brand as it was for the first version. Later versions use the same, so only the generator differs.
  kit        jsonb not null default '{}'::jsonb,
  proofs     jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists eval_versions_user on public.eval_versions (user_id, created_at);

create table if not exists public.eval_ads (
  id            uuid primary key default gen_random_uuid(),
  version_id    uuid not null references public.eval_versions (id) on delete cascade,
  user_id       text not null,
  brief_id      text not null,
  slot          smallint not null check (slot >= 0),
  -- plain: before the check. checked: after it changed something. both: the check left the ad as it was.
  arm           text not null check (arm in ('plain', 'checked', 'both')),
  -- The check did not let this one through.
  held          boolean not null default false,
  -- The finished pictures, so later changes of the renderer do not change what was rated.
  pictures      jsonb not null default '[]'::jsonb,
  -- The library ads it follows. Later versions follow the same.
  refs          text[] not null default '{}',
  variant       jsonb not null default '{}'::jsonb,
  notes         text[] not null default '{}',
  usd_made      numeric(10, 5) not null default 0,
  usd_check     numeric(10, 5) not null default 0,
  ms_made       integer not null default 0,
  ms_check      integer not null default 0,
  -- Models that answered without a known price.
  unpriced      text[] not null default '{}',
  rating        text check (rating in ('as_is', 'edits', 'no')),
  comment       text check (char_length(comment) <= 1000),
  rated_at      timestamptz,
  created_at    timestamptz not null default now(),
  unique (version_id, brief_id, slot, arm)
);

create index if not exists eval_ads_user on public.eval_ads (user_id, created_at);

alter table public.eval_versions enable row level security;
alter table public.eval_ads enable row level security;
revoke all on table public.eval_versions from anon, authenticated;
revoke all on table public.eval_ads from anon, authenticated;
