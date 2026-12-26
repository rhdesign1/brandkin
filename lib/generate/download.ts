import { storedKit } from "@/lib/generate/stored-kit";
import { AD_FORMATS, type AdFormat, type GeneratedVariant } from "@/lib/generate/types";

function save(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}

/** The sizes an export makes: the ones the ad was made in, or every size for an ad that has one. */
export function exportSizes(variant: Pick<GeneratedVariant, "formats">): AdFormat[] {
  return variant.formats?.length ? variant.formats : AD_FORMATS;
}

export type FileType = "png" | "svg" | "html";

/** Every size of an ad as a file, drawn on the server the same way as the preview. Two at a time, saved in order. */
export async function downloadFiles(variant: GeneratedVariant, type: FileType): Promise<{ failed: string[]; missingFonts: string[] }> {
  const sizes = exportSizes(variant);
  const missing = new Set<string>();
  const kit = storedKit();
  const read = async (size: AdFormat): Promise<Blob | null> => {
    try {
      const response = await fetch("/api/generate/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ variant, formatId: size.id, type, kit }) });
      if (!response.ok) return null;
      for (const font of decodeURIComponent(response.headers.get("x-missing-fonts") ?? "").split(", ")) if (font) missing.add(font);
      return await response.blob();
    } catch {
      return null;
    }
  };
  const files: (Blob | null)[] = [];
  for (let at = 0; at < sizes.length; at += 2) files.push(...(await Promise.all(sizes.slice(at, at + 2).map(read))));
  files.forEach((blob, index) => { if (blob) save(blob, `${variant.id}-${sizes[index].id}.${type}`); });
  return { failed: sizes.filter((_, index) => !files[index]).map((size) => `${size.platform} ${size.label}`), missingFonts: [...missing] };
}
