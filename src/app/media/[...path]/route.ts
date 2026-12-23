import { demoAllowed } from "@/server/env";
/** Local stand-in for the public R2 bucket. */
export async function GET(_: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const parts = (await params).path;
  if (!demoAllowed() || parts.some((p) => !/^[\w-]+(\.[a-z0-9]+)?$/.test(p))) return new Response("Not found", { status: 404 });
  const { readFile } = await import("node:fs/promises"), { join } = await import("node:path");
  const type = ({ webp: "image/webp", avif: "image/avif", png: "image/png", jpg: "image/jpeg", gif: "image/gif" } as Record<string, string>)[parts.at(-1)!.split(".").pop()!];
  try { return new Response(new Uint8Array(await readFile(join(process.cwd(), ".data/media", ...parts))), { headers: { "content-type": type ?? "application/octet-stream", "cache-control": "public, max-age=31536000, immutable" } }); }
  catch { return new Response("Not found", { status: 404 }); }
}
