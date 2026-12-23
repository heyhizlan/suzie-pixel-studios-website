import { z } from "zod";
import { getCardsById, getRelated } from "@/server/catalog";
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, uuid = z.uuid(), h = { headers: { "cache-control": "public, max-age=60" } };
  const rel = p.get("related");
  if (rel) return uuid.safeParse(rel).success ? Response.json(await getRelated(rel, 8), h) : Response.json([], { status: 400 });
  const ids = (p.get("ids") ?? "").split(",").filter((x) => uuid.safeParse(x).success).slice(0, 60);
  return Response.json(await getCardsById(ids), h);
}
