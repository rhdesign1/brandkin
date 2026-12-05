import {
  Building2,
  Calendar,
  FileText,
  Film,
  GalleryHorizontal,
  Image as ImageIcon,
  MonitorSmartphone,
  Palette,
  Quote,
  Shapes,
  Type,
  UserRound,
  type LucideIcon,
} from "lucide-react";

export const ICON_STROKE = 1.75;

export const FACET_ICON: Record<string, LucideIcon> = {
  industry_code: Building2,
  archetype: Shapes,
  hook_type: Quote,
  platform: MonitorSmartphone,
  format: ImageIcon,
  color_tags: Palette,
};

export const FORMAT_ICON: Record<string, LucideIcon> = {
  "single image": ImageIcon,
  carousel: GalleryHorizontal,
  video: Film,
  document: FileText,
  "thought leader": UserRound,
  event: Calendar,
  text: Type,
  other: Shapes,
};

export const SWATCH: Record<string, string> = {
  neutral_light: "#f4f4f5",
  neutral_dark: "#18181b",
  blue: "#3b82f6",
  green: "#22c55e",
  yellow_lime: "#bef264",
  orange_red: "#f97316",
  pink_purple: "#d946ef",
  multicolor: "conic-gradient(#ef4444, #eab308, #22c55e, #3b82f6, #d946ef, #ef4444)",
};

export function LinkedInMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0" fill="currentColor">
      <path d="M4.98 3.5C4.98 4.88 3.88 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1s2.48 1.12 2.48 2.5zM.5 8.5h4V24h-4V8.5zM8.5 8.5h3.8v2.1h.1c.5-1 1.8-2.1 3.8-2.1 4 0 4.8 2.6 4.8 6V24h-4v-7.7c0-1.8 0-4.1-2.5-4.1s-2.9 2-2.9 4V24h-4V8.5z" />
    </svg>
  );
}

export function MetaMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-4 shrink-0" fill="currentColor">
      <path d="M6.9 8.2c-1.6 2.6-3.3 6.6-3.3 6.6-.5 1.2.2 2.2 1.5 2.2.8 0 1.3-.4 1.8-1.3l.8-1.6c.5 1.1 1.3 1.7 2.4 1.7 2.2 0 3.6-2.2 4.6-4.4.8 1.6 1.6 2.6 2.8 2.6 1.6 0 2.7-1.4 3.6-3.4.4-.8.7-1.6.9-2.2.3-1-.2-1.8-1.2-1.8-.7 0-1.2.5-1.6 1.4-.8 1.8-1.6 3.4-2.2 3.4-.4 0-.8-.6-1.5-2.1L13.2 5.4c-.4-.8-1-1.4-2-1.4s-1.7.7-2.1 1.6L7.6 9.4c-.3.6-.7 1-1.1 1-.3 0-.5-.4-.8-1.2-.3-.7-.8-1.2-1.5-1.2-1 0-1.6.8-1.2 2.2.1 0 1.9 0 3.9-2z" />
    </svg>
  );
}
