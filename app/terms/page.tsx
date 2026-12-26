import { AppShell, Crumb } from "@/components/app-shell";
import { LinkButton } from "@wideset/react";
import Link from "next/link";
import { clerkConfigured } from "@/lib/auth";
import { currentActor } from "@/lib/actor";

export const metadata = {
  title: "Terms of use · Adkin",
};

export default async function TermsPage() {
  const actor = await currentActor();
  return (
    <AppShell crumb={<Crumb items={["Terms of use"]} />} clerk={clerkConfigured()} admin={actor?.plan === "admin"}>
      <main className="mx-auto max-w-2xl px-ws-9 py-ws-16">
        <p className="typography-label-sm text-ws-static-subtle">Draft</p>
        <h1 className="typography-title-md mt-ws-4">Terms of use</h1>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-8">
          Draft for review. The same text is in <span className="font-mono">docs/TERMS.md</span>.
        </p>

        <h2 className="typography-title-sm mt-ws-16">Access</h2>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">
          Adkin is a private library. An account is required to view ads, search, or download a creative. There is no public gallery and no permanent media URL.
        </p>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">
          A trial account may browse the gallery. Filters, search, similar ads, generation, and the API stay closed until the account is on the pro plan. Inbox review is limited to the admin plan.
        </p>

        <h2 className="typography-title-sm mt-ws-12">No scraping</h2>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">
          You may not scrape, crawl, harvest, or bulk-download the library, the API, or media URLs. That includes scripts, browser automation, headless browsers, and other people using your account or API key.
        </p>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">
          You may not work around rate limits, page-size caps, signed-URL expiry, or bot checks. You may not collect the library into a dataset, index, or model-training corpus.
        </p>

        <h2 className="typography-title-sm mt-ws-12">No redistribution</h2>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">
          Creatives in the library belong to their advertisers. A signed-in view or a short-lived image link is not a license to copy, republish, resell, or share the file. You may not post the files, or a bulk set of screenshots, anywhere else.
        </p>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">
          API keys are personal. You may revoke a key at any time. Sharing a key, or using a key to export the catalog, is not allowed.
        </p>

        <h2 className="typography-title-sm mt-ws-12">Enforcement</h2>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">
          Adkin may revoke a key, close an account, or block an address when usage looks like scraping. An access log records each API call and flags a key that opens a large number of distinct ads in a short time.
        </p>

        <p className="mt-ws-16">
          <LinkButton asChild><Link href="/sign-in">Sign in</Link></LinkButton>
        </p>
      </main>
    </AppShell>
  );
}
