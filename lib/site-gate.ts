/** Temporary preview gate. Do not import this module from a client component. */

export const SITE_GATE_COOKIE = "adkin_site_gate";

const TOKEN_MESSAGE = "adkin-site-gate";

/** Paths that stay reachable without the cookie. A later public landing page can be added here. */
export function isSiteGateOpen(pathname: string): boolean {
  return pathname === "/gate" || pathname === "/gate/" || pathname === "/api/site-gate" || pathname === "/robots.txt";
}

export function siteGatePassword(): string | null {
  const value = process.env.SITE_GATE_PASSWORD?.trim() ?? "";
  return value.length > 0 ? value : null;
}

export function safeNextPath(value: string | null | undefined): string {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.includes("\\") || value.includes("://")) return "/";
  if (value.includes("\n") || value.includes("\r")) return "/";
  const path = value.split("?")[0] ?? "";
  if (path === "/gate" || path === "/gate/") return "/";
  return value;
}

export async function siteGateToken(password: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(TOKEN_MESSAGE));
  return [...new Uint8Array(signature)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

export function siteGateTokensMatch(left: string, right: string): boolean {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}
