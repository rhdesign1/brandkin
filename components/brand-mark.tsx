"use client";

import { useState } from "react";
import tiles from "@/data/brand-logos.json";
import { brandName, brandSlug } from "@/lib/brands";

/** Brands with a tile made by scripts/brand-logos.ts: the brand in lower case, and its colour. */
const TILES = tiles as Record<string, string>;

/** Where a company's site is when it is not its name with ".com": the logo is asked for by domain. */
const DOMAINS: Record<string, string> = {
  "aikido security": "aikido.dev",
  aircall: "aircall.io",
  akeyless: "akeyless.io",
  "arcads ai": "arcads.ai",
  baseten: "baseten.co",
  "bonsai by zoom": "hellobonsai.com",
  "booz allen hamilton": "boozallen.com",
  breathe: "breathehr.com",
  "claude for business": "claude.com",
  "common room": "commonroom.io",
  elastic: "elastic.co",
  fathom: "fathom.ai",
  filestage: "filestage.io",
  "fin ai": "fin.ai",
  gong: "gong.io",
  "grafana labs": "grafana.com",
  granola: "granola.ai",
  "grok by spacexai": "x.ai",
  harness: "harness.io",
  harvey: "harvey.ai",
  "hera video": "hera.video",
  ironclad: "ironcladapp.com",
  jasper: "jasper.ai",
  krisp: "krisp.ai",
  "libra by wolters kluwer": "wolterskluwer.com",
  lindy: "lindy.ai",
  linear: "linear.app",
  lovable: "lovable.dev",
  modulr: "modulrfinance.com",
  multiplier: "usemultiplier.com",
  nooks: "nooks.ai",
  numeric: "numeric.io",
  "openai for business": "openai.com",
  outreach: "outreach.io",
  "peec ai": "peec.ai",
  pendo: "pendo.io",
  pleo: "pleo.io",
  proxify: "proxify.io",
  rapyd: "rapyd.net",
  "relyance ai": "relyance.ai",
  "russell reynolds associates": "russellreynolds.com",
  sanity: "sanity.io",
  temso: "temso.ai",
  tinybird: "tinybird.co",
  "together ai": "together.ai",
  "usertesting by auros": "usertesting.com",
  vasco: "vasco.app",
  veed: "veed.io",
  "verizon business": "verizon.com",
  walnut: "walnut.io",
  wiz: "wiz.io",
  "workvivo by zoom": "workvivo.com",
  zeely: "zeely.ai",
};

/**
 * The brand's site, only where it is known to be the brand's: a tile could be made from it, so the address answered
 * with the brand's own icon. A guessed name.com that nobody checked is not shown as a fact.
 */
export function brandSite(company: string): string | null {
  return TILES[brandName(company).toLowerCase()] ? companyDomain(company) : null;
}

export function companyDomain(company: string): string | null {
  const text = company.trim();
  if (!text) return null;
  const known = DOMAINS[text.toLowerCase()] ?? DOMAINS[brandName(text).toLowerCase()];
  if (known) return known;
  const explicit = text.match(/\b((?:[a-z0-9-]+\.)+[a-z]{2,})\b/i);
  if (explicit) return explicit[1].toLowerCase().replace(/^www\./, "");
  const slug = text.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  if (slug.length < 2) return null;
  return `${slug}.com`;
}

/**
 * A company's logo. "tile" is the larger app-icon style for lists of companies. "app" is the raised app icon of the brand
 * strip and the brands page; its size comes from --logo-size on it or above it.
 */
export function BrandMark({ company, size = "sm" }: { company: string; size?: "sm" | "round" | "tile" | "app" }) {
  const domain = companyDomain(company);
  const [failed, setFailed] = useState(!domain);
  const letter = (company.trim().charAt(0) || "?").toUpperCase();
  if (size === "app") {
    // The brand's own colour edge to edge with its logo in the middle; a brand without a tile shows its initial.
    const brand = brandName(company);
    const color = TILES[brand.toLowerCase()];
    return (
      <span aria-hidden className="brand-logo" style={color ? { background: color } : undefined}>
        {color ? <img src={`/brand-logos/${brandSlug(brand)}.webp`} alt="" width={48} height={48} loading="lazy" decoding="async" /> : <span className="brand-logo-letter">{letter}</span>}
      </span>
    );
  }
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
