"use client";

import type { ReactNode } from "react";
import {
  RiBuilding2Line,
  RiColorFilterLine,
  RiDoubleQuotesL,
  RiImageLine,
  RiSearchLine,
  RiShapesLine,
  RiSmartphoneLine,
  type RemixiconComponentType,
} from "@remixicon/react";
import { FilterPop } from "@/components/filter-pop";

const ICONS: Record<string, RemixiconComponentType> = {
  archetype: RiShapesLine,
  format: RiImageLine,
  industry_code: RiBuilding2Line,
  hook_type: RiDoubleQuotesL,
  platform: RiSmartphoneLine,
  color_tags: RiColorFilterLine,
};

export function LibraryRail({
  items,
  search,
}: {
  items: { key: string; label: string; on: boolean; panel: ReactNode }[];
  search: ReactNode;
}) {
  return (
    <>
      {items.map((item) => {
        const icon = ICONS[item.key];
        if (!icon) return null;
        return <FilterPop key={item.key} label={item.label} on={item.on} icon={icon} panel={item.panel} />;
      })}
      <FilterPop label="Search" icon={RiSearchLine} panel={search} />
    </>
  );
}
