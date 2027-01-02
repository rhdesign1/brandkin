-- What a brand can prove: its numbers, quotes and names, where each comes from, and whether the person stands behind it.
-- The lines themselves stay in the brand kit. A line read from the site starts unconfirmed, and ads leave it out until it is.
create table if not exists public.brand_proofs (
  id          uuid primary key default gen_random_uuid(),
  user_id     text not null,
  kind        text not null check (kind in ('number', 'quote', 'customer', 'award', 'claim')),
  text        text not null check (char_length(text) between 1 and 600),
  -- The line without its quotes, spaces and case, so the same line is kept once.
  text_key    text not null,
  value       text,
  person      text,
  role        text,
  company     text,
  source_url  text,
  source_note text,
  verified    boolean not null default false,
  created_at  timestamptz not null default now()
);

create unique index if not exists brand_proofs_line on public.brand_proofs (user_id, text_key);

alter table public.brand_proofs enable row level security;
revoke all on table public.brand_proofs from anon, authenticated;
