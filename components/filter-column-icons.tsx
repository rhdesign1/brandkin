"use client";

import {
  ArrowDown01Icon,
  Building01Icon,
  Calendar01Icon,
  CarouselHorizontalIcon,
  ColorsIcon,
  File01Icon,
  Image01Icon,
  QuoteUpIcon,
  Search01Icon,
  ShapesIcon,
  SmartPhone01Icon,
  TextIcon,
  UserStarIcon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import type { RemixiconComponentType } from "@remixicon/react";

/** Stroke-rounded Hugeicons, sized like the Wideset icon slot (16px). */
export function FilterIcon({ icon, className, size = 16 }: { icon: IconSvgElement; className?: string; size?: number }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.5} className={className} />;
}

function filterIcon(icon: IconSvgElement): RemixiconComponentType {
  function Icon({ className }: { className?: string }) {
    return <FilterIcon icon={icon} className={className} />;
  }
  return Icon;
}

export const FORMAT_ICON: Record<string, RemixiconComponentType> = {
  "single image": filterIcon(Image01Icon),
  carousel: filterIcon(CarouselHorizontalIcon),
  video: filterIcon(Video01Icon),
  document: filterIcon(File01Icon),
  "thought leader": filterIcon(UserStarIcon),
  event: filterIcon(Calendar01Icon),
  text: filterIcon(TextIcon),
  other: filterIcon(ShapesIcon),
};

export const FACET_ICON: Record<string, RemixiconComponentType> = {
  industry_code: filterIcon(Building01Icon),
  archetype: filterIcon(ShapesIcon),
  hook_type: filterIcon(QuoteUpIcon),
  platform: filterIcon(SmartPhone01Icon),
  format: filterIcon(Image01Icon),
  color_tags: filterIcon(ColorsIcon),
};

export const SearchIcon = filterIcon(Search01Icon);

/** Hides the Remix chevron Wideset draws inside Accordion.Trigger. */
export const FILTER_TRIGGER = "[&>svg]:hidden";

export function FilterChevron() {
  return (
    <span className="ml-auto inline-flex shrink-0 transition-transform duration-150 ease-out group-data-[state=open]/trigger:rotate-180 motion-reduce:transition-none">
      <FilterIcon icon={ArrowDown01Icon} size={20} className="text-ws-dynamic-on-secondary-default size-ws-11" />
    </span>
  );
}
