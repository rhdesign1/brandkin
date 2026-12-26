"use client";

import { useEffect, useState } from "react";
import { Button, IconButton, Popup, TextInput } from "@wideset/react";
import { Add01Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { RefThumb } from "@/components/ref-thumb";
import { attachmentOf, type AskAttachment } from "@/lib/ask/store";
import type { Ad } from "@/lib/types";

const AddIcon = hi(Add01Icon);
const SHOWN = 12;

/** Picks a library ad to ask about or to build on. Ads can also be dragged from the library onto the question. */
export function AttachAd({ disabled, onPick, round = false }: { disabled: boolean; onPick: (ad: AskAttachment) => void; /** The round plus of Home's composer, on the Agent page. */ round?: boolean }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [ads, setAds] = useState<AskAttachment[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!open) return;
    const call = new AbortController();
    const timer = window.setTimeout(() => {
      setFailed(false);
      void fetch(`/api/library?counts=0${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`, { signal: call.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error(String(response.status));
          const data = (await response.json()) as { ads?: Ad[] };
          setAds((data.ads ?? []).filter((ad) => ad.storageKey).slice(0, SHOWN).map(attachmentOf));
        })
        .catch(() => { if (!call.signal.aborted) setFailed(true); });
    }, query ? 250 : 0);
    return () => {
      window.clearTimeout(timer);
      call.abort();
    };
  }, [open, query]);

  return (
    <Popup open={open} onOpenChange={(next) => { setOpen(next); if (next) setQuery(""); }}>
      <Popup.Trigger asChild>
        {round
          ? <IconButton type="button" icon={AddIcon} aria-label="Attach an ad" title={disabled ? "Four ads at most" : "Attach an ad"} disabled={disabled} preset="border" variant="secondary" size="sm" className="home-plus" />
          : <IconButton type="button" icon={AddIcon} aria-label="Attach an ad" title={disabled ? "Four ads at most" : "Attach an ad"} disabled={disabled} preset="ghost" variant="secondary" size="xs" className="ask-icon" />}
      </Popup.Trigger>
      <Popup.Container side="top" align="start" aria-label="Attach an ad" className="w-[320px] max-w-[calc(100vw-2rem)] p-ws-7">
        <div className="grid gap-ws-7">
          <TextInput aria-label="Search the library" type="search" autoComplete="off" placeholder="Search the library" value={query} onChange={(event) => setQuery(event.target.value)} />
          {failed ? <p role="status" className="text-[13px] leading-[18px] text-ws-muted">The library did not load. Close this and try again.</p>
            : ads && !ads.length ? <p role="status" className="text-[13px] leading-[18px] text-ws-muted">No ads match “{query.trim()}”.</p>
              : (
                <div className="ask-pick">
                  {(ads ?? Array.from({ length: SHOWN }, () => null)).map((ad, index) => ad ? (
                    <Button key={ad.id} type="button" preset="ghost" variant="secondary" aria-label={`Attach the ${ad.company} ad`} title={ad.company} onClick={() => { onPick(ad); setOpen(false); }}>
                      <RefThumb src={ad.thumb} company={ad.company} className="size-full object-cover" />
                    </Button>
                  ) : <span key={index} />)}
                </div>
              )}
        </div>
      </Popup.Container>
    </Popup>
  );
}
