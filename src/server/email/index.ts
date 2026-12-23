import "server-only";
import { env } from "../env";
import { query, type Sql } from "../db";

export interface Mail { subject: string; html: string; text: string }
/** Outbox: the row is written in the same transaction as the event it is about, so nothing is lost or sent twice. */
export async function queueEmail(q: Sql, m: Mail & { key: string; to: string; template: string }) {
  await q("insert into email_outbox (dedupe_key, recipient, template, subject, html, text) values ($1,$2,$3,$4,$5,$6) on conflict (dedupe_key) do nothing", [m.key, m.to, m.template, m.subject, m.html, m.text]);
}

export async function flushOutbox(limit = 10) {
  let cfg: ReturnType<typeof env.email>;
  try { cfg = env.email(); } catch { return; } // stays queued until email is configured
  const rows = await query(`update email_outbox set attempts = attempts + 1 where id in (select id from email_outbox where status = 'queued' and attempts < 6 order by created_at limit $1::int for update skip locked) returning *`, [limit]);
  for (const r of rows) {
    try {
      if (cfg.mode === "live") {
        const res = await fetch("https://api.resend.com/emails", {
          method: "POST", headers: { authorization: `Bearer ${cfg.apiKey}`, "content-type": "application/json", "idempotency-key": r.id },
          body: JSON.stringify({ from: cfg.from, to: [r.recipient], subject: r.subject, html: r.html, text: r.text, reply_to: cfg.replyTo }),
        });
        if (!res.ok) throw new Error(`Resend answered ${res.status}`);
      }
      await query("update email_outbox set status = 'sent', sent_at = now(), error = null where id = $1", [r.id]);
    } catch (e) {
      await query("update email_outbox set status = case when attempts >= 6 then 'failed' else 'queued' end, error = $2 where id = $1", [r.id, String((e as Error).message).slice(0, 300)]);
    }
  }
}
