import type { ReactNode } from "react";
import Link from "next/link";
import { clerkConfigured } from "@/lib/auth";
import { pendingCandidateCount } from "@/lib/inbox";
import { buttonVariants } from "@/components/primitives";
import { cn } from "@/lib/utils";

export async function Header({ search }: { search?: ReactNode }) {
  const clerk = clerkConfigured();
  const pending = await pendingCandidateCount();
  const Account = clerk ? (await import("@/components/account")).Account : null;
  return (
    <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-border bg-background/90 px-4 backdrop-blur-md md:pl-16">
      <Link href="/" className="flex items-baseline gap-2">
        <strong className="text-base tracking-tight">Brandkin</strong>
        <span className="text-xs text-muted-foreground">Library</span>
      </Link>
      {search ? <div className="hidden min-w-0 flex-1 md:block">{search}</div> : <div className="flex-1" />}
      <nav className="ml-auto flex items-center gap-1.5">
        <Link href="/inbox" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
          Inbox
          {pending != null ? <span className="ml-1 rounded-full bg-brand px-1.5 text-[10px] font-semibold text-brand-foreground">{pending}</span> : null}
        </Link>
        <Link href="/tag" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>Tag</Link>
        <Link href="/ads/new" className={cn(buttonVariants({ size: "sm" }))}>Add ad</Link>
        {Account ? <Account /> : <span className="rounded-full bg-brand px-2.5 py-1 text-xs font-medium text-brand-foreground">Preview</span>}
      </nav>
    </header>
  );
}
