export type Plan = "trial" | "pro" | "admin";

export function parsePlan(value: unknown): Plan | null {
  if (value === "trial" || value === "pro" || value === "admin") return value;
  return null;
}

export function capabilities(plan: Plan) {
  const paid = plan === "pro" || plan === "admin";
  return {
    browse: true,
    filters: paid,
    search: paid,
    similar: paid,
    generate: paid,
    mcp: paid,
    inbox: plan === "admin",
  };
}
