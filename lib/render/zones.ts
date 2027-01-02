/**
 * How much of a tall ad the app that shows it covers: its header at the top, its caption and button at the bottom. Text and
 * logo stay out of these parts; pictures and colour run under them. Starting values, to be checked against each platform.
 */
export const SAFE_ZONES = { tall: { top: 0.14, bottom: 0.2, side: 0.06 } } as const;

export const isTall = (width: number, height: number) => width / height <= 0.62;

export function safeInsets(width: number, height: number): { top: number; bottom: number; side: number } {
  const { top, bottom, side } = SAFE_ZONES.tall;
  return isTall(width, height) ? { top: top * height, bottom: bottom * height, side: side * width } : { top: 0, bottom: 0, side: 0 };
}
