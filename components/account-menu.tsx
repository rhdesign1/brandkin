"use client";

import { useRouter } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { UserIcon } from "@hugeicons/core-free-icons";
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
  onSignOut,
}: {
  wide: boolean;
  admin: boolean;
  profile: AccountProfile;
  brandName: string | null;
  onSignOut: () => void;
}) {
  const router = useRouter();
  const mark = initials(profile.name, profile.email);
  const avatar = profile.imageUrl ? (
    <Avatar size="lg" shape="round" src={profile.imageUrl} alt="" initials={mark} />
  ) : (
    <Avatar size="lg" shape="round" initials={mark} />
  );
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <Button
          type="button"
          preset="ghost"
          variant="secondary"
          size="md"
          aria-label={wide ? `Account, ${profile.name}` : "Account"}
          className={wide ? "w-full min-w-0 justify-start" : "w-ws-forms-md px-ws-0"}
        >
          {avatar}
          {wide ? <span className="min-w-0 truncate">{profile.name}</span> : null}
        </Button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Content side="right" align="end">
        <DropdownMenu.Label className="gap-ws-1 flex flex-col">
          <span className="typography-label-strong-sm text-ws-static-strong">{profile.name}</span>
          {profile.email && profile.email !== profile.name ? (
            <span className="typography-caption-md text-ws-static-subtle">{profile.email}</span>
          ) : null}
        </DropdownMenu.Label>
        <DropdownMenu.Separator />
        <DropdownMenu.Label>Brand kit</DropdownMenu.Label>
        {brandName ? (
          <DropdownMenu.Item onSelect={() => router.push("/account/brand-kit")}>{brandName}</DropdownMenu.Item>
        ) : (
          <DropdownMenu.Item onSelect={() => router.push("/onboarding")}>Add a brand kit</DropdownMenu.Item>
        )}
        {admin ? <DropdownMenu.Item onSelect={() => router.push("/account")}>Settings</DropdownMenu.Item> : null}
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
}: {
  wide: boolean;
  admin: boolean;
  brandName: string | null;
}) {
  const { isLoaded, isSignedIn, user } = useUser();
  const { signOut } = useClerk();
  if (!isLoaded) return <Avatar size="lg" shape="round" icon={<Hi icon={UserIcon} size={20} />} aria-label="Account" />;
  if (!isSignedIn || !user) return <SignInControl wide={wide} />;
  const email = user.primaryEmailAddress?.emailAddress || "";
  const name = user.fullName || email || "Account";
  return (
    <AccountMenu
      wide={wide}
      admin={admin}
      brandName={brandName}
      profile={{ name, email, imageUrl: user.imageUrl }}
      onSignOut={() => void signOut({ redirectUrl: "/sign-in" })}
    />
  );
}
