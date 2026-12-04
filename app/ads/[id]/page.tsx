import { notFound } from "next/navigation";
import { Detail } from "@/components/library-view";
import { Header } from "@/components/header";
import { supabaseConfigured } from "@/lib/auth";
import { defaultFilters } from "@/lib/filters";
import { getAd } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function AdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ad = await getAd(id);
  if (!ad) notFound();
  const filters = { ...defaultFilters(), ad: ad.id };
  return (
    <>
      <Header />
      <div className="mx-auto max-w-3xl">
        <Detail ad={ad} filters={filters} serveMedia={supabaseConfigured()} />
      </div>
    </>
  );
}
