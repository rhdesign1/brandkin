import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabaseConfigured, supabaseUrl } from "@/lib/auth";

const MEDIA_DIR = path.join(process.cwd(), "data", "media");

export function safeFilename(name: string): string {
  // Keep a relative object key (e.g. linkedin/li-123.jpg). Strip only "." / ".." segments
  // and replace unsafe characters inside each segment. A basename-only pop() would drop the prefix
  // and miss objects stored under linkedin/.
  const cleaned = name
    .replace(/\\/g, "/")
    .split("/")
    .map((segment) =>
      segment
        .replace(/[^a-zA-Z0-9._-]+/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, ""),
    )
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .join("/");
  return (cleaned || "creative").slice(0, 180);
}

export function mediaTypeFor(filename: string): { mediaType: string; format: string } {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (["mp4", "webm", "mov"].includes(ext)) return { mediaType: "video", format: "video" };
  if (ext === "gif") return { mediaType: "gif", format: "single image" };
  if (["pdf"].includes(ext)) return { mediaType: "document", format: "document" };
  return { mediaType: "image", format: "single image" };
}

export function contentTypeFor(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  if (ext === "jpg" || ext === "jpeg") return "image/jpeg";
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  if (ext === "mp4") return "video/mp4";
  if (ext === "webm") return "video/webm";
  if (ext === "mov") return "video/quicktime";
  if (ext === "pdf") return "application/pdf";
  if (ext === "svg") return "image/svg+xml";
  if (ext === "woff2") return "font/woff2";
  if (ext === "otf") return "font/otf";
  if (ext === "ttf") return "font/ttf";
  return "application/octet-stream";
}

export async function fileExists(key: string): Promise<boolean> {
  try {
    await stat(path.join(MEDIA_DIR, safeFilename(key)));
    return true;
  } catch {
    return false;
  }
}

export async function readLocalMedia(key: string): Promise<Buffer | null> {
  try {
    return await readFile(path.join(MEDIA_DIR, safeFilename(key)));
  } catch {
    return null;
  }
}

export async function saveLocalMedia(key: string, bytes: Buffer): Promise<void> {
  const file = path.join(MEDIA_DIR, safeFilename(key));
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, bytes);
}

export async function saveRemoteMedia(key: string, bytes: Buffer): Promise<void> {
  if (!supabaseConfigured()) return;
  const url = `${supabaseUrl()!.replace(/\/$/, "")}/storage/v1/object/ads/${encodeURIComponent(safeFilename(key))}`;
  const response = await fetch(url, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": contentTypeFor(key),
      "x-upsert": "true",
    },
    body: new Uint8Array(bytes),
  });
  if (!response.ok) {
    const detail = (await response.text()).slice(0, 240);
    throw new Error(`Storage upload failed (${response.status}). ${detail}`);
  }
}

const signedCache = new Map<string, { url: string; exp: number }>();
let service: SupabaseClient | null = null;

function serviceClient(): SupabaseClient | null {
  if (!supabaseConfigured()) return null;
  if (!service) {
    service = createClient(supabaseUrl()!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }
  return service;
}

/** Short-lived signed URL for a private object in the `ads` bucket. The browser loads the file from Storage; the service role never reaches the client. `width` asks Storage for a resized rendition when that transform is available. */
export async function signedMediaUrl(key: string, expiresIn = 180, width?: number): Promise<string | null> {
  const objectKey = safeFilename(key);
  const cacheKey = `${objectKey}:${expiresIn}:${width ?? "full"}`;
  const cached = signedCache.get(cacheKey);
  if (cached && cached.exp > Date.now() + 15_000) return cached.url;
  const supabase = serviceClient();
  if (!supabase) return null;
  const transform = width ? { width, quality: 70, resize: "contain" as const } : undefined;
  const { data, error } = await supabase.storage.from("ads").createSignedUrl(objectKey, expiresIn, transform ? { transform } : undefined);
  if (error || !data?.signedUrl) return null;
  signedCache.set(cacheKey, { url: data.signedUrl, exp: Date.now() + expiresIn * 1000 });
  return data.signedUrl;
}

/** A one-time URL the browser uploads a file to, straight into the private bucket. Keeps large files off the function body limit. */
export async function signedUploadUrl(key: string): Promise<string | null> {
  const supabase = serviceClient();
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from("ads").createSignedUploadUrl(safeFilename(key), { upsert: true });
  if (error || !data?.signedUrl) return null;
  return data.signedUrl;
}

/** Bytes of a stored object: local media first, then the bucket. */
export async function readStoredMedia(key: string): Promise<Buffer | null> {
  const objectKey = safeFilename(key);
  const local = await readLocalMedia(objectKey);
  if (local) return local;
  const supabase = serviceClient();
  if (!supabase) return null;
  const { data, error } = await supabase.storage.from("ads").download(objectKey);
  if (error || !data) return null;
  return Buffer.from(await data.arrayBuffer());
}
