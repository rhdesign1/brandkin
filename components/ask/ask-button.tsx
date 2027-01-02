"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef } from "react";
import { Button } from "@wideset/react";
import { Comment01Icon } from "@hugeicons/core-free-icons";
import { hi } from "@/components/hugeicon";
import { holdsAd } from "@/lib/ad-drag";
import { openAsk, takeFocus, useAsk } from "@/lib/ask/store";

const ChatIcon = hi(Comment01Icon);
/** Loaded when someone opens the chat, so pages without it stay light. */
const AskPanel = dynamic(() => import("@/components/ask/ask-panel").then((module) => module.AskPanel), { ssr: false, loading: () => <aside className="ask" aria-label="Ask Adkin" aria-busy="true" /> });

/** In the top bar. While the chat is open its own cross closes it, so the button steps aside. With the chat closed it says how a run is doing. */
export function AskButton({ onPage = false }: { /** The Agent page: the talk is the page, so the button puts the cursor in its field. */ onPage?: boolean }) {
  const { open, running, ready } = useAsk();
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open && takeFocus("button")) button.current?.focus();
  }, [open]);
  if (open && !onPage) return null;
  const toField = () => document.querySelector<HTMLTextAreaElement>(".agent .ask-field textarea")?.focus();
  return (
    <Button ref={button} type="button" size="sm" preset="border" variant="secondary" className="ask-open" data-busy={running || undefined} onClick={onPage ? toField : openAsk} onDragEnter={(event) => { if (!onPage && holdsAd(event)) openAsk(); }}>
      <Button.Icon icon={ChatIcon} />
      <span className={running || ready ? undefined : "max-sm:sr-only"} aria-live="polite">{running ? "Making ads…" : ready ? "Ads ready" : "Ask Adkin"}</span>
    </Button>
  );
}

/** The chat beside the page. */
export function AskColumn() {
  const { open } = useAsk();
  return open ? <AskPanel /> : null;
}
