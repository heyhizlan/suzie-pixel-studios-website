import "server-only";
import { sameOrigin } from "./security";
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "cache-control": "private, no-store" } });
/** Same-origin check, size limit and error shape for every JSON route that writes. */
export async function readBody<T>(req: Request, parse: (v: unknown) => T): Promise<T | Response> {
  if (!sameOrigin(req)) return json({ error: "This request came from another site." }, 403);
  const text = await req.text();
  if (text.length > 20000) return json({ error: "That is too much data." }, 413);
  try { return parse(JSON.parse(text)); } catch { return json({ error: "Something in that request was not right. Reload the page and try again." }, 400); }
}
