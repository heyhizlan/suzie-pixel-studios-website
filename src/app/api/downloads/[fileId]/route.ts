import { getUser } from "@/server/auth";
import { deliver } from "@/server/downloads";
export async function GET(req: Request, { params }: { params: Promise<{ fileId: string }> }) {
  const { fileId } = await params, u = await getUser();
  const go = (path: string) => new Response(null, { status: 303, headers: { location: path, "cache-control": "private, no-store" } });
  if (!u) return go("/login?next=/account/downloads");
  const r = await deliver(u.id, fileId);
  return r.ok ? r.response : go(`/account/downloads?problem=${r.problem}`);
}
