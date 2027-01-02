/**
 * A tester without a browser. One secret set on the server lets a script use the evaluation and blueprint tools as the
 * account named beside it, and look at the pictures they made. Nothing else answers to it, and with either variable
 * unset it is off. Safe to import from the middleware.
 */
export const RUNNER_HEADER = "x-adkin-runner";

const PATHS = ["/api/admin/evaluate", "/api/admin/blueprints", "/api/runner/"];

export const runnerPath = (pathname: string) => PATHS.some((path) => pathname === path || (path.endsWith("/") && pathname.startsWith(path)));

async function digest(text: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The account the secret stands for, or null. Digests are compared, so the time taken says nothing about the secret. */
export async function runnerUser(headers: Headers): Promise<string | null> {
  const token = process.env.RUNNER_TOKEN?.trim() ?? "";
  const userId = process.env.RUNNER_USER_ID?.trim() ?? "";
  const sent = headers.get(RUNNER_HEADER) ?? "";
  if (token.length < 40 || !userId || !sent) return null;
  const [left, right] = await Promise.all([digest(sent), digest(token)]);
  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0 ? userId : null;
}
