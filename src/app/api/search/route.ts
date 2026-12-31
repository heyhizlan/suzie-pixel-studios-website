import { suggest } from "@/server/catalog";
import { json } from "@/server/http";
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ items: [], total: 0, corrected: false, categories: [] });
  return json(await suggest(q));
}
