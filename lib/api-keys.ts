import { createApiKey, hashApiKey } from "@/lib/api-access";
import { supabaseRest } from "@/lib/supabase-rest";

export type ApiKeyRow = {
  id: string;
  user_id: string;
  name: string;
  prefix: string;
  revoked_at: string | null;
  created_at: string;
};

export async function issueApiKey(userId: string, name: string): Promise<{ secret: string; key: ApiKeyRow }> {
  const minted = createApiKey();
  const { data } = await supabaseRest<ApiKeyRow[]>("api_keys", {
    method: "POST",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      user_id: userId,
      name: name.slice(0, 80) || "Key",
      prefix: minted.prefix,
      key_hash: minted.hash,
    }),
  });
  const key = data?.[0];
  if (!key) throw new Error("Could not save the API key.");
  return { secret: minted.secret, key };
}

export async function revokeApiKey(userId: string, id: string): Promise<void> {
  await supabaseRest(`api_keys?id=eq.${encodeURIComponent(id)}&user_id=eq.${encodeURIComponent(userId)}`, {
    method: "PATCH",
    headers: { Prefer: "return=minimal" },
    body: JSON.stringify({ revoked_at: new Date().toISOString() }),
  });
}

export async function listApiKeys(userId: string): Promise<ApiKeyRow[]> {
  const { data } = await supabaseRest<ApiKeyRow[]>(
    `api_keys?user_id=eq.${encodeURIComponent(userId)}&select=id,user_id,name,prefix,revoked_at,created_at&order=created_at.desc`,
  );
  return data ?? [];
}

export async function findActiveKey(secret: string): Promise<ApiKeyRow | null> {
  const hash = hashApiKey(secret);
  const { data } = await supabaseRest<(ApiKeyRow & { key_hash?: string })[]>(
    `api_keys?key_hash=eq.${hash}&revoked_at=is.null&select=id,user_id,name,prefix,revoked_at,created_at&limit=1`,
  );
  return data?.[0] ?? null;
}
