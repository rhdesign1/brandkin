/*
 * The address a person types into the setup, and what to tell them when it cannot be read. Kept apart from the reading
 * itself and free of the browser, so the server's check and the tests can use it too.
 */

export type SiteAddress = { ok: true; host: string } | { ok: false; message: string };

const HOST = /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

/** Is this a website address at all? Checked before anything is asked of the network. */
export function siteAddress(input: string): SiteAddress {
  const typed = input.trim();
  if (!typed) return { ok: false, message: "Type your website's address." };
  if (/\s/.test(typed)) return { ok: false, message: "An address has no spaces. Try it as yourcompany.com." };
  if (/^[^@\s/]+@[^@\s/]+$/.test(typed)) return { ok: false, message: "That is an email address. Type the website, like yourcompany.com." };
  let host = "";
  try {
    host = new URL(/^https?:\/\//i.test(typed) ? typed : `https://${typed}`).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return { ok: false, message: "That does not look like a website address. Try it as yourcompany.com." };
  }
  if (!HOST.test(host)) return { ok: false, message: "That does not look like a website address. Try it as yourcompany.com." };
  return { ok: true, host };
}

/** Why the address did not pass the check on the server. */
export type SiteCheck = { ok: true } | { ok: false; reason: "invalid" | "not-found" };

export function checkProblem(reason: "invalid" | "not-found", host: string): string {
  return reason === "not-found"
    ? `We can't find ${host}. Check the address for a typo.`
    : "That does not look like a public website. Try it as yourcompany.com.";
}

/**
 * What to say when a site could not be read. The reader's own words are a browser's or a network's, written for a
 * log; a person gets one plain sentence and what to do. A sentence the server already wrote for people is kept.
 */
export function readProblem(raw: string | null | undefined, host: string): string {
  const site = host || "the site";
  const text = (raw ?? "").trim();
  if (/ERR_NAME_NOT_RESOLVED|ENOTFOUND|EAI_AGAIN|getaddrinfo|ERR_ADDRESS_UNREACHABLE|ERR_INVALID_URL|Invalid URL/i.test(text)) return `We can't find ${site}. Check the address for a typo.`;
  if (/ERR_CERT|ERR_SSL|certificate|SSL/i.test(text)) return `${site} has a problem with its security certificate, so we could not open it.`;
  if (/ERR_CONNECTION|ECONNREFUSED|ECONNRESET|ERR_EMPTY_RESPONSE|socket hang up/i.test(text)) return `${site} did not answer. Check the address, or try again in a moment.`;
  if (/timeout|timed out|ETIMEDOUT/i.test(text)) return `${site} took too long to load. Try again in a moment.`;
  if (/\b(401|403)\b|forbidden|ERR_BLOCKED|access denied/i.test(text)) return `${site} does not let us in, so we could not read it. Try another page of the site.`;
  if (/\b404\b|ERR_FILE_NOT_FOUND/i.test(text)) return `That page does not exist on ${site}. Check the address.`;
  if (/\b429\b|too many/i.test(text)) return "Too many sites were read in a short time. Try again in a minute.";
  // A sentence written for people: short, and with none of the marks of a log line.
  const technical = /page\.|net::|Call log|Error:|Exception|\bat https?:|browserType|\bERR_|[{}<>]|\n/.test(text);
  if (text && !technical && text.length <= 220) return text;
  return `We could not read ${site}. Try again, or use another page of the site.`;
}
