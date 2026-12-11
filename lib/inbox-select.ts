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
 * A plain click on a brand with nothing marked selects every ad in that brand.
 * Once the brand has a mark, a click toggles only that card.
 * Alt or Option selects or clears just the card that was clicked.
 */
export function selectBrandCard(selected: string[], id: string, brandIds: string[], alt: boolean): string[] {
  if (alt || !brandIds.includes(id)) return toggleId(selected, id);
  const marked = brandIds.some((item) => selected.includes(item));
  if (!marked) return unionIds(selected, brandIds);
  return toggleId(selected, id);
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
