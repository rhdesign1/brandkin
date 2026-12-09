import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProductMark } from "@/components/product-mark";
import { Button, FormField, InlineAlert, TextInput } from "@/components/ws";
import { safeNextPath, siteGatePassword } from "@/lib/site-gate";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Password · Adkin",
};

export default async function GatePage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (!siteGatePassword()) redirect(next);
  return (
    <main className="bg-ws-static-background text-ws-static-strong flex min-h-screen items-center justify-center px-ws-10">
      <form action="/api/site-gate" method="post" className="w-full max-w-[380px]">
        <div className="mb-ws-12 gap-ws-5 flex items-center">
          <ProductMark />
          <span className="typography-label-strong-md">Adkin</span>
        </div>
        <h1 className="typography-title-md">This preview is private</h1>
        <p className="typography-body-sm text-ws-static-subtle mt-ws-4">Enter the site password to continue. Sign-in comes next.</p>
        <input type="hidden" name="next" value={next} />
        <div className="mt-ws-12">
          <FormField label="Password">
            <TextInput id="site-gate-password" name="password" type="password" autoComplete="current-password" autoFocus required />
          </FormField>
        </div>
        {params.error ? <div className="mt-ws-6"><InlineAlert status="error" message="That password is wrong." /></div> : null}
        <Button type="submit" className="mt-ws-8 w-full">Continue</Button>
      </form>
    </main>
  );
}
