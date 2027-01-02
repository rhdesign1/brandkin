"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { GridViewIcon } from "@hugeicons/core-free-icons";
import { BrandMark } from "@/components/brand-mark";
import { Hi } from "@/components/hugeicon";
import { useFilterSelection } from "@/components/library-query";

export type StripBrand = { name: string; count: number; href: string };

/**
 * The brands with the most ads, over the library: one click shows a brand's ads, a second click on it shows all again.
 * The row runs to its end: it holds as many brands as fit, spread evenly, and "All brands" closes it. Sizes are
 * saas.design's strip as its own stylesheet gives them (48 px tiles in 96 px columns, 13 px names).
 */
export function BrandStrip({ brands, company, clearHref }: { brands: StripBrand[]; company: string; clearHref: string }) {
  const router = useRouter();
  const selection = useFilterSelection();
  const list = useRef<HTMLUListElement>(null);
  const current = (selection?.filters.company ?? company).trim().toLowerCase();
  // The list wraps and shows its first row only. What fell to a later row is out of sight, so it is out of reach too.
  useEffect(() => {
    const node = list.current;
    if (!node) return;
    const settle = () => {
      const items = [...node.children] as HTMLElement[];
      const first = items[0]?.offsetTop ?? 0;
      for (const item of items) item.inert = item.offsetTop > first;
    };
    settle();
    const sizes = new ResizeObserver(settle);
    sizes.observe(node);
    return () => sizes.disconnect();
  }, [brands.length]);
  if (!brands.length) return null;
  return (
    <section aria-labelledby="brand-strip-title" className="brand-strip">
      <h2 id="brand-strip-title" className="brand-strip-title">Explore ads from</h2>
      <div className="brand-strip-row">
        <ul ref={list} className="brand-strip-list">
          {brands.map((brand) => {
            const active = current === brand.name.toLowerCase();
            return (
              <li key={brand.name} className={current && !active ? "dim" : undefined}>
                <button
                  type="button"
                  className="brand-chip"
                  aria-pressed={active}
                  title={`${brand.name}, ${brand.count} ${brand.count === 1 ? "ad" : "ads"}`}
                  onClick={() => {
                    if (selection) selection.patch({ company: active ? "" : brand.name, ad: null });
                    else router.push(active ? clearHref : brand.href);
                  }}
                >
                  <BrandMark company={brand.name} size="app" />
                  <span className="brand-chip-name">{brand.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <Link href="/brands" className="brand-chip all">
          <span aria-hidden className="brand-logo all"><Hi icon={GridViewIcon} size={22} /></span>
          <span className="brand-chip-name">All brands</span>
        </Link>
      </div>
    </section>
  );
}
