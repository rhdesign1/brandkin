import { notFound, redirect } from "next/navigation";
import { AdEditor } from "@/components/ad-editor";
import { AppRail } from "@/components/app-rail";
import { currentActor } from "@/lib/actor";
import { capabilities } from "@/lib/plan";
import { getAd } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function EditAdPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await currentActor();
  if (!actor || !capabilities(actor.plan).inbox) redirect("/");
  const { id } = await params;
  const ad = await getAd(id);
  if (!ad) notFound();
  return (
    <>
      <AppRail />
      <div className="mx-auto max-w-3xl px-5 py-6 md:pl-20">
        <h1 className="mb-4 text-[32px] font-medium tracking-[-0.02em]">Tag {ad.company}</h1>
        <AdEditor ad={ad} mode="edit" />
      </div>
    </>
  );
}
