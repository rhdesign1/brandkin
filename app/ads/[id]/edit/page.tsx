import { notFound } from "next/navigation";
import { AdEditor } from "@/components/ad-editor";
import { Header } from "@/components/header";
import { getAd } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function EditAdPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const ad = await getAd(id);
  if (!ad) notFound();
  return (
    <>
      <Header />
      <div className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="mb-4 text-3xl tracking-tight">Tag {ad.company}</h1>
        <AdEditor ad={ad} mode="edit" />
      </div>
    </>
  );
}
