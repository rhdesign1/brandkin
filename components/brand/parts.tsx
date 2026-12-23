"use client";

import type { ReactNode } from "react";
import { Button, Table } from "@wideset/react";
import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";

const EditIcon = hi(PencilEdit02Icon);

/** One subject of the brand: its name, what ads do with it, one action, then the content. */
export function BrandCard({ title, detail, action, children }: { title: string; detail: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-ws-card border border-ws-line p-ws-9">
      <div className="mb-ws-8 flex items-center justify-between gap-ws-9">
        <div className="min-w-0">
          <h2 className="font-heading text-[18px] leading-[24px] font-medium text-ws-ink">{title}</h2>
          <p className="text-[13px] leading-[18px] text-ws-muted">{detail}</p>
        </div>
        {action ? <div className="flex shrink-0 items-center gap-ws-5">{action}</div> : null}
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
