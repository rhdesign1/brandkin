/* eslint-disable */
/* An Adkin figure drawn with the hairline-create skill (github.com/lucasmarkes/hairline, MIT). */
import { HL } from "./kernel";

/**
 * Bookmarks: a tray of six index dividers, each with a ribbon tab notched like
 * a bookmark, and nothing filed between them. The divider under the pointer
 * stands up and lifts; the ones behind lean back and the ones in front lean
 * forward, staggered outwards, and open bare floor on both sides. At rest they lean unevenly, and one bright divider says where to
 * look. The slider is the stagger, in ms.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, rrect, run,
  tdone, tset, tval, tween, disposer, mk, place, pointer, reflect, register,
} = HL;

const N = 5, W = 84, H = 22, G = 22, TW = 22, TH = 11, TABS = [6, 31, 56], TK = 1.4;
const BACK = -26, FWD = 16, LIFT = 11;
const REST = [-16, -9, -13, -6, -11];
const X0 = -5, X1 = W + 5, Y0 = -9, Y1 = (N - 1) * G + 9, WH = 9, WR = 6, WT = 2.4;

const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());

/** The tray, which never moves: `far` is painted before the dividers, `near` after them. */
function tray(P, front, outer, inner) {
  const far = [
    [poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, WH)))), "sil"],
    [poly(ringAt(P, inner, WH)), "nf"],
    [open(ringAt(P, run(inner, (q) => !front(q)), 2.5)), "nf lo"],
  ];
  const iF = LR(ringAt(P, run(inner, front), WH)), oT = LR(ringAt(P, run(outer, front), WH)), oB = LR(ringAt(P, run(outer, front), 0));
  const near = [
    [poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), "fo"],
    [open(oT), "nf lo"],
    [open(iF), "nf"],
    [open([oT[0], ...oB, oT[oT.length - 1]]), "nf sil"],
  ];
  return { far, near };
}

/** Divider i, back to front: its number (6 at the back), its tab position, and its outline with a notched ribbon tab. */
function divider(i) {
  const n = N - i, t0 = TABS[(N - 1 - i) % 3];
  const shape = fillet(
    [[0, 0], [W, 0], [W, H], [t0 + TW, H], [t0 + TW, H + TH], [t0, H + TH], [t0, H], [0, H]],
    [1, 1, 3.2, 1.8, 3, 3, 1.8, 3.2],
  );
  return { n, t0, shape };
}

/** Divider i leaning th degrees (negative leans back) and lifted: its paths, and where its six dots sit on the tab. */
function pose(P, i, t0, shape, th, lift) {
  const yb = i * G, s = Math.sin(rad(th)), c = Math.cos(rad(th));
  const w = (u, v) => P(u, yb + v * s, v * c + lift);
  const wb = (u, v) => P(u, yb + v * s - TK * c, v * c + TK * s + lift);
  const dots = [];
  for (let k = 0; k < N; k++) dots.push(w(t0 + TW / 2 + (k - (N - 1) / 2) * 3.4, H + TH / 2));
  return {
    back: poly(shape.map((p) => wb(p[0], p[1]))),
    face: poly(shape.map((p) => w(p[0], p[1]))),
    dots,
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  const C = Cam(45, 0.5, 1.9);
  fit(C, [[X0, Y0, 0], [X1, Y1, -8], [X1, Y0, 0], [X0, Y1, 0], [X0, Y0, H + TH], [X1, Y0, H + TH + LIFT]], 200, 166);
  const P = proj(C), front = facing(C);
  const outer = rrect(X0, Y0, X1, Y1, WR, 6), inner = rrect(X0 + WT, Y0 + WT, X1 - WT, Y1 - WT, WR - WT, 6);
  const paths = tray(P, front, outer, inner);

  const g = mk("g", {}, svg);
  reflect(svg, g, P, front, outer, 0, 14);
  for (const [d, cls] of paths.far) mk("path", { d, class: cls }, g);

  const items = [];
  for (let i = 0; i < N; i++) {
    const { n, t0, shape } = divider(i);
    const grp = mk("g", {}, g);
    const back = mk("path", { class: "lo" }, grp), face = mk("path", { class: "sil" }, grp);
    const dots = [];
    for (let k = 0; k < N; k++) dots.push(mk("circle", { r: 0.95, class: "dot " + (k < n ? "m" : "off") }, grp));
    items.push({ n, t0, shape, back, face, dots, a: tween(REST[i]), z: tween(0), last: "" });
  }

  for (const [d, cls] of paths.near) mk("path", { d, class: cls }, g);

  // hit bands along the RESTING top edges, at the mean rest lean; they never move
  const MEAN = -11;
  const top = (i) => P(W / 2, i * G + H * Math.sin(rad(MEAN)), H * Math.cos(rad(MEAN)));
  const c0 = top(0), c1 = top(1), d = [c1[0] - c0[0], c1[1] - c0[1]];
  const px0 = P(0, 0, 0), px1 = P(1, 0, 0), ex = [px1[0] - px0[0], px1[1] - px0[1]];
  const HALF = W / 2 + 6, det = d[0] * ex[1] - d[1] * ex[0];

  function hit([x, y]) {
    const qx = x - c0[0], qy = y - c0[1];
    const s = (qx * ex[1] - qy * ex[0]) / det, r = (d[0] * qy - d[1] * qx) / det;
    if (Math.abs(r) > HALF || s < -0.5 || s > N - 0.5) return -1;
    return clamp(Math.round(s), 0, N - 1);
  }

  function draw(i, th, lift) {
    const it = items[i], key = th.toFixed(3) + "|" + lift.toFixed(3);
    if (key === it.last) return;
    it.last = key;
    const q = pose(P, i, it.t0, it.shape, th, lift);
    it.back.setAttribute("d", q.back);
    it.face.setAttribute("d", q.face);
    it.dots.forEach((el, k) => place(el, q.dots[k]));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    items.forEach((it, i) => { draw(i, tval(it.a, now), tval(it.z, now)); if (!tdone(it.a, now) || !tdone(it.z, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  const REST_MARK = 1;
  const light = (a) => items.forEach((it, i) => it.face.classList.toggle("hi", i === (a < 0 ? REST_MARK : a)));
  light(-1);

  let act = -1;
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act;
    act = a;
    items.forEach((it, i) => {
      const delay = Math.abs(i - from) * stag;
      const th = a < 0 ? REST[i] : i < a ? BACK : i > a ? FWD : 0;
      tset(it.a, th, now, delay); tset(it.z, a === i ? LIFT : 0, now, delay);
    });
    light(a);
    read.textContent = a < 0 ? "rest" : "tab " + items[a].n + " · 0";
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
  };
}

export const bookmarks = {
  name: "bookmarks",
  means: "A tray of bookmark dividers with nothing filed between them: the one under the pointer stands up over bare floor.",
  rules: [1, 2, 5, 10],
  range: [0, 40, 90],
  tour: [[170, 150], [230, 130], null],
  mount,
};
