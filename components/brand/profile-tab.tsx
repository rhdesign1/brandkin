"use client";

import type { ReactNode } from "react";
import { BrandButton, USAGE_LABEL, answerRows, buttonsOf, hostOf } from "@/components/onboarding-bento";
import { BrandCard, EditButton, FactTable, Hint, PlainLogo } from "@/components/brand/parts";
import type { BrandPanel } from "@/lib/brand-strength";
import { fontStack } from "@/lib/brand-fonts";
import { withFontFiles } from "@/lib/generate/font-files";
import type { BrandKit } from "@/lib/generate/types";

const names = (items: { name: string }[]) => items.map((item) => item.name.trim()).filter(Boolean).join(", ") || null;

function Tile({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[104px] min-w-0 flex-col justify-between gap-ws-9 rounded-ws-container-sm bg-ws-soft px-ws-8 py-ws-7">
      <h3 className="text-[13px] leading-[24px] font-medium text-ws-muted">{title}</h3>
      <div className="flex min-h-[40px] items-center">{children}</div>
    </div>
  );
}

function TwoLines({ top, bottom }: { top: string; bottom: string }) {
  return (
    <span className="block min-w-0 text-[13px] leading-[18px]">
      <span className="block truncate font-medium text-ws-ink">{top}</span>
      <span className="block truncate text-ws-muted">{bottom}</span>
    </span>
  );
}

/** Who the brand is, and how its ads look. */
export function ProfileTab({ kit, onEdit }: { kit: BrandKit; onEdit: (panel: BrandPanel) => void }) {
  const { business } = kit;
  const display = kit.fonts.find((font) => font.role === "display" && font.family) ?? kit.fonts.find((font) => font.family);
  const text = kit.fonts.find((font) => font.role === "text" && font.family) ?? display;
  const drawn = withFontFiles(kit);
  const familyOf = (font: typeof display) => drawn[kit.fonts.findIndex((item) => item === font)]?.family ?? "";
  const [primary, secondary] = buttonsOf(kit);
  const answers = Object.fromEntries(answerRows(business));
  const answer = (key: string) => (answers[key] === "Not set" ? null : answers[key]);
  const host = hostOf(kit.website);
  return (
    <div className="grid gap-ws-9">
      <BrandCard title="Business" detail="What every ad says about you." action={<EditButton label="Edit business" onClick={() => onEdit("business")} />}>
        <FactTable
          label="Business"
          rows={[
            { label: "Company", hint: "Your company name.", value: <>{kit.name}{host ? <a href={kit.website} target="_blank" rel="noreferrer" className="ml-ws-5 font-normal text-ws-hint hover:underline">{host}</a> : null}</> },
            { label: "What you do", hint: "Say what you do in a sentence or two.", value: business.summary.trim() || null },
            { label: "Who buys", hint: "Add the people who sign off on the purchase.", value: names(business.buyers) },
            { label: "What you sell", hint: "Add what people buy from you.", value: names(business.products) },
            { label: "Goal", hint: "What should people do after they see an ad?", value: answer("Goal") },
            { label: "Platforms", hint: "Where do you run ads?", value: answer("Platforms") },
            { label: "Sells to", hint: "Companies, people or both?", value: answer("Sells to") },
          ]}
        />
      </BrandCard>
      <BrandCard title="Look" detail="Every ad is drawn with these." action={<EditButton label="Edit look" onClick={() => onEdit("look")} />}>
        <div className="grid gap-ws-5 sm:grid-cols-2">
          <Tile title="Logo">
            <div className="flex min-w-0 items-center gap-ws-7">
              <PlainLogo kit={kit} />
              {kit.logo.primary || kit.logo.icon ? null : <TwoLines top="No logo yet" bottom="Goes on every ad." />}
            </div>
          </Tile>
          <Tile title="Buttons">
            <div className="flex flex-wrap items-center gap-ws-5">
              <BrandButton button={primary} label={kit.ctas[0] || "Get started"} font={familyOf(text)} />
              <BrandButton button={secondary} label="Learn more" font={familyOf(text)} />
            </div>
          </Tile>
          <Tile title="Colors">
            {kit.colors.length ? (
              <ul className="flex flex-wrap gap-x-ws-11 gap-y-ws-7">
                {kit.colors.map((color, index) => (
                  <li key={`${color.hex}-${index}`} className="flex items-center gap-ws-5">
                    <span className="onboarding-swatch size-ws-12 shrink-0 rounded-ws-control-full" style={{ background: color.hex }} />
                    <TwoLines top={USAGE_LABEL[color.usage]} bottom={color.hex.toUpperCase()} />
                  </li>
                ))}
              </ul>
            ) : <span className="text-[13px] leading-[18px]"><Hint>Add the colors your ads should use.</Hint></span>}
          </Tile>
          <Tile title="Fonts">
            {display ? (
              <ul className="flex min-w-0 flex-wrap gap-x-ws-13 gap-y-ws-7">
                {([["Headlines", display], ["Text", text ?? display]] as const).map(([role, font]) => (
                  <li key={role} className="flex min-w-0 items-center gap-ws-7">
                    <span className="text-[26px] leading-[32px] text-ws-ink" style={{ fontFamily: fontStack(familyOf(font)), fontWeight: font.weight }} aria-hidden>Aa</span>
                    <TwoLines top={font.family} bottom={role} />
                  </li>
                ))}
              </ul>
            ) : <span className="text-[13px] leading-[18px]"><Hint>Name the fonts you use.</Hint></span>}
          </Tile>
        </div>
      </BrandCard>
    </div>
  );
}
