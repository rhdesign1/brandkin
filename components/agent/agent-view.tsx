"use client";

import Link from "next/link";
import { BookOpen01Icon, PencilEdit02Icon } from "@hugeicons/core-free-icons";
import type { AccountProfile } from "@/components/account-menu";
import { AppShell, Crumb } from "@/components/app-shell";
import { AskTalk, focusAgentField } from "@/components/ask/ask-panel";
import { Hi } from "@/components/hugeicon";
import { newChat, openChat, useAsk } from "@/lib/ask/store";

/**
 * The Agent: the same talk as the column docked beside other pages, given the whole page (Figma 289:315).
 * Its chats are listed in the panel on the left, where a section's tabs or the library's filters stand elsewhere.
 */
export function AgentView({ admin, pending, clerk, profile }: { admin: boolean; pending?: number | null; clerk: boolean; profile?: AccountProfile | null }) {
  const { chats, current } = useAsk();
  const chat = chats.find((item) => item.id === current) ?? null;
  const fresh = () => {
    newChat();
    focusAgentField();
  };

  const panel = (
    <nav className="sub-panel" aria-label="Chats">
      <div className="sub-title">Agent</div>
      <button type="button" className="sub-link" onClick={fresh}>
        <Hi icon={PencilEdit02Icon} size={16} />
        <span>New chat</span>
      </button>
      <Link href="/brand" className="sub-link" title="What Adkin knows about your brand">
        <Hi icon={BookOpen01Icon} size={16} />
        <span>Context</span>
      </Link>
      {chats.length ? <div className="sub-group">Recent</div> : null}
      {chats.map((item) => (
        <button key={item.id} type="button" className="sub-link" title={item.title} data-on={item.id === current || undefined} aria-current={item.id === current ? "true" : undefined} onClick={() => openChat(item.id)}>
          <span>{item.title}</span>
        </button>
      ))}
    </nav>
  );

  return (
    <AppShell
      active="agent"
      crumb={<Crumb items={chat ? [{ label: "Agent", onClick: fresh }, chat.title] : ["Agent"]} />}
      panel={panel}
      scroll={false}
      admin={admin}
      pending={pending}
      clerk={clerk}
      profile={profile}
    >
      <section className="agent" aria-label="Agent">
        {/* The open chat's name, quiet, at the top left of the talk (as in app.audienceful.com's Agent). */}
        {chat ? <h1 className="agent-title" title={chat.title}>{chat.title}</h1> : null}
        <AskTalk page />
      </section>
    </AppShell>
  );
}
