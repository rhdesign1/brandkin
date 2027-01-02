"use client";

import { useEffect, useRef, useState } from "react";
import { Poster } from "@/components/poster";
import type { Ad } from "@/lib/types";
import { previewSrc } from "@/lib/preview";

function scrollRoot(node: HTMLElement): Element | null {
  let current = node.parentElement;
  while (current) {
    const style = getComputedStyle(current);
    if (style.overflowY === "auto" || style.overflowY === "scroll" || style.overflow === "auto" || style.overflow === "scroll") return current;
    current = current.parentElement;
  }
  return null;
}

function useNear(defer: boolean) {
  const ref = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(!defer);
  useEffect(() => {
    if (!defer) return;
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setNear(true);
        observer.disconnect();
      }
    }, { root: scrollRoot(node), rootMargin: "800px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [defer]);
  return { ref, near };
}

export function Creative({
  ad,
  serveMedia,
  frameClass = "aspect-[4/5]",
  fit = "natural",
  mediaClassName,
  onIntrinsic,
  lazy = false,
  priority = false,
}: {
  ad: Ad;
  serveMedia: boolean;
  /** Aspect of a placeholder creative. Real files use their own ratio when fit is natural. */
  frameClass?: string;
  fit?: "natural" | "fill" | "contain" | "cover";
  mediaClassName?: string;
  onIntrinsic?: (width: number, height: number) => void;
  /** Leave the file request until the card is near the scrollport. */
  lazy?: boolean;
  /** First-row card: request the thumbnail immediately. */
  priority?: boolean;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const image = useRef<HTMLImageElement>(null);
  const report = useRef(onIntrinsic);
  report.current = onIntrinsic;
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const showFile = Boolean(ad.storageKey && !failed && (serveMedia || ad.mediaAvailable));
  const encoded = ad.storageKey ? encodeURIComponent(ad.storageKey) : "";
  const thumb = priority ? 640 : 480;
  const src = !ad.storageKey ? "" : ad.mediaType === "video" ? `/api/media/${encoded}` : previewSrc(ad.storageKey, thumb);
  const defer = lazy && !priority;
  const { ref: nearRef, near } = useNear(defer);
  const showMedia = showFile && near;
  const knownSize = Boolean(ad.width && ad.height);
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
    if (!showMedia || ad.mediaType === "video") return;
    const el = image.current;
    if (!el?.complete) return;
    if (el.naturalWidth > 0) setReady(true);
    else setFailed(true);
  }, [showMedia, src, ad.mediaType]);

  if (fit === "cover") {
    return (
      <div ref={nearRef} className="relative h-full w-full bg-muted">
        {!ready || failed ? <div className="absolute inset-0"><Poster ad={ad} /></div> : null}
        {showMedia && ad.mediaType === "video" ? (
          <>
            <video
              ref={video}
              src={src}
              muted
              playsInline
              loop
              preload={priority ? "metadata" : "none"}
              {...shield}
              className={`hdr-limit absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-200 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
              onLoadedData={() => {
                const el = video.current;
                if (!knownSize && el?.videoWidth && el.videoHeight) report.current?.(el.videoWidth, el.videoHeight);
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
        {showMedia && ad.mediaType !== "video" ? (
          <img
            ref={image}
            src={src}
            alt=""
            width={ad.width ?? undefined}
            height={ad.height ?? undefined}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            {...shield}
            className={`hdr-limit absolute inset-0 h-full w-full object-cover select-none transition-opacity duration-200 motion-reduce:transition-none ${ready ? "opacity-100" : "opacity-0"}`}
            onLoad={(event) => {
              const el = event.currentTarget;
              if (!knownSize && el.naturalWidth && el.naturalHeight) report.current?.(el.naturalWidth, el.naturalHeight);
              if (el.naturalWidth > 0) setReady(true);
              else setFailed(true);
            }}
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
      width={ad.width ?? undefined}
      height={ad.height ?? undefined}
      loading="lazy"
      decoding="async"
      {...shield}
      className={`hdr-limit select-none ${mediaClassName ?? (fit === "fill" ? "h-full w-full object-cover" : fit === "contain" ? "h-full w-full object-contain" : "block h-auto w-full")}`}
      onError={() => setFailed(true)}
    />
  );
}
