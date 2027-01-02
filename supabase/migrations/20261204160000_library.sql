-- Brandkin library schema (v0.3.1)
-- Based on the draft v0.3 taxonomy schema. Edited so it applies on a fresh
-- Postgres 15+ database with pgvector. Not generated blindly: the adsboard
-- provenance lock is removed, facet validation no longer jsonb-casts vector
-- columns, and search covers the sidebar.
--
-- source_origin is informational. adsboard_export is a permitted value.
-- training_allowed is a plain boolean (default false) with no extra lock.
-- Storage bucket for creatives: ads. Object key = filename (ads.storage_key).

create extension if not exists vector;
create extension if not exists pg_trgm;

-- ---------------------------------------------------------------- archetypes
create table if not exists archetypes (
  id smallint primary key check (id between 1 and 99),
  name text not null,          -- Czech source name from the taxonomy
  name_en text not null,       -- English product label
  description text
);

insert into archetypes (id, name, name_en, description) values
  (1, 'Scénář s výsledkem', 'Outcome scene', 'A customer message, a reply, or a result on screen.'),
  (2, 'Before / After', 'Before / after', 'Old state against the new state.'),
  (3, 'Číslo se zdrojem', 'Number with a source', 'A number, ideally with the source visible on the ad.'),
  (4, 'Citace zákazníka', 'Customer quote', 'A named person, with role and company.'),
  (5, 'Velký čitelný detail UI', 'Large UI detail', 'One readable product detail, large enough to parse.'),
  (6, 'Srovnání s alternativou', 'Comparison', 'Including a named competitor or alternative.'),
  (7, 'Problém a jeho cena', 'Problem and its cost', 'The problem and what it costs in time, money, or risk.'),
  (8, 'Pohled operátora', 'Operator view', 'A persona or operator speaking.'),
  (9, 'Checklist funkcí', 'Feature checklist', 'A list of capabilities.'),
  (10, 'Oznámení', 'Announcement', 'Launch, news, event, ebook, or webinar.'),
  (11, 'Typografický manifest', 'Typographic manifesto', 'The line is the layout.'),
  (12, 'Nativní post', 'Native post', 'Looks like an organic LinkedIn post.'),
  (13, 'Partnerství / brand proof', 'Partnership / brand proof', 'Logo lockup, partner, analyst, or a customer brand used as proof.')
on conflict (id) do update set name = excluded.name, name_en = excluded.name_en, description = excluded.description;

-- ---------------------------------------------------------------- facets (controlled vocabularies)
-- Why lookup rows and not Postgres enums: values will evolve; enum values cannot be dropped or renamed safely.
create table if not exists facets (
  code text primary key,
  kind text not null check (kind in ('single', 'multi')),
  column_name text not null unique,   -- column in ads
  label_en text not null,
  label_cs text not null,
  grp text not null,                  -- strategy | visual | voice | context | curation
  max_select smallint,                -- null = no cap
  sort_order smallint not null default 0,
  active boolean not null default true
);

create table if not exists facet_values (
  facet_code text not null references facets(code) on update cascade,
  code text not null,
  label_en text not null,
  label_cs text not null,
  definition text,
  sort_order smallint not null default 0,
  active boolean not null default true,
  primary key (facet_code, code)
);

insert into facets (code, kind, column_name, label_en, label_cs, grp, max_select, sort_order) values
  ('hook_type', 'single', 'hook_type', 'Hook type', 'Typ hooku', 'strategy', null, 1),
  ('offer_type', 'single', 'offer_type', 'Offer', 'Nabídka', 'strategy', null, 2),
  ('funnel_stage', 'single', 'funnel_stage', 'Funnel stage', 'Fáze funnelu', 'strategy', null, 3),
  ('persona_tags', 'multi', 'persona_tags', 'Target persona', 'Cílová persona', 'strategy', 3, 4),
  ('proof_tags', 'multi', 'proof_tags', 'Proof used', 'Použitý důkaz', 'strategy', null, 5),
  ('layout', 'single', 'layout', 'Layout / composition', 'Layout / kompozice', 'visual', null, 6),
  ('visual_tags', 'multi', 'visual_tags', 'Visual elements', 'Vizuální prvky', 'visual', null, 7),
  ('background_style', 'single', 'background_style', 'Background', 'Pozadí', 'visual', null, 8),
  ('color_tags', 'multi', 'color_tags', 'Colour family', 'Barevná rodina', 'visual', 2, 9),
  ('typography_style', 'single', 'typography_style', 'Typography style', 'Typografie', 'visual', null, 10),
  ('text_density', 'single', 'text_density', 'Text density', 'Hustota textu', 'visual', null, 11),
  ('tone_tags', 'multi', 'tone_tags', 'Tone', 'Tón', 'voice', 3, 12),
  ('cta_type', 'single', 'cta_type', 'CTA type', 'Typ CTA', 'voice', null, 13),
  ('industry_code', 'single', 'industry_code', 'Advertiser industry', 'Obor inzerenta', 'context', null, 14),
  ('advertiser_stage', 'single', 'advertiser_stage', 'Advertiser stage', 'Velikost inzerenta', 'context', null, 15),
  ('platform', 'single', 'platform', 'Platform', 'Platforma', 'context', null, 16),
  ('video_style', 'single', 'video_style', 'Video style', 'Styl videa', 'context', null, 17),
  ('aspect_ratio', 'single', 'aspect_ratio', 'Aspect ratio', 'Poměr stran', 'context', null, 18),
  ('quality_flags', 'multi', 'quality_flags', 'Quality flags', 'Příznaky kvality', 'curation', null, 19)
on conflict (code) do update set kind = excluded.kind, column_name = excluded.column_name,
  label_en = excluded.label_en, label_cs = excluded.label_cs, grp = excluded.grp,
  max_select = excluded.max_select, sort_order = excluded.sort_order;

insert into facet_values (facet_code, code, label_en, label_cs, definition, sort_order) values
  ('hook_type', 'stat_number', 'Stat / number', 'Číslo / statistika', 'Headline led by a number or percentage (83%, 3x, $1M).', 1),
  ('hook_type', 'question', 'Question', 'Otázka', 'Headline is a question to the viewer.', 2),
  ('hook_type', 'contrarian_claim', 'Contrarian claim', 'Proti proudu', 'Challenges a common belief or best practice.', 3),
  ('hook_type', 'named_competitor', 'Named competitor', 'Pojmenovaný konkurent', 'Names the alternative or competitor.', 4),
  ('hook_type', 'abm_name_drop', 'ABM name drop', 'Oslovení konkrétní firmy', 'Names a specific target account or customer company as the addressee.', 5),
  ('hook_type', 'persona_callout', 'Persona callout', 'Oslovení role', 'Addresses a role or segment (For CFOs, RevOps leaders...).', 6),
  ('hook_type', 'pun_wordplay', 'Pun / wordplay', 'Slovní hříčka', 'Joke, pun, double meaning.', 7),
  ('hook_type', 'before_after', 'Before / after', 'Před / potom', 'Contrast of old state vs new state in the line.', 8),
  ('hook_type', 'pain_cost', 'Pain and its cost', 'Bolest a její cena', 'Names a problem and what it costs (time, money, risk).', 9),
  ('hook_type', 'promise_outcome', 'Outcome promise', 'Slib výsledku', 'Direct benefit or outcome without proof in the line (Do X without Y).', 10),
  ('hook_type', 'customer_quote', 'Customer quote', 'Citace zákazníka', 'The hook is a customer''s words.', 11),
  ('hook_type', 'social_proof_brag', 'Social proof brag', 'Sociální důkaz', 'Trusted by / #1 / award as the line itself.', 12),
  ('hook_type', 'announcement_news', 'Announcement / news', 'Novinka', 'Launch, new feature, integration, acquisition.', 13),
  ('hook_type', 'event_invite', 'Event invite', 'Pozvánka na akci', 'Webinar, conference, panel with date and speakers.', 14),
  ('hook_type', 'curiosity_gap', 'Curiosity gap', 'Zvědavost', 'Withholds the payoff to make people click.', 15),
  ('hook_type', 'imperative_command', 'Imperative / command', 'Výzva k akci', 'Starts with a verb: Stop, Build, Ship, Try.', 16),
  ('hook_type', 'pop_culture_parody', 'Pop culture / parody', 'Parodie / meme', 'Borrows a format, meme or scenario from outside software.', 17),
  ('hook_type', 'feature_statement', 'Feature statement', 'Popis funkce', 'Plain statement of what the product does.', 18),
  ('hook_type', 'offer_scarcity', 'Offer / scarcity', 'Nabídka / omezení', 'Discount, free trial length, deadline, limited spots.', 19),
  ('hook_type', 'list_enumeration', 'List / enumeration', 'Výčet', 'N things, N ways, a checklist as the hook.', 20),
  ('hook_type', 'contrast_pair', 'Contrast pair', 'Kontrastní dvojice', 'Two short parallel sentences (AI creates X. Insight does Y.). Tracked on purpose: the pattern LLM copy over-uses.', 21),
  ('hook_type', 'no_hook_brand_only', 'No hook (brand only)', 'Bez hooku', 'Logo lockup or visual with no headline.', 22),
  ('offer_type', 'none_brand', 'None (brand only)', 'Žádná (značka)', 'No concrete offer.', 1),
  ('offer_type', 'demo', 'Demo / sales call', 'Demo', 'Book a demo or talk to sales.', 2),
  ('offer_type', 'free_trial', 'Free trial / freemium', 'Trial zdarma', 'Start free, trial length.', 3),
  ('offer_type', 'gated_content', 'Gated content', 'E-book / report', 'Ebook, report, guide, benchmark.', 4),
  ('offer_type', 'webinar_event', 'Webinar / event', 'Webinář / akce', 'Live or on-demand session, conference.', 5),
  ('offer_type', 'discount_program', 'Discount / program', 'Sleva / program', 'Pricing offer, startup program, partner perk.', 6),
  ('offer_type', 'product_launch', 'Product launch', 'Spuštění produktu', 'New product or feature to try.', 7),
  ('offer_type', 'template_tool', 'Template / free tool', 'Šablona / nástroj', 'Free calculator, template, grader.', 8),
  ('offer_type', 'hiring_other', 'Hiring / other', 'Nábor / jiné', 'Careers, community, anything else.', 9),
  ('funnel_stage', 'awareness', 'Awareness', 'Povědomí', 'Brand, category education, thought leadership.', 1),
  ('funnel_stage', 'consideration', 'Consideration', 'Zvažování', 'Product value, proof, comparison, content download.', 2),
  ('funnel_stage', 'conversion', 'Conversion', 'Konverze', 'Demo, trial, discount, direct response.', 3),
  ('funnel_stage', 'expansion', 'Expansion / retention', 'Expanze / retence', 'Existing customers, new feature, community.', 4),
  ('persona_tags', 'marketing', 'Marketing', 'Marketing', null, 1),
  ('persona_tags', 'sales_revops', 'Sales / RevOps', 'Sales / RevOps', null, 2),
  ('persona_tags', 'finance_cfo', 'Finance / CFO', 'Finance / CFO', null, 3),
  ('persona_tags', 'hr_people', 'HR / People', 'HR / People', null, 4),
  ('persona_tags', 'legal', 'Legal', 'Právo', null, 5),
  ('persona_tags', 'engineering', 'Engineering / devs', 'Vývojáři', null, 6),
  ('persona_tags', 'security_compliance', 'Security / compliance', 'Security / compliance', null, 7),
  ('persona_tags', 'product_design', 'Product / design', 'Produkt / design', null, 8),
  ('persona_tags', 'cx_support', 'CX / support', 'Podpora', null, 9),
  ('persona_tags', 'founder_exec', 'Founder / exec', 'Founder / vedení', null, 10),
  ('persona_tags', 'it_ops', 'IT / ops', 'IT / provoz', null, 11),
  ('persona_tags', 'general', 'General / not specific', 'Obecně', null, 12),
  ('proof_tags', 'stat', 'Statistic', 'Statistika', 'A number with or without source.', 1),
  ('proof_tags', 'named_customer', 'Named customer', 'Pojmenovaný zákazník', 'Customer logo or name.', 2),
  ('proof_tags', 'customer_quote', 'Customer quote', 'Citace zákazníka', 'Quote with name or role.', 3),
  ('proof_tags', 'logo_wall', 'Logo wall', 'Zeď log', 'Several customer or partner logos.', 4),
  ('proof_tags', 'partner_brand', 'Partner / co-brand', 'Partner / co-brand', 'Joint creative with another company.', 5),
  ('proof_tags', 'analyst_award', 'Analyst / award', 'Analytik / ocenění', 'G2, Gartner, awards.', 6),
  ('proof_tags', 'compliance_badge', 'Compliance badge', 'Certifikace', 'SOC 2, ISO, GDPR.', 7),
  ('proof_tags', 'expert_speaker', 'Expert / speaker', 'Expert / řečník', 'Named person with title.', 8),
  ('proof_tags', 'product_demo', 'Product shown working', 'Produkt v akci', 'UI or output visible.', 9),
  ('proof_tags', 'no_proof', 'No proof', 'Bez důkazu', 'Claim only.', 10),
  ('layout', 'centered_headline', 'Centered headline', 'Centrovaný headline', 'Text centered, little else.', 1),
  ('layout', 'left_text_block', 'Left text block', 'Text vlevo', 'Left-aligned stack of headline, sub, CTA.', 2),
  ('layout', 'split_text_visual', 'Split text | visual', 'Rozdělené text | vizuál', 'Two halves or thirds.', 3),
  ('layout', 'full_bleed_photo', 'Full-bleed photo', 'Fotka přes celou plochu', 'Photo or render as background, text over it.', 4),
  ('layout', 'floating_card', 'Floating card (UI or content)', 'Plovoucí karta', 'Card, UI panel or player on a flat, gradient or photo background.', 5),
  ('layout', 'centered_lockup', 'Centered lockup', 'Centrovaný lockup', 'Logos or brand mark centred, minimal text.', 6),
  ('layout', 'ui_fullbleed_crop', 'UI crop full-bleed', 'Výřez UI přes plochu', 'Zoomed product UI is the canvas.', 7),
  ('layout', 'modular_grid', 'Modular grid / tiles', 'Modulární mřížka', 'Grid of tiles, logos or cards.', 8),
  ('layout', 'card_stack_list', 'Stacked cards / list', 'Karty / seznam', 'Rows, checklist, stacked items.', 9),
  ('layout', 'portrait_row', 'Portrait row', 'Řada portrétů', 'Speakers or customers in a row.', 10),
  ('layout', 'chat_thread', 'Chat / message thread', 'Konverzace', 'Messages, prompts, replies.', 11),
  ('layout', 'document_cover', 'Document / book cover', 'Obálka dokumentu', 'Ebook or report cover.', 12),
  ('layout', 'poster_type', 'Typographic poster', 'Typografický plakát', 'Type fills the canvas.', 13),
  ('layout', 'comparison_columns', 'Comparison columns', 'Srovnání ve sloupcích', 'Us vs them, before vs after.', 14),
  ('layout', 'steps_timeline', 'Steps / timeline', 'Kroky / časová osa', 'Sequence or flow.', 15),
  ('layout', 'native_post_mimic', 'Native post mimic', 'Imitace nativního postu', 'Looks like organic social, tweet, comment, OS UI.', 16),
  ('layout', 'device_frame', 'Device frame', 'Zařízení / mockup', 'Phone or laptop mockup.', 17),
  ('layout', 'video_frame_other', 'Video / other', 'Video / jiné', 'Layout driven by motion or not covered.', 18),
  ('visual_tags', 'typography_only', 'Typography only', 'Jen typografie', 'No image, UI or illustration.', 1),
  ('visual_tags', 'ui_screenshot', 'UI screenshot (full)', 'UI screenshot', 'Whole screen or panel.', 2),
  ('visual_tags', 'ui_closeup', 'UI close-up', 'Detail UI', 'Zoomed single component.', 3),
  ('visual_tags', 'ai_prompt_ui', 'Prompt / chat UI', 'Prompt / chat UI', 'LLM or assistant interface.', 4),
  ('visual_tags', 'person_single', 'One person (photo)', 'Jedna osoba', 'Real face.', 5),
  ('visual_tags', 'people_group', 'Several people', 'Více lidí', 'Group, speakers, team.', 6),
  ('visual_tags', 'illustration', 'Illustration', 'Ilustrace', 'Drawn, vector, hand-made.', 7),
  ('visual_tags', 'render_3d', '3D render', '3D render', null, 8),
  ('visual_tags', 'abstract_background', 'Abstract / gradient background', 'Abstraktní pozadí', 'Gradient, mesh, particles.', 9),
  ('visual_tags', 'editorial_photo', 'Editorial / cinematic photo', 'Editorial fotka', 'Art-directed photography, not stock smile.', 10),
  ('visual_tags', 'logo_wall', 'Logo wall', 'Zeď log', null, 11),
  ('visual_tags', 'logo_lockup', 'Logo lockup (A × B)', 'Logo lockup', 'Two brands side by side.', 12),
  ('visual_tags', 'chart_dataviz', 'Chart / data viz', 'Graf', null, 13),
  ('visual_tags', 'big_number', 'Oversized number', 'Velké číslo', 'Number is the hero.', 14),
  ('visual_tags', 'quote_card', 'Quote card', 'Karta s citací', null, 15),
  ('visual_tags', 'native_ui_mimic', 'Native UI mimic', 'Imitace nativního UI', 'Notification, tweet, video player, code editor.', 16),
  ('visual_tags', 'device_mockup', 'Device mockup', 'Mockup zařízení', null, 17),
  ('visual_tags', 'icons', 'Icon set', 'Ikony', null, 18),
  ('visual_tags', 'sticker_handmade', 'Sticker / hand-drawn', 'Samolepky / ruční prvky', null, 19),
  ('visual_tags', 'pattern_texture', 'Pattern / grid / grain', 'Vzor / textura', 'Grid lines, halftone, noise.', 20),
  ('visual_tags', 'badge_seal', 'Badge / seal', 'Odznak', 'Award or certification.', 21),
  ('visual_tags', 'arrows_callouts', 'Arrows / callouts', 'Šipky / popisky', null, 22),
  ('visual_tags', 'cta_button', 'CTA button in creative', 'CTA tlačítko v kreativě', 'Drawn button or bar.', 23),
  ('visual_tags', 'date_time_block', 'Date / time block', 'Datum / čas', 'Event details.', 24),
  ('background_style', 'light_solid', 'Light solid', 'Světlé jednobarevné', null, 1),
  ('background_style', 'dark_solid', 'Dark solid', 'Tmavé jednobarevné', null, 2),
  ('background_style', 'brand_color_flood', 'Brand colour flood', 'Plocha v barvě značky', 'Saturated brand colour fills the canvas.', 3),
  ('background_style', 'gradient_mesh', 'Gradient / mesh', 'Gradient', null, 4),
  ('background_style', 'photo', 'Photo', 'Fotka', null, 5),
  ('background_style', 'illustration_bg', 'Illustration', 'Ilustrace', null, 6),
  ('background_style', 'pattern_texture_bg', 'Pattern / texture', 'Vzor / textura', null, 7),
  ('background_style', 'video_motion', 'Moving image', 'Video / pohyb', null, 8),
  ('color_tags', 'neutral_light', 'Neutral light', 'Neutrální světlá', 'White, off-white, beige.', 1),
  ('color_tags', 'neutral_dark', 'Neutral dark', 'Neutrální tmavá', 'Black, charcoal, navy-black.', 2),
  ('color_tags', 'blue', 'Blue', 'Modrá', null, 3),
  ('color_tags', 'green', 'Green', 'Zelená', null, 4),
  ('color_tags', 'yellow_lime', 'Yellow / lime', 'Žlutá / limetková', null, 5),
  ('color_tags', 'orange_red', 'Orange / red', 'Oranžová / červená', null, 6),
  ('color_tags', 'pink_purple', 'Pink / purple', 'Růžová / fialová', null, 7),
  ('color_tags', 'multicolor', 'Multicolour', 'Vícebarevná', null, 8),
  ('typography_style', 'grotesk_sans', 'Grotesk / neo-grotesk sans', 'Grotesk sans', null, 1),
  ('typography_style', 'geometric_sans', 'Geometric / rounded sans', 'Geometrický sans', null, 2),
  ('typography_style', 'serif_editorial', 'Editorial serif', 'Editorial serif', null, 3),
  ('typography_style', 'mono_technical', 'Monospace / technical', 'Monospace', null, 4),
  ('typography_style', 'display_expressive', 'Expressive display', 'Expresivní display', null, 5),
  ('typography_style', 'handwritten', 'Handwritten / script', 'Ručně psané', null, 6),
  ('typography_style', 'mixed', 'Mixed', 'Kombinace', 'Sans + serif or similar contrast.', 7),
  ('text_density', 'none', 'None (0)', 'Žádný', null, 1),
  ('text_density', 'minimal', 'Minimal (1-12 words)', 'Minimální', null, 2),
  ('text_density', 'medium', 'Medium (13-35)', 'Střední', null, 3),
  ('text_density', 'dense', 'Dense (36+)', 'Hustý', null, 4),
  ('tone_tags', 'playful_witty', 'Playful / witty', 'Hravý', null, 1),
  ('tone_tags', 'deadpan_dry', 'Deadpan / dry', 'Suchý humor', null, 2),
  ('tone_tags', 'authoritative_expert', 'Authoritative / expert', 'Odborný', null, 3),
  ('tone_tags', 'editorial_premium', 'Editorial / premium', 'Editorial / prémiový', null, 4),
  ('tone_tags', 'urgent_direct', 'Urgent / direct', 'Naléhavý / přímý', null, 5),
  ('tone_tags', 'technical_nerdy', 'Technical / nerdy', 'Technický', null, 6),
  ('tone_tags', 'warm_human', 'Warm / human', 'Vlídný / lidský', null, 7),
  ('tone_tags', 'provocative_bold', 'Provocative / bold', 'Provokativní', null, 8),
  ('tone_tags', 'calm_minimal', 'Calm / minimal', 'Klidný / minimální', null, 9),
  ('tone_tags', 'corporate_safe', 'Corporate / safe', 'Korporátní', null, 10),
  ('cta_type', 'book_demo', 'Book a demo', 'Demo', null, 1),
  ('cta_type', 'start_free', 'Start free / get started', 'Začít zdarma', null, 2),
  ('cta_type', 'learn_more', 'Learn more', 'Zjistit víc', null, 3),
  ('cta_type', 'download', 'Download', 'Stáhnout', null, 4),
  ('cta_type', 'register', 'Register / RSVP', 'Registrace', null, 5),
  ('cta_type', 'watch', 'Watch', 'Podívat se', null, 6),
  ('cta_type', 'apply', 'Apply / claim', 'Přihlásit se / uplatnit', null, 7),
  ('cta_type', 'contact_sales', 'Contact sales', 'Kontakt', null, 8),
  ('cta_type', 'none', 'No CTA in creative', 'Bez CTA', null, 9),
  ('industry_code', 'ai_platform_agents', 'AI platform / agents', 'AI platforma / agenti', null, 1),
  ('industry_code', 'dev_infra', 'Dev tools / infra', 'Dev nástroje / infra', null, 2),
  ('industry_code', 'security_compliance', 'Security / compliance / privacy', 'Security / compliance', null, 3),
  ('industry_code', 'sales_crm_revops', 'Sales / CRM / RevOps', 'Sales / CRM', null, 4),
  ('industry_code', 'marketing_content', 'Marketing / content / SEO', 'Marketing / obsah', null, 5),
  ('industry_code', 'design_creative', 'Design / creative / video', 'Design / kreativa', null, 6),
  ('industry_code', 'productivity_collab', 'Productivity / collaboration', 'Produktivita', null, 7),
  ('industry_code', 'hr_payroll', 'HR / payroll / people', 'HR / mzdy', null, 8),
  ('industry_code', 'finance_spend', 'Finance / fintech / spend / investor tools', 'Finance / fintech', null, 9),
  ('industry_code', 'legal_tech', 'Legal tech', 'Legal tech', null, 10),
  ('industry_code', 'cx_support', 'Customer support / CX', 'Zákaznická podpora', null, 11),
  ('industry_code', 'data_analytics', 'Data / analytics', 'Data / analytika', null, 12),
  ('industry_code', 'ecommerce_retail', 'E-commerce / retail tech', 'E-commerce', null, 13),
  ('industry_code', 'hospitality_proptech', 'Hospitality / proptech', 'Hospitality / proptech', null, 14),
  ('industry_code', 'learning_edu', 'Learning / education', 'Vzdělávání', null, 15),
  ('industry_code', 'services_consulting', 'Services / consulting', 'Služby / konzultace', null, 16),
  ('industry_code', 'other', 'Other', 'Jiné', null, 17),
  ('advertiser_stage', 'seed_early', 'Seed / early', 'Seed / early', null, 1),
  ('advertiser_stage', 'scaleup', 'Scale-up', 'Scale-up', null, 2),
  ('advertiser_stage', 'enterprise', 'Enterprise / public', 'Enterprise', null, 3),
  ('advertiser_stage', 'unknown', 'Unknown', 'Neznámé', null, 4),
  ('platform', 'LinkedIn', 'LinkedIn', 'LinkedIn', null, 1),
  ('platform', 'Meta', 'Meta (Facebook / Instagram)', 'Meta', null, 2),
  ('platform', 'other', 'Other', 'Jiné', null, 3),
  ('video_style', 'motion_graphics', 'Motion graphics / kinetic type', 'Motion graphics', null, 1),
  ('video_style', 'screen_recording', 'Screen recording / product', 'Záznam obrazovky', null, 2),
  ('video_style', 'ugc_talking_head', 'UGC / talking head', 'UGC / mluvící hlava', null, 3),
  ('video_style', 'animated_static', 'Animated static', 'Animovaný statický layout', 'A static layout with light animation.', 4),
  ('video_style', 'live_action', 'Live-action / cinematic', 'Natáčené video', null, 5),
  ('video_style', 'ai_generated', 'AI-generated footage', 'AI video', null, 6),
  ('aspect_ratio', '1:1', '1:1', '1:1', null, 1),
  ('aspect_ratio', '4:5', '4:5', '4:5', null, 2),
  ('aspect_ratio', '1.91:1', '1.91:1 (landscape)', '1.91:1', null, 3),
  ('aspect_ratio', '16:9', '16:9', '16:9', null, 4),
  ('aspect_ratio', '9:16', '9:16', '9:16', null, 5),
  ('aspect_ratio', 'other', 'Other', 'Jiné', null, 6),
  ('quality_flags', 'low_res', 'Low resolution image (<800 px)', 'Nízké rozlišení', 'Images only. Video is exempt: 360x640 is a normal delivery size.', 1),
  ('quality_flags', 'cropped', 'Cropped / partial', 'Oříznuté', null, 2),
  ('quality_flags', 'text_unreadable', 'Text unreadable', 'Nečitelný text', null, 3),
  ('quality_flags', 'duplicate_variant', 'Near-duplicate variant', 'Varianta duplikátu', null, 4),
  ('quality_flags', 'no_cta', 'No CTA anywhere', 'Bez CTA', null, 5),
  ('quality_flags', 'watermark', 'Watermark / overlay', 'Vodoznak', null, 6)
on conflict (facet_code, code) do update set label_en = excluded.label_en, label_cs = excluded.label_cs,
  definition = excluded.definition, sort_order = excluded.sort_order;

-- ---------------------------------------------------------------- advertisers
create table if not exists advertisers (
  id bigint generated always as identity primary key,
  name text not null unique,
  domain text,
  industry_code text,
  advertiser_stage text,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- ads
create table if not exists ads (
  id text primary key,

  -- provenance and rights
  source text not null,                       -- free text, as in v0.2
  source_origin text not null default 'unknown' check (
    source_origin in ('linkedin_ad_library', 'meta_ad_library', 'third_party_article', 'adsboard_export', 'own_collection', 'unknown')
  ),
  source_url text,
  ad_platform_url text,
  linkedin_ad_id text,
  source_file text,                           -- original file name when the creative came from a file
  platform_ad_id text,                        -- ad id parsed from the source link (LinkedIn or Meta)
  storage_key text,                           -- object key in Storage bucket 'ads' (usually the filename)
  media_available boolean not null default false, -- true once the object exists in Storage or the local media folder
  rights_note text,
  training_allowed boolean not null default false,   -- plain flag, default false, no extra lock

  -- identity
  advertiser_id bigint references advertisers(id),
  company text not null,
  platform text not null check (platform in ('LinkedIn', 'Meta', 'other')),
  format text not null check (format in ('single image', 'carousel', 'video', 'document', 'thought leader', 'event', 'text', 'other')),
  media_type text check (media_type in ('image', 'video', 'gif', 'document', 'text')),
  width integer,
  height integer,
  duration_s numeric(6,1),

  -- archetype (own table so it can grow beyond 13)
  archetype_no smallint references archetypes(id),
  archetype_confidence text check (archetype_confidence in ('high', 'medium', 'low')),
  secondary_archetype smallint references archetypes(id),

  -- copy (free text, v0.2 names kept)
  hook text,
  intro_text text,
  cta text,                                   -- exact label
  ocr_text text,                              -- all text visible on the creative
  visual_description text,                    -- LLM caption: layout, imagery, colour, in prose
  visual_elements text,                       -- v0.2 free text, superseded by visual_tags
  industry text,                              -- v0.2 free text, superseded by industry_code
  notes text,

  -- facets, single select (validated against facet_values by trigger)
  hook_type_2 text,                           -- optional secondary hook, same vocabulary as hook_type
  hook_type text,
  offer_type text,
  funnel_stage text,
  layout text,
  background_style text,
  typography_style text,
  text_density text,
  cta_type text,
  industry_code text,
  advertiser_stage text,
  video_style text,
  aspect_ratio text,

  -- facets, multi select
  persona_tags text[] not null default '{}',
  proof_tags text[] not null default '{}',
  visual_tags text[] not null default '{}',
  color_tags text[] not null default '{}',
  tone_tags text[] not null default '{}',
  quality_flags text[] not null default '{}',
  palette_hex text[] not null default '{}',  -- up to 5 dominant colours, #rrggbb, auto-extracted

  -- run window (long-running ads are a proxy for winners)
  first_seen date,
  last_seen date,
  run_days integer generated always as (
    case when first_seen is not null and last_seen is not null then last_seen - first_seen end
  ) stored,

  -- curation
  verified_visually boolean not null default false,
  quality_score smallint check (quality_score between 1 and 5),   -- Robin's rating
  review_status text not null default 'untagged' check (review_status in ('untagged', 'auto_tagged', 'needs_review', 'reviewed', 'rejected')),
  tagged_by text,                             -- model name or 'human'
  tag_confidence jsonb not null default '{}', -- {"hook_type": 0.8, ...}
  variant_of text references ads(id),         -- near-duplicate / variant group head
  thumbnail_path text,

  -- search
  search_tsv tsvector generated always as (
    setweight(to_tsvector('simple', coalesce(hook, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(company, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(ocr_text, '') || ' ' || coalesce(intro_text, '') || ' ' || coalesce(industry, '') || ' ' || coalesce(cta, '') || ' ' || coalesce(visual_elements, '')), 'C') ||
    setweight(to_tsvector('simple', coalesce(visual_description, '') || ' ' || coalesce(notes, '')), 'D')
  ) stored,
  -- text embedding: hook + ocr_text + visual_description. 1536 matches common text embedding models.
  embedding vector(1536),
  -- image embedding. 512 = open_clip ViT-B-32 (current prototype in ../model). Change together with embedding_model.
  embedding_image vector(512),
  embedding_model text,

  date_added date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- validation of facet values
-- Reads columns by name from the facets table. Avoids to_jsonb(NEW), which
-- fails when vector columns are present (vector has no jsonb cast).
create or replace function ads_validate_facets()
returns trigger language plpgsql as $$
declare
  f record;
  arr text[];
  e text;
  single text;
begin
  for f in select code, kind, column_name, max_select from facets where active loop
    if f.kind = 'single' then
      execute format('select ($1).%I::text', f.column_name) into single using new;
      if single is null or btrim(single) = '' then
        continue;
      end if;
      if not exists (
        select 1 from facet_values fv
        where fv.facet_code = f.code and fv.code = single and fv.active
      ) then
        raise exception 'ads.%: invalid value "%"', f.column_name, single;
      end if;
    else
      execute format('select ($1).%I::text[]', f.column_name) into arr using new;
      if arr is null then
        continue;
      end if;
      if f.max_select is not null and cardinality(arr) > f.max_select then
        raise exception 'ads.%: at most % values allowed', f.column_name, f.max_select;
      end if;
      foreach e in array arr loop
        if not exists (
          select 1 from facet_values fv
          where fv.facet_code = f.code and fv.code = e and fv.active
        ) then
          raise exception 'ads.%: invalid value "%"', f.column_name, e;
        end if;
      end loop;
    end if;
  end loop;

  if new.hook_type_2 is not null and btrim(new.hook_type_2) <> '' and not exists (
       select 1 from facet_values
       where facet_code = 'hook_type' and code = new.hook_type_2 and active
  ) then
    raise exception 'ads.hook_type_2: invalid value "%"', new.hook_type_2;
  end if;

  if 'typography_only' = any (new.visual_tags) and new.visual_tags && array[
       'person_single','people_group','ui_screenshot','ui_closeup','illustration','render_3d','editorial_photo'] then
    raise exception 'ads.visual_tags: typography_only excludes person, ui, illustration, and photo tags';
  end if;
  return new;
end;
$$;

drop trigger if exists ads_validate_facets_trg on ads;
create trigger ads_validate_facets_trg
  before insert or update on ads
  for each row execute function ads_validate_facets();

create or replace function ads_set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists ads_updated_at on ads;
create trigger ads_updated_at
  before update on ads
  for each row execute function ads_set_updated_at();

-- ---------------------------------------------------------------- indexes
create index if not exists ads_archetype_idx on ads (archetype_no);
create index if not exists ads_secondary_archetype_idx on ads (secondary_archetype);
create index if not exists ads_hook_type_2_idx on ads (hook_type_2);
create index if not exists ads_platform_idx on ads (platform);
create index if not exists ads_format_idx on ads (format);
create index if not exists ads_advertiser_idx on ads (advertiser_id);
create index if not exists ads_run_days_idx on ads (run_days);
create index if not exists ads_review_status_idx on ads (review_status);
create index if not exists ads_variant_of_idx on ads (variant_of);
create index if not exists ads_hook_type_idx on ads (hook_type);
create index if not exists ads_offer_type_idx on ads (offer_type);
create index if not exists ads_funnel_stage_idx on ads (funnel_stage);
create index if not exists ads_layout_idx on ads (layout);
create index if not exists ads_background_style_idx on ads (background_style);
create index if not exists ads_typography_style_idx on ads (typography_style);
create index if not exists ads_text_density_idx on ads (text_density);
create index if not exists ads_cta_type_idx on ads (cta_type);
create index if not exists ads_industry_code_idx on ads (industry_code);
create index if not exists ads_advertiser_stage_idx on ads (advertiser_stage);
create index if not exists ads_video_style_idx on ads (video_style);
create index if not exists ads_aspect_ratio_idx on ads (aspect_ratio);
create index if not exists ads_persona_tags_gin on ads using gin (persona_tags);
create index if not exists ads_proof_tags_gin on ads using gin (proof_tags);
create index if not exists ads_visual_tags_gin on ads using gin (visual_tags);
create index if not exists ads_color_tags_gin on ads using gin (color_tags);
create index if not exists ads_tone_tags_gin on ads using gin (tone_tags);
create index if not exists ads_quality_flags_gin on ads using gin (quality_flags);
create index if not exists ads_palette_gin on ads using gin (palette_hex);
create index if not exists ads_tsv_gin on ads using gin (search_tsv);
create index if not exists ads_company_trgm_idx on ads using gin (company gin_trgm_ops);
create index if not exists ads_hook_trgm_idx on ads using gin (hook gin_trgm_ops);
create unique index if not exists ads_linkedin_ad_id_unique
  on ads (linkedin_ad_id) where linkedin_ad_id is not null and linkedin_ad_id <> '';
create unique index if not exists ads_platform_ad_id_unique
  on ads (platform, platform_ad_id) where platform_ad_id is not null and platform_ad_id <> '';
create unique index if not exists ads_storage_key_unique
  on ads (storage_key) where storage_key is not null and storage_key <> '';
create index if not exists ads_date_added_idx on ads (date_added desc);
create index if not exists ads_company_lower_idx on ads (lower(company));
-- HNSW works on an empty table and needs no training step (unlike ivfflat).
create index if not exists ads_embedding_hnsw on ads using hnsw (embedding vector_cosine_ops);
create index if not exists ads_embedding_image_hnsw on ads using hnsw (embedding_image vector_cosine_ops);

-- ---------------------------------------------------------------- flat tag view (facet counts, "tags of this ad")
-- security_invoker so the view respects RLS of the querying role (Postgres 15+).
create or replace view ad_tags_flat
with (security_invoker = true) as
  select id, 'archetype'::text as facet, archetype_no::text as value from ads where archetype_no is not null
  union all
  select id, 'archetype'::text, secondary_archetype::text from ads where secondary_archetype is not null
  union all
  select id, 'format'::text, format::text from ads where format is not null and format <> ''
  union all
  select id, 'hook_type'::text as facet, hook_type::text as value from ads where hook_type is not null
  union all
  select id, 'offer_type'::text as facet, offer_type::text as value from ads where offer_type is not null
  union all
  select id, 'funnel_stage'::text as facet, funnel_stage::text as value from ads where funnel_stage is not null
  union all
  select id, 'layout'::text as facet, layout::text as value from ads where layout is not null
  union all
  select id, 'background_style'::text as facet, background_style::text as value from ads where background_style is not null
  union all
  select id, 'typography_style'::text as facet, typography_style::text as value from ads where typography_style is not null
  union all
  select id, 'text_density'::text as facet, text_density::text as value from ads where text_density is not null
  union all
  select id, 'cta_type'::text as facet, cta_type::text as value from ads where cta_type is not null
  union all
  select id, 'industry_code'::text as facet, industry_code::text as value from ads where industry_code is not null
  union all
  select id, 'advertiser_stage'::text as facet, advertiser_stage::text as value from ads where advertiser_stage is not null
  union all
  select id, 'platform'::text as facet, platform::text as value from ads where platform is not null
  union all
  select id, 'video_style'::text as facet, video_style::text as value from ads where video_style is not null
  union all
  select id, 'aspect_ratio'::text as facet, aspect_ratio::text as value from ads where aspect_ratio is not null
  union all
  select id, 'hook_type'::text, hook_type_2::text from ads where hook_type_2 is not null
  union all
  select id, 'persona_tags'::text, unnest(persona_tags)::text from ads
  union all
  select id, 'proof_tags'::text, unnest(proof_tags)::text from ads
  union all
  select id, 'visual_tags'::text, unnest(visual_tags)::text from ads
  union all
  select id, 'color_tags'::text, unnest(color_tags)::text from ads
  union all
  select id, 'tone_tags'::text, unnest(tone_tags)::text from ads
  union all
  select id, 'quality_flags'::text, unnest(quality_flags)::text from ads;

-- Disjunctive facet counts: values of ONE facet inside an id set that was
-- filtered with every facet except this one (see FILTERING.md).
create or replace function facet_counts(p_facet text, p_ids text[])
returns table (value text, n bigint)
language sql stable as $$
  select t.value, count(distinct t.id)
  from ad_tags_flat t
  where t.facet = p_facet
    and (p_ids is null or t.id = any (p_ids))
  group by t.value
  order by 2 desc, 1
$$;

create or replace function facet_untagged(p_facet text, p_ids text[])
returns bigint
language sql stable as $$
  select count(*)
  from unnest(coalesce(p_ids, array[]::text[])) as i(id)
  where not exists (
    select 1 from ad_tags_flat t
    where t.id = i.id and t.facet = p_facet
  );
$$;

-- ---------------------------------------------------------------- reference search function
-- Facet semantics:
--   different facets          AND
--   values inside a facet     ANY (OR), unless *_all is set
--   *_none                    exclude ads that carry any of those values
--   archetype / hook type     match primary OR secondary; primary sorts first
--   text                      full text OR literal substring; ranks inside the filter, never widens it
--   vectors                   re-rank inside the filter (reciprocal rank fusion)
-- Pass null to ignore an argument. Empty arrays are treated as null.
create or replace function search_ads(
  p_archetypes smallint[] default null,
  p_hook_types text[] default null,
  p_industries text[] default null,
  p_platforms text[] default null,
  p_formats text[] default null,
  p_layouts text[] default null,
  p_offer_types text[] default null,
  p_funnel_stages text[] default null,
  p_cta_types text[] default null,
  p_backgrounds text[] default null,
  p_visual_any text[] default null,
  p_visual_all text[] default null,
  p_visual_none text[] default null,
  p_tone_any text[] default null,
  p_tone_none text[] default null,
  p_text_densities text[] default null,
  p_proof_any text[] default null,
  p_persona_any text[] default null,
  p_color_any text[] default null,
  p_min_run_days integer default null,
  p_min_quality smallint default null,
  p_company text default null,
  p_query text default null,
  p_query_vec vector(1536) default null,
  p_image_vec vector(512) default null,
  p_include_flagged boolean default false,
  p_limit integer default 24,
  p_offset integer default 0,
  p_typographies text[] default null,
  p_video_styles text[] default null,
  p_aspect_ratios text[] default null,
  p_advertiser_stages text[] default null,
  p_persona_all text[] default null,
  p_persona_none text[] default null,
  p_proof_all text[] default null,
  p_proof_none text[] default null,
  p_tone_all text[] default null,
  p_color_all text[] default null,
  p_color_none text[] default null,
  p_flag_any text[] default null,
  p_flag_none text[] default null,
  p_review_statuses text[] default null,
  p_untagged_facet text default null,
  p_sort text default 'relevance',
  p_collapse_variants boolean default false,
  p_max_per_company integer default null,
  p_archetypes_none smallint[] default null,
  p_hook_types_none text[] default null,
  p_industries_none text[] default null,
  p_platforms_none text[] default null,
  p_formats_none text[] default null,
  p_layouts_none text[] default null,
  p_offer_types_none text[] default null,
  p_backgrounds_none text[] default null,
  p_text_densities_none text[] default null
)
returns table (id text, company text, hook text, archetype_no smallint, score double precision)
language plpgsql stable as $$
declare
  q text := nullif(btrim(coalesce(p_query, '')), '');
begin
  return query
  with filtered as (
    select a.*
    from ads a
    where (
        (p_review_statuses is null and a.review_status <> 'rejected')
        or (p_review_statuses is not null and a.review_status = any (p_review_statuses))
      )
      and (
        p_include_flagged
        or p_flag_any is not null
        or not (a.quality_flags && array['low_res', 'text_unreadable'])
      )
      and (p_archetypes is null or cardinality(p_archetypes) = 0 or a.archetype_no = any (p_archetypes) or a.secondary_archetype = any (p_archetypes))
      and (p_archetypes_none is null or cardinality(p_archetypes_none) = 0 or not (a.archetype_no = any (p_archetypes_none) or a.secondary_archetype = any (p_archetypes_none)))
      and (p_hook_types is null or cardinality(p_hook_types) = 0 or a.hook_type = any (p_hook_types) or a.hook_type_2 = any (p_hook_types))
      and (p_hook_types_none is null or cardinality(p_hook_types_none) = 0 or not (a.hook_type = any (p_hook_types_none) or a.hook_type_2 = any (p_hook_types_none)))
      and (p_industries is null or cardinality(p_industries) = 0 or a.industry_code = any (p_industries))
      and (p_industries_none is null or cardinality(p_industries_none) = 0 or a.industry_code is null or not (a.industry_code = any (p_industries_none)))
      and (p_platforms is null or cardinality(p_platforms) = 0 or a.platform = any (p_platforms))
      and (p_platforms_none is null or cardinality(p_platforms_none) = 0 or not (a.platform = any (p_platforms_none)))
      and (p_formats is null or cardinality(p_formats) = 0 or a.format = any (p_formats))
      and (p_formats_none is null or cardinality(p_formats_none) = 0 or not (a.format = any (p_formats_none)))
      and (p_layouts is null or cardinality(p_layouts) = 0 or a.layout = any (p_layouts))
      and (p_layouts_none is null or cardinality(p_layouts_none) = 0 or a.layout is null or not (a.layout = any (p_layouts_none)))
      and (p_offer_types is null or cardinality(p_offer_types) = 0 or a.offer_type = any (p_offer_types))
      and (p_offer_types_none is null or cardinality(p_offer_types_none) = 0 or a.offer_type is null or not (a.offer_type = any (p_offer_types_none)))
      and (p_funnel_stages is null or cardinality(p_funnel_stages) = 0 or a.funnel_stage = any (p_funnel_stages))
      and (p_cta_types is null or cardinality(p_cta_types) = 0 or a.cta_type = any (p_cta_types))
      and (p_backgrounds is null or cardinality(p_backgrounds) = 0 or a.background_style = any (p_backgrounds))
      and (p_backgrounds_none is null or cardinality(p_backgrounds_none) = 0 or a.background_style is null or not (a.background_style = any (p_backgrounds_none)))
      and (p_visual_any is null or cardinality(p_visual_any) = 0 or a.visual_tags && p_visual_any)
      and (p_visual_all is null or cardinality(p_visual_all) = 0 or a.visual_tags @> p_visual_all)
      and (p_visual_none is null or cardinality(p_visual_none) = 0 or not (a.visual_tags && p_visual_none))
      and (p_tone_any is null or cardinality(p_tone_any) = 0 or a.tone_tags && p_tone_any)
      and (p_tone_all is null or cardinality(p_tone_all) = 0 or a.tone_tags @> p_tone_all)
      and (p_tone_none is null or cardinality(p_tone_none) = 0 or not (a.tone_tags && p_tone_none))
      and (p_text_densities is null or cardinality(p_text_densities) = 0 or a.text_density = any (p_text_densities))
      and (p_text_densities_none is null or cardinality(p_text_densities_none) = 0 or a.text_density is null or not (a.text_density = any (p_text_densities_none)))
      and (p_proof_any is null or cardinality(p_proof_any) = 0 or a.proof_tags && p_proof_any)
      and (p_proof_all is null or cardinality(p_proof_all) = 0 or a.proof_tags @> p_proof_all)
      and (p_proof_none is null or cardinality(p_proof_none) = 0 or not (a.proof_tags && p_proof_none))
      and (p_persona_any is null or cardinality(p_persona_any) = 0 or a.persona_tags && p_persona_any)
      and (p_persona_all is null or cardinality(p_persona_all) = 0 or a.persona_tags @> p_persona_all)
      and (p_persona_none is null or cardinality(p_persona_none) = 0 or not (a.persona_tags && p_persona_none))
      and (p_color_any is null or cardinality(p_color_any) = 0 or a.color_tags && p_color_any)
      and (p_color_all is null or cardinality(p_color_all) = 0 or a.color_tags @> p_color_all)
      and (p_color_none is null or cardinality(p_color_none) = 0 or not (a.color_tags && p_color_none))
      and (p_typographies is null or cardinality(p_typographies) = 0 or a.typography_style = any (p_typographies))
      and (p_video_styles is null or cardinality(p_video_styles) = 0 or a.video_style = any (p_video_styles))
      and (p_aspect_ratios is null or cardinality(p_aspect_ratios) = 0 or a.aspect_ratio = any (p_aspect_ratios))
      and (p_advertiser_stages is null or cardinality(p_advertiser_stages) = 0 or a.advertiser_stage = any (p_advertiser_stages))
      and (p_flag_any is null or cardinality(p_flag_any) = 0 or a.quality_flags && p_flag_any)
      and (p_flag_none is null or cardinality(p_flag_none) = 0 or not (a.quality_flags && p_flag_none))
      and (p_min_run_days is null or a.run_days >= p_min_run_days)
      and (p_min_quality is null or a.quality_score >= p_min_quality)
      and (p_company is null or btrim(p_company) = '' or strpos(lower(a.company), lower(p_company)) > 0)
      and (
        p_untagged_facet is null or btrim(p_untagged_facet) = ''
        or not exists (
          select 1 from ad_tags_flat t
          where t.id = a.id and t.facet = p_untagged_facet
        )
      )
  ),
  collapsed as (
    select f.*
    from filtered f
    where not coalesce(p_collapse_variants, false)
      or f.variant_of is null
      or not exists (select 1 from filtered parent where parent.id = f.variant_of)
  ),
  lex as (
    select c.id,
           row_number() over (
             order by
               case when c.search_tsv @@ websearch_to_tsquery('simple', q) then ts_rank_cd(c.search_tsv, websearch_to_tsquery('simple', q)) else 0 end desc,
               case
                 when strpos(lower(coalesce(c.hook, '')), lower(q)) > 0 then 0
                 when strpos(lower(c.company), lower(q)) > 0 then 1
                 else 2
               end
           ) as rnk
    from collapsed c
    where q is not null
      and (
        c.search_tsv @@ websearch_to_tsquery('simple', q)
        or strpos(lower(c.company), lower(q)) > 0
        or strpos(lower(coalesce(c.hook, '')), lower(q)) > 0
        or strpos(lower(coalesce(c.ocr_text, '')), lower(q)) > 0
        or strpos(lower(coalesce(c.intro_text, '')), lower(q)) > 0
        or strpos(lower(coalesce(c.industry, '')), lower(q)) > 0
        or strpos(lower(coalesce(c.visual_elements, '')), lower(q)) > 0
        or strpos(lower(coalesce(c.visual_description, '')), lower(q)) > 0
        or strpos(lower(coalesce(c.notes, '')), lower(q)) > 0
        or strpos(lower(coalesce(c.cta, '')), lower(q)) > 0
      )
  ),
  vec as (
    select c.id, row_number() over (order by c.embedding <=> p_query_vec) as rnk
    from collapsed c
    where p_query_vec is not null and c.embedding is not null
  ),
  img as (
    select c.id, row_number() over (order by c.embedding_image <=> p_image_vec) as rnk
    from collapsed c
    where p_image_vec is not null and c.embedding_image is not null
  ),
  ranked as (
    select c.id,
           (
             coalesce(1.0 / (60 + lex.rnk), 0)
             + coalesce(1.0 / (60 + vec.rnk), 0)
             + coalesce(1.0 / (60 + img.rnk), 0)
           )::double precision as score,
           c.company,
           c.hook,
           c.archetype_no,
           c.quality_score,
           c.run_days,
           c.date_added,
           c.hook_type,
           case when p_archetypes is not null and c.archetype_no = any (p_archetypes) then 0 else 1 end as arch_rank,
           case when p_hook_types is not null and c.hook_type = any (p_hook_types) then 0 else 1 end as hook_rank
    from collapsed c
    left join lex on lex.id = c.id
    left join vec on vec.id = c.id
    left join img on img.id = c.id
  ),
  matched as (
    select r.*
    from ranked r
    where (q is null and p_query_vec is null and p_image_vec is null) or r.score > 0
  ),
  capped as (
    select m.*,
           row_number() over (
             partition by lower(m.company)
             order by m.score desc, m.quality_score desc nulls last, m.id
           ) as co_rn
    from matched m
  )
  select c.id, c.company, c.hook, c.archetype_no, c.score
  from capped c
  where p_max_per_company is null or p_max_per_company <= 0 or c.co_rn <= p_max_per_company
  order by
    case when p_sort = 'quality' then c.quality_score end desc nulls last,
    case when p_sort = 'run_days' then c.run_days end desc nulls last,
    case when p_sort = 'newest' then c.date_added end desc nulls last,
    c.score desc,
    c.arch_rank,
    c.hook_rank,
    c.quality_score desc nulls last,
    c.id
  limit greatest(coalesce(p_limit, 24), 0)
  offset greatest(coalesce(p_offset, 0), 0);
end;
$$;

comment on column ads.source_origin is
  'Informational provenance. adsboard_export is allowed. It does not block insert or training by itself.';
comment on column ads.training_allowed is
  'Plain flag. Default false. No database lock; set true only after an explicit human decision.';
comment on column ads.storage_key is
  'Object key in the Supabase Storage bucket named ads. Usually the creative filename.';
comment on column ads.platform_ad_id is
  'Platform ad id parsed from the source URL. linkedin_ad_id is also set for LinkedIn rows.';

-- ---------------------------------------------------------------- row level security
-- The Next.js server uses the database owner or the Supabase service role, both
-- of which bypass RLS. The anon key sees nothing. Clerk gates the app.
alter table ads enable row level security;
alter table advertisers enable row level security;
alter table archetypes enable row level security;
alter table facets enable row level security;
alter table facet_values enable row level security;

revoke all on ads, advertisers, archetypes, facets, facet_values from public;

-- Supabase roles exist only on Supabase. On a plain Postgres these grants are skipped.
do $$
begin
  if exists (select 1 from pg_roles where rolname = 'authenticated') then
    execute 'grant usage on schema public to authenticated';
    execute 'grant select on ads, advertisers, archetypes, facets, facet_values to authenticated';
    execute 'grant execute on function search_ads, facet_counts, facet_untagged to authenticated';
  end if;
  if exists (select 1 from pg_roles where rolname = 'anon') then
    execute 'revoke all on ads, advertisers, archetypes, facets, facet_values from anon';
  end if;
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    execute 'grant all on ads, advertisers, archetypes, facets, facet_values to service_role';
    execute 'grant execute on function search_ads, facet_counts, facet_untagged to service_role';
  end if;
end $$;

-- ---------------------------------------------------------------- storage bucket "ads"
-- The live project (awbrkxezkgqwgmkuzdbo) already has a private bucket named
-- ads, with one object per creative filename. This insert is a no-op when
-- that bucket exists. On plain Postgres the storage schema is absent and the
-- block is skipped. The app serves objects with signed URLs.
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'storage' and table_name = 'buckets'
  ) then
    insert into storage.buckets (id, name, public)
    values ('ads', 'ads', false)
    on conflict (id) do nothing;
  end if;
end $$;
