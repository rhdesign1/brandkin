"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import { Avatar, Button, FormField, ProgressBar, Select, StatusBadge, Switch, ToastProvider, useToast } from "@wideset/react";
import { AlertCircleIcon, Linkedin01Icon, LockPasswordIcon, MetaIcon } from "@hugeicons/core-free-icons";
import { Hi } from "@/components/hugeicon";
import { AppShell, Crumb } from "@/components/app-shell";
import { FALLBACK_DEFAULTS, readDefaults, writeDefaults, type GenerationDefaults } from "@/lib/generate/defaults";
import { GOALS } from "@/lib/generate/references";
import { coerceBrandKit, type BrandKit, type Platform } from "@/lib/generate/types";
import { ARCHETYPE_FULL } from "@/lib/taxonomy";
import type { Plan } from "@/lib/plan";

/*
 * Settings, built the way Wideset's Account settings and Billing blocks are:
 * one calm column of sections, each a title and a line on the left with its controls on the right,
 * split by lines rather than boxed. Generation defaults apply the moment they change.
 */

const COLUMN = "px-ws-14 mx-auto w-full max-w-[80rem]";
const ANY = "any";
const NEAR_LIMIT = 0.9;

const PLAN_COPY: Record<Plan, { name: string; line: string }> = {
  trial: { name: "Trial", line: "Browse the library. Filters, search and generating ads come with Pro." },
  pro: { name: "Pro", line: "The full library with filters and search, Create similar, and generating ads in your brand." },
  admin: { name: "Admin", line: "Everything in Pro, plus the inbox for adding and tagging ads." },
};

// TODO(custom): settings section (title and one line beside its controls); no SettingsSection in Wideset.
function SettingsSection({ title, description, children }: { title: string; description: ReactNode; children: ReactNode }) {
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      className="gap-x-ws-16 gap-y-ws-9 border-ws-static-subtle pt-ws-14 first:pt-ws-0 grid grid-cols-1 justify-between border-t first:border-t-0 lg:grid-cols-[20rem_minmax(0,40rem)]"
    >
      <div className="gap-ws-3 flex flex-col">
        <h2 id={titleId} className="typography-label-strong-md text-ws-static-strong">{title}</h2>
        <p className="typography-body-md text-ws-static-subtle">{description}</p>
      </div>
      <div className="gap-ws-11 flex min-w-0 flex-col">{children}</div>
    </section>
  );
}

// TODO(custom): setting row (name and one line beside an action); no component in Wideset.
function SettingRow({ label, description, icon, children }: { label: ReactNode; description: ReactNode; icon?: ReactNode; children?: ReactNode }) {
  return (
    <div className="gap-ws-9 flex items-center justify-between">
      <div className="gap-ws-7 flex min-w-0 items-center">
        {icon ? <span aria-hidden className="text-ws-static-base shrink-0">{icon}</span> : null}
        <div className="gap-ws-3 flex min-w-0 flex-col">
          <p className="typography-label-sm text-ws-dynamic-secondary-default">{label}</p>
          <p className="typography-label-sm text-ws-static-subtle">{description}</p>
        </div>
      </div>
      {children ? <div className="gap-ws-5 flex shrink-0">{children}</div> : null}
    </div>
  );
}

/** A setting that applies the moment it flips: its icon, name and one line on the left, the switch on the right edge. */
function SwitchRow({ label, description, icon, checked, disabled, onCheckedChange }: {
  label: string;
  description: string;
  icon: ReactNode;
  checked: boolean;
  disabled?: boolean;
  onCheckedChange: (checked: boolean) => void;
}) {
  return (
    <div className="gap-ws-7 flex items-center">
      <span aria-hidden className="text-ws-static-base shrink-0">{icon}</span>
      <Switch
        size="sm"
        labelPosition="left"
        wrapperClassName="w-full min-w-0 justify-between"
        checked={checked}
        disabled={disabled}
        onCheckedChange={onCheckedChange}
      >
        <Switch.Label>{label}</Switch.Label>
        <Switch.Description>{description}</Switch.Description>
      </Switch>
    </div>
  );
}

// TODO(custom): usage meter (value / limit, bar, note), as in Wideset's Billing block.
function UsageMeter({ label, used, limit, note }: { label: string; used: number; limit: number; note: string }) {
  const near = limit > 0 && used / limit >= NEAR_LIMIT;
  return (
    <div className="gap-ws-5 flex min-w-0 flex-col">
      <div className="gap-ws-3 flex flex-col">
        <span className="typography-label-sm text-ws-static-subtle">{label}</span>
        <p className="gap-ws-3 flex items-baseline tabular-nums">
          <span className="typography-subtitle-sm text-ws-static-strong">{used}</span>
          <span className="typography-body-md text-ws-static-subtle">/ {limit}</span>
        </p>
      </div>
      <ProgressBar value={used} max={Math.max(1, limit)} aria-label={`${label}: ${used} of ${limit}`} />
      <p className={`typography-caption-md gap-ws-3 flex items-center ${near ? "text-ws-semantic-notice" : "text-ws-static-subtle"}`}>
        {near ? <Hi icon={AlertCircleIcon} size={14} className="shrink-0" /> : null}
        {note}
      </p>
    </div>
  );
}

function ProfileSection({ clerk }: { clerk: boolean }) {
  return (
    <SettingsSection title="Profile and sign-in" description="Your name, e-mail and photo, and how you sign in to Adkin.">
      {clerk ? <ClerkProfile /> : <p className="typography-body-md text-ws-static-subtle">Sign-in is not set up on this copy of Adkin.</p>}
    </SettingsSection>
  );
}

function ClerkProfile() {
  const { isLoaded, user } = useUser();
  const { openUserProfile, signOut } = useClerk();
  if (!isLoaded || !user) return <p className="typography-body-md text-ws-static-subtle">Loading your profile…</p>;
  const email = user.primaryEmailAddress?.emailAddress || "";
  const name = user.fullName || email || "Your account";
  return (
    <>
      <div className="gap-ws-9 flex items-center justify-between">
        <div className="gap-ws-7 flex min-w-0 items-center">
          <Avatar size="xl" shape="round" src={user.imageUrl} alt="" initials={name.slice(0, 2).toUpperCase()} />
          <div className="gap-ws-2 flex min-w-0 flex-col">
            <p className="typography-label-strong-md text-ws-static-strong truncate">{name}</p>
            {email ? <p className="typography-body-md text-ws-static-subtle truncate">{email}</p> : null}
          </div>
        </div>
        <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => openUserProfile()}>Edit profile</Button>
      </div>
      <SettingRow
        icon={<Hi icon={LockPasswordIcon} size={16} />}
        label="Password and sign-in methods"
        description="Change your password, connect Google, or end sessions on other devices."
      >
        <Button type="button" size="sm" preset="border" variant="secondary" onClick={() => openUserProfile()}>Manage</Button>
      </SettingRow>
      <SettingRow label="Sign out" description="Sign out of Adkin in this browser.">
        <Button type="button" size="sm" preset="ghost" variant="secondary" onClick={() => void signOut({ redirectUrl: "/sign-in" })}>Sign out</Button>
      </SettingRow>
    </>
  );
}

function readLocalKit(): BrandKit | null {
  try {
    return coerceBrandKit(JSON.parse(localStorage.getItem("brandkin.kit") || "null"));
  } catch {
    return null;
  }
}

function BrandKitSection({ stored }: { stored: BrandKit | null }) {
  const [kit, setKit] = useState<BrandKit | null>(() => coerceBrandKit(stored));
  useEffect(() => {
    if (!stored) setKit(readLocalKit());
  }, [stored]);
  return (
    <SettingsSection title="Brand kit" description="What Adkin knows about your brand. Every generated ad is written and coloured from it.">
      {kit ? (
        <>
          <div className="gap-ws-9 flex items-center justify-between">
            <div className="gap-ws-7 flex min-w-0 items-center">
              {kit.logo.icon || kit.logo.primary ? (
                <img src={kit.logo.icon || kit.logo.primary || ""} alt="" className="size-ws-16 rounded-ws-control-md bg-ws-static-background shrink-0 object-contain" />
              ) : (
                <span aria-hidden className="size-ws-16 rounded-ws-control-md bg-ws-static-background typography-label-strong-md text-ws-static-strong grid shrink-0 place-items-center">{kit.name.slice(0, 1)}</span>
              )}
              <div className="gap-ws-2 flex min-w-0 flex-col">
                <p className="typography-label-strong-md text-ws-static-strong truncate">{kit.name}</p>
                {kit.website ? <p className="typography-body-md text-ws-static-subtle truncate">{kit.website.replace(/^https?:\/\//, "")}</p> : null}
              </div>
            </div>
            <Button asChild size="sm" preset="border" variant="secondary"><Link href="/account/brand-kit">Edit brand kit</Link></Button>
          </div>
          {kit.colors.length ? (
            <div className="gap-ws-3 flex flex-col">
              <p className="typography-label-sm text-ws-static-subtle">Colours</p>
              <ul className="gap-ws-5 flex flex-wrap">
                {kit.colors.slice(0, 8).map((color) => (
                  <li key={`${color.hex}-${color.role}`} title={`${color.role} ${color.hex}`} className="gap-ws-3 flex items-center">
                    <span aria-hidden className="size-ws-9 ring-ws-static-base rounded-full ring-1" style={{ background: color.hex }} />
                    <span className="typography-caption-md text-ws-static-base uppercase tabular-nums">{color.hex}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          {kit.category || kit.audience || kit.voice ? (
            <dl className="gap-x-ws-12 gap-y-ws-9 grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
              {kit.category ? <KeyValue label="Category">{kit.category}</KeyValue> : null}
              {kit.audience ? <KeyValue label="Audience">{kit.audience}</KeyValue> : null}
              {kit.voice ? <KeyValue label="Voice">{kit.voice}</KeyValue> : null}
            </dl>
          ) : null}
        </>
      ) : (
        <SettingRow label="No brand kit yet" description="Paste your website and Adkin reads your colours, logo and voice from it.">
          <Button asChild size="sm" preset="border" variant="secondary"><Link href="/onboarding">Add a brand kit</Link></Button>
        </SettingRow>
      )}
    </SettingsSection>
  );
}

// TODO(custom): key-value pair (label above value); no DescriptionList in Wideset.
function KeyValue({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="gap-ws-3 flex min-w-0 flex-col">
      <dt className="typography-label-sm text-ws-static-subtle">{label}</dt>
      <dd className="typography-body-md text-ws-static-base">{children}</dd>
    </div>
  );
}

function DefaultsSection() {
  const { showToast } = useToast();
  const [defaults, setDefaults] = useState<GenerationDefaults>(FALLBACK_DEFAULTS);
  useEffect(() => setDefaults(readDefaults()), []);

  function update(next: GenerationDefaults, message: string) {
    setDefaults(next);
    writeDefaults(next);
    showToast({ content: message });
  }

  function togglePlatform(platform: Platform, on: boolean) {
    const platforms = on ? [...new Set([...defaults.platforms, platform])] : defaults.platforms.filter((item) => item !== platform);
    if (!platforms.length) return;
    update({ ...defaults, platforms: (["Meta", "LinkedIn"] as const).filter((item) => platforms.includes(item)) }, `${platform} ${on ? "on" : "off"} by default`);
  }

  const goalOptions = [{ value: ANY, label: "No default" }, ...GOALS.map((item) => ({ value: item.id, label: item.label }))];
  const typeOptions = [{ value: ANY, label: "No default" }, ...Object.entries(ARCHETYPE_FULL).map(([no, label]) => ({ value: no, label }))];
  const only = defaults.platforms.length === 1;

  return (
    <SettingsSection title="Generating ads" description="What the prompt starts with. You can still change it for each ad. Saved in this browser.">
      <div className="gap-ws-9 flex flex-col">
        <SwitchRow
          icon={<Hi icon={MetaIcon} size={16} />}
          label="Meta"
          description="Facebook and Instagram, square 1:1."
          checked={defaults.platforms.includes("Meta")}
          disabled={only && defaults.platforms.includes("Meta")}
          onCheckedChange={(on) => togglePlatform("Meta", on)}
        />
        <SwitchRow
          icon={<Hi icon={Linkedin01Icon} size={16} />}
          label="LinkedIn"
          description="Single image, 1.2:1. With both on, the prompt starts on All formats."
          checked={defaults.platforms.includes("LinkedIn")}
          disabled={only && defaults.platforms.includes("LinkedIn")}
          onCheckedChange={(on) => togglePlatform("LinkedIn", on)}
        />
      </div>
      <div className="gap-ws-9 grid grid-cols-1 sm:grid-cols-2">
        <FormField label="Default goal" htmlFor="default-goal">
          <Select
            id="default-goal"
            className="w-full"
            options={goalOptions}
            value={defaults.goal ?? ANY}
            onValueChange={(value) => {
              const goal = String(value) === ANY ? null : String(value);
              update({ ...defaults, goal }, "Default goal saved");
            }}
          />
        </FormField>
        <FormField label="Default ad type" htmlFor="default-type">
          <Select
            id="default-type"
            className="w-full"
            options={typeOptions}
            value={defaults.archetypeNo == null ? ANY : String(defaults.archetypeNo)}
            onValueChange={(value) => {
              const archetypeNo = String(value) === ANY ? null : Number(value);
              update({ ...defaults, archetypeNo }, "Default ad type saved");
            }}
          />
        </FormField>
      </div>
    </SettingsSection>
  );
}

function PlanSection({ plan, usage, userId }: { plan: Plan; usage: { used: number; limit: number }; userId: string }) {
  const copy = PLAN_COPY[plan];
  const left = Math.max(0, usage.limit - usage.used);
  return (
    <SettingsSection title="Plan and usage" description="Your plan, and how many generations you have left today.">
      <div className="gap-ws-3 flex flex-col">
        <div className="gap-ws-5 flex items-center">
          <h3 className="typography-subtitle-xs text-ws-static-strong">{copy.name} plan</h3>
          {plan === "admin" ? <StatusBadge size="sm" shape="rounded">Admin</StatusBadge> : null}
        </div>
        <p className="typography-body-md text-ws-static-base">{copy.line}</p>
      </div>
      {usage.limit > 0 ? (
        <div className="max-w-[20rem]">
          <UsageMeter
            label="Generations today"
            used={usage.used}
            limit={usage.limit}
            note={left ? `${left} left today. Resets at midnight UTC.` : "None left today. Resets at midnight UTC."}
          />
        </div>
      ) : (
        <p className="typography-body-md text-ws-static-subtle">Generating ads is not part of this plan.</p>
      )}
      {plan === "admin" ? (
        <dl>
          <KeyValue label="User id">
            <span className="break-all font-mono">{userId}</span>
          </KeyValue>
        </dl>
      ) : null}
    </SettingsSection>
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
  return (
    <ToastProvider position="bottom-center">
      <AppShell active="account" admin={admin} clerk={clerk} crumb={<Crumb items={["Settings"]} />}>
        <main className="min-h-0 flex-1 overflow-auto">
          <div className={`${COLUMN} py-ws-14 gap-ws-14 flex flex-col`}>
            <header className="gap-ws-2 flex min-w-0 flex-col">
              <h1 className="typography-title-md text-ws-static-strong">Settings</h1>
              <p className="typography-body-md text-ws-static-subtle">Your profile, your brand, how Adkin starts each ad, and your plan. Only you see these.</p>
            </header>
            <div className="gap-ws-14 flex flex-col">
              <ProfileSection clerk={clerk} />
              <BrandKitSection stored={stored} />
              {usage.limit > 0 ? <DefaultsSection /> : null}
              <PlanSection plan={plan} usage={usage} userId={userId} />
            </div>
          </div>
        </main>
      </AppShell>
    </ToastProvider>
  );
}
