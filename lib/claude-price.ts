/** Dollars per million tokens, in and out. A batch costs half. */
const PRICES: [string, number, number][] = [["fable", 8, 40], ["opus", 4, 20], ["sonnet", 2, 10], ["haiku", 0.1, 0.5]];

export function claudeCost(model: string, tokens: { input: number; output: number }, batch = false): number {
  const [, input, output] = PRICES.find(([name]) => model.includes(name)) ?? PRICES[0];
  return ((tokens.input * input + tokens.output * output) / 1_000_000) * (batch ? 0.5 : 1);
}
