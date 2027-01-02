import { getUser } from "@/server/auth";
import { deliver, deliverMany } from "@/server/downloads";
export async function GET(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params, u = await getUser();
  const go = (path: string) => new Response(null, { status: 303, headers: { location: path, "cache-control": "private, no-store" } });
  if (!u) return go("/login?next=/account/downloads");
  // /api/downloads/bulk?items=id,id is a ZIP. The token in ?check= works once, so it is harmless in a link.
  const p = new URL(req.url).searchParams, r = fileId === "bulk" ? await deliverMany(u.id, (p.get("items") ?? "").split(",").filter(Boolean)) : await deliver(u.id, fileId, p.get("check"));
  return r.ok ? r.response : go(`/account/downloads?problem=${r.problem}`);
}
