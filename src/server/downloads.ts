import "server-only";
import { plusLibrary } from "./plus";
import { asUser, one, query } from "./db";
import { allow, ipHash } from "./security";
import { getSettings } from "./catalog";
import { storage, StorageError } from "./storage";

export type DownloadProblem = "not-yours" | "too-many" | "missing" | "try-again";
type Result = { ok: true; response: Response } | { ok: false; problem: DownloadProblem };

/** The only way a paid file leaves the building. */
export async function deliver(userId: string, fileId: string): Promise<Result> {
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return { ok: false, problem: "not-yours" };
  const f = await one(`select f.id, f.product_id, f.kind, v.id as version_id, v.version, v.provider, v.storage_ref, v.file_name, v.mime_type from product_files f left join product_file_versions v on v.product_file_id = f.id and v.is_current where f.id = $1`, [fileId]);
  const ip = await ipHash();
  const log = (outcome: string) => query("insert into download_logs (user_id, product_id, product_file_id, version, outcome, ip_hash) values ($1,$2,$3,$4,$5,$6)", [userId, f?.product_id ?? null, f?.id ?? null, f?.version ?? null, outcome, ip]);

  // Ownership is asked as the customer, so Row Level Security answers.
  const owns = f && (await asUser(userId, (q) => q("select 1 from entitlements where product_id = $1 and status = 'active' limit 1", [f.product_id]))).length > 0;
  if (!owns && (!f || !(await plusLibrary(userId)).some(item => item.product_id === f.product_id))) { await log("denied"); return { ok: false, problem: "not-yours" }; }

  const limits = (await getSettings()).downloads;
  const within = (await allow(`dl:${userId}`, limits.perHour, 3600)) && (await allow(`dl:${userId}:${f.id}`, limits.perFilePerDay, 86400));
  if (!within) { await log("rate_limited"); return { ok: false, problem: "too-many" }; }

  const mark = (status: string, message: string | null) => f.version_id && query("update product_file_versions set status = $2, status_message = $3, checked_at = now() where id = $1", [f.version_id, status, message]);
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
    await mark(missing ? "missing" : "error", (e as Error).message);
    if (!(e instanceof StorageError)) console.error("Download failed", (e as Error).message);
    return { ok: false, problem: missing ? "missing" : "try-again" };
  }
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
