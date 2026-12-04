import { AdEditor } from "@/components/ad-editor";
import { Header } from "@/components/header";
import { emptyAd } from "@/lib/validate";

export const dynamic = "force-dynamic";

export default function NewAdPage() {
  const starter = emptyAd("new");
  starter.reviewStatus = "needs_review";
  starter.taggedBy = "human";
  starter.verifiedVisually = true;
  return (
    <>
      <Header />
      <div className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="mb-1 text-3xl tracking-tight">Add an ad</h1>
        <p className="mb-5 text-sm text-muted-foreground">Upload the creative and tag it with the controlled vocabulary. The file is stored under its filename in the private ads bucket.</p>
        <AdEditor ad={starter} mode="create" />
      </div>
    </>
  );
}
