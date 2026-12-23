import { requireStaff } from "@/server/auth";
import { one } from "@/server/db";
import { json } from "@/server/http";
import { sniffImage } from "@/server/media";
/** Fetches one picture that is listed in an imported row. Only Etsy's image host is reachable, redirects are refused. */
export async function GET(req: Request) {
  await requireStaff("catalog");
  const u = new URL(req.url).searchParams, row = u.get("row") ?? "", i = Number(u.get("i"));
  const r = /^[0-9a-f-]{36}$/i.test(row) ? await one("select image_urls from import_rows where id = $1", [row]) : null, src = r?.image_urls?.[i] as string | undefined;
  let url: URL;
  try { url = new URL(src ?? ""); } catch { return json({ error: "No such picture" }, 404); }
  if (url.protocol !== "https:" || url.hostname !== "i.etsystatic.com" || url.port || url.username) return json({ error: "Only pictures hosted by Etsy can be fetched. Add this one by hand." }, 422);
  let res: Response;
  try { res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) }); } catch { return json({ error: "Etsy did not answer" }, 502); }
  if (!res.ok || Number(res.headers.get("content-length") ?? 0) > 25e6) return json({ error: `Etsy refused the picture (${res.status})` }, 502);
  const b = new Uint8Array(await res.arrayBuffer()), type = sniffImage(b);
  if (!type || b.length > 25e6) return json({ error: "That was not a picture" }, 415);
  return new Response(b, { headers: { "content-type": type, "cache-control": "private, no-store", "x-source": src! } });
}
