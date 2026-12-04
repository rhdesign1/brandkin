const RATIOS = [4 / 5, 1, 3 / 4, 5 / 4];

export function cardRatio(id: string): number {
  let hash = 0;
  for (const char of id) hash = (hash * 33 + char.charCodeAt(0)) >>> 0;
  return RATIOS[hash % RATIOS.length];
}

export function appendAds<T extends { id: string }>(current: T[], incoming: T[]): T[] {
  if (!incoming.length) return current;
  const seen = new Set(current.map((item) => item.id));
  const next = incoming.filter((item) => !seen.has(item.id));
  return next.length ? [...current, ...next] : current;
}

/** Hook line on a card. Untagged Drive ads have no hook yet, so the card shows the format instead. */
export function cardHeadline(hook: string | null | undefined, format: string | null | undefined): string {
  const text = hook?.trim();
  if (text) return text;
  const label = format?.trim();
  if (!label) return "Ad";
  return label.charAt(0).toUpperCase() + label.slice(1);
}
