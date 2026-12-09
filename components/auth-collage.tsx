import { Poster } from "@/components/poster";
import type { Ad } from "@/lib/types";

export type CollageAd = Pick<Ad, "id" | "company" | "hook" | "platform" | "format" | "mediaType">;

export function AuthCollage({ ads }: { ads: CollageAd[] }) {
  return (
    <div className="grid h-full grid-cols-3 grid-rows-3 content-center gap-3 rounded-[20px] bg-[#f2f2f2] p-6">
      {ads.map((ad) => (
        <div key={ad.id} className="aspect-square overflow-hidden rounded-[10px] shadow-[0_0_0_1px_#0000000d,0_1px_3px_#0a0a0a0d]">
          <Poster ad={ad} />
        </div>
      ))}
    </div>
  );
}
