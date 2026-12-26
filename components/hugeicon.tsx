"use client";

import { HugeiconsIcon, type HugeiconsIconProps, type IconSvgElement } from "@hugeicons/react";

type SlotProps = Omit<HugeiconsIconProps, "icon" | "strokeWidth">;

/** Every mark draws the same line as the main navigation, whatever its size: see `.line-icon` in globals.css. */
const LINE = "line-icon";

/** A Hugeicons component Wideset can take in an `icon` prop. Size comes from the class Wideset adds. */
export function hi(icon: IconSvgElement) {
  function Icon({ className, ...props }: SlotProps) {
    return <HugeiconsIcon icon={icon} strokeWidth={1.5} className={className ? `${LINE} ${className}` : LINE} {...props} />;
  }
  return Icon;
}

/** A Hugeicons mark at an explicit pixel size, for places that are not a Wideset icon slot. */
export function Hi({ icon, className, size = 16 }: { icon: IconSvgElement; className?: string; size?: number }) {
  return <HugeiconsIcon icon={icon} size={size} strokeWidth={1.5} className={className ? `${LINE} ${className}` : LINE} />;
}
