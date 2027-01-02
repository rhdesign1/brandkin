"use client";

import Link from "next/link";
import { useMemo, useState, type ChangeEvent } from "react";
import { BrandMark } from "@/components/brand-mark";
import { SearchIcon } from "@/components/filter-column-icons";
import { RefThumb } from "@/components/ref-thumb";
import { LinkButton, SegmentedControl, TextInput } from "@/components/ws";
import type { Brand } from "@/lib/brands";
import { valueLabel } from "@/lib/taxonomy";

const LETTERS = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ", "#"];
const STAGES = [
  ["all", "All stages"],
  ["seed_early", "Early-stage"],
  ["scaleup", "Scale-up"],
  ["enterprise", "Late-stage / Enterprise"],
] as const;

/** Where a brand is filed: its first letter, or "#" for a name that starts with a digit or a sign. */
function letterOf(name: string): string {
  const first = name.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(first) ? first : "#";
}

function libraryHref(brand: Brand): string {
  return `/?company=${encodeURIComponent(brand.name)}`;
}

function about(brand: Brand): string {
  return [
    brand.industry ? valueLabel("industry_code", brand.industry) : null,
    brand.stage ? valueLabel("advertiser_stage", brand.stage) : null,
    `${brand.count} ${brand.count === 1 ? "ad" : "ads"}`,
  ].filter(Boolean).join(" · ");
}

/** Every brand in the library, A to Z, each with a few of its ads and the way into all of them. */
export function BrandsBrowser({ brands, serveMedia }: { brands: Brand[]; serveMedia: boolean }) {
  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<(typeof STAGES)[number][0]>("all");
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return brands.filter((brand) => (!words || brand.name.toLowerCase().includes(words)) && (stage === "all" || brand.stage === stage));
  }, [brands, query, stage]);
  const groups = useMemo(() => {
    const byLetter = new Map<string, Brand[]>();
    for (const brand of shown) {
      const letter = letterOf(brand.name);
      byLetter.set(letter, [...(byLetter.get(letter) ?? []), brand]);
    }
    return LETTERS.filter((letter) => byLetter.has(letter)).map((letter) => ({ letter, brands: byLetter.get(letter) ?? [] }));
  }, [shown]);
  const present = new Set(groups.map((group) => group.letter));

  return (
    <div className="brands-page">
      <header className="brands-head">
        <div className="min-w-0">
          <h1 className="typography-title-md text-ws-static-strong">Brands</h1>
          <p className="typography-body-sm text-ws-static-subtle mt-ws-2">Every brand in the library, with its ads.</p>
        </div>
        <div className="brands-search">
          <TextInput>
            <TextInput.Prefix inner>
              <TextInput.Icon icon={SearchIcon} />
            </TextInput.Prefix>
            <TextInput.Input type="search" aria-label="Search brands" placeholder="Search brands" value={query} onChange={(event: ChangeEvent<HTMLInputElement>) => setQuery(event.target.value)} />
          </TextInput>
        </div>
      </header>

      <div className="brands-tools">
        <SegmentedControl aria-label="Company stage" size="sm" value={stage} onValueChange={(next) => setStage(next as typeof stage)}>
          {STAGES.map(([code, label]) => <SegmentedControl.Item key={code} value={code}>{label}</SegmentedControl.Item>)}
        </SegmentedControl>
        <p className="typography-body-sm text-ws-static-subtle tabular-nums">{shown.length} {shown.length === 1 ? "brand" : "brands"}</p>
      </div>

      <nav aria-label="Brands by letter" className="brands-letters">
        {LETTERS.map((letter) => present.has(letter) ? (
          <a key={letter} href={`#brands-${letter === "#" ? "other" : letter}`}>{letter}</a>
        ) : (
          <span key={letter} aria-hidden>{letter}</span>
        ))}
      </nav>

      {groups.length ? groups.map((group) => (
        <section key={group.letter} id={`brands-${group.letter === "#" ? "other" : group.letter}`} aria-label={group.letter === "#" ? "Other" : group.letter} className="brands-group">
          <h2 className="brands-letter">{group.letter}</h2>
          <ul>
            {group.brands.map((brand) => (
              <li key={brand.name} className="brand-row">
                <Link href={libraryHref(brand)} className="brand-row-who">
                  <BrandMark company={brand.name} size="app" />
                  <span className="min-w-0">
                    <span className="brand-row-name">{brand.name}</span>
                    <span className="brand-row-about">{about(brand)}</span>
                  </span>
                </Link>
                {serveMedia && brand.samples.length ? (
                  <Link href={libraryHref(brand)} aria-hidden tabIndex={-1} className="brand-row-ads">
                    {brand.samples.map((sample) => (
                      <RefThumb key={sample.id} src={`/api/media/preview/${encodeURIComponent(sample.storageKey)}`} company={brand.name} className="brand-row-ad" />
                    ))}
                  </Link>
                ) : null}
                <LinkButton href={libraryHref(brand)} variant="secondary" size="sm" className="brand-row-go">Explore ads</LinkButton>
              </li>
            ))}
          </ul>
        </section>
      )) : (
        <p className="typography-body-sm text-ws-static-subtle py-ws-14">No brand matches. Try another name or stage.</p>
      )}
    </div>
  );
}
