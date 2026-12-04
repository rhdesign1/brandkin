import { AdEditor } from "@/components/ad-editor";
import { AppRail } from "@/components/app-rail";
import { emptyAd } from "@/lib/validate";

export const dynamic = "force-dynamic";

export default function NewAdPage() {
  const starter = emptyAd("new");
  starter.reviewStatus = "needs_review";
  starter.taggedBy = "human";
  starter.verifiedVisually = true;
  return (
    <>
      <AppRail />
      <div className="mx-auto max-w-3xl px-4 py-6 md:pl-20">
        <h1 className="mb-1 text-3xl tracking-tight">Add an ad</h1>
        <p className="mb-5 text-sm text-muted-foreground">Upload the creative and tag it with the controlled vocabulary. The file is stored under its filename in the private ads bucket.</p>
        <AdEditor ad={starter} mode="create" />
      </div>
    </>
  );
}
