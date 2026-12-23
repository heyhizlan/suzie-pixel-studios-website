import "server-only";
import { env } from "../env";
import { StorageError, type StorageProvider } from "./types";

const b64url = (b: Uint8Array | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : b;
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
let token: { value: string; until: number } | undefined;

/** Service-account sign-in with WebCrypto, read-only scope, no SDK. */
async function accessToken() {
  if (token && token.until > Date.now()) return token.value;
  const cfg = env.drive();
  if (cfg.mode !== "live") throw new StorageError("Google Drive is not configured.", "temporary");
  const der = Uint8Array.from(atob(cfg.privateKey.replace(/-----[^-]+-----|\s/g, "")), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const now = Math.floor(Date.now() / 1000);
  const unsigned = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({ iss: cfg.email, scope: "https://www.googleapis.com/auth/drive.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }))}`;
  const sig = new Uint8Array(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(unsigned)));
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${b64url(sig)}` }) });
  if (!r.ok) throw new StorageError(`Google sign-in failed (${r.status}). Check the service account key.`, "temporary");
  const j = (await r.json()) as { access_token: string; expires_in: number };
  token = { value: j.access_token, until: Date.now() + (j.expires_in - 120) * 1000 };
  return token.value;
}

async function call(ref: string, params: string): Promise<Response> {
  if (!/^[\w-]{10,}$/.test(ref)) throw new StorageError("This does not look like a Google Drive file ID.", "missing");
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(`https://www.googleapis.com/drive/v3/files/${ref}?${params}&supportsAllDrives=true`, { headers: { authorization: `Bearer ${await accessToken()}` } });
    if (r.ok) return r;
    const reason = await r.text().catch(() => "");
    if (r.status === 404) throw new StorageError("Google Drive cannot find this file. Check the link, and share the folder with the service account.", "missing");
    if (r.status === 401) token = undefined;
    const retry = r.status === 401 || r.status === 429 || r.status >= 500 || (r.status === 403 && /rateLimit/i.test(reason));
    if (!retry) throw new StorageError(/fileNotDownloadable/.test(reason) ? "This is a Google Doc, Sheet or Slide. Export it as a PDF and use that file." : "Google Drive refused access. Share the folder with the service account.", "missing");
    if (attempt >= 2) throw new StorageError(`Google Drive is not responding (${r.status}).`, "temporary");
    await new Promise((ok) => setTimeout(ok, 300 * 2 ** attempt + Math.random() * 200));
  }
}

export const googleDrive: StorageProvider = {
  async open(ref) {
    const r = await call(ref, "alt=media");
    return { body: r.body!, size: Number(r.headers.get("content-length")) || null, mimeType: r.headers.get("content-type") };
  },
  async stat(ref) {
    const f = (await (await call(ref, "fields=name,mimeType,size,trashed")).json()) as { name: string; mimeType: string; size?: string; trashed: boolean };
    if (f.trashed) throw new StorageError("This file is in the Google Drive trash.", "missing");
    if (f.mimeType.startsWith("application/vnd.google-apps")) throw new StorageError("This is a Google Doc, Sheet, Slide or folder. Export it as a PDF and use that file.", "missing");
    return { name: f.name, mimeType: f.mimeType, size: f.size ? Number(f.size) : null };
  },
};
/** Accepts a pasted share link or a bare ID. */
export const driveIdFrom = (s: string) => s.match(/\/d\/([\w-]{10,})/)?.[1] ?? s.match(/[?&]id=([\w-]{10,})/)?.[1] ?? (/^[\w-]{10,}$/.test(s.trim()) ? s.trim() : null);
