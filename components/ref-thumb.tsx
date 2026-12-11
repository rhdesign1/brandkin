"use client";

import { useState } from "react";

const VIDEO = /\.(mp4|webm|mov)(\?.*)?$/i;

/** The preview route makes no stills from video, so a video reference shows its first frame from the media route instead. */
function sourceFor(src: string): { url: string; video: boolean } {
  const path = src.split("#")[0];
  if (!VIDEO.test(decodeURIComponent(path))) {
    // The library grid asks for 480 px previews; the same size comes back from cache.
    const sized = path.includes("/api/media/preview/") && !/[?&]w=/.test(path) ? `${path}${path.includes("?") ? "&" : "?"}w=480` : path;
    return { url: sized, video: false };
  }
  return { url: `${path.replace("/api/media/preview/", "/api/media/").replace(/\?.*$/, "")}#t=0.5`, video: true };
}

/** A library ad's thumbnail where it stands in as a reference: image or video frame, and its company's initial when neither loads. */
export function RefThumb({ src, company, className }: { src: string; company: string; className: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return <span className={`grid place-items-center bg-ws-static-container typography-label-sm text-ws-static-strong ${className}`}>{company.slice(0, 1)}</span>;
  }
  const { url, video } = sourceFor(src);
  if (video) {
    return <video src={url} muted playsInline preload="metadata" aria-hidden className={className} onError={() => setFailed(true)} />;
  }
  return <img src={url} alt="" className={className} onError={() => setFailed(true)} />;
}
