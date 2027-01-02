import "server-only";
import { one, query, type Row } from "./db";
import { licensed, ownedBy } from "./licenses";
import { allow, ipHash, verifyTurnstile } from "./security";
import { zipStream } from "./zip";
import { getSettings } from "./catalog";
import { BULK_MAX } from "@/lib/util";
import { storage, StorageError } from "./storage";

export type DownloadProblem = "not-yours" | "no-license" | "bot-check" | "too-many" | "missing" | "try-again";
type Result = { ok: true; response: Response } | { ok: false; problem: DownloadProblem };

const mark = (versionId: string | null, status: string, message: string | null) => versionId && query("update product_file_versions set status = $2, status_message = $3, checked_at = now() where id = $1", [versionId, status, message]);
const logger = (userId: string, ip: string) => (f: Row | null, outcome: string) => query("insert into download_logs (user_id, product_id, product_file_id, version, outcome, ip_hash) values ($1,$2,$3,$4,$5,$6)", [userId, f?.product_id ?? null, f?.id ?? null, f?.version ?? null, outcome, ip]);

/** One paid or free file. Together with `deliverMany`, the only way a customer file leaves the building. `check` is the bot-check token, needed for free claims. */
export async function deliver(userId: string, fileId: string, check: string | null = null): Promise<Result> {
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return { ok: false, problem: "not-yours" };
  const f = await one(`select f.id, f.product_id, f.kind, v.id as version_id, v.version, v.provider, v.storage_ref, v.file_name, v.mime_type from product_files f left join product_file_versions v on v.product_file_id = f.id and v.is_current where f.id = $1`, [fileId]);
  const write = logger(userId, await ipHash()), log = (outcome: string) => write(f, outcome);

  const own = f && (await ownedBy(userId)).find((o) => o.product_id === f.product_id);
  if (!own) { await log("denied"); return { ok: false, problem: "not-yours" }; }
  if (!(await licensed(userId, [f.product_id])).size) { await log("denied"); return { ok: false, problem: "no-license" }; }
  if (!own.paid && !(await verifyTurnstile(check))) { await log("denied"); return { ok: false, problem: "bot-check" }; }

  const limits = (await getSettings()).downloads;
  const within = (await allow(`dl:${userId}`, limits.perHour, 3600)) && (await allow(`dl:${userId}:${f.id}`, limits.perFilePerDay, 86400));
  if (!within) { await log("rate_limited"); return { ok: false, problem: "too-many" }; }

  try {
    if (!f.version_id) throw new StorageError("No file has been added yet.", "missing");
    if (f.provider === "external_link") {
      await log("started");
      return { ok: true, response: new Response(null, { status: 303, headers: { location: f.storage_ref, "referrer-policy": "no-referrer", "cache-control": "private, no-store" } }) };
    }
    const file = await storage(f.provider).open(f.storage_ref);
    await log("started");
    const ascii = f.file_name.replace(/[^\x20-\x7e]|["\\;]/g, "_");
    const headers: Record<string, string> = {
      "content-type": f.mime_type || file.mimeType || "application/octet-stream", "content-disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(f.file_name)}`,
      "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex", "content-security-policy": "default-src 'none'; sandbox",
    };
    if (file.size) headers["content-length"] = String(file.size);
    return { ok: true, response: new Response(file.body, { headers }) }; // streamed, never buffered
  } catch (e) {
    const missing = e instanceof StorageError && e.kind === "missing";
    await log(missing ? "missing" : "error");
    await mark(f.version_id, missing ? "missing" : "error", (e as Error).message);
    if (!(e instanceof StorageError)) console.error("Download failed", (e as Error).message);
    return { ok: false, problem: missing ? "missing" : "try-again" };
  }
}

/** A name every computer accepts inside a ZIP. */
const safeName = (s: string) => s.replace(/[\u0000-\u001f<>:"/\\|?*]/g, " ").replace(/\s+/g, " ").trim().replace(/^\.+|[. ]+$/g, "").slice(0, 120) || "file";
async function* text(s: string) { yield new TextEncoder().encode(s); }
async function* chunks(body: ReadableStream<Uint8Array>) { const r = body.getReader(); try { for (;;) { const { done, value } = await r.read(); if (done) return; yield value; } } finally { await r.cancel().catch(() => {}); } }

/** Several printables in one ZIP, for the ones they paid for. */
export async function deliverMany(userId: string, productIds: string[]): Promise<Result> {
  const ids = [...new Set(productIds)];
  if (!ids.length || ids.length > BULK_MAX || ids.some((id) => !/^[0-9a-f-]{36}$/i.test(id))) return { ok: false, problem: "not-yours" };
  const log = logger(userId, await ipHash()), paid = new Set((await ownedBy(userId)).filter((o) => o.paid).map((o) => o.product_id));
  if (ids.some((id) => !paid.has(id))) { await log(null, "denied"); return { ok: false, problem: "not-yours" }; }
  if ((await licensed(userId, ids)).size < ids.length) { await log(null, "denied"); return { ok: false, problem: "no-license" }; }
  if (!(await allow(`dl-bulk:${userId}`, 10, 3600))) { await log(null, "rate_limited"); return { ok: false, problem: "too-many" }; }
  const files = await query(`select f.id, f.product_id, f.label, p.name, v.id as version_id, v.version, v.provider, v.storage_ref, v.file_name from product_files f join products p on p.id = f.product_id
    join product_file_versions v on v.product_file_id = f.id and v.is_current where f.product_id = any($1::uuid[]) order by p.name, p.id, f.position`, [ids]);
  if (!files.length) return { ok: false, problem: "missing" };

  async function* entries() {
    const used = new Set<string>(), links: string[] = [], failed: string[] = [];
    for (const f of files) {
      if (f.provider === "external_link") { links.push(`${f.name}, ${f.label}:\n${f.storage_ref}\n`); await log(f, "started"); continue; }
      let file;
      try { file = await storage(f.provider).open(f.storage_ref); } catch (e) {
        // The download has already begun, so a bad file is named in a note instead of spoiling the rest.
        const missing = e instanceof StorageError && e.kind === "missing";
        failed.push(`${f.name}, ${f.label}`);
        await log(f, missing ? "missing" : "error"); await mark(f.version_id, missing ? "missing" : "error", (e as Error).message);
        continue;
      }
      await log(f, "started");
      const [, base, ext] = safeName(f.file_name).match(/^(.*?)(\.[^.]*)?$/)!, folder = safeName(f.name);
      let name = `${folder}/${base}${ext ?? ""}`;
      for (let n = 2; used.has(name.toLowerCase()); n++) name = `${folder}/${base} (${n})${ext ?? ""}`;
      used.add(name.toLowerCase());
      yield { name, body: chunks(file.body) };
    }
    if (links.length) yield { name: "Template links.txt", body: text(links.join("\n")) };
    if (failed.length) yield { name: "Not included.txt", body: text(`These files could not be fetched just now. Try them again from My downloads in a little while, or contact us.\n\n${failed.join("\n")}\n`) };
  }
  return { ok: true, response: new Response(zipStream(entries()), { headers: {
    "content-type": "application/zip", "content-disposition": `attachment; filename="suzie-pixel-printables.zip"`,
    "cache-control": "private, no-store", "x-content-type-options": "nosniff", "x-robots-tag": "noindex", "content-security-policy": "default-src 'none'; sandbox",
  } }) };
}

export async function checkFile(versionId: string) {
  const v = await one("select * from product_file_versions where id = $1", [versionId]);
  if (!v) return;
  if (v.provider === "external_link") return query("update product_file_versions set status = 'ok', status_message = 'Outside link. Open it yourself to check it.', checked_at = now() where id = $1", [versionId]);
  try {
    const s = await storage(v.provider).stat(v.storage_ref);
    await query("update product_file_versions set status = 'ok', status_message = null, checked_at = now(), size_bytes = $2, mime_type = $3 where id = $1", [versionId, s.size, s.mimeType]);
  } catch (e) {
    await query("update product_file_versions set status = $2, status_message = $3, checked_at = now() where id = $1", [versionId, e instanceof StorageError && e.kind === "missing" ? "missing" : "error", (e as Error).message]);
  }
}
