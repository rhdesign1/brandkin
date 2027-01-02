"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { GridViewIcon } from "@hugeicons/core-free-icons";
import { BrandMark } from "@/components/brand-mark";
import { Hi } from "@/components/hugeicon";
import { useFilterSelection } from "@/components/library-query";

export type StripBrand = { name: string; count: number; href: string };

/**
 * The brands with the most ads, over the library: one click shows a brand's ads, a second click on it shows all again.
 * The last tile leads to every brand. Sizes are saas.design's strip as its own stylesheet gives them (48 px tiles in
 * 96 px columns, 8 px apart, 13 px names).
 */
export function BrandStrip({ brands, company, clearHref }: { brands: StripBrand[]; company: string; clearHref: string }) {
  const router = useRouter();
  const selection = useFilterSelection();
  const current = (selection?.filters.company ?? company).trim().toLowerCase();
  if (!brands.length) return null;
  return (
    <section aria-labelledby="brand-strip-title" className="brand-strip">
      <h2 id="brand-strip-title" className="brand-strip-title">Explore ads from</h2>
      <ul className="brand-strip-list">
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
        <li className="all">
          <Link href="/brands" className="brand-chip">
            <span aria-hidden className="brand-logo all"><Hi icon={GridViewIcon} size={22} /></span>
            <span className="brand-chip-name">All brands</span>
          </Link>
        </li>
      </ul>
    </section>
  );
}
