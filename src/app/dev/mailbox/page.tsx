import { notFound } from "next/navigation";
import { demoAllowed, env } from "@/server/env";
import { query } from "@/server/db";
import { formatDate } from "@/lib/util";
export const metadata = { title: "Demo mailbox", robots: { index: false } };
export default async function Mailbox() {
  if (!demoAllowed()) notFound();
  const codes = env.auth().mode === "demo" ? await (await import("@/server/auth/demo")).peekDemoCodes() : [], mails = await query("select * from email_outbox order by created_at desc limit 40");
  return <><h1 className="t-h1">Demo mailbox</h1><p className="mt-3 text-muted">Nothing is really sent in the local demo. Codes and emails show up here instead. Reload after asking for a code. For the admin, sign in as owner@example.com.</p>
    <h2 className="t-h3 mt-8">Sign-in codes</h2><ul className="mt-3 grid gap-2">{codes.map((c) => <li key={c.email} className="flex items-center justify-between rounded-lg bg-peach px-4 py-3"><span>{c.email}</span><strong data-code={c.email} className="font-display text-2xl tracking-widest text-ink">{c.code}</strong></li>)}{!codes.length && <li className="text-muted">No open codes.</li>}</ul>
    <h2 className="t-h3 mt-10">Emails</h2><ul className="mt-3 grid gap-3">{mails.map((m) => <li key={m.id}><details className="rounded-lg border border-line"><summary className="px-4 py-3"><strong className="text-ink">{m.subject}</strong><span className="block text-sm text-muted">To {m.recipient}, {formatDate(m.created_at, true)}, {m.status}</span></summary><iframe title={m.subject} srcDoc={m.html} sandbox="" className="h-[36rem] w-full border-t border-line" /></details></li>)}{!mails.length && <li className="text-muted">No emails yet.</li>}</ul></>;
}
