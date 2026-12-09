import { AppShell, Crumb } from "@/components/app-shell";
import Link from "next/link";

export const metadata = {
  title: "Terms of use · Brandkin",
};

export default function TermsPage() {
  return (
    <AppShell crumb={<Crumb items={["Terms of use"]} />}>
      <main className="mx-auto max-w-2xl px-5 py-10">
        <p className="text-xs tracking-[0.14em] text-muted-foreground uppercase">Draft</p>
        <h1 className="mt-2 text-[32px] font-medium tracking-[-0.02em]">Terms of use</h1>
        <p className="mt-4 text-sm text-muted-foreground">
          Draft for review. The same text is in <span className="font-mono">docs/TERMS.md</span>.
        </p>

        <h2 className="mt-10 text-lg">Access</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Brandkin is a private library. An account is required to view ads, search, or download a creative. There is no public gallery and no permanent media URL.
        </p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          A trial account may browse the gallery. Filters, search, similar ads, generation, and the API stay closed until the account is on the pro plan. Inbox review is limited to the admin plan.
        </p>

        <h2 className="mt-8 text-lg">No scraping</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          You may not scrape, crawl, harvest, or bulk-download the library, the API, or media URLs. That includes scripts, browser automation, headless browsers, and other people using your account or API key.
        </p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          You may not work around rate limits, page-size caps, signed-URL expiry, or bot checks. You may not collect the library into a dataset, index, or model-training corpus.
        </p>

        <h2 className="mt-8 text-lg">No redistribution</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Creatives in the library belong to their advertisers. A signed-in view or a short-lived image link is not a license to copy, republish, resell, or share the file. You may not post the files, or a bulk set of screenshots, anywhere else.
        </p>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          API keys are personal. You may revoke a key at any time. Sharing a key, or using a key to export the catalog, is not allowed.
        </p>

        <h2 className="mt-8 text-lg">Enforcement</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Brandkin may revoke a key, close an account, or block an address when usage looks like scraping. An access log records each API call and flags a key that opens a large number of distinct ads in a short time.
        </p>

        <p className="mt-10 text-sm">
          <Link href="/sign-in" className="underline underline-offset-4">
            Sign in
          </Link>
        </p>
      </main>
    </AppShell>
  );
}
