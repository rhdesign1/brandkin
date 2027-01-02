"use client";

import { useSyncExternalStore } from "react";
import type { AdSource } from "@/lib/ad-drag";
import { slotsById } from "@/lib/generate/canvas-store";
import { storedKit } from "@/lib/generate/stored-kit";
import type { RunChange } from "@/lib/generate/run-source";
import type { Tightness } from "@/lib/generate/structure";
import type { Category, Lean } from "@/lib/radar/category";
import type { AskAd, AskAnswer, AskPlan, AskTurn } from "@/lib/ask/types";
import { previewSrc } from "@/lib/preview";

/** An ad the person put next to a question. */
export type AskAttachment = { id: string; company: string; thumb: string };

/** Four ads to make: everything the generator needs, so the run can be tried again or changed later. */
export type AskRun = RunChange & {
  /** What the person asked for, in their words; empty for a plain remix. */
  brief: string;
  /** Its name in Recents, when it starts a set. */
  title: string;
  /** The set it adds to; null starts a new one. */
  into: string | null;
  /** How close to stay to the one ad in `from`. */
  tightness?: Tightness;
  /** The ads in `from` were chosen from the ones Adkin offered for a type. */
  picked?: boolean;
  /** Fit in with what the watched competitors do, or stand out from it. */
  lean?: Lean;
};

/** Library ads a type may build on, shown before anything is made. */
export type AskOffer = {
  refs: { id: string; company: string; thumb: string; href?: string; layout: string }[];
  /** What the brand lacks for this type, and where to add it. */
  gaps: { need: string; text: string; action: string; href: string }[];
  /** What the watched competitors do with this type; null when the Radar holds too few of their ads. */
  category?: Category | null;
  /** Runs left today. */
  left: number;
  chosen: string[];
};

export type RunMessage = {
  id: string;
  role: "run";
  /** "type" waits for the ad type, "pick" for the ads to build on, "waiting" for the brand to be filled in, "queued" for the run before it. */
  state: "type" | "pick" | "waiting" | "queued" | "building" | "done" | "failed";
  /** Above the ads: what is being made. */
  note: string;
  /** Under the ads: how it ended. */
  text: string;
  run: AskRun;
  set: string | null;
  ads: string[];
  /** The library ads Adkin picked for the type, one per new ad. */
  refs: { id: string; company: string; thumb: string; href?: string }[];
  /** The set keeps the look of the brand's own ads. */
  house?: boolean;
  /** Brand fonts nobody has a file of. The ads are set in a similar one, and the card says so. */
  fonts?: string[];
  /** The logo could not be read, so the ads show the brand's name. */
  noLogo?: boolean;
  /** In "pick": the ads on offer. Missing while they are looked up. */
  offer?: AskOffer;
};

export type AskMessage =
  | { id: string; role: "user"; text: string; attached: AskAttachment[] }
  | { id: string; role: "adkin"; text: string; ads: AskAd[]; after: string; make: boolean; vote: "up" | "down" | null; failed?: boolean }
  | RunMessage;

export type AskChat = { id: string; title: string; at: number; messages: AskMessage[] };

type State = {
  open: boolean;
  chats: AskChat[];
  /** The chat on screen; null is a new one. */
  current: string | null;
  /** The chats an answer is on its way to. */
  waiting: string[];
  /** This account's plan can make ads. */
  make: boolean;
  /** Ads are being made; `ready` says the last ones finished while the chat was closed. */
  running: boolean;
  ready: boolean;
};

/**
 * Ask Adkin's chats, kept in this browser. The state lives outside the page, so a question asked in the Library
 * is still being answered after a move to Brand.
 */
const KEY = "adkin.ask";
const OPEN_KEY = "adkin.ask.open";
const MAX_CHATS = 20;
const MAX_MESSAGES = 60;
const CLOSED: State = { open: false, chats: [], current: null, waiting: [], make: false, running: false, ready: false };

let state: State | null = null;
const listeners = new Set<() => void>();
const calls = new Map<string, AbortController>();
/** Set when the person opened or closed the chat, so focus moves only then and not on a reload. */
let focus: "field" | "button" | null = null;

export const id = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

function readChats(): Pick<State, "chats" | "current"> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null") as { chats?: AskChat[]; current?: string | null } | null;
    const chats = Array.isArray(saved?.chats) ? saved.chats.filter((chat) => chat && typeof chat.id === "string" && Array.isArray(chat.messages)) : [];
    return { chats, current: chats.some((chat) => chat.id === saved?.current) ? saved?.current ?? null : null };
  } catch {
    return { chats: [], current: null };
  }
}

export function load(): State {
  if (state) return state;
  let open = false;
  try {
    open = sessionStorage.getItem(OPEN_KEY) === "1";
  } catch {
    // Blocked storage starts closed.
  }
  state = { ...CLOSED, ...readChats(), open };
  return state;
}

export function set(patch: Partial<State>) {
  state = { ...load(), ...patch };
  try {
    sessionStorage.setItem(OPEN_KEY, state.open ? "1" : "0");
    localStorage.setItem(KEY, JSON.stringify({ chats: state.chats, current: state.current }));
  } catch {
    // Full storage only means the chats are gone after a reload.
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  // Another tab asked something: take its chats, but stay in the chat open here.
  function onStorage(event: StorageEvent) {
    if (event.key !== KEY || !state || state.waiting.length || state.running) return;
    const { chats } = readChats();
    state = { ...state, chats, current: chats.some((chat) => chat.id === state?.current) ? state.current : null };
    listener();
  }
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useAsk(): State {
  return useSyncExternalStore(subscribe, load, () => CLOSED);
}

export function openAsk() {
  focus = "field";
  set({ open: true, ready: false });
}

export function closeAsk() {
  focus = "button";
  set({ open: false });
}

/** True once, for the element that focus should go to. */
export function takeFocus(target: "field" | "button"): boolean {
  if (focus !== target) return false;
  focus = null;
  return true;
}

export function newChat() {
  set({ current: null });
}

export function openChat(chat: string) {
  set({ current: chat });
}

export function clearChats() {
  calls.forEach((call) => call.abort());
  calls.clear();
  set({ chats: [], current: null, waiting: [] });
}

/** The chat that made this set, so opening the set brings its talk back. */
export function openChatOf(setId: string) {
  const found = load().chats.find((chat) => chat.messages.some((item) => item.role === "run" && item.set === setId));
  if (found && found.id !== load().current) set({ current: found.id });
}

export function change(chatId: string, edit: (chat: AskChat) => AskChat) {
  const { chats } = load();
  const found = chats.find((chat) => chat.id === chatId);
  if (!found) return;
  set({ chats: [edit(found), ...chats.filter((chat) => chat.id !== chatId)].slice(0, MAX_CHATS) });
}

/** Adds to the open chat, or starts one. A chat that waits for an answer is left alone. Returns the chat. */
export function post(messages: AskMessage[], title: string): string {
  const { current, chats, waiting } = load();
  const open = chats.find((chat) => chat.id === current && !waiting.includes(chat.id));
  const chat: AskChat = open
    ? { ...open, at: Date.now(), messages: [...open.messages, ...messages].slice(-MAX_MESSAGES) }
    : { id: id(), title: title.slice(0, 60), at: Date.now(), messages };
  set({ chats: [chat, ...chats.filter((item) => item.id !== chat.id)].slice(0, MAX_CHATS), current: chat.id });
  return chat.id;
}

export function attachmentOf(ad: AdSource): AskAttachment {
  return {
    id: ad.id,
    company: ad.company,
    thumb: ad.thumb || (ad.storageKey ? previewSrc(ad.storageKey) : ""),
  };
}

export function vote(chatId: string, messageId: string, value: "up" | "down") {
  const { chats } = load();
  set({
    chats: chats.map((chat) => chat.id !== chatId ? chat : {
      ...chat,
      messages: chat.messages.map((item) => item.id === messageId && item.role === "adkin" ? { ...item, vote: item.vote === value ? null : value } : item),
    }),
  });
}

export function stop(chatId: string) {
  calls.get(chatId)?.abort();
}

/** The brand as this browser holds it, without its pictures; the server prefers the copy saved there. */
function kitForQuestion() {
  const kit = storedKit();
  return kit ? { ...kit, logo: undefined, paint: undefined } : null;
}

/** The talk as the next question sends it: ads made in the chat are told by their words. */
function turnOf(item: AskMessage): AskTurn | null {
  if (item.role === "user") return { role: "user", text: item.text };
  if (item.role === "adkin") return item.failed ? null : { role: "adkin", text: [item.text, item.after].filter(Boolean).join("\n\n"), ads: item.ads.map((ad) => ad.id), vote: item.vote };
  const made = slotsById(item.ads).flatMap((slot) => slot.variant ?? []);
  if (!made.length) return null;
  return { role: "adkin", text: [`Made ${made.length} ads for the brand here. Brief: ${item.run.brief}`, ...made.map((ad, index) => `Ad ${index + 1}: "${ad.headline}" / ${ad.body} / button "${ad.cta}"`)].join("\n") };
}

/** Returns the ads the person asked for with it, if any. `refused` is the answer the person marked as not helpful before asking again, so the next one differs. */
async function answer(chatId: string, refused?: AskMessage): Promise<AskPlan | null> {
  const chat = load().chats.find((item) => item.id === chatId);
  const last = chat?.messages.at(-1);
  if (!chat || last?.role !== "user" || calls.has(chatId)) return null;
  const call = new AbortController();
  calls.set(chatId, call);
  set({ waiting: [...load().waiting, chatId] });
  const turns = [...chat.messages, ...(refused ? [refused, last] : [])].flatMap((item) => turnOf(item) ?? []);
  let reply: AskMessage;
  let title = "";
  let plan: AskPlan | null = null;
  try {
    const response = await fetch("/api/ask", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ turns: turns.slice(-9), attached: last.attached.map((ad) => ad.id), kit: kitForQuestion() }),
      signal: call.signal,
    });
    const data = (await response.json().catch(() => ({}))) as Partial<AskAnswer> & { error?: string };
    if (!response.ok || !data.text) throw new Error(data.error || "Adkin could not answer just now. Try again.");
    title = data.title ?? "";
    plan = data.run ?? null;
    reply = { id: id(), role: "adkin", text: data.text, ads: data.ads ?? [], after: data.after ?? "", make: data.make === true, vote: null };
  } catch (caught) {
    const text = call.signal.aborted ? "Stopped." : caught instanceof TypeError ? "No connection. Check it and try again." : caught instanceof Error ? caught.message : "Adkin could not answer just now. Try again.";
    reply = { id: id(), role: "adkin", text, ads: [], after: "", make: false, vote: null, failed: true };
  }
  // Cleared while it was on its way: nothing to add it to.
  if (calls.get(chatId) !== call) return null;
  calls.delete(chatId);
  set({ waiting: load().waiting.filter((item) => item !== chatId) });
  change(chatId, (current) => {
    const first = !current.messages.some((item) => item.role === "run" || (item.role === "adkin" && !item.failed));
    return { ...current, title: first && title ? title : current.title, at: Date.now(), messages: [...current.messages, reply].slice(-MAX_MESSAGES) };
  });
  return plan;
}

/** Asks in the open chat, or starts a new one. */
export async function ask(text: string, attached: AskAttachment[] = []): Promise<{ chat: string; plan: AskPlan } | null> {
  const { current, waiting } = load();
  if (current && waiting.includes(current)) return null;
  const chat = post([{ id: id(), role: "user", text, attached }], text);
  const plan = await answer(chat);
  return plan && { chat, plan };
}

/** Asks the last question again in place of its answer. */
export async function retry(chatId: string): Promise<{ chat: string; plan: AskPlan } | null> {
  const chat = load().chats.find((item) => item.id === chatId);
  if (!chat || calls.has(chatId)) return null;
  const last = chat.messages.map((item) => item.role).lastIndexOf("user");
  if (last < 0) return null;
  const refused = chat.messages.slice(last + 1).find((item) => item.role === "adkin" && item.vote === "down");
  change(chatId, (current) => ({ ...current, messages: current.messages.slice(0, last + 1) }));
  const plan = await answer(chatId, refused);
  return plan && { chat: chatId, plan };
}
