import "server-only";
import { env } from "../env";
import { StorageError, type StorageProvider } from "./types";

const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
const mac = async (key: BufferSource, data: string) => crypto.subtle.sign("HMAC", await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]), enc.encode(data));
export interface R2Config { accountId: string; accessKeyId: string; secretAccessKey: string; bucket: string }

/** Minimal AWS Signature v4 for R2's S3 endpoint. */
export async function r2Fetch(c: R2Config, method: "GET" | "PUT" | "HEAD" | "DELETE", key: string, body?: Uint8Array<ArrayBuffer>, headers: Record<string, string> = {}) {
  const host = `${c.accountId}.r2.cloudflarestorage.com`, path = `/${c.bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  const stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ""), day = stamp.slice(0, 8), scope = `${day}/auto/s3/aws4_request`;
  const h: Record<string, string> = { ...headers, host, "x-amz-content-sha256": "UNSIGNED-PAYLOAD", "x-amz-date": stamp };
  const names = Object.keys(h).map((k) => k.toLowerCase()).sort(), lower = Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), v]));
  const canonical = [method, path, "", ...names.map((n) => `${n}:${lower[n].trim()}`), "", names.join(";"), "UNSIGNED-PAYLOAD"].join("\n");
  const toSign = ["AWS4-HMAC-SHA256", stamp, scope, hex(await crypto.subtle.digest("SHA-256", enc.encode(canonical)))].join("\n");
  let k: ArrayBuffer = await mac(enc.encode(`AWS4${c.secretAccessKey}`), day);
  for (const part of ["auto", "s3", "aws4_request"]) k = await mac(k, part);
  const sig = hex(await mac(k, toSign));
  delete h.host;
  return fetch(`https://${host}${path}`, { method, body, headers: { ...h, authorization: `AWS4-HMAC-SHA256 Credential=${c.accessKeyId}/${scope}, SignedHeaders=${names.join(";")}, Signature=${sig}` } });
}

async function get(ref: string, method: "GET" | "HEAD") {
  const c = env.r2Files();
  if (!c) throw new StorageError("Private R2 storage is not configured.", "temporary");
  const r = await r2Fetch(c, method, ref);
  if (r.status === 404 || r.status === 403) throw new StorageError("R2 cannot find this file.", "missing");
  if (!r.ok) throw new StorageError(`R2 is not responding (${r.status}).`, "temporary");
  return r;
}
export const r2Private: StorageProvider = {
  async open(ref) { const r = await get(ref, "GET"); return { body: r.body!, size: Number(r.headers.get("content-length")) || null, mimeType: r.headers.get("content-type") }; },
  async stat(ref) { const r = await get(ref, "HEAD"); return { name: ref.split("/").pop()!, mimeType: r.headers.get("content-type") ?? "application/octet-stream", size: Number(r.headers.get("content-length")) || null }; },
};
