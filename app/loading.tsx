import { GhostMasonry } from "@/components/ghost-card";

export default function Loading() {
  return (
    <>
      <div className="fixed top-0 bottom-0 left-0 hidden w-14 border-r border-border bg-background md:block" aria-hidden />
      <main className="px-3 pt-3 pb-28 md:pl-16">
        <GhostMasonry />
      </main>
    </>
  );
}
