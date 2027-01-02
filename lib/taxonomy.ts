import raw from "@/data/taxonomy.json";

export type FacetValue = {
  code: string;
  label_en: string;
  label_cs?: string;
  definition?: string | null;
};

export type Facet = {
  code: string;
  kind: "single" | "multi";
  column: string;
  label_en: string;
  label_cs?: string;
  group: string;
  help?: string;
  max_select: number | null;
  values: FacetValue[];
};

type TaxonomyFile = {
  version: string;
  archetypes: { no: number; name: string; note: string | null }[];
  formats: string[];
  source_origins: string[];
  review_status: string[];
  facets: Facet[];
};

export const taxonomy = raw as TaxonomyFile;

export const ARCHETYPE_FULL: Record<number, string> = {
  1: "Outcome scene",
  2: "Before / after",
  3: "Number with a source",
  4: "Customer quote",
  5: "Large UI detail",
  6: "Comparison",
  7: "Problem and its cost",
  8: "Operator view",
  9: "Feature checklist",
  10: "Announcement",
  11: "Typographic manifesto",
  12: "Native post",
  13: "Partnership / brand proof",
};

export const ARCHETYPE_EN: Record<number, string> = {
  1: "Outcome",
  2: "Contrast",
  3: "Stat",
  4: "Proof",
  5: "Detail",
  6: "Versus",
  7: "Pain",
  8: "Operator",
  9: "Checklist",
  10: "News",
  11: "Type",
  12: "Native",
  13: "Partner",
};

export const ARCHETYPE_NOTE: Record<number, string> = {
  1: "A customer message, a reply, or a result on screen.",
  2: "The old state against the new one.",
  3: "A number, ideally with its source visible.",
  4: "A named person, with role and company.",
  5: "One readable piece of the product, large enough to parse.",
  6: "Us against an alternative, often a named competitor.",
  7: "The problem and what it costs.",
  8: "A persona or operator speaking.",
  9: "A list of capabilities.",
  10: "Launch, news, event, ebook, or webinar.",
  11: "The line is the layout.",
  12: "Looks like an organic LinkedIn post.",
  13: "Logo lockup, partner, analyst, or a customer brand used as proof.",
};

export const INDUSTRY_LABEL: Record<string, string> = {
  ai_platform_agents: "AI",
  dev_infra: "DevTools",
  security_compliance: "Security",
  sales_crm_revops: "Sales",
  marketing_content: "Marketing",
  design_creative: "Design",
  productivity_collab: "Productivity",
  hr_payroll: "HR",
  finance_spend: "Finance",
  legal_tech: "Legal",
  cx_support: "Support",
  data_analytics: "Data",
  ecommerce_retail: "Ecommerce",
  hospitality_proptech: "Hospitality",
  learning_edu: "Education",
  services_consulting: "Consulting",
  other: "Other",
};

const valueLabels = new Map<string, string>();
const facetByCode = new Map<string, Facet>();
for (const facet of taxonomy.facets) {
  facetByCode.set(facet.code, facet);
  for (const value of facet.values) {
    valueLabels.set(`${facet.code}:${value.code}`, value.label_en);
  }
}

export function facetOf(code: string): Facet | undefined {
  return facetByCode.get(code);
}

const FORMAT_LABEL: Record<string, string> = {
  "single image": "Image",
  carousel: "Carousel",
  video: "Video",
  document: "Document",
  "thought leader": "Leader",
  event: "Event",
  text: "Text",
  other: "Other",
};

const REVIEW_LABEL: Record<string, string> = {
  untagged: "Untagged",
  auto_tagged: "Auto",
  needs_review: "Review",
  reviewed: "Reviewed",
  rejected: "Rejected",
  curated: "Curated",
};

/** One-word display labels. Keys are `facet:code`. Stored codes are unchanged. */
const SHORT_LABEL: Record<string, string> = {
  "hook_type:stat_number": "Stat",
  "hook_type:question": "Question",
  "hook_type:contrarian_claim": "Contrarian",
  "hook_type:named_competitor": "Competitor",
  "hook_type:abm_name_drop": "ABM",
  "hook_type:persona_callout": "Persona",
  "hook_type:pun_wordplay": "Wordplay",
  "hook_type:before_after": "Contrast",
  "hook_type:pain_cost": "Pain",
  "hook_type:promise_outcome": "Promise",
  "hook_type:customer_quote": "Quote",
  "hook_type:social_proof_brag": "Brag",
  "hook_type:announcement_news": "News",
  "hook_type:event_invite": "Invite",
  "hook_type:curiosity_gap": "Curiosity",
  "hook_type:imperative_command": "Command",
  "hook_type:pop_culture_parody": "Parody",
  "hook_type:feature_statement": "Feature",
  "hook_type:offer_scarcity": "Scarcity",
  "hook_type:list_enumeration": "List",
  "hook_type:contrast_pair": "Pair",
  "hook_type:no_hook_brand_only": "Brand",
  "offer_type:none_brand": "Brand",
  "offer_type:demo": "Demo",
  "offer_type:free_trial": "Trial",
  "offer_type:gated_content": "Gated",
  "offer_type:webinar_event": "Webinar",
  "offer_type:discount_program": "Discount",
  "offer_type:product_launch": "Launch",
  "offer_type:template_tool": "Template",
  "offer_type:hiring_other": "Hiring",
  "funnel_stage:awareness": "Awareness",
  "funnel_stage:consideration": "Consideration",
  "funnel_stage:conversion": "Conversion",
  "funnel_stage:expansion": "Retention",
  "persona_tags:marketing": "Marketing",
  "persona_tags:sales_revops": "Sales",
  "persona_tags:finance_cfo": "Finance",
  "persona_tags:hr_people": "HR",
  "persona_tags:legal": "Legal",
  "persona_tags:engineering": "Engineering",
  "persona_tags:security_compliance": "Security",
  "persona_tags:product_design": "Product",
  "persona_tags:cx_support": "Support",
  "persona_tags:founder_exec": "Founder",
  "persona_tags:it_ops": "Ops",
  "persona_tags:general": "General",
  "proof_tags:stat": "Stat",
  "proof_tags:named_customer": "Customer",
  "proof_tags:customer_quote": "Quote",
  "proof_tags:logo_wall": "Logos",
  "proof_tags:partner_brand": "Partner",
  "proof_tags:analyst_award": "Award",
  "proof_tags:compliance_badge": "Badge",
  "proof_tags:expert_speaker": "Expert",
  "proof_tags:product_demo": "Demo",
  "proof_tags:no_proof": "None",
  "layout:centered_headline": "Center",
  "layout:left_text_block": "Left",
  "layout:split_text_visual": "Split",
  "layout:full_bleed_photo": "Bleed",
  "layout:floating_card": "Card",
  "layout:centered_lockup": "Lockup",
  "layout:ui_fullbleed_crop": "Crop",
  "layout:modular_grid": "Grid",
  "layout:card_stack_list": "Stack",
  "layout:portrait_row": "Portraits",
  "layout:chat_thread": "Chat",
  "layout:document_cover": "Cover",
  "layout:poster_type": "Poster",
  "layout:comparison_columns": "Columns",
  "layout:steps_timeline": "Steps",
  "layout:native_post_mimic": "Native",
  "layout:device_frame": "Device",
  "layout:video_frame_other": "Video",
  "visual_tags:typography_only": "Type",
  "visual_tags:ui_screenshot": "Screenshot",
  "visual_tags:ui_closeup": "Closeup",
  "visual_tags:ai_prompt_ui": "Prompt",
  "visual_tags:person_single": "Person",
  "visual_tags:people_group": "People",
  "visual_tags:illustration": "Illustration",
  "visual_tags:render_3d": "Render",
  "visual_tags:abstract_background": "Abstract",
  "visual_tags:editorial_photo": "Editorial",
  "visual_tags:logo_wall": "Logos",
  "visual_tags:logo_lockup": "Lockup",
  "visual_tags:chart_dataviz": "Chart",
  "visual_tags:big_number": "Number",
  "visual_tags:quote_card": "Quote",
  "visual_tags:native_ui_mimic": "Mimic",
  "visual_tags:device_mockup": "Mockup",
  "visual_tags:icons": "Icons",
  "visual_tags:sticker_handmade": "Sticker",
  "visual_tags:pattern_texture": "Pattern",
  "visual_tags:badge_seal": "Seal",
  "visual_tags:arrows_callouts": "Callouts",
  "visual_tags:cta_button": "Button",
  "visual_tags:date_time_block": "Date",
  "background_style:light_solid": "Light",
  "background_style:dark_solid": "Dark",
  "background_style:brand_color_flood": "Flood",
  "background_style:gradient_mesh": "Gradient",
  "background_style:photo": "Photo",
  "background_style:illustration_bg": "Illustration",
  "background_style:pattern_texture_bg": "Texture",
  "background_style:video_motion": "Motion",
  "color_tags:neutral_light": "Light",
  "color_tags:neutral_dark": "Dark",
  "color_tags:blue": "Blue",
  "color_tags:green": "Green",
  "color_tags:yellow_lime": "Lime",
  "color_tags:orange_red": "Warm",
  "color_tags:pink_purple": "Vivid",
  "color_tags:multicolor": "Multi",
  "typography_style:grotesk_sans": "Grotesk",
  "typography_style:geometric_sans": "Geometric",
  "typography_style:serif_editorial": "Serif",
  "typography_style:mono_technical": "Mono",
  "typography_style:display_expressive": "Display",
  "typography_style:handwritten": "Script",
  "typography_style:mixed": "Mixed",
  "text_density:none": "None",
  "text_density:minimal": "Minimal",
  "text_density:medium": "Medium",
  "text_density:dense": "Dense",
  "tone_tags:playful_witty": "Playful",
  "tone_tags:deadpan_dry": "Dry",
  "tone_tags:authoritative_expert": "Expert",
  "tone_tags:editorial_premium": "Premium",
  "tone_tags:urgent_direct": "Direct",
  "tone_tags:technical_nerdy": "Nerdy",
  "tone_tags:warm_human": "Warm",
  "tone_tags:provocative_bold": "Bold",
  "tone_tags:calm_minimal": "Calm",
  "tone_tags:corporate_safe": "Corporate",
  "cta_type:book_demo": "Demo",
  "cta_type:start_free": "Start",
  "cta_type:learn_more": "Learn",
  "cta_type:download": "Download",
  "cta_type:register": "Register",
  "cta_type:watch": "Watch",
  "cta_type:apply": "Apply",
  "cta_type:contact_sales": "Contact",
  "cta_type:none": "None",
  "advertiser_stage:seed_early": "Early-stage",
  "advertiser_stage:scaleup": "Scale-up",
  "advertiser_stage:enterprise": "Late-stage / Enterprise",
  "advertiser_stage:unknown": "Unknown",
  "platform:LinkedIn": "LinkedIn",
  "platform:Meta": "Meta",
  "platform:other": "Other",
  "video_style:motion_graphics": "Motion",
  "video_style:screen_recording": "Screen",
  "video_style:ugc_talking_head": "UGC",
  "video_style:animated_static": "Animated",
  "video_style:live_action": "Live",
  "video_style:ai_generated": "AI",
  "aspect_ratio:1:1": "Square",
  "aspect_ratio:4:5": "Portrait",
  "aspect_ratio:1.91:1": "Landscape",
  "aspect_ratio:16:9": "Wide",
  "aspect_ratio:9:16": "Story",
  "aspect_ratio:other": "Other",
  "quality_flags:low_res": "Lowres",
  "quality_flags:cropped": "Cropped",
  "quality_flags:text_unreadable": "Unreadable",
  "quality_flags:duplicate_variant": "Duplicate",
  "quality_flags:no_cta": "NoCTA",
  "quality_flags:watermark": "Watermark",
};

for (const [code, label] of Object.entries(INDUSTRY_LABEL)) {
  SHORT_LABEL[`industry_code:${code}`] = label;
}

export function valueTitle(facet: string, code: string): string {
  if (facet === "archetype") return ARCHETYPE_FULL[Number(code)] ?? code;
  if (facet === "format") return code.charAt(0).toUpperCase() + code.slice(1);
  if (facet === "review_status") {
    return ({
      untagged: "Untagged",
      auto_tagged: "Auto-tagged",
      needs_review: "Needs review",
      reviewed: "Reviewed",
      rejected: "Rejected",
      curated: "Curated",
    } as Record<string, string>)[code] ?? code;
  }
  return valueLabels.get(`${facet}:${code}`) ?? code;
}

export function valueLabel(facet: string, code: string): string {
  if (facet === "archetype") return ARCHETYPE_EN[Number(code)] ?? code;
  if (facet === "format") return FORMAT_LABEL[code] ?? code;
  if (facet === "review_status") return REVIEW_LABEL[code] ?? code;
  return SHORT_LABEL[`${facet}:${code}`] ?? valueLabels.get(`${facet}:${code}`) ?? code;
}

export function archetypeLabel(no: number | null | undefined): string {
  if (no == null) return "Untagged";
  return ARCHETYPE_EN[no] ?? `Archetype ${no}`;
}

export const FORMATS = taxonomy.formats;
export const SOURCE_ORIGINS = taxonomy.source_origins;
export const REVIEW_STATUSES = taxonomy.review_status;
export const PLATFORMS = ["LinkedIn", "Meta", "other"] as const;
