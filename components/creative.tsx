"use client";

import { useRef, useState } from "react";
import { Poster } from "@/components/poster";
import type { Ad } from "@/lib/types";

export function Creative({
  ad,
  serveMedia,
  frameClass = "aspect-[4/5]",
  fit = "natural",
  mediaClassName,
}: {
  ad: Ad;
  serveMedia: boolean;
  /** Aspect of a placeholder creative. Real files use their own ratio when fit is natural. */
  frameClass?: string;
  fit?: "natural" | "fill" | "contain";
  mediaClassName?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const showFile = Boolean(ad.storageKey && !failed && (serveMedia || ad.mediaAvailable));
  if (!showFile || !ad.storageKey) {
    return (
      <div className={`relative overflow-hidden ${fit === "natural" ? frameClass : "h-full w-full"}`}>
        <div className="absolute inset-0">
          <Poster ad={ad} />
        </div>
      </div>
    );
  }
  const src = `/api/media/${encodeURIComponent(ad.storageKey)}`;
  if (ad.mediaType === "video") {
    return (
      <div className={fit === "natural" ? "relative" : "relative h-full w-full"}>
        <video
          ref={video}
          src={src}
          muted
          playsInline
          loop
          preload="metadata"
          controls={fit !== "natural"}
          autoPlay={fit !== "natural"}
          className={mediaClassName ?? (fit === "fill" ? "h-full w-full object-cover" : fit === "contain" ? "h-full w-full object-contain" : "block h-auto w-full")}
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
      className={mediaClassName ?? (fit === "fill" ? "h-full w-full object-cover" : fit === "contain" ? "h-full w-full object-contain" : "block h-auto w-full")}
      onError={() => setFailed(true)}
    />
  );
}
