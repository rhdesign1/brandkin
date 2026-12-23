"use client";

import { Button, LinkButton } from "@wideset/react";
import { ImageAdd02Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { BrandButton, BrandFonts, Logo, USAGE_LABEL, VISUAL_KINDS, WEIGHT_NAME, answerRows, buttonsOf, hostOf } from "@/components/onboarding-bento";
import { Empty, Fact, Row, Sheet } from "@/components/brand/sheet";
import type { BrandPanel } from "@/lib/brand-strength";
import { fontStack } from "@/lib/brand-fonts";
import type { BrandKit } from "@/lib/generate/types";

const EditIcon = hi(PencilEdit02Icon);

/** Who the brand is and how it looks: the card from setup, kept up to date here. */
export function ProfileTab({ kit, onEdit }: { kit: BrandKit; onEdit: (panel: BrandPanel) => void }) {
  const { business } = kit;
  const logo = kit.logo.primary || kit.logo.icon;
  const page = kit.colors.find((color) => color.role === "background")?.hex || "#ffffff";
  const host = hostOf(kit.website);
  const display = kit.fonts.find((font) => font.role === "display") ?? kit.fonts[0];
  const text = kit.fonts.find((font) => font.role === "text") ?? display;
  const [primary, secondary] = buttonsOf(kit);
  const image = VISUAL_KINDS.find((item) => item.value === kit.visual.kind);
  return (
    <Sheet>
      <BrandFonts fonts={kit.fonts} />
      <Row>
        <div className="flex items-center gap-ws-9 p-ws-11 max-sm:flex-wrap max-sm:justify-between">
          {logo ? (
            <div className="onboarding-swatch shrink-0 rounded-ws-container-sm">
              <Logo url={logo} name={kit.name} background={page} className="h-[64px] w-[104px]" />
            </div>
          ) : (
            <Button type="button" preset="border" variant="secondary" size="lg" className="shrink-0" onClick={() => onEdit("brand")}>
              <Button.Icon icon={hi(ImageAdd02Icon)} />
              Add logo
            </Button>
          )}
          <div className="min-w-0 max-sm:order-last max-sm:w-full sm:flex-1">
            <h2 className="font-heading truncate text-[22px] leading-[28px] font-medium">{kit.name}</h2>
            {host ? <LinkButton href={kit.website} target="_blank" rel="noreferrer" variant="secondary" size="sm" className="px-ws-0 text-ws-static-subtle">{host}</LinkButton> : null}
          </div>
          <Button type="button" preset="ghost" variant="secondary" size="sm" className="shrink-0 text-ws-static-subtle" onClick={() => onEdit("brand")} aria-label="Edit logo and name">
            <Button.Icon icon={EditIcon} />
            Edit
          </Button>
        </div>
      </Row>
      <Row>
        <Fact label="What you do" onEdit={() => onEdit("brand")}>
          {business.summary ? <p className="typography-body-md">{business.summary}</p> : <Empty>Say what you do in a sentence or two.</Empty>}
        </Fact>
        <Fact label="Your ads" onEdit={() => onEdit("answers")}>
          <dl className="grid gap-ws-5 typography-body-md">
            {answerRows(business).map(([term, value]) => (
              <div key={term} className="flex justify-between gap-ws-9">
                <dt className="text-ws-static-subtle">{term}</dt>
                <dd className={`text-right ${value === "Not set" ? "text-ws-static-subtle" : ""}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </Fact>
      </Row>
      <Row>
        <Fact label="Who buys" onEdit={() => onEdit("buyers")}>
          {business.buyers.length ? (
            <ul className="grid gap-ws-7">
              {business.buyers.map((buyer, index) => (
                <li key={`${buyer.name}-${index}`}>
                  <p className="typography-label-md">{buyer.name}</p>
                  {buyer.detail ? <p className="typography-body-md text-ws-static-subtle">{buyer.detail}</p> : null}
                </li>
              ))}
            </ul>
          ) : <Empty>Add the people who sign off on the purchase.</Empty>}
        </Fact>
        <Fact label="What you sell" onEdit={() => onEdit("products")}>
          {business.products.length ? (
            <ul className="grid gap-ws-7">
              {business.products.slice(0, 4).map((product, index) => (
                <li key={`${product.name}-${index}`}>
                  <p className="typography-label-md">{product.name}</p>
                  {product.detail ? <p className="typography-body-md line-clamp-2 text-ws-static-subtle">{product.detail}</p> : null}
                </li>
              ))}
              {business.products.length > 4 ? <li className="typography-body-md text-ws-static-subtle">{`${business.products.length - 4} more`}</li> : null}
            </ul>
          ) : <Empty>Add what people buy from you.</Empty>}
        </Fact>
      </Row>
      <Row>
        <Fact label="Colors" onEdit={() => onEdit("colors")}>
          {kit.colors.length ? (
            <ul className="flex flex-wrap gap-ws-9">
              {kit.colors.map((color, index) => (
                <li key={`${color.hex}-${index}`} className="flex items-center gap-ws-5">
                  <span className="onboarding-swatch size-ws-14 shrink-0 rounded-ws-control-full" style={{ background: color.hex }} />
                  <span>
                    <span className="typography-body-sm block">{USAGE_LABEL[color.usage]}</span>
                    <span className="typography-body-sm block text-ws-static-subtle uppercase">{color.hex}</span>
                  </span>
                </li>
              ))}
            </ul>
          ) : <Empty>Add the colors your ads should use.</Empty>}
        </Fact>
      </Row>
      <Row>
        <Fact label="Fonts" onEdit={() => onEdit("type")}>
          {display ? (
            <div className="grid grid-cols-2 gap-ws-9">
              {([["Headlines", display], ["Text", text ?? display]] as const).map(([role, font]) => (
                <div key={role} className="min-w-0">
                  <p className="text-[32px] leading-[40px]" style={{ fontFamily: fontStack(font.family), fontWeight: font.weight }} aria-hidden="true">Aa</p>
                  <p className="typography-body-sm mt-ws-3">{role}</p>
                  <p className="typography-body-sm truncate text-ws-static-subtle">{`${font.family} · ${WEIGHT_NAME[Math.round((font.weight || 400) / 100) * 100] ?? font.weight}`}</p>
                </div>
              ))}
            </div>
          ) : <Empty>Name the fonts you use.</Empty>}
        </Fact>
        <Fact label="Buttons" onEdit={() => onEdit("buttons")}>
          <div className="flex flex-wrap items-center gap-ws-5">
            <BrandButton button={primary} label={kit.ctas[0] || "Get started"} font={text?.family || ""} />
            <BrandButton button={secondary} label="Learn more" font={text?.family || ""} />
          </div>
        </Fact>
      </Row>
      <Row>
        <Fact label="Look of the images" onEdit={() => onEdit("visual")}>
          <p className="typography-body-md">{image?.title ?? "Mixed"}</p>
          {kit.visual.notes ? <p className="typography-body-md text-ws-static-subtle">{kit.visual.notes}</p> : null}
        </Fact>
      </Row>
    </Sheet>
  );
}
