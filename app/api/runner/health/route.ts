import { askClaude, claude, claudeModels, claudeReady } from "@/lib/claude";
import { composeText, higgsfieldCredentials } from "@/lib/generate/providers";
import { runnerUser } from "@/lib/runner";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 120;

const set = (name: string) => Boolean(process.env[name]?.trim());

/**
 * Whether the models can be reached, for the tester: which keys are set (never their values) and, with ?ping=1, whether
 * each model that judges and writes answers a one-line question, and how fast.
 */
export async function GET(request: Request) {
  if (!(await runnerUser(request.headers))) return new Response("Not found", { status: 404 });
  const keys = { anthropic: claudeReady(), openai: set("OPENAI_API_KEY"), gemini: set("GEMINI_API_KEY"), higgsfield: Boolean(higgsfieldCredentials()) };
  // What the Claude client finds when nothing is handed to it, which is how it failed.
  const lookup = Boolean((globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.ANTHROPIC_API_KEY?.trim());
  const base = { keys, clientFindsKeyAlone: lookup, clientHasKey: claudeReady() ? Boolean(claude().apiKey) : false, commit: process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ?? null, node: process.version };
  if (new URL(request.url).searchParams.get("ping") !== "1") return Response.json(base);

  const timed = async <T,>(work: () => Promise<T>) => {
    const started = Date.now();
    try {
      return { ms: Date.now() - started, ...(await work()) } as { ms: number } & T;
    } catch (error) {
      return { ms: Date.now() - started, ok: false, problem: (error instanceof Error ? error.message : String(error)).slice(0, 240) };
    }
  };
  const schema = { type: "object", additionalProperties: false, required: ["word"], properties: { word: { type: "string" } } };
  const models = claudeModels();
  const claudes = [...new Set([models.director, models.critic, models.secondReader])];
  const [written, ...judged] = await Promise.all([
    timed(async () => {
      const started = Date.now();
      const answer = await composeText("Answer with JSON only: {\"word\":\"\"}", "Give one word for a calm sea.", { json: true, task: "copy", thinking: "LOW", timeoutMs: 40_000 });
      return { ok: Boolean(answer.text), provider: answer.provider, took: Date.now() - started };
    }),
    ...claudes.map((model) => timed(async () => {
      const started = Date.now();
      const answer = await askClaude({ model, system: "Answer in the schema.", content: "Give one word for a calm sea.", schema, effort: "low", maxTokens: 2000 }, { timeoutMs: 60_000 });
      return { ok: Boolean(answer.value), model, problem: answer.problem, usd: answer.usd, took: Date.now() - started };
    })),
  ]);
  return Response.json({ ...base, copy: written, claude: judged });
}
