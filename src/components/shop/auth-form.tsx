"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { googleSignIn, requestCode, verifyCode } from "@/app/actions";
import { Submit } from "@/components/ui/submit";
import { Turnstile } from "@/components/ui/turnstile";
export function AuthForm({ mode, next, google, siteKey, demo }: { mode: "in" | "new"; next: string; google: boolean; siteKey: string | null; demo: boolean }) {
  const [a, ask] = useActionState(requestCode, null), [b, check] = useActionState(verifyCode, null), [again, setAgain] = useState<object | null>(null);
  const [f, setF] = useState({ email: "", firstName: "", marketing: false });
  const set = (k: keyof typeof f, v: string | boolean) => setF((x) => ({ ...x, [k]: v })), q = next === "/account" ? "" : `?next=${encodeURIComponent(next)}`;
  if (a?.step === "code" && a !== again) return (
    <form action={check} className="mt-7 grid gap-5">
      <p>Check <strong>{a.email}</strong>. If the email has a code, enter it below. If it has a link, open it in this same browser, because it will not work in another one.{demo && <> This is the local demo, so look in the <a href="/dev/mailbox" target="_blank" className="link">demo mailbox</a>.</>}</p>
      <input type="hidden" name="email" value={a.email} /><input type="hidden" name="next" value={next} /><input type="hidden" name="firstName" value={f.firstName} />{f.marketing && <input type="hidden" name="marketing" value="on" />}
      <div><label className="label" htmlFor="code">Six-digit code</label><input id="code" name="code" className="field h-15 font-display text-3xl font-extrabold tracking-[.3em]" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,8}" maxLength={8} required autoFocus aria-describedby={b?.error ? "code-error" : undefined} /></div>
      {b?.error && <p id="code-error" role="alert" className="font-semibold text-brick">{b.error}</p>}
      <Submit pending="Checking…">Continue</Submit>
      <button type="button" className="link min-h-11 justify-self-start" onClick={() => setAgain(a)}>Use another email or send again</button>
    </form>
  );
  return (
    <div className="mt-7">
      {google && <><form action={googleSignIn}><input type="hidden" name="next" value={next} /><Submit className="btn btn-outline w-full">Continue with Google</Submit></form><p className="my-5 text-center text-sm text-muted">or use your email</p></>}
      <form action={ask} className="grid gap-5">
        <input type="hidden" name="next" value={next} />
        {mode === "new" && <div><label className="label" htmlFor="firstName">First name</label><input id="firstName" name="firstName" autoComplete="given-name" className="field" required maxLength={80} value={f.firstName} onChange={(e) => set("firstName", e.target.value)} /></div>}
        <div><label className="label" htmlFor="email">Email address</label><input id="email" name="email" type="email" autoComplete="email" className="field" required value={f.email} onChange={(e) => set("email", e.target.value)} /></div>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px" />
        {mode === "new" && <><label className="flex cursor-pointer gap-3"><input type="checkbox" className="check mt-0.5" required /><span>I accept the <Link href="/terms" className="link" target="_blank">terms</Link> and <Link href="/privacy" className="link" target="_blank">privacy policy</Link>.</span></label><label className="flex cursor-pointer gap-3"><input type="checkbox" className="check mt-0.5" checked={f.marketing} onChange={(e) => set("marketing", e.target.checked)} /><span>I agree to get occasional emails about new printables. (Optional)</span></label></>}
        {a?.error && <p role="alert" className="font-semibold text-brick">{a.error}</p>}
        <Turnstile siteKey={siteKey} />
        <Submit pending="Sending email…">{demo ? "Email me a code" : "Email me a sign-in link or code"}</Submit>
        {mode === "in" && <p className="text-sm text-muted">No password to remember. If this is your first time, we will make an account for you, and by continuing you accept the <Link href="/terms" className="link">terms</Link> and <Link href="/privacy" className="link">privacy policy</Link>.</p>}
      </form>
      <p className="mt-6 border-t border-line pt-5">{mode === "in" ? <>New here? <Link href={`/register${q}`} className="link">Create an account</Link></> : <>Have an account? <Link href={`/login${q}`} className="link">Sign in</Link></>}</p>
      {mode === "in" && <p className="mt-2 text-sm text-muted">Lost access to your email? <Link href="/contact" className="link">Contact us</Link> with an order number.</p>}
    </div>
  );
}
