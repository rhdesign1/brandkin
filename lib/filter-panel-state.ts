/** UI preference for the library filter column. `1` is open; anything else, or no choice yet, is closed. */
export const FILTER_PANEL_COOKIE = "brandkin.filters.open";

export function filterPanelOpen(value: string | undefined): boolean {
  return value === "1";
}
