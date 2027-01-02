"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from "react";
import { Button, DropdownMenu, IconButton, Textarea, Tooltip } from "@wideset/react";
import { Add01Icon, AiMagicIcon, ArrowUp02Icon, Cancel01Icon, Copy01Icon, Radar01Icon, ReloadIcon, Search01Icon, StopIcon, ThumbsDownIcon, ThumbsUpIcon, Tick02Icon, HistoryIcon } from "@hugeicons/core-free-icons";
import { AttachAd } from "@/components/ask/attach-ad";
import { RunCard } from "@/components/ask/run-card";
import { RunSetup } from "@/components/ask/run-setup";
import { RunChips } from "@/components/run-chips";
import { Hi, hi } from "@/components/hugeicon";
import { RefThumb } from "@/components/ref-thumb";
import { useStoredKit } from "@/components/use-brand-kit";
import { droppedAd, holdsAd } from "@/lib/ad-drag";
import { makeFrom, send as sendToAdkin, sendAgain } from "@/lib/ask/runs";
import { attachmentOf, clearChats, closeAsk, newChat, openChat, stop, takeFocus, useAsk, vote, type AskAttachment, type AskChat, type AskMessage } from "@/lib/ask/store";
import type { BrandKit } from "@/lib/generate/types";
import { openHere } from "@/lib/open-ad";

const NewIcon = hi(Add01Icon);
const PastIcon = hi(HistoryIcon);
const CloseIcon = hi(Cancel01Icon);
const SendIcon = hi(ArrowUp02Icon);
const HaltIcon = hi(StopIcon);
const CopyIcon = hi(Copy01Icon);
const CopiedIcon = hi(Tick02Icon);
const GoodIcon = hi(ThumbsUpIcon);
const BadIcon = hi(ThumbsDownIcon);
const AgainIcon = hi(ReloadIcon);
const MakeIcon = hi(AiMagicIcon);
const LibraryIcon = hi(Search01Icon);
const RadarIcon = hi(Radar01Icon);

const MAX_ATTACHED = 4;
/** What is being written, kept while the person moves between pages. */
const kept: { draft: string; attached: AskAttachment[] } = { draft: "", attached: [] };
/** Below this width the chat covers the page, so going somewhere from it closes it. */
const COVERS = "(max-width: 959px)";

function leave() {
  if (window.matchMedia(COVERS).matches) closeAsk();
}

function suggestions(kit: BrandKit | null, make: boolean) {
  const brand = kit?.name || "my brand";
  const buyer = kit?.business.buyers[0]?.name;
  return [
    { icon: LibraryIcon, text: `Which ads here would work for ${brand}?` },
    { icon: RadarIcon, text: "What do my competitors advertise now?" },
    { icon: MakeIcon, text: `${make ? "Make four ads" : "Write five headlines"} for ${buyer && buyer.length < 40 ? buyer : brand}` },
  ];
}

function when(at: number): string {
  const minutes = Math.round((Date.now() - at) / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  return hours < 24 ? `${hours} h ago` : new Date(at).toLocaleDateString(undefined, { day: "numeric", month: "short" });
}

function BarButton({ label, icon, onClick }: { label: string; icon: ReturnType<typeof hi>; onClick: () => void }) {
  return (
    <Tooltip size="sm" delayDuration={500}>
      <Tooltip.Trigger asChild>
        <IconButton type="button" icon={icon} aria-label={label} preset="ghost" variant="secondary" size="xs" className="ask-icon" onClick={onClick} />
      </Tooltip.Trigger>
      <Tooltip.Content side="bottom"><Tooltip.Label>{label}</Tooltip.Label></Tooltip.Content>
    </Tooltip>
  );
}

/** An ad the person sent along. A click opens it large: in place where the page holds it, else in the library or the Radar. */
function SentAd({ ad }: { ad: AskAttachment }) {
  const href = ad.id.startsWith("radar-") ? `/radar?ad=${encodeURIComponent(ad.id.slice(6))}` : `/?ad=${encodeURIComponent(ad.id)}`;
  return (
    <Link href={href} title={ad.company} aria-label={`Open the ${ad.company} ad`} className="ask-sent" onClick={(event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey) return;
      if (openHere(ad.id)) event.preventDefault();
    }}>
      <RefThumb src={ad.thumb} company={ad.company} className="ask-thumb" />
    </Link>
  );
}

function PastChats({ chats, current }: { chats: AskChat[]; current: string | null }) {
  return (
    <DropdownMenu>
      <DropdownMenu.Trigger asChild>
        <IconButton type="button" icon={PastIcon} aria-label="Past chats" title="Past chats" preset="ghost" variant="secondary" size="xs" className="ask-icon" />
      </DropdownMenu.Trigger>
      <DropdownMenu.Content align="end" className="w-[280px]">
        {chats.length ? (
          <>
            <div className="max-h-[320px] overflow-y-auto">
              {chats.map((chat) => (
                <DropdownMenu.Item key={chat.id} onSelect={() => openChat(chat.id)} aria-current={chat.id === current || undefined}>
                  <span className="min-w-0 flex-1 truncate text-[13px] leading-[18px] text-ws-ink">{chat.title}</span>
                  <span className="shrink-0 pl-ws-7 text-[13px] leading-[18px] text-ws-hint">{when(chat.at)}</span>
                </DropdownMenu.Item>
              ))}
            </div>
            <DropdownMenu.Separator />
            <DropdownMenu.Item onSelect={clearChats}>
              <span className="text-[13px] leading-[18px] text-ws-muted">Clear past chats</span>
            </DropdownMenu.Item>
          </>
        ) : (
          <p className="px-ws-7 py-ws-5 text-[13px] leading-[18px] text-ws-muted">No chats yet. What you ask is kept here, in this browser.</p>
        )}
      </DropdownMenu.Content>
    </DropdownMenu>
  );
}

/** Paragraphs and lists, nothing else: the model writes plain text. */
function Prose({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (!list.length) return;
    blocks.push(<ul key={blocks.length} className="ask-list">{list.map((item, index) => <li key={index}>{item}</li>)}</ul>);
    list = [];
  };
  for (const line of text.split("\n")) {
    const item = line.match(/^\s*(?:-|\d+[.)])\s+(.*)$/);
    if (item) {
      list.push(item[1]);
      continue;
    }
    flush();
    if (line.trim()) blocks.push(<p key={blocks.length}>{line.trim()}</p>);
  }
  flush();
  return <div className="ask-text">{blocks}</div>;
}

function Answer({ chat, message, last }: { chat: string; message: Extract<AskMessage, { role: "adkin" }>; last: boolean }) {
  const [copied, setCopied] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (message.failed) {
    return (
      <div className="ask-answer">
        <p className="ask-text text-ws-muted">{message.text}</p>
        {last ? (
          <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => sendAgain(chat)}>
            <Button.Icon icon={AgainIcon} />
            Try again
          </Button>
        ) : null}
      </div>
    );
  }

  async function copy() {
    const rows = message.role === "adkin" ? message.ads.map((ad) => `- ${ad.company}${ad.why ? `: ${ad.why}` : ""}`).join("\n") : "";
    try {
      await navigator.clipboard.writeText([message.text, rows, message.role === "adkin" ? message.after : ""].filter(Boolean).join("\n\n"));
      setCopied(true);
    } catch {
      setNote("The browser did not allow copying.");
    }
  }

  return (
    <div className="ask-answer">
      <Prose text={message.text} />
      {message.ads.length ? (
        <div className="grid gap-ws-3">
          {message.ads.map((ad) => (
            <Link key={ad.id} href={ad.href} className="ask-ad" onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              if (openHere(ad.id)) event.preventDefault();
              leave();
            }}>
              <RefThumb src={ad.thumb} company={ad.company} className="ask-thumb" />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium text-ws-ink">{ad.company}</span>
                {ad.why ? <span className="block text-ws-muted">{ad.why}</span> : null}
              </span>
            </Link>
          ))}
        </div>
      ) : null}
      {message.after ? <Prose text={message.after} /> : null}
      {message.make ? (
        <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => makeFrom(chat, message.ads)}>
          <Button.Icon icon={MakeIcon} />
          {message.ads.length > 1 ? "Make ads from these" : "Make ads from this one"}
        </Button>
      ) : null}
      <div className="flex items-center gap-[14px]">
        <IconButton type="button" icon={copied ? CopiedIcon : CopyIcon} aria-label={copied ? "Copied" : "Copy"} title="Copy" preset="ghost" variant="secondary" size="xs" className="ask-act" onClick={() => void copy()} />
        <IconButton type="button" icon={GoodIcon} aria-label="Good answer" title="Good answer" aria-pressed={message.vote === "up"} preset="ghost" variant="secondary" size="xs" className="ask-act" onClick={() => vote(chat, message.id, "up")} />
        <IconButton type="button" icon={BadIcon} aria-label="Bad answer" title="Bad answer" aria-pressed={message.vote === "down"} preset="ghost" variant="secondary" size="xs" className="ask-act" onClick={() => vote(chat, message.id, "down")} />
        {last ? <IconButton type="button" icon={AgainIcon} aria-label="Answer again" title="Answer again" preset="ghost" variant="secondary" size="xs" className="ask-act" onClick={() => sendAgain(chat)} /> : null}
      </div>
      {note ? <p role="status" className="text-[14px] leading-[20px] text-ws-muted">{note}</p> : null}
    </div>
  );
}

/** Puts the cursor in the field of the Agent page: its New chat and the top bar's Ask Adkin both lead there. */
export function focusAgentField() {
  document.querySelector<HTMLTextAreaElement>(".agent .ask-field textarea")?.focus();
}

/**
 * The talk itself: what was said, then the field. The column docked beside a page shows it under its own bar; the Agent
 * page (`page`) shows it wide, with the chats listed in the panel on its left.
 */
export function AskTalk({ page = false }: { page?: boolean }) {
  const { chats, current, waiting, make } = useAsk();
  const kit = useStoredKit();
  const chat = chats.find((item) => item.id === current) ?? null;
  const busy = chat ? waiting.includes(chat.id) : false;
  const [draft, setDraft] = useState(kept.draft);
  const [attached, setAttached] = useState<AskAttachment[]>(kept.attached);
  const [over, setOver] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const messages = chat?.messages ?? [];
  const last = messages.at(-1);
  const remixing = make && attached.length > 0 && !draft.trim();

  useEffect(() => {
    kept.draft = draft;
    kept.attached = attached;
  }, [draft, attached]);
  useEffect(() => {
    if (takeFocus("field")) field.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [chat?.id, messages.length, busy]);

  function attach(ad: AskAttachment) {
    setAttached((now) => now.some((item) => item.id === ad.id) ? now : [...now, ad].slice(-MAX_ATTACHED));
    field.current?.focus();
  }

  function send(text = draft) {
    const words = text.trim().slice(0, 1500);
    if ((!words && !attached.length) || busy) return;
    sendToAdkin(words, attached);
    setDraft("");
    setAttached([]);
  }

  function drop(event: DragEvent) {
    if (!holdsAd(event)) return;
    event.preventDefault();
    setOver(false);
    const ad = droppedAd(event);
    if (ad) attach(attachmentOf(ad));
  }

  return (
    <>
      {page ? null : (
        <header className="ask-bar">
          <h2 className="min-w-0 flex-1 truncate text-[13px] leading-[18px] font-medium text-ws-static-strong">{chat?.title ?? "New chat"}</h2>
          <BarButton label="New chat" icon={NewIcon} onClick={() => { newChat(); field.current?.focus(); }} />
          <PastChats chats={chats} current={current} />
          <BarButton label="Close" icon={CloseIcon} onClick={closeAsk} />
        </header>
      )}

      {chat ? (
        <div className="ask-scroll" role="log" aria-live="polite" aria-busy={busy}>
          {messages.map((message, index) => message.role === "user" ? (
            <div key={message.id} className="ask-you">
              {message.attached.length ? (
                <div className="flex gap-ws-3">
                  {message.attached.map((ad) => <SentAd key={ad.id} ad={ad} />)}
                </div>
              ) : null}
              <p className="ask-bubble">{message.text}</p>
            </div>
          ) : message.role === "run" ? <RunCard key={message.id} chat={chat.id} message={message} />
            : <Answer key={message.id} chat={chat.id} message={message} last={index === messages.length - 1 && !busy} />)}
          {busy ? <p className="ask-wait">Looking at your brand and the ads…</p> : null}
          {!busy && last?.role === "user" ? (
            <div className="ask-answer">
              <p className="ask-text text-ws-muted">This one has no answer yet.</p>
              <Button type="button" size="sm" preset="border" variant="secondary" className="self-start" onClick={() => sendAgain(chat.id)}><Button.Icon icon={AgainIcon} />Try again</Button>
            </div>
          ) : null}
          <div ref={end} />
        </div>
      ) : (
        <div className="ask-scroll ask-new">
          <div className="grid gap-ws-4">
            <h3 className="font-heading text-[18px] leading-[24px] font-medium text-ws-ink">What do you want to know?</h3>
            <p className="text-[14px] leading-[20px] text-ws-muted">Adkin knows your brand, the library and your competitors’ ads.{make ? " Ask for ads and it makes them here." : ""}</p>
          </div>
          <div className="grid grid-cols-1 gap-ws-3">
            {suggestions(kit, make).map((item) => (
              <Button key={item.text} type="button" size="sm" preset="ghost" variant="secondary" className="ask-tip" onClick={() => send(item.text)}>
                <Button.Icon icon={item.icon} />
                <span className="min-w-0">{item.text}</span>
              </Button>
            ))}
          </div>
        </div>
      )}

      <form className="ask-compose" onSubmit={(event) => { event.preventDefault(); send(); }}>
        <div
          className="ask-box"
          data-over={over || undefined}
          onDragOver={(event) => { if (holdsAd(event)) { event.preventDefault(); setOver(true); } }}
          onDragLeave={() => setOver(false)}
          onDrop={drop}
        >
          {attached.length ? (
            <ul className="ask-attached">
              {attached.map((ad) => (
                <li key={ad.id}>
                  <RefThumb src={ad.thumb} company={ad.company} className="size-[20px] shrink-0 rounded-ws-control-sm object-cover" />
                  <span className="min-w-0 truncate">{ad.company}</span>
                  <IconButton type="button" icon={CloseIcon} aria-label={`Remove the ${ad.company} ad`} preset="ghost" variant="secondary" size="xs" className="ask-act" onClick={() => setAttached((now) => now.filter((item) => item.id !== ad.id))} />
                </li>
              ))}
            </ul>
          ) : null}
          <Textarea
            ref={field}
            aria-label="Your question"
            value={draft}
            rows={1}
            resize="none"
            size="md"
            maxLength={1500}
            placeholder={remixing ? "Add a note, or just remix it" : last?.role === "run" && last.state === "done" ? "Try “bolder” or “more like 2”" : chat ? "Reply" : make ? "Ask, or say what ads to make" : "Ask about ads, your brand or competitors"}
            className="composer-bare ask-field"
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                send();
              }
            }}
          />
          {page ? (
            // The Agent page: what Home's composer holds, in the same places. The round plus, the three choices, the round send.
            <div className="flex items-center gap-ws-3">
              <AttachAd round disabled={attached.length >= MAX_ATTACHED} onPick={attach} />
              {/* On a phone the three choices scroll sideways instead of shrinking to one letter. */}
              <div className="scroll-hide flex min-w-0 flex-1 items-center gap-ws-3 max-sm:overflow-x-auto max-sm:[&>*]:shrink-0 sm:justify-end">
                {make ? <RunChips /> : null}
              </div>
              {busy && chat ? (
                <button type="button" aria-label="Stop" className="home-send ml-ws-5" onClick={() => stop(chat.id)}><Hi icon={StopIcon} size={20} /></button>
              ) : (
                <button type="submit" aria-label={remixing ? (attached.length > 1 ? "Make ads" : "Remix") : "Send"} className="home-send ml-ws-5" disabled={!draft.trim() && !attached.length}><Hi icon={ArrowUp02Icon} size={20} /></button>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <div className="flex min-w-0 items-center gap-ws-1">
                <AttachAd disabled={attached.length >= MAX_ATTACHED} onPick={attach} />
                {make ? <RunSetup /> : null}
              </div>
              {busy && chat ? (
                <IconButton type="button" icon={HaltIcon} aria-label="Stop" preset="filled" variant="primary" size="xs" className="ask-send" onClick={() => stop(chat.id)} />
              ) : remixing ? (
                <Button type="submit" size="sm" preset="filled" variant="primary" className="ask-remix"><Button.Icon icon={MakeIcon} />{attached.length > 1 ? "Make ads" : "Remix"}</Button>
              ) : (
                <IconButton type="submit" icon={SendIcon} aria-label="Send" preset="filled" variant="primary" size="xs" className="ask-send" disabled={!draft.trim() && !attached.length} />
              )}
            </div>
          )}
        </div>
        {page ? <p className="ask-note">Adkin can make mistakes. Check an ad before you publish it.</p> : null}
      </form>
    </>
  );
}

/** The chat docked beside a page. */
export function AskPanel() {
  return (
    <aside
      className="ask"
      aria-label="Ask Adkin"
      onKeyDown={(event) => {
        // A menu or the ad picker takes its own Escape first.
        if (event.key === "Escape" && !event.defaultPrevented && event.currentTarget.contains(event.target as Node)) closeAsk();
      }}
    >
      <AskTalk />
    </aside>
  );
}
