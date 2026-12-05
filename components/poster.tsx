import type { Ad } from "@/lib/types";
import { valueLabel, valueTitle } from "@/lib/taxonomy";

function hue(seed: string): number {
  let hash = 0;
  for (let index = 0; index < seed.length; index += 1) hash = (hash * 33 + seed.charCodeAt(index)) >>> 0;
  return hash % 360;
}

/** Placeholder creative. The hue comes from the brand name; every other colour is a theme token. */
export function Poster({ ad }: { ad: Pick<Ad, "id" | "company" | "hook" | "platform" | "format" | "mediaType"> }) {
  const tone = hue(ad.company || ad.id);
  const hook = ad.hook?.trim();
  return (
    <div
      className="flex h-full w-full flex-col p-3"
      style={{ background: `oklch(0.94 0.03 ${tone})`, color: `oklch(0.28 0.04 ${tone})` }}
    >
      <div className="flex justify-between font-mono text-[10px] tracking-widest uppercase opacity-70">
        <span title={valueTitle("platform", ad.platform)}>{valueLabel("platform", ad.platform)}</span>
        <span title={ad.mediaType === "video" ? "video" : valueTitle("format", ad.format)}>{ad.mediaType === "video" ? "Video" : valueLabel("format", ad.format)}</span>
      </div>
      {hook ? (
        <p className="my-auto font-serif text-[1.35rem] leading-none tracking-tight">{hook}</p>
      ) : (
        <p className="mt-auto text-lg font-semibold tracking-tight">{ad.company}</p>
      )}
      {hook ? <p className="mt-auto font-mono text-[10px] tracking-widest uppercase">{ad.company}</p> : <p className="mt-2 font-mono text-[10px] tracking-widest uppercase opacity-70">Untagged</p>}
    </div>
  );
}
