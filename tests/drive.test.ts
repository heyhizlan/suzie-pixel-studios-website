import { generateKeyPairSync, createVerify } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { googleDrive } from "@/server/storage/google-drive";

/** A stand-in for Google that checks the signature the way Google does. No real account is involved. */
const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const FILE = "1AbCdEfGhIjKlMnOp", GONE = "1GoneGoneGoneGone", DOC = "1DocDocDocDocDocD";
let busy = 0; const seen: string[] = [];
const google = async (input: RequestInfo | URL, init?: RequestInit) => {
  const url = String(input);
  if (url.includes("oauth2")) {
    const jwt = new URLSearchParams(String(init!.body)).get("assertion")!, [h, p, s] = jwt.split(".");
    const good = createVerify("RSA-SHA256").update(`${h}.${p}`).verify(publicKey, s, "base64url");
    seen.push(JSON.parse(Buffer.from(p, "base64url").toString()).scope);
    return good ? Response.json({ access_token: "token-1", expires_in: 3600 }) : new Response("bad signature", { status: 400 });
  }
  if (new Headers(init?.headers).get("authorization") !== "Bearer token-1") return new Response("", { status: 401 });
  if (busy-- > 0) return new Response("busy", { status: 503 });
  if (url.includes(GONE)) return new Response("{}", { status: 404 });
  if (url.includes("alt=media")) return new Response("%PDF-1.7", { headers: { "content-type": "application/pdf", "content-length": "8" } });
  return Response.json({ name: "a.pdf", size: "8", trashed: false, mimeType: url.includes(DOC) ? "application/vnd.google-apps.document" : "application/pdf" });
};
vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_EMAIL", "shop@example.iam.gserviceaccount.com");
vi.stubEnv("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY", (privateKey.export({ type: "pkcs8", format: "pem" }) as string).replace(/\n/g, "\\n"));
vi.stubGlobal("fetch", google);
afterEach(() => { busy = 0; });

it("signs in read-only and streams a private file", async () => {
  const f = await googleDrive.open(FILE);
  expect(await new Response(f.body).text()).toBe("%PDF-1.7"); expect(f.size).toBe(8);
  expect(seen).toEqual(["https://www.googleapis.com/auth/drive.readonly"]);
});
it("tries again when Google is briefly busy", async () => { busy = 1; expect((await googleDrive.stat(FILE)).name).toBe("a.pdf"); });
it("explains missing files and Google Docs in plain words", async () => {
  await expect(googleDrive.open(GONE)).rejects.toMatchObject({ kind: "missing" });
  await expect(googleDrive.stat(DOC)).rejects.toThrow(/Export it as a PDF/);
});
