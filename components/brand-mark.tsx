"use client";

import { useState } from "react";

export function companyDomain(company: string): string | null {
  const text = company.trim();
  if (!text) return null;
  const explicit = text.match(/\b((?:[a-z0-9-]+\.)+[a-z]{2,})\b/i);
  if (explicit) return explicit[1].toLowerCase().replace(/^www\./, "");
  const slug = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (slug.length < 2) return null;
  return `${slug}.com`;
}

/** A company's logo. "tile" is the larger app-icon style for lists of companies. */
export function BrandMark({ company, size = "sm" }: { company: string; size?: "sm" | "round" | "tile" }) {
  const domain = companyDomain(company);
  const [failed, setFailed] = useState(!domain);
  const letter = (company.trim().charAt(0) || "?").toUpperCase();
  if (size === "tile" || size === "round") {
    const frame = size === "tile" ? "size-ws-16 rounded-ws-control-lg" : "size-ws-12 rounded-ws-control-full";
    return (
      <span aria-hidden className={`grid shrink-0 place-items-center overflow-hidden border border-ws-static-subtle bg-ws-static-container ${frame}`}>
        {failed || !domain ? (
          <span className={size === "tile" ? "typography-label-strong-md text-ws-static-strong" : "typography-label-strong-sm text-ws-static-strong"}>{letter}</span>
        ) : (
          <img
            src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`}
            alt=""
            width={40}
            height={40}
            className="size-full object-cover"
            onError={() => setFailed(true)}
            onLoad={(event) => {
              if (event.currentTarget.naturalWidth > 0 && event.currentTarget.naturalWidth <= 16) setFailed(true);
            }}
          />
        )}
      </span>
    );
  }
  if (failed || !domain) {
    return (
      <span aria-hidden className="grid size-5 shrink-0 place-items-center rounded-full bg-white text-[10px] font-semibold text-neutral-900">
        {letter}
      </span>
    );
  }
  return (
    <img
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`}
      alt=""
      width={20}
      height={20}
      className="size-5 shrink-0 rounded-full bg-white object-cover"
      onError={() => setFailed(true)}
      onLoad={(event) => {
        if (event.currentTarget.naturalWidth > 0 && event.currentTarget.naturalWidth <= 16) setFailed(true);
      }}
    />
  );
}
