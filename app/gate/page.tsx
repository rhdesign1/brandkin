import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ProductMark } from "@/components/product-mark";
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
    <main className="flex min-h-screen items-center justify-center bg-[#fafafa] px-6 text-[#0a0a0a]">
      <form action="/api/site-gate" method="post" className="w-full max-w-[380px]">
        <div className="mb-8 flex items-center gap-2.5">
          <ProductMark className="h-7 w-[31px] shrink-0 text-[#0a0a0a]" />
          <span className="text-[16px] font-medium tracking-[-0.015em]">Adkin</span>
        </div>
        <h1 className="text-[32px] leading-[38px] font-medium tracking-[-0.02em]">This preview is private</h1>
        <p className="mt-2 text-sm text-[#737373]">Enter the site password to continue. Sign-in comes next.</p>
        <input type="hidden" name="next" value={next} />
        <label htmlFor="site-gate-password" className="mt-7 mb-1.5 block text-[13px] font-medium">
          Password
          <input
            id="site-gate-password"
            name="password"
            type="password"
            autoComplete="current-password"
            autoFocus
            required
            className="mt-1.5 h-11 w-full rounded-[10px] bg-white px-3.5 shadow-[inset_0_0_0_1px_#e0e0e0,0_1px_2px_#0a0a0a0a] outline-none"
          />
        </label>
        {params.error ? <p className="mt-3 text-sm text-red-700">That password is wrong.</p> : null}
        <button type="submit" className="mt-4 h-[46px] w-full rounded-full bg-[#0a0a0a] text-[15px] font-medium text-white">
          Continue
        </button>
      </form>
    </main>
  );
}
