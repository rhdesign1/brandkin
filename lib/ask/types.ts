/** An ad an answer points to, as its row in the chat shows it. */
export type AskAd = {
  /** A library id, or `radar-<id>` for a competitor's ad. */
  id: string;
  company: string;
  thumb: string;
  href: string;
  why: string;
};

/** Ads the person asked for in the talk: what they are about, the ads to build on, and what they change. */
export type AskPlan = {
  brief: string;
  from: string[];
  /** The ad of the last run to make more of, counted from one. */
  like: number | null;
  /** The number of the ad type the person named. */
  type: number | null;
  /** A change to the ads made in this chat, so the new ones join them. */
  change: boolean;
};

/** What Adkin answers: a title for the chat, the text, the ads it means and a closing line. */
export type AskAnswer = { title: string; text: string; ads: AskAd[]; after: string; make: boolean; run: AskPlan | null };

/** One line of the conversation as the page sends it back for the next question. */
export type AskTurn = { role: "user" | "adkin"; text: string; ads?: string[]; vote?: "up" | "down" | null };

/** Questions an account may ask in a day. */
export function askLimit(plan: "trial" | "pro" | "admin"): number {
  if (plan === "admin") return 200;
  return plan === "pro" ? 60 : 10;
}
