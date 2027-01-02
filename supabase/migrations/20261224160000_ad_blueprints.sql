-- Ad DNA: how each library ad is built, read once from its picture. Structure only: zones, hierarchy, what the layout needs.
-- Never a brand, wording, numbers or source colours (lib/blueprint/shape.ts checks every row before it is saved).
create extension if not exists vector;

create table if not exists public.ad_blueprints (
  ad_id text not null references public.ads(id) on delete cascade,
  schema_version int not null default 1,
  -- extracted: read, not looked at yet. verified / wrong / rejected: a person's verdict. failed: could not be read.
  status text not null default 'extracted' check (status in ('extracted', 'verified', 'wrong', 'rejected', 'failed')),
  model text not null,
  blueprint jsonb,
  archetype_no smallint,
  layout_code text,
  render_family text,
  aspect text,
  requires text[] not null default '{}',
  craft_score smallint check (craft_score between 1 and 10),
  reusability smallint check (reusability between 1 and 10),
  defects text[] not null default '{}',
  layout_embedding vector(1536),
  concept_embedding vector(1536),
  embedding_model text,
  error text,
  attempts smallint not null default 1,
  -- A second model's reading of the same ad, to see where the two disagree. It never replaces the first.
  second_model text,
  second_blueprint jsonb,
  review_note text,
  reviewed_by text,
  reviewed_at timestamptz,
  extracted_at timestamptz not null default now(),
  primary key (ad_id, schema_version)
);

create index if not exists ad_blueprints_pick on public.ad_blueprints (archetype_no, status, craft_score desc);
create index if not exists ad_blueprints_layout_vec on public.ad_blueprints using hnsw (layout_embedding vector_cosine_ops);
create index if not exists ad_blueprints_concept_vec on public.ad_blueprints using hnsw (concept_embedding vector_cosine_ops);

-- One row per batch sent to the model, so a reading can be collected later and its cost is known.
create table if not exists public.ad_blueprint_batches (
  id text primary key,
  pass text not null default 'first' check (pass in ('first', 'second')),
  model text not null,
  ad_ids text[] not null,
  status text not null default 'running' check (status in ('running', 'collected')),
  read_ok int not null default 0,
  read_failed int not null default 0,
  input_tokens int not null default 0,
  output_tokens int not null default 0,
  cost_usd numeric(10, 4) not null default 0,
  created_by text,
  created_at timestamptz not null default now(),
  collected_at timestamptz
);

alter table public.ad_blueprints enable row level security;
alter table public.ad_blueprint_batches enable row level security;
revoke all on table public.ad_blueprints from anon, authenticated;
revoke all on table public.ad_blueprint_batches from anon, authenticated;
