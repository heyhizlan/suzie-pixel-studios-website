import { suggest } from "@/server/catalog";
export async function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return Response.json({ items: [], total: 0, corrected: false, categories: [] });
  return Response.json(await suggest(q), { headers: { "cache-control": "public, max-age=30, s-maxage=60" } });
}
