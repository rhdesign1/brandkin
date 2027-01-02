"use client";

import {
  ArrowDown01Icon,
  Building01Icon,
  Calendar01Icon,
  CarouselHorizontalIcon,
  ChartIncreaseIcon,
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
import { Hi, hi } from "@/components/hugeicon";

export const FORMAT_ICON: Record<string, ReturnType<typeof hi>> = {
  "single image": hi(Image01Icon),
  carousel: hi(CarouselHorizontalIcon),
  video: hi(Video01Icon),
  document: hi(File01Icon),
  "thought leader": hi(UserStarIcon),
  event: hi(Calendar01Icon),
  text: hi(TextIcon),
  other: hi(ShapesIcon),
};

export const FACET_ICON: Record<string, ReturnType<typeof hi>> = {
  industry_code: hi(Building01Icon),
  advertiser_stage: hi(ChartIncreaseIcon),
  archetype: hi(ShapesIcon),
  hook_type: hi(QuoteUpIcon),
  platform: hi(SmartPhone01Icon),
  format: hi(Image01Icon),
  color_tags: hi(ColorsIcon),
};

export const SearchIcon = hi(Search01Icon);

/** Hides the chevron Wideset draws inside Accordion.Trigger. */
export const FILTER_TRIGGER = "[&>svg]:hidden";

export function FilterChevron() {
  return (
    <span className="ml-auto inline-flex shrink-0 transition-transform duration-150 ease-out group-data-[state=open]/trigger:rotate-180 motion-reduce:transition-none">
      <Hi icon={ArrowDown01Icon} size={20} className="text-ws-dynamic-on-secondary-default size-ws-11" />
    </span>
  );
}
