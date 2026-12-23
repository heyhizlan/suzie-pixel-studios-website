"use client";
import { useState } from "react";
import { fileOp, saveFile } from "@/app/admin-actions";
import { StatusTag } from "@/components/shop/order-row";
import { ActionForm, Field, Op, Select } from "./form";
import { FILE_STATUS, PROVIDERS } from "./ui";
export interface AdminFile { id: string; label: string; instructions: string; versionId: string | null; version: number; provider: string; ref: string; fileName: string; size: number | null; status: string; message: string | null; versions: number; checked: string | null; past: { id: string; version: number; date: string }[] }
const HINT: Record<string, string> = { google_drive: "Open the file in Drive, choose Copy link, and paste it. The folder must be shared with the service account, never with the public.", external_link: "For templates that open in another app, such as Canva. Anyone with this link can open it, so prefer a PDF in Drive that holds the link.", r2: "The path of the file inside the private bucket.", demo: "Any name works in the local demo. Use the word missing to see a broken file." };
function FileForm({ productId, file, providers, slug }: { productId: string; file?: AdminFile; providers: string[]; slug: string }) {
  const [p, setP] = useState(file?.provider ?? providers[0]);
  return (
    <ActionForm action={saveFile} className="grid gap-4" save={file ? "Save file" : "Add file"} clear={!file}>
      <input type="hidden" name="productId" value={productId} />{file && <input type="hidden" name="fileId" value={file.id} />}
      <div className="grid gap-4 sm:grid-cols-2"><Field label="Name customers see" name="label" required defaultValue={file?.label} placeholder="Print-ready PDF" maxLength={120} /><Select label="Where it is stored" name="provider" value={p} onChange={(e) => setP(e.target.value)} options={providers.map((x) => [x, PROVIDERS[x]])} /></div>
      <Field label={p === "external_link" ? "Link" : p === "google_drive" ? "Google Drive link" : "File path"} name="ref" required defaultValue={file?.ref} hint={HINT[p]} />
      <div className="grid gap-4 sm:grid-cols-2">{p !== "external_link" && <Field label="File name when downloaded" name="fileName" defaultValue={file?.fileName} placeholder={`${slug}.pdf`} />}<Field label="Short instructions (optional)" name="instructions" defaultValue={file?.instructions} maxLength={1000} /></div>
    </ActionForm>
  );
}
export function Files({ productId, slug, files, providers }: { productId: string; slug: string; files: AdminFile[]; providers: string[] }) {
  return (
    <div>
      <ul className="divide-y divide-line border-y border-line empty:hidden">{files.map((f) => <li key={f.id} className="py-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><div className="min-w-48 flex-1"><p className="font-semibold text-ink">{f.label}</p><p className="text-sm text-muted">{PROVIDERS[f.provider] ?? "No storage"}, version {f.version}{f.checked && `, checked ${f.checked}`}</p></div><StatusTag status={f.versionId ? f.status : "none"} map={FILE_STATUS} />{f.versionId && <Op action={fileOp} fields={{ id: f.versionId, op: "check" }}>Check now</Op>}</div>
        {f.message && <p className="mt-2 text-[.9375rem] text-brick">{f.message}</p>}
        <details className="mt-2"><summary className="inline-flex min-h-9 items-center text-[.9375rem] font-semibold text-cobalt">Replace or edit</summary><div className="mt-3 rounded-lg bg-[#f6f7fc] p-4"><p className="mb-4 text-sm text-muted">A new link becomes a new version. Everyone who owns the printable gets it, and sees that it was updated.</p><FileForm productId={productId} file={f} providers={providers.includes(f.provider) ? providers : [f.provider, ...providers]} slug={slug} />
          {f.past.length > 0 && <div className="mt-5 border-t border-line pt-3"><p className="label">Older versions</p><ul>{f.past.map((v) => <li key={v.id} className="flex min-h-11 items-center gap-4 text-[.9375rem]">Version {v.version}, {v.date}<Op action={fileOp} fields={{ id: v.id, op: "restore" }}>Use this one</Op></li>)}</ul></div>}
          <div className="mt-5 border-t border-line pt-4"><Op action={fileOp} fields={{ id: f.id, op: "delete" }} className="btn btn-danger btn-sm" confirm={`Remove "${f.label}"? Customers who bought this lose this file.`}>Remove file</Op></div></div></details>
      </li>)}</ul>
      <details className="mt-4" open={!files.length}><summary className="btn btn-outline btn-sm list-none [&::-webkit-details-marker]:hidden">Add a file</summary><div className="mt-4 rounded-lg bg-[#f6f7fc] p-4"><FileForm productId={productId} providers={providers} slug={slug} /></div></details>
    </div>
  );
}
