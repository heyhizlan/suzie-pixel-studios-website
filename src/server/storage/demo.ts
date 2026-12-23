import "server-only";
import { demoAllowed } from "../env";
import { StorageError, type StorageProvider } from "./types";

/** Makes a small, valid placeholder PDF, so the whole download path can be tried locally. */
export function placeholderPdf(title: string): Uint8Array {
  const t = title.replace(/[^\x20-\x7e]/g, "").replace(/[\\()]/g, "\\$&");
  const text = `BT /F1 26 Tf 72 680 Td (${t}) Tj ET BT /F1 13 Tf 72 640 Td (Sample file from the local demo. The real printable is delivered here.) Tj ET 0.14 0.28 0.96 RG 6 w 36 36 540 720 re S`;
  const objs = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", `<< /Length ${text.length} >>\nstream\n${text}\nendstream`, "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"];
  let out = "%PDF-1.4\n";
  const at = objs.map((o, i) => { const pos = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return pos; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${at.map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new TextEncoder().encode(out);
}
const load = (ref: string) => {
  if (!demoAllowed()) throw new StorageError("Demo files are not available here.", "missing");
  if (ref.startsWith("missing")) throw new StorageError("The demo file is missing on purpose.", "missing");
  return placeholderPdf(ref.split("/")[0].replace(/-/g, " "));
};
export const demoStorage: StorageProvider = {
  async open(ref) { const b = load(ref); return { size: b.length, mimeType: "application/pdf", body: new ReadableStream({ start(c) { c.enqueue(b); c.close(); } }) }; },
  async stat(ref) { return { name: `${ref.split("/")[0]}.pdf`, mimeType: "application/pdf", size: load(ref).length }; },
};
