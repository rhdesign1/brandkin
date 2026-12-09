import { notFound } from "next/navigation";
import { Detail } from "@/components/library-view";
import { AppShell, Crumb } from "@/components/app-shell";
import { supabaseConfigured } from "@/lib/auth";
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
  const ad = await getAd(id);
  if (!ad || !canOpenAd(ad, filters)) notFound();
  return (
    <AppShell crumb={<Crumb items={[ad.company, "Ad"]} />}>
      <div className="mx-auto max-w-3xl">
        <Detail ad={ad} filters={filters} serveMedia={supabaseConfigured()} />
      </div>
    </AppShell>
  );
}
