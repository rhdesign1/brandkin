"use client";

import { useRef, useState } from "react";
import { Poster } from "@/components/poster";
import type { Ad } from "@/lib/types";

export function Creative({
  ad,
  serveMedia,
  frameClass = "aspect-[4/5]",
  fit = "natural",
}: {
  ad: Ad;
  serveMedia: boolean;
  /** Aspect of a placeholder creative. Real files use their own ratio when fit is natural. */
  frameClass?: string;
  fit?: "natural" | "fill";
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const showFile = Boolean(ad.storageKey && !failed && (serveMedia || ad.mediaAvailable));
  if (!showFile || !ad.storageKey) {
    return (
      <div className={`relative overflow-hidden ${fit === "fill" ? "h-full w-full" : frameClass}`}>
        <div className="absolute inset-0">
          <Poster ad={ad} />
        </div>
      </div>
    );
  }
  const src = `/api/media/${encodeURIComponent(ad.storageKey)}`;
  if (ad.mediaType === "video") {
    return (
      <div className={fit === "fill" ? "relative h-full w-full" : "relative"}>
        <video
          ref={video}
          src={src}
          muted
          playsInline
          loop
          preload="metadata"
          controls={fit === "fill"}
          autoPlay={fit === "fill"}
          className={fit === "fill" ? "h-full w-full object-cover" : "block h-auto w-full"}
          onError={() => setFailed(true)}
          onMouseEnter={() => void video.current?.play().catch(() => undefined)}
          onMouseLeave={() => {
            if (fit === "fill" || !video.current) return;
            video.current.pause();
            video.current.currentTime = 0;
          }}
        />
        {fit === "natural" ? (
          <span className="pointer-events-none absolute right-2.5 bottom-2.5 grid size-7 place-items-center rounded-full bg-brand text-xs text-brand-foreground">▶</span>
        ) : null}
      </div>
    );
  }
  return (
    <img
      src={src}
      alt=""
      className={fit === "fill" ? "h-full w-full object-cover" : "block h-auto w-full"}
      onError={() => setFailed(true)}
    />
  );
}
