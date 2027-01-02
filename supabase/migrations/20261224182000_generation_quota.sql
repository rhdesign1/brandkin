-- Generation runs used per person and day (UTC). Service role only. Until this is applied the count lives in the server's memory.
create table if not exists public.generation_quota (
  user_id text not null,
  day date not null,
  used integer not null default 0 check (used >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);

alter table public.generation_quota enable row level security;
revoke all on table public.generation_quota from anon, authenticated;

-- Takes one run and says how many are used now, or null when none is left. One statement, so two runs started at once both count.
create or replace function public.take_generation_run(for_user text, for_day date, most integer)
returns integer
language sql
security invoker
set search_path = public
as $$
  insert into public.generation_quota as q (user_id, day, used)
  select for_user, for_day, 1 where most > 0
  on conflict (user_id, day) do update set used = q.used + 1, updated_at = now() where q.used < most
  returning used
$$;

revoke all on function public.take_generation_run(text, date, integer) from public, anon, authenticated;
grant execute on function public.take_generation_run(text, date, integer) to service_role;
