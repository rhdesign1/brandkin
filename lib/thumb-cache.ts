import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const DIR = path.join(tmpdir(), "adkin-thumbs");
const memory = new Map<string, Buffer>();
const MAX = 80;

export function thumbId(key: string, width: number, format: string): string {
  return createHash("sha1").update(`${key}|${width}|${format}|adkin-thumb-1`).digest("hex");
}

export async function readThumb(id: string): Promise<Buffer | null> {
  const hit = memory.get(id);
  if (hit) {
    memory.delete(id);
    memory.set(id, hit);
    return hit;
  }
  try {
    const bytes = await readFile(path.join(DIR, id));
    remember(id, bytes);
    return bytes;
  } catch {
    return null;
  }
}

export async function saveThumb(id: string, bytes: Buffer): Promise<void> {
  remember(id, bytes);
  await mkdir(DIR, { recursive: true });
  await writeFile(path.join(DIR, id), bytes);
}

function remember(id: string, bytes: Buffer) {
  memory.set(id, bytes);
  while (memory.size > MAX) {
    const oldest = memory.keys().next().value;
    if (!oldest) break;
    memory.delete(oldest);
  }
}
