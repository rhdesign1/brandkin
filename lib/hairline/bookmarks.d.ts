export type HairlineRead = { textContent: string | null };
export type HairlineHandle = { set: (value: number) => void; destroy: () => void };
export type HairlineFigure = {
  name: string;
  means: string;
  rules: number[];
  range: [number, number, number];
  tour: Array<[number, number] | null> | null;
  mount: (host: { stage: HTMLElement; svg: SVGSVGElement; read: HairlineRead }, value: number) => HairlineHandle;
};
export declare const bookmarks: HairlineFigure;
