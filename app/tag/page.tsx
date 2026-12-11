import { redirect } from "next/navigation";

export default async function TagRedirect({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const id = typeof params.id === "string" ? params.id : Array.isArray(params.id) ? params.id[0] : "";
  redirect(id ? `/?ad=${encodeURIComponent(id)}` : "/");
}
