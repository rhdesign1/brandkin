/** UI preference for the library filter column. `0` is closed; anything else is open. */
export const FILTER_PANEL_COOKIE = "brandkin.filters.open";

export function filterPanelOpen(value: string | undefined): boolean {
  return value !== "0";
}
