import { supabaseConfigured } from "@/lib/auth";
import { tasteOf, type Signal, type Taste } from "@/lib/generate/taste";
import { asFamily } from "@/lib/render/design";
import { supabaseRest } from "@/lib/supabase-rest";

type EventRow = { kind: string; variant_id: string; created_at: string; ad: { type: number | null; family: string | null; layout: string | null; ref: string | null } | null };
const SELECT = "kind,variant_id,created_at,ad:generation_variants!inner(type:archetype_no,family:output->design->>family,layout:output->>layout,ref:output->basedOn->>id)";

const kept = new Map<string, { at: number; taste: Promise<Taste | null> }>();
const KEEP_MS = 2 * 60_000;

/** What this person's ads and the shared ones say so far. Null when nothing is stored or it cannot be read: the ranking then goes on without it. */
export function tasteFor(userId: string): Promise<Taste | null> {
  if (!supabaseConfigured()) return Promise.resolve(null);
  const known = kept.get(userId);
  if (known && Date.now() - known.at < KEEP_MS) return known.taste;
  if (kept.size > 200) kept.clear();
  const taste = read(userId).catch((error) => {
    console.warn("[taste] signals not read:", error instanceof Error ? error.message.slice(0, 200) : error);
    return null;
  });
  kept.set(userId, { at: Date.now(), taste });
  return taste;
}

async function read(userId: string): Promise<Taste | null> {
  const user = encodeURIComponent(userId);
  const recent = "kind=neq.opened&order=created_at.desc&limit=500";
  const [own, shared] = await Promise.all([
    supabaseRest<EventRow[]>(`generation_events?user_id=eq.${user}&select=${SELECT}&${recent}`),
    supabaseRest<EventRow[]>(`generation_events?user_id=neq.${user}&select=${SELECT},run:generations!inner(training_allowed)&run.training_allowed=is.true&${recent}`),
  ]);
  const signals = [...own.data.map((row) => ({ row, own: true })), ...shared.data.map((row) => ({ row, own: false }))].flatMap(({ row, own: mine }): Signal[] => (row.ad
    ? [{ kind: row.kind, variant: row.variant_id, at: row.created_at, own: mine, type: row.ad.type, family: asFamily(row.ad.family) ?? asFamily(row.ad.layout), ref: row.ad.ref }]
    : []));
  return signals.length ? tasteOf(signals) : null;
}
