import "server-only";
import { env } from "../env";
import { r2Fetch } from "../storage/r2";

/** Product images are public. Originals are kept next to the smaller versions. */
export async function putMedia(key: string, bytes: Uint8Array<ArrayBuffer>, type: string): Promise<string> {
  const cfg = env.media();
  if (cfg.mode === "live") {
    const r = await r2Fetch(cfg, "PUT", key, bytes, { "content-type": type, "cache-control": "public, max-age=31536000, immutable" });
    if (!r.ok) throw new Error(`Image storage answered ${r.status}.`);
    return `${cfg.publicUrl}/${key}`;
  }
  const { mkdir, writeFile } = await import("node:fs/promises"), { dirname, join } = await import("node:path");
  const path = join(process.cwd(), ".data/media", key);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  return `/media/${key}`;
}
const MAGIC: [string, (b: Uint8Array) => boolean][] = [
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8], ["image/png", (b) => b[0] === 0x89 && b[1] === 0x50],
  ["image/webp", (b) => b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50], ["image/gif", (b) => b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46],
  ["image/avif", (b) => b[4] === 0x66 && b[5] === 0x74 && b[6] === 0x79 && b[7] === 0x70 && b[8] === 0x61 && b[9] === 0x76],
];
/** Trust the bytes, not the file name. SVG is refused because it can carry scripts. */
export const sniffImage = (b: Uint8Array) => MAGIC.find(([, t]) => t(b))?.[0] ?? null;
