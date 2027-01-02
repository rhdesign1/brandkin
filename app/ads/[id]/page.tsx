import { notFound } from "next/navigation";
import { Detail } from "@/components/library-view";
import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured, supabaseConfigured } from "@/lib/auth";
import { currentActor } from "@/lib/actor";
import { parseFilters } from "@/lib/filters";
import { canOpenAd } from "@/lib/search";
import { getAd } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const filters = { ...parseFilters(await searchParams), ad: id };
  const [ad, actor] = await Promise.all([getAd(id), currentActor()]);
  if (!ad || !canOpenAd(ad, filters)) notFound();
  return (
    <AppShell crumb={<Crumb items={[{ label: "Library", href: "/" }, ad.company]} />} clerk={clerkConfigured()} admin={actor?.plan === "admin"}>
      <div className="mx-auto max-w-3xl">
        <Detail ad={ad} filters={filters} serveMedia={supabaseConfigured()} canEdit={actor?.plan === "admin"} />
      </div>
    </AppShell>
  );
}
