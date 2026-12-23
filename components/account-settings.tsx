"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { Avatar, Button, ProgressBar, Select, Switch, Table, ToastProvider, useToast } from "@wideset/react";
import { PencilEdit02Icon } from "@hugeicons/core-free-icons";
import { AppShell, Crumb } from "@/components/app-shell";
import { BrandCard, EditButton, FactTable, SoftTable } from "@/components/brand/parts";
import { hi } from "@/components/hugeicon";
import { Logo, hostOf } from "@/components/onboarding-bento";
import { useStoredKit } from "@/components/use-brand-kit";
import { askLimit } from "@/lib/ask/types";
import { FALLBACK_DEFAULTS, readDefaults, writeDefaults, type GenerationDefaults } from "@/lib/generate/defaults";
import { GOALS } from "@/lib/generate/references";
import { coerceBrandKit, type BrandKit, type Platform } from "@/lib/generate/types";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import type { Plan } from "@/lib/plan";

/*
 * Settings, built from the same parts as Brand: hairline tables in cards, and the plan in the grey
 * panel beside them. What new ads start with applies the moment it changes.
 */

const EditIcon = hi(PencilEdit02Icon);
const ANY = "any";

const PLAN_COPY: Record<Plan, { name: string; line: string }> = {
  trial: { name: "Trial", line: "Browse the library and ask Adkin. Filters, search and making ads come with Pro." },
  pro: { name: "Pro", line: "The full library with filters and search, Remix, and ads made in your brand." },
  admin: { name: "Admin", line: "Everything in Pro, plus the inbox for adding and tagging ads." },
};

export type Account = { name: string; email: string; image: string; methods: string[] };

/** Who is signed in, and how. Changes happen in the sign-in service's own window. */
export function AccountCard({ account, userId, onEdit, onSignOut }: { account: Account | null; userId?: string; onEdit?: () => void; onSignOut?: () => void }) {
  return (
    <BrandCard
      title="Account"
      detail="Who you are and how you sign in."
      action={onEdit ? <>
        <Button type="button" size="sm" preset="ghost" variant="secondary" onClick={onSignOut}>Sign out</Button>
        <EditButton label="Edit account" onClick={onEdit} />
      </> : null}
    >
      <FactTable
        label="Account"
        values="Your account"
        rows={[
          { label: "Name", hint: "Add your name.", value: account?.name ? <span className="soft-line"><Avatar size="sm" shape="round" src={account.image} alt="" initials={account.name.slice(0, 2).toUpperCase()} />{account.name}</span> : null },
          { label: "Email", hint: "Add an email.", value: account?.email || null },
          { label: "Sign-in", hint: "Not set up on this copy of Adkin.", value: account?.methods.join(", ") || null },
          ...(userId ? [{ label: "User ID", hint: "", value: userId }] : []),
        ]}
      />
    </BrandCard>
  );
}

function ClerkAccount({ userId }: { userId?: string }) {
  const { isLoaded, user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  if (!isLoaded || !user) return <div role="status" aria-label="Loading your account" className="min-h-[262px] rounded-ws-card border border-ws-line" />;
  const methods = [...user.externalAccounts.map((item) => item.providerTitle()), ...(user.passwordEnabled ? ["Password"] : [])];
  return (
    <AccountCard
      account={{ name: user.fullName ?? "", email: user.primaryEmailAddress?.emailAddress ?? "", image: user.imageUrl, methods: methods.length ? methods : ["Code by email"] }}
      userId={userId}
      onEdit={() => openUserProfile()}
      onSignOut={() => void signOut({ redirectUrl: "/sign-in" })}
    />
  );
}

function BrandSection({ stored }: { stored: BrandKit | null }) {
  const local = useStoredKit();
  const kit = coerceBrandKit(stored) ?? local;
  const host = kit ? hostOf(kit.website) : "";
  const logo = kit?.logo.icon || kit?.logo.primary;
  // On the brand's own page color, so a white logo still shows.
  const page = kit?.colors.find((color) => color.role === "background")?.hex || "#ffffff";
  const white = /^#(fff|ffffff)$/i.test(page);
  return (
    <BrandCard
      title="Brand"
      detail="Every ad is written and drawn from it."
      action={<Button asChild size="sm" preset="border" variant="secondary"><Link href={kit ? "/brand" : "/onboarding"} aria-label={kit ? "Edit brand" : undefined}>{kit ? <Button.Icon icon={EditIcon} /> : null}<span className="px-ws-2">{kit ? "Edit" : "Add your brand"}</span></Link></Button>}
    >
      <FactTable
        label="Brand"
        rows={[
          { label: "Company", hint: "Paste your website and Adkin reads the rest from it.", value: kit ? (
            <span className="soft-line">
              {logo ? <Logo url={logo} name={kit.name} background={page} className={`h-[28px] w-fit shrink-0 [&_img]:max-h-5 [&_svg]:max-h-5 ${white ? "px-ws-0!" : "px-ws-5!"}`} /> : null}
              <span>{kit.name}{host ? <span className="ml-ws-5 font-normal text-ws-hint max-sm:hidden">{host}</span> : null}</span>
            </span>
          ) : null },
          { label: "Colors", hint: "The colors your ads use.", value: kit?.colors.length ? (
            <ul className="flex flex-wrap gap-x-ws-9 gap-y-ws-5">
              {kit.colors.slice(0, 8).map((color, index) => (
                <li key={`${color.hex}-${index}`} className="flex items-center gap-ws-4">
                  <span aria-hidden className="onboarding-swatch size-ws-9 shrink-0 rounded-ws-control-full" style={{ background: color.hex }} />
                  {color.hex.toUpperCase()}
                </li>
              ))}
            </ul>
          ) : null },
          { label: "Tone of voice", hint: "How your ads sound.", value: kit?.voice.trim() || null },
        ]}
      />
    </BrandCard>
  );
}

const PLATFORMS: { id: Platform; shape: string; where: string }[] = [
  { id: "Meta", shape: "Square 1:1", where: "Facebook and Instagram" },
  { id: "LinkedIn", shape: "Single image 1.2:1", where: "LinkedIn feed" },
];

function NewAdsSection() {
  const { showToast } = useToast();
  const [defaults, setDefaults] = useState<GenerationDefaults>(FALLBACK_DEFAULTS);
  useEffect(() => setDefaults(readDefaults()), []);

  function update(next: GenerationDefaults, message: string) {
    setDefaults(next);
    writeDefaults(next);
    showToast({ content: message });
  }

  function togglePlatform(platform: Platform, on: boolean) {
    const platforms = PLATFORMS.map((item) => item.id).filter((item) => (item === platform ? on : defaults.platforms.includes(item)));
    if (platforms.length) update({ ...defaults, platforms }, `${platform} ${on ? "on" : "off"} for new ads`);
  }

  const pickers: { id: string; label: string; value: string; options: { value: string; label: string }[]; save: (value: string | null) => void }[] = [
    { id: "goal", label: "Goal", value: defaults.goal ?? ANY, options: [{ value: ANY, label: "Any goal" }, ...GOALS.map((item) => ({ value: item.id, label: item.label }))], save: (goal) => update({ ...defaults, goal }, "Goal saved") },
    { id: "type", label: "Ad type", value: defaults.archetypeNo == null ? ANY : String(defaults.archetypeNo), options: [{ value: ANY, label: "Any type" }, ...Object.entries(ARCHETYPE_FULL).map(([value, label]) => ({ value, label }))], save: (no) => update({ ...defaults, archetypeNo: no === null ? null : Number(no) }, "Ad type saved") },
  ];

  return (
    <BrandCard title="New ads" detail="What the chat starts with. You can change it for each run. Kept in this browser.">
      <SoftTable label="New ads">
        <Table.Head>
          <Table.Row>
            <Table.Header className="soft-key">Detail</Table.Header>
            <Table.Header>What new ads start with</Table.Header>
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {PLATFORMS.map(({ id, shape, where }) => {
            const on = defaults.platforms.includes(id);
            return (
              <Table.Row key={id}>
                <Table.Cell className="soft-muted">{id}</Table.Cell>
                <Table.Cell>
                  <span className="soft-line justify-between">
                    <span>{shape}<span className="ml-ws-5 font-normal text-ws-hint max-sm:hidden">{where}</span></span>
                    {/* One platform always stays on. */}
                    <Switch size="sm" aria-label={`Make ads for ${id}`} checked={on} disabled={on && defaults.platforms.length === 1} onCheckedChange={(next) => togglePlatform(id, next)} />
                  </span>
                </Table.Cell>
              </Table.Row>
            );
          })}
          {pickers.map((item) => (
            <Table.Row key={item.id}>
              <Table.Cell className="soft-muted">{item.label}</Table.Cell>
              <Table.Cell>
                <div className="soft-line">
                  <Select size="sm" className="w-full max-w-[280px]" aria-label={item.label} options={item.options} value={item.value} onValueChange={(value) => item.save(value === ANY ? null : String(value))} />
                </div>
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </SoftTable>
    </BrandCard>
  );
}

function PlanCard({ plan, usage }: { plan: Plan; usage: { used: number; limit: number } }) {
  const { name, line } = PLAN_COPY[plan];
  const left = Math.max(0, usage.limit - usage.used);
  return (
    <div className="strength rounded-ws-card bg-ws-soft p-ws-9">
      <h2 className="text-[14px] leading-[20px] font-medium text-ws-ink">{name} plan</h2>
      <p className="mt-ws-3 text-[13px] leading-[18px] font-medium text-ws-muted">{line}</p>
      {usage.limit ? (
        <div className="mt-ws-8 border-t border-ws-line pt-ws-8">
          <ProgressBar value={usage.used} max={usage.limit} aria-valuetext={`${usage.used} of ${usage.limit} runs used today`}>
            <ProgressBar.Header>
              <ProgressBar.Label>Runs today</ProgressBar.Label>
              <span className="text-[14px] leading-[20px] font-medium text-ws-muted tabular-nums">{usage.used} of {usage.limit}</span>
            </ProgressBar.Header>
            <ProgressBar.Track />
            <ProgressBar.Description>{left ? `${left} left, four ads each. New ones at midnight UTC.` : "None left. New ones at midnight UTC."}</ProgressBar.Description>
          </ProgressBar>
        </div>
      ) : null}
      <dl className="mt-ws-8 border-t border-ws-line pt-ws-5 text-[13px] leading-[18px] text-ws-muted">
        <div className="flex min-h-[28px] items-center justify-between gap-ws-7">
          <dt>Questions a day</dt>
          <dd className="font-medium text-ws-ink tabular-nums">{askLimit(plan)}</dd>
        </div>
      </dl>
    </div>
  );
}

export function AccountSettings({
  clerk,
  admin,
  plan,
  userId,
  usage,
  stored,
}: {
  clerk: boolean;
  admin: boolean;
  plan: Plan;
  userId: string;
  usage: { used: number; limit: number };
  stored: BrandKit | null;
}) {
  const shownId = admin ? userId : undefined;
  return (
    <ToastProvider position="bottom-center">
      <AppShell active="account" admin={admin} clerk={clerk} crumb={<Crumb items={["Settings"]} />}>
        <div className="page">
          <header className="page-head"><h1 className="page-title">Settings</h1></header>
          <div className="mt-ws-9 grid items-start gap-ws-9 lg:grid-cols-[minmax(0,1fr)_280px]">
            <div className="grid min-w-0 gap-ws-9">
              {clerk ? <ClerkAccount userId={shownId} /> : <AccountCard account={null} userId={shownId} />}
              <BrandSection stored={stored} />
              {usage.limit > 0 ? <NewAdsSection /> : null}
            </div>
            <aside aria-label="Plan and usage"><PlanCard plan={plan} usage={usage} /></aside>
          </div>
        </div>
      </AppShell>
    </ToastProvider>
  );
}
