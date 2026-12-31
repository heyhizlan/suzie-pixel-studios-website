import { z } from "zod";
import { getCardsById, getRelated } from "@/server/catalog";
import { json } from "@/server/http"; // prices differ per visitor, so these answers are never shared
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, uuid = z.uuid();
  const rel = p.get("related");
  if (rel) return uuid.safeParse(rel).success ? json(await getRelated(rel, 8)) : Response.json([], { status: 400 });
  const ids = (p.get("ids") ?? "").split(",").filter((x) => uuid.safeParse(x).success).slice(0, 60);
  return json(await getCardsById(ids));
}
