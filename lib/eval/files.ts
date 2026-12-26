import { readFile } from "node:fs/promises";
import path from "node:path";

/** A picture of the invented test brands. They ship with the app, so every version is drawn from the same ones. */
export async function evalFile(key: string): Promise<Buffer | null> {
  const name = key.match(/^eval\/([a-z-]+\.webp)$/)?.[1];
  return name ? readFile(path.join(process.cwd(), "lib", "eval", "assets", name)).catch(() => null) : null;
}
