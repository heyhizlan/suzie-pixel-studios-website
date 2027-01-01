import { formatMoney } from "@/lib/money";
import { siteUrl } from "../env";
import type { Mail } from "./index";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const FONT = "'Outfit',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";
const HEAD = "'Paytone One','Outfit',-apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

/** Table layout with inline styles, so it survives Outlook. Stickers are hosted PNGs; the mail reads fine without images. */
function layout(o: { preview: string; heading: string; body: string; cta?: [string, string]; sticker?: string }) {
  const u = siteUrl();
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta name="color-scheme" content="light"><title>${esc(o.heading)}</title></head>
<body style="margin:0;background:#FFCFB1;font-family:${FONT};color:#2E291F"><div style="display:none;max-height:0;overflow:hidden">${esc(o.preview)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#FFCFB1"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#FFFBF3;border:3px solid #211D16;border-radius:24px"><tr><td style="padding:28px 32px 0"><a href="${u}" style="text-decoration:none;font-family:${HEAD};font-weight:800;font-size:26px;color:#211D16">suzie <span style="font-size:14px;color:#211D16">pixel studio</span></a></td></tr>
<tr><td style="padding:24px 32px 8px">${o.sticker ? `<img src="${u}/stickers/png/${o.sticker}.png" width="88" height="88" alt="" style="display:block;margin-bottom:12px">` : ""}<h1 style="margin:0 0 12px;font-family:${HEAD};font-weight:800;font-size:28px;line-height:1.15;color:#211D16">${esc(o.heading)}</h1>${o.body}</td></tr>
${o.cta ? `<tr><td style="padding:8px 32px 28px"><a href="${esc(o.cta[1])}" style="display:inline-block;background:#FFE7A0;color:#211D16;border:3px solid #211D16;border-bottom-width:7px;text-decoration:none;font-weight:700;font-size:16px;padding:12px 26px;border-radius:999px">${esc(o.cta[0])}</a></td></tr>` : ""}
<tr><td style="padding:20px 32px 28px;border-top:1px solid #E8DFCD;font-size:13px;line-height:1.6;color:#665D4E">Everything we sell is a digital download. No physical item will be shipped.<br><a href="${u}/faq" style="color:#211D16">Printing help</a> &nbsp; <a href="${u}/contact" style="color:#211D16">Contact us</a></td></tr></table></td></tr></table></body></html>`;
}
const p = (s: string) => `<p style="margin:0 0 14px;font-size:16px;line-height:1.6">${s}</p>`;
export interface OrderMail { number: string; firstName: string; currency: string; items: { name: string; license: string; total: number }[]; discount: number; tax: number; total: number; refunded: number }
const hi = (n: string) => (n ? `Hi ${n}, ` : "");

export function orderConfirmation(o: OrderMail): Mail {
  const m = (n: number) => formatMoney(n, o.currency), url = `${siteUrl()}/account/downloads`;
  const row = (a: string, b: string, bold = false) => `<tr><td style="padding:9px 0;border-bottom:1px solid #E8DFCD;font-size:15px;${bold ? "font-weight:700" : ""}">${a}</td><td align="right" style="padding:9px 0;border-bottom:1px solid #E8DFCD;font-size:15px;white-space:nowrap;${bold ? "font-weight:700" : ""}">${b}</td></tr>`;
  const body = p(`${esc(hi(o.firstName))}thank you for your order ${esc(o.number)}. Sign in with this email address and everything is in your library, ready to print today or next year.`) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:6px 0 18px">${o.items.map((i) => row(`${esc(i.name)}<br><span style="color:#665D4E;font-size:13px">${esc(i.license)} license</span>`, m(i.total))).join("")}${o.tax ? row("Tax", m(o.tax)) : ""}${row("Total", m(o.total), true)}</table>`;
  return {
    subject: `Your printables are ready (${o.number})`, html: layout({ preview: "Your files are waiting in My downloads.", heading: "Your printables are ready", body, cta: ["Open My downloads", url], sticker: "printer" }),
    text: `${hi(o.firstName)}thank you for your order ${o.number}.\n\n${o.items.map((i) => `${i.name}: ${m(i.total)}`).join("\n")}\nTotal: ${m(o.total)}\n\nSign in to download your files: ${url}\n\nNo physical item will be shipped.`,
  };
}
export function refundConfirmation(o: OrderMail): Mail {
  const amt = formatMoney(o.refunded, o.currency);
  return {
    subject: `Refund for ${o.number}`, html: layout({ preview: `${amt} is on its way back to you.`, heading: "Your refund is on its way", body: p(`${esc(hi(o.firstName))}we have refunded ${amt} for order ${esc(o.number)}. Banks usually take 5 to 10 days to show it.`) + p("Access to the refunded downloads has ended. Anything else in your library is untouched."), cta: ["View your orders", `${siteUrl()}/account/orders`], sticker: "envelope" }),
    text: `We have refunded ${amt} for order ${o.number}. Banks usually take 5 to 10 days to show it. Access to the refunded downloads has ended.`,
  };
}
export function welcome(firstName: string): Mail {
  return {
    subject: "Welcome to Suzie Pixel Studio", html: layout({ preview: "Your account is ready.", heading: "Your account is ready", body: p(`${esc(hi(firstName))}welcome in. Anything you buy or claim is kept in My downloads, so you can print it again whenever you need it.`) + p("There is a small shelf of free printables if you want to try one first."), cta: ["Browse free printables", `${siteUrl()}/free-printables`], sticker: "sun" }),
    text: `${hi(firstName)}welcome. Your downloads live at ${siteUrl()}/account/downloads and the free printables are at ${siteUrl()}/free-printables`,
  };
}
export function accountNotice(heading: string, message: string): Mail {
  return { subject: heading, html: layout({ preview: message, heading, body: p(esc(message)), cta: ["Account settings", `${siteUrl()}/account/settings`] }), text: `${message}\n\n${siteUrl()}/account/settings` };
}
export function contactMessage(o: { name: string; email: string; order: string; message: string }): Mail {
  return { subject: `Shop message from ${o.name}`, html: layout({ preview: o.message.slice(0, 90), heading: `Message from ${o.name}`, body: p(`Reply to: ${esc(o.email)}${o.order ? `<br>Order: ${esc(o.order)}` : ""}`) + p(esc(o.message).replace(/\n/g, "<br>")) }), text: `${o.name} <${o.email}> ${o.order}\n\n${o.message}` };
}
/** Exported to supabase/templates by scripts/build-email-templates.ts */
export const verificationCode = () => layout({ preview: "Your sign-in code", heading: "Your sign-in code", body: p("Type this code on the sign-in page. It works once and expires in 10 minutes.") + `<p style="margin:6px 0 20px;font-family:${HEAD};font-size:40px;font-weight:800;letter-spacing:8px;color:#211D16">{{ .Token }}</p>` + p("If you did not ask for it, you can ignore this email."), sticker: "envelope" });
