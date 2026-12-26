"use client";

import { useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { MoreVerticalIcon, UserIcon } from "@hugeicons/core-free-icons";
import { Avatar, Button, DropdownMenu } from "@wideset/react";
import { Hi } from "@/components/hugeicon";
import Link from "next/link";

export type AccountProfile = {
  name: string;
  email: string;
  imageUrl?: string | null;
};

function initials(name: string, email: string): string {
  const parts = name.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  if (parts[0] && parts[0].length >= 2) return parts[0].slice(0, 2).toUpperCase();
  const local = email.split("@")[0] || "A";
  return local.slice(0, 2).toUpperCase();
}

export function SignInControl({ wide }: { wide: boolean }) {
  return (
    <Button asChild preset="border" variant="secondary" size={wide ? "md" : "sm"}>
      <Link href="/sign-in">Sign in</Link>
    </Button>
  );
}

export function AccountMenu({
  wide,
  admin,
  profile,
  brandName,
  pending = null,
  onSignOut,
}: {
  wide: boolean;
  admin: boolean;
  profile: AccountProfile;
  brandName: string | null;
  /** Candidates waiting in the inbox, shown next to its item for admins. */
  pending?: number | null;
  onSignOut: () => void;
}) {
  const router = useRouter();
  const mark = initials(profile.name, profile.email);
  const avatar = profile.imageUrl ? (
    <Avatar size="md" shape="square" src={profile.imageUrl} alt="" initials={mark} className="side-avatar" />
  ) : (
    <Avatar size="md" shape="square" initials={mark} className="side-avatar" />
  );
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <button type="button" aria-label={`Account, ${profile.name}`} className="side-account">
          {avatar}
          <span className="side-label flex min-w-0 flex-1 flex-col items-start gap-[1px] text-left">
            <span className="w-full truncate text-[14px] leading-[17px] font-medium tracking-[-0.28px] text-ws-static-strong">{profile.name}</span>
            <span className="w-full truncate text-[12px] leading-[15px] font-medium tracking-[-0.24px] text-ws-static-subtle">{admin ? "Admin" : brandName ?? "Member"}</span>
          </span>
          <span className="side-label side-more shrink-0 text-ws-static-subtle"><Hi icon={MoreVerticalIcon} size={16} /></span>
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content side="right" align="end" sideOffset={8}>
        <DropdownMenu.Label className="gap-ws-1 flex flex-col">
          <span className="typography-label-strong-sm text-ws-static-strong">{profile.name}</span>
          {profile.email && profile.email !== profile.name ? (
            <span className="typography-caption-md text-ws-static-subtle">{profile.email}</span>
          ) : null}
        </DropdownMenu.Label>
        <DropdownMenu.Separator />
        {admin ? (
          <DropdownMenu.Item onSelect={() => router.push("/inbox")}>
            <span className="flex w-full items-center justify-between gap-ws-7">
              <span>Inbox</span>
              {pending ? <span className="typography-caption-md tabular-nums text-ws-static-subtle">{pending}</span> : null}
            </span>
          </DropdownMenu.Item>
        ) : null}
        {admin ? <DropdownMenu.Item onSelect={() => router.push("/blueprints")}>Blueprints</DropdownMenu.Item> : null}
        {admin ? <DropdownMenu.Item onSelect={() => router.push("/evaluate")}>Evaluation</DropdownMenu.Item> : null}
        <DropdownMenu.Item onSelect={() => router.push("/account")}>Settings</DropdownMenu.Item>
        <DropdownMenu.Separator />
        <DropdownMenu.Item variant="danger" onSelect={onSignOut}>Sign out</DropdownMenu.Item>
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

export function ClerkAccount({
  wide,
  admin,
  brandName,
  pending = null,
}: {
  wide: boolean;
  admin: boolean;
  brandName: string | null;
  pending?: number | null;
}) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  if (!isLoaded) return <Avatar size="md" shape="square" icon={<Hi icon={UserIcon} size={16} />} aria-label="Account" className="side-avatar" />;
  if (!isSignedIn || !user) return <SignInControl wide={wide} />;
  const email = user.primaryEmailAddress?.emailAddress || "";
  const name = user.fullName || email || "Account";
  return (
    <AccountMenu
      wide={wide}
      admin={admin}
      brandName={brandName}
      pending={pending}
      profile={{ name, email, imageUrl: user.imageUrl }}
      onSignOut={() => void signOut({ redirectUrl: "/sign-in" })}
    />
  );
}
