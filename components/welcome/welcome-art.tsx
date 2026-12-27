import type { CSSProperties, ReactNode } from "react";

/*
 * The drawing above each step of the new setup, in the style of the ad format drawings (Figma 123:2): white cards with a
 * thin line and a soft shadow, quieter cards behind them, grey lines for words. Each is drawn on 140 by 110 and comes
 * in piece by piece when its step loads. Only a picture: the heading under it says the same in words.
 */

export type WelcomeArtName = "site" | "goal" | "place" | "buyers" | "files" | "rivals" | "heard" | "ready";

type Box = { x: number; y: number; w: number; h: number };
type Piece = Box & {
  /** What it is: its look comes from this. */
  as: "card" | "ghost" | "title" | "line" | "soft" | "pill" | "dot" | "field" | "rule" | "bar" | "check" | "badge";
  r?: number | string;
  rot?: number;
  /** How it comes in, and how long after the step loads (ms). */
  enter?: "rise" | "grow" | "pop" | "fade" | "up" | "left" | "right";
  wait?: number;
  /** A shade of black for a line, a bar or a block, where the kind's own does not fit. */
  tone?: number;
  children?: ReactNode;
};

function P({ as, x, y, w, h, r, rot, enter, wait, tone, children }: Piece) {
  const style: CSSProperties & Record<`--${string}`, string> = { left: x, top: y, width: w, height: h };
  if (r !== undefined) style.borderRadius = r;
  if (rot) style.rotate = `${rot}deg`;
  if (wait) style["--wait"] = `${wait}ms`;
  if (tone !== undefined) style.background = `rgb(0 0 0 / ${tone})`;
  return <span className="wart-piece" data-as={as} data-enter={enter} style={style}>{children}</span>;
}

const Tick = ({ wait = 0 }: { wait?: number }) => (
  <svg viewBox="0 0 12 12" fill="none" className="wart-tick" style={{ "--wait": `${wait}ms` } as CSSProperties}>
    <path d="M3 6.4 5.2 8.5 9.2 3.9" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" pathLength={1} />
  </svg>
);

const Cursor = ({ x, y, wait }: { x: number; y: number; wait: number }) => (
  <svg viewBox="0 0 11 13" fill="none" className="wart-cursor" style={{ left: x, top: y, "--wait": `${wait}ms` } as CSSProperties}>
    <path d="M1.5 1.4 9.6 6.6 5.9 7.4 4.1 11.1Z" fill="#fff" stroke="rgb(0 0 0 / 0.34)" strokeWidth="0.9" strokeLinejoin="round" />
  </svg>
);

/** A browser window with an address being typed in. */
const site = (
  <>
    <P as="card" x={14} y={12} w={112} h={82} enter="rise">
      <P as="dot" x={9} y={9} w={4} h={4} />
      <P as="dot" x={16} y={9} w={4} h={4} />
      <P as="dot" x={23} y={9} w={4} h={4} />
      <P as="soft" x={34} y={5} w={68} h={12} r={6} />
      <P as="line" x={40} y={10} w={34} h={2} tone={0.28} enter="grow" wait={320} />
      <P as="rule" x={0} y={22} w={110} h={1} />
      <P as="title" x={10} y={33} w={36} h={3} enter="fade" wait={520} />
      <P as="line" x={10} y={41} w={48} h={2} enter="fade" wait={580} />
      <P as="line" x={10} y={46} w={40} h={2} enter="fade" wait={640} />
      <P as="pill" x={10} y={58} w={28} h={9} enter="fade" wait={700}><P as="line" x={8} y={3.5} w={12} h={2} r={1} /></P>
      <P as="soft" x={68} y={32} w={32} h={36} r={5} enter="fade" wait={600} />
    </P>
    <Cursor x={104} y={86} wait={760} />
  </>
);

/** An ad, and what it brings: a small card of rising bars. */
const goal = (
  <>
    <P as="card" x={20} y={12} w={70} h={86} enter="rise">
      <P as="soft" x={7} y={7} w={54} h={36} r={5} />
      <P as="title" x={7} y={50} w={30} h={3} />
      <P as="line" x={7} y={57} w={44} h={2} />
      <P as="pill" x={7} y={66} w={30} h={10}><P as="line" x={9} y={4} w={12} h={2} r={1} /></P>
    </P>
    <P as="card" x={78} y={34} w={46} h={48} enter="pop" wait={280}>
      <P as="title" x={8} y={8} w={16} h={2.5} />
      <P as="bar" x={8} y={28} w={7} h={10} tone={0.1} wait={520} />
      <P as="bar" x={18} y={22} w={7} h={16} tone={0.16} wait={600} />
      <P as="bar" x={28} y={15} w={7} h={23} tone={0.28} wait={680} />
    </P>
  </>
);

const post = (lines: boolean, x = 7) => (
  <>
    <P as="dot" x={x} y={7} w={10} h={10} />
    {lines ? <><P as="title" x={21} y={8} w={22} h={2.5} /><P as="line" x={21} y={13} w={14} h={2} /></> : null}
  </>
);

/** Three feeds side by side, the middle one in front. */
const place = (
  <>
    <P as="ghost" x={10} y={28} w={46} h={56} enter="left" wait={220}>{post(false)}<P as="soft" x={7} y={22} w={30} h={24} r={4} /></P>
    <P as="ghost" x={84} y={28} w={46} h={56} enter="right" wait={220}>{post(false, 27)}<P as="soft" x={7} y={22} w={30} h={24} r={4} /></P>
    <P as="card" x={40} y={14} w={60} h={82} enter="rise">
      {post(true)}
      <P as="soft" x={7} y={23} w={44} h={34} r={4} />
      <P as="dot" x={7} y={64} w={6} h={6} tone={0.12} enter="pop" wait={520} />
      <P as="dot" x={17} y={64} w={6} h={6} tone={0.12} enter="pop" wait={600} />
      <P as="dot" x={27} y={64} w={6} h={6} tone={0.12} enter="pop" wait={680} />
    </P>
  </>
);

/** Who buys: a person and a company. */
const buyers = (
  <>
    <P as="card" x={12} y={14} w={84} h={36} enter="left">
      <P as="dot" x={9} y={9} w={16} h={16} />
      <P as="title" x={31} y={11} w={34} h={3} />
      <P as="line" x={31} y={18} w={24} h={2} />
    </P>
    <P as="card" x={44} y={58} w={84} h={36} enter="right" wait={200}>
      <P as="dot" x={9} y={9} w={16} h={16} r={5} />
      <P as="title" x={31} y={11} w={30} h={3} />
      <P as="line" x={31} y={18} w={38} h={2} />
    </P>
  </>
);

const page = (
  <>
    <P as="soft" x={7} y={7} w={42} h={30} r={4} />
    <P as="title" x={7} y={43} w={22} h={3} />
    <P as="line" x={7} y={50} w={38} h={2} />
    <P as="line" x={7} y={55} w={30} h={2} />
  </>
);

/** A pile of the ads they run, fanning out, and the arrow that sends them up. */
const files = (
  <>
    <span className="wart-fan" data-turn="far"><P as="ghost" x={40} y={19} w={58} h={72} r={8} /></span>
    <span className="wart-fan" data-turn="near"><P as="ghost" x={40} y={18} w={58} h={73} r={8} /></span>
    <span className="wart-fan" data-turn="front"><P as="card" x={40} y={16} w={58} h={74} r={8}>{page}</P></span>
    <P as="badge" x={88} y={70} w={26} h={26} enter="pop" wait={520}>
      <svg viewBox="0 0 12 12" fill="none" className="wart-arrow">
        <path d="M6 9.5V2.8M3.2 5.4 6 2.6l2.8 2.8" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </P>
  </>
);

const row = (y: number, wait: number, tone: number, wide: number, checked: boolean) => (
  <>
    <P as="dot" x={9} y={y} w={15} h={15} r={4} tone={tone} enter="fade" wait={wait} />
    <P as="title" x={30} y={y + 3} w={wide} h={3} enter="fade" wait={wait} />
    <P as="line" x={30} y={y + 9.5} w={wide - 8} h={2} enter="fade" wait={wait} />
    <P as="check" x={78} y={y + 2} w={11} h={11}>{checked ? <Tick wait={wait + 340} /> : null}</P>
  </>
);

/** A list of companies, ticked off one by one. */
const rivals = (
  <P as="card" x={20} y={11} w={100} h={88} enter="rise">
    {row(10, 180, 0.2, 34, true)}
    <P as="rule" x={9} y={32} w={80} h={1} />
    {row(39, 300, 0.12, 28, true)}
    <P as="rule" x={9} y={61} w={80} h={1} />
    {row(68, 420, 0.08, 38, false)}
  </P>
);

/** Someone telling someone: a line said, and an answer on its way. */
const heard = (
  <>
    <P as="dot" x={12} y={40} w={12} h={12} enter="pop" />
    <P as="card" x={30} y={12} w={86} h={40} r="10px 10px 10px 3px" enter="left" wait={80}>
      <P as="title" x={10} y={10} w={38} h={3} />
      <P as="line" x={10} y={18} w={60} h={2} />
      <P as="line" x={10} y={24} w={40} h={2} />
    </P>
    <P as="dot" x={116} y={84} w={12} h={12} tone={0.1} enter="pop" wait={300} />
    <P as="card" x={52} y={62} w={58} h={32} r="10px 10px 3px 10px" enter="right" wait={380}>
      <P as="dot" x={14} y={12} w={6} h={6} tone={0.28} enter="pop" wait={700} />
      <P as="dot" x={25} y={12} w={6} h={6} tone={0.18} enter="pop" wait={800} />
      <P as="dot" x={36} y={12} w={6} h={6} tone={0.1} enter="pop" wait={900} />
    </P>
  </>
);

const ad = (
  <>
    <P as="soft" x={6} y={6} w={38} h={40} r={4} />
    <P as="title" x={6} y={52} w={24} h={3} />
    <P as="pill" x={6} y={61} w={24} h={8}><P as="line" x={7} y={3} w={10} h={2} r={1} /></P>
  </>
);

/** Three finished ads and a tick. */
const ready = (
  <>
    <span className="wart-fan" data-turn="left"><P as="ghost" x={44} y={16} w={52} h={78} /></span>
    <span className="wart-fan" data-turn="right"><P as="ghost" x={44} y={16} w={52} h={78} /></span>
    <P as="card" x={44} y={12} w={52} h={80} enter="rise">{ad}</P>
    <P as="badge" x={84} y={72} w={26} h={26} enter="pop" wait={460}><Tick wait={640} /></P>
  </>
);

const ART: Record<WelcomeArtName, ReactNode> = { site, goal, place, buyers, files, rivals, heard, ready };

export function WelcomeArt({ name }: { name: WelcomeArtName }) {
  return <span className="wart" data-art={name} aria-hidden="true">{ART[name]}</span>;
}
