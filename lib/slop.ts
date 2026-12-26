/** Vision-model score at or above this is hidden in the gallery until ?slop=1. Nothing is deleted. */
export const SLOP_THRESHOLD = 0.62;

export const SLOP_TRAITS = [
  "dark_glow",
  "pill_badge",
  "two_tone_headline",
  "glass_stat",
  "fake_input",
  "neon_3d",
  "bullet_template",
  "dense_copy",
  "stock_notification",
  "mismatched_fonts",
  "footer_cta",
  "no_single_idea",
] as const;

export const SLOP_RUBRIC = [
  "Score how much this ad looks like a generic template rather than a distinctive brand idea.",
  "Return slop_score from 0 to 1 and the traits that apply.",
  "Traits: dark navy or black field with glow blobs; pill badge; two-tone headline; glass stat card comparing X vs Y;",
  "fake input field with a pill CTA; neon or generic 3D render; template bullet list;",
  "dense small body copy; stock photo with a fake notification card; mismatched fonts;",
  "generic footer band with a CTA; no single clear idea.",
  "Known slop references: GitGuardian (navy, red glow, red pill badge, glass stats or strikethrough list, fake domain field),",
  "SS&C Blue Prism (blue gradient, bullets, yellow pill, glowing 3D network),",
  "MoEngage (cream field, stock photo, fake notification, purple footer, lime typewriter LEARN MORE).",
  "A sharp original idea with one focal point and the brand's own visual system scores low.",
].join(" ");

export function isSlop(score: number | null | undefined): boolean {
  return score != null && score >= SLOP_THRESHOLD;
}

/** Scout helper. Flagged creatives should not be collected. Existing rows are never deleted here. */
export function scoutSlopDecision(score: number | null | undefined): { flagged: boolean; collect: boolean } {
  const flagged = isSlop(score);
  return { flagged, collect: !flagged };
}
