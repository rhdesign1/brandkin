/** Visual order helpers for the inbox. Marking never writes a review. */

export function toggleId(selected: string[], id: string): string[] {
  return selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id];
}

export function idsBetween(ids: string[], anchor: number, index: number): string[] {
  if (!ids.length) return [];
  const start = Math.max(0, Math.min(anchor, index));
  const end = Math.min(ids.length - 1, Math.max(anchor, index));
  return ids.slice(start, end + 1);
}

export function unionIds(selected: string[], extra: string[]): string[] {
  return [...new Set([...selected, ...extra])];
}

/**
 * Keepers are approved. Held ids (positive benchmarks Robin did not mark) stay
 * in the queue. Every other loaded id is rejected.
 */
export function triageSplit(loadedIds: string[], keepers: string[], hold: string[] = []): { approve: string[]; reject: string[] } {
  const keep = new Set(keepers);
  const held = new Set(hold);
  return {
    approve: loadedIds.filter((id) => keep.has(id)),
    reject: loadedIds.filter((id) => !keep.has(id) && !held.has(id)),
  };
}
