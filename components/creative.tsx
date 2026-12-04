"use client";

import { useRef, useState } from "react";
import { Poster } from "@/components/poster";
import type { Ad } from "@/lib/types";

export function Creative({ ad, serveMedia }: { ad: Ad; serveMedia: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [failed, setFailed] = useState(false);
  const showFile = Boolean(ad.storageKey && !failed && (serveMedia || ad.mediaAvailable));
  if (!showFile || !ad.storageKey) {
    return (
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <Poster ad={ad} />
      </div>
    );
  }
  const src = `/api/media/${encodeURIComponent(ad.storageKey)}`;
  if (ad.mediaType === "video") {
    return (
      <div className="relative aspect-[4/5] overflow-hidden bg-muted">
        <video
          ref={video}
          src={src}
          muted
          playsInline
          loop
          preload="metadata"
          className="h-full w-full object-contain"
          onError={() => setFailed(true)}
          onMouseEnter={() => void video.current?.play().catch(() => undefined)}
          onMouseLeave={() => {
            if (!video.current) return;
            video.current.pause();
            video.current.currentTime = 0;
          }}
        />
        <span className="pointer-events-none absolute right-2.5 bottom-2.5 grid size-7 place-items-center rounded-full bg-brand text-xs text-brand-foreground">▶</span>
      </div>
    );
  }
  return (
    <div className="relative aspect-[4/5] overflow-hidden bg-muted">
      <img src={src} alt="" className="h-full w-full object-contain" onError={() => setFailed(true)} />
    </div>
  );
}
