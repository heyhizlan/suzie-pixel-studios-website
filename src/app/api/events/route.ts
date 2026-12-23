import { z } from "zod";
import { readBody } from "@/server/http";
import { sourceOf, track, TRACKED } from "@/server/analytics";
import { allow, ipHash } from "@/server/security";
// begin_checkout and sign_up are recorded by the server, so the browser cannot inflate them.
const Body = z.object({ name: z.enum(TRACKED), productId: z.uuid().optional(), ref: z.string().max(500).optional(), utm: z.string().max(80).optional() });
export async function POST(req: Request) {
  const b = await readBody(req, (v) => Body.parse(v));
  if (b instanceof Response) return b;
  if (["begin_checkout", "sign_up"].includes(b.name) || !(await allow(`ev:${await ipHash()}`, 300, 600))) return new Response(null, { status: 204 });
  await track(b.name, b.productId ?? null, b.name === "visit" ? sourceOf(b.ref ?? "", b.utm ?? "") : null);
  return new Response(null, { status: 204 });
}
