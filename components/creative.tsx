"use client";

import { useEffect, useRef, useState } from "react";
import { Poster } from "@/components/poster";
import type { Ad } from "@/lib/types";

export function Creative({
  ad,
  serveMedia,
  frameClass = "aspect-[4/5]",
  fit = "natural",
  mediaClassName,
  onIntrinsic,
  lazy = false,
}: {
  ad: Ad;
  serveMedia: boolean;
  /** Aspect of a placeholder creative. Real files use their own ratio when fit is natural. */
  frameClass?: string;
  fit?: "natural" | "fill" | "contain" | "cover";
  mediaClassName?: string;
  onIntrinsic?: (width: number, height: number) => void;
  /** Leave the file request until the browser is about to show the image. */
  lazy?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const report = useRef(onIntrinsic);
  report.current = onIntrinsic;
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const showFile = Boolean(ad.storageKey && !failed && (serveMedia || ad.mediaAvailable));
  const encoded = ad.storageKey ? encodeURIComponent(ad.storageKey) : "";
  const src = !encoded ? "" : ad.mediaType === "video" ? `/api/media/${encoded}` : `/api/media/preview/${encoded}`;
  const shield = {
    draggable: false as const,
    onContextMenu: (event: React.MouseEvent) => event.preventDefault(),
    onDragStart: (event: React.DragEvent) => event.preventDefault(),
  };

  useEffect(() => {
    setReady(false);
    setFailed(false);
  }, [src]);

  useEffect(() => {
    if (fit !== "cover" || ad.mediaType === "video") return;
    const el = image.current;
    if (!el) return;
    let cancel = false;
    const reveal = () => {
      if (cancel || !el.naturalWidth || !el.naturalHeight) return;
      report.current?.(el.naturalWidth, el.naturalHeight);
      el.decode().then(() => { if (!cancel) setReady(true); }).catch(() => { if (!cancel) setReady(true); });
    };
    if (el.complete) reveal();
    else el.addEventListener("load", reveal, { once: true });
    return () => { cancel = true; };
  }, [fit, src, ad.mediaType]);

  if (fit === "cover") {
    return (
      <div className="relative h-full w-full bg-muted">
        {!showFile ? <div className="absolute inset-0"><Poster ad={ad} /></div> : null}
        {showFile && !ready && !failed ? <div className="card-shimmer pointer-events-none absolute inset-0" aria-hidden /> : null}
        {showFile && ad.mediaType === "video" ? (
          <>
            <video
              ref={video}
              src={src}
              muted
              playsInline
              loop
              preload={lazy ? "none" : "metadata"}
              {...shield}
              className={`hdr-limit absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-200 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
              onLoadedData={() => {
                const el = video.current;
                if (el?.videoWidth && el.videoHeight) report.current?.(el.videoWidth, el.videoHeight);
                setReady(true);
              }}
              onError={() => setFailed(true)}
              onMouseEnter={() => void video.current?.play().catch(() => undefined)}
              onMouseLeave={() => {
                if (!video.current) return;
                video.current.pause();
                video.current.currentTime = 0;
              }}
            />
            <span className="pointer-events-none absolute right-2.5 bottom-2.5 grid size-7 place-items-center rounded-full bg-brand text-xs text-brand-foreground">▶</span>
          </>
        ) : null}
        {showFile && ad.mediaType !== "video" ? (
          <img
            ref={image}
            src={src}
            alt=""
            width={ad.width ?? undefined}
            height={ad.height ?? undefined}
            loading={lazy ? "lazy" : undefined}
            decoding="async"
            {...shield}
            className={`hdr-limit absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-200 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
            onError={() => setFailed(true)}
          />
        ) : null}
      </div>
    );
  }

  if (!showFile || !ad.storageKey) {
    return (
      <div className={`relative overflow-hidden ${fit === "natural" ? frameClass : "h-full w-full"}`}>
        <div className="absolute inset-0">
          <Poster ad={ad} />
        </div>
      </div>
    );
  }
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
          {...shield}
          className={`hdr-limit select-none ${mediaClassName ?? (fit === "fill" ? "h-full w-full object-cover" : fit === "contain" ? "h-full w-full object-contain" : "block h-auto w-full")}`}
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
      {...shield}
      className={`hdr-limit select-none ${mediaClassName ?? (fit === "fill" ? "h-full w-full object-cover" : fit === "contain" ? "h-full w-full object-contain" : "block h-auto w-full")}`}
      onError={() => setFailed(true)}
    />
  );
}
