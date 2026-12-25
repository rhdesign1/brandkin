"use client";

import type { ReactNode } from "react";
import { Button, Table } from "@wideset/react";
import { Image01Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { Hi, hi } from "@/components/hugeicon";
import { adLogo, logoKey } from "@/lib/generate/ad-logo";
import { luminance } from "@/lib/generate/kit-shape";
import type { BrandKit } from "@/lib/generate/types";

const EditIcon = hi(PencilEdit02Icon);

/**
 * One subject of the brand: its name, what ads do with it, one action, then the content. It stands on the page itself,
 * with no frame around it. An action that only edits shows when the section is pointed at or focused, and always on touch;
 * `shown` keeps one in view that adds something.
 */
export function BrandCard({ title, detail, action, shown = false, children }: { title: string; detail: ReactNode; action?: ReactNode; shown?: boolean; children: ReactNode }) {
  return (
    <section className="sect">
      <div className="sect-head">
        <div className="min-w-0">
          <h2 className="sect-title">{title}</h2>
          <p className="sect-sub">{detail}</p>
        </div>
        {action ? <div className="sect-actions" data-quiet={shown ? undefined : ""}>{action}</div> : null}
      </div>
      {children}
    </section>
  );
}

export function EditButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button type="button" size="sm" preset="border" variant="secondary" aria-label={label} onClick={onClick}>
      <Button.Icon icon={EditIcon} />
      Edit
    </Button>
  );
}

/** The logo as it is, with nothing behind it: a white one shows in its dark version. An empty box stands where one is missing. */
export function PlainLogo({ kit }: { kit: BrandKit }) {
  const own = kit.logo.primary ?? kit.logo.icon;
  const shown = adLogo(kit.logo, false);
  if (!own || !shown) return <span className="grid size-ws-16 shrink-0 place-items-center rounded-ws-container-sm border border-dashed border-ws-static-base bg-ws-soft text-ws-quiet"><Hi icon={Image01Icon} size={16} /></span>;
  // Until its dark version is made, a logo from a dark site may be white, so it keeps the site's color behind it.
  const page = kit.colors.find((color) => color.role === "background")?.hex;
  const plate = kit.logo.madeFrom !== logoKey(own) && page && luminance(page) < 0.4 ? page : null;
  const picture = <img src={shown.src} alt={`${kit.name} logo`} className="h-[32px] w-auto max-w-[160px] object-contain object-left" />;
  return plate ? <span className="rounded-ws-container-sm px-ws-7 py-ws-3" style={{ background: plate }}>{picture}</span> : picture;
}

export function Hint({ children }: { children: ReactNode }) {
  return <span className="font-normal text-ws-hint">{children}</span>;
}

/** The hairline table every list of the brand is shown in. */
export function SoftTable({ label, children }: { label: string; children: ReactNode }) {
  return <div className="soft-table"><Table aria-label={label}>{children}</Table></div>;
}

export type FactRow = { label: string; hint: string; value: ReactNode | null };

/** What is known on the left, what ads use on the right. A missing value says what to add instead. */
export function FactTable({ label, values = "What ads use", rows }: { label: string; values?: string; rows: FactRow[] }) {
  return (
    <SoftTable label={label}>
      <Table.Head>
        <Table.Row>
          <Table.Header className="soft-key">Detail</Table.Header>
          <Table.Header>{values}</Table.Header>
        </Table.Row>
      </Table.Head>
      <Table.Body>
        {rows.map((row) => (
          <Table.Row key={row.label}>
            <Table.Cell className="soft-muted">{row.label}</Table.Cell>
            <Table.Cell>{row.value ?? <Hint>{row.hint}</Hint>}</Table.Cell>
          </Table.Row>
        ))}
      </Table.Body>
    </SoftTable>
  );
}
