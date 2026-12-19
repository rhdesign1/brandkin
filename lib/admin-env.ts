function listed(value: string | undefined): string[] {
  return (value ?? "").split(",").map((item) => item.trim()).filter(Boolean);
}

/** True when the signed-in user is named in ADMIN_USER_IDS or ADMIN_EMAILS. */
export function isEnvAdmin(
  input: { userId: string; emails?: string[] },
  env: { ADMIN_EMAILS?: string; ADMIN_USER_IDS?: string } = {
    ADMIN_EMAILS: process.env.ADMIN_EMAILS,
    ADMIN_USER_IDS: process.env.ADMIN_USER_IDS,
  },
): boolean {
  const ids = new Set(listed(env.ADMIN_USER_IDS));
  if (ids.has(input.userId)) return true;
  const emails = new Set(listed(env.ADMIN_EMAILS).map((email) => email.toLowerCase()));
  return (input.emails ?? []).some((email) => emails.has(email.trim().toLowerCase()));
}

export function verifiedEmails(user: { emailAddresses?: { emailAddress?: string | null; verification?: { status?: string | null } | null }[] } | null | undefined): string[] {
  return (user?.emailAddresses ?? [])
    .filter((entry) => entry.verification?.status === "verified" && entry.emailAddress)
    .map((entry) => String(entry.emailAddress));
}
