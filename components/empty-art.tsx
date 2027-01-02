import type { IconSvgElement } from "@hugeicons/react";
import { Hi } from "@/components/hugeicon";
import { Bookmark01Icon, FilterIcon, Image01Icon, Plug01Icon, Radar01Icon, Search01Icon, SparklesIcon, Tick02Icon, ViewOffSlashIcon } from "@hugeicons/core-free-icons";

/** Two marks Hugeicons has no bare version of: an exclamation mark and an open ring that turns. */
const AlertMark: IconSvgElement = [
  ["path", { d: "M12 5V13", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", key: "0" }],
  ["path", { d: "M12 18.5V18.6", stroke: "currentColor", strokeLinecap: "round", strokeLinejoin: "round", key: "1" }],
];
const LoaderMark: IconSvgElement = [
  ["circle", { cx: "12", cy: "12", r: "9", stroke: "currentColor", strokeOpacity: "0.28", key: "0" }],
  ["path", { d: "M12 3A9 9 0 0 1 21 12", stroke: "currentColor", strokeLinecap: "round", key: "1" }],
];

type Card = { kind: "ad" | "company"; ghost?: boolean };
type Figure = { icon: IconSvgElement; fan?: { sides: Card; middle: Card }; busy?: boolean };

const ad: Card = { kind: "ad" };
const company: Card = { kind: "company" };
const noAd: Card = { kind: "ad", ghost: true };
const noCompany: Card = { kind: "company", ghost: true };

/** What is drawn above each empty state (Figma 264:315). A figure without a fan is a pile of waiting cards. */
const FIGURES = {
  saved: { icon: Bookmark01Icon, fan: { sides: ad, middle: ad } },
  generated: { icon: SparklesIcon, fan: { sides: ad, middle: ad } },
  filtered: { icon: FilterIcon, fan: { sides: noAd, middle: noAd } },
  search: { icon: Search01Icon, fan: { sides: noAd, middle: noAd } },
  queue: { icon: Tick02Icon },
  radar: { icon: Radar01Icon, fan: { sides: company, middle: company } },
  adding: { icon: LoaderMark, fan: { sides: company, middle: company }, busy: true },
  reading: { icon: LoaderMark, fan: { sides: ad, middle: company }, busy: true },
  quiet: { icon: ViewOffSlashIcon, fan: { sides: noAd, middle: company } },
  failed: { icon: AlertMark, fan: { sides: noAd, middle: company } },
  setup: { icon: Plug01Icon, fan: { sides: noCompany, middle: noCompany } },
  pictures: { icon: Image01Icon, fan: { sides: noAd, middle: ad } },
} satisfies Record<string, Figure>;

export type EmptyArtName = keyof typeof FIGURES;

function MiniCard({ kind, ghost, at }: Card & { at: "left" | "middle" | "right" }) {
  return (
    <span className="empty-card" data-kind={kind} data-at={at} data-ghost={ghost ? "" : undefined}>
      <i /><i /><i />{kind === "company" ? <i /> : null}
    </span>
  );
}

/** Only a picture: the title under it says the same in words. */
export function EmptyArt({ name }: { name: EmptyArtName }) {
  const { icon, fan, busy }: Figure = FIGURES[name];
  return (
    <div className="empty-figure" data-busy={busy ? "" : undefined} data-pile={fan ? undefined : ""} aria-hidden="true">
      {fan ? (
        <>
          <MiniCard {...fan.sides} at="left" />
          <MiniCard {...fan.sides} at="right" />
          <MiniCard {...fan.middle} at="middle" />
        </>
      ) : (
        <>
          <span className="empty-queue" />
          <span className="empty-queue" />
          <span className="empty-queue"><i /><i /><i /></span>
        </>
      )}
      <span className="empty-badge"><Hi icon={icon} size={16} /></span>
    </div>
  );
}
