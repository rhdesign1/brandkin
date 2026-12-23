import { notFound, redirect } from "next/navigation";
import { AdEditor } from "@/components/ad-editor";
import { AppShell, Crumb } from "@/components/app-shell";
import { clerkConfigured } from "@/lib/auth";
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
    <AppShell active="library" admin crumb={<Crumb items={[{ label: "Library", href: "/" }, { label: ad.company, href: `/ads/${ad.id}` }, "Edit"]} />} clerk={clerkConfigured()}>
      <div className="mx-auto max-w-3xl px-5 py-6">
        <h1 className="font-heading mb-4 text-[32px] font-medium tracking-[-0.02em]">Tag {ad.company}</h1>
        <AdEditor ad={ad} mode="edit" />
      </div>
    </AppShell>
  );
}
