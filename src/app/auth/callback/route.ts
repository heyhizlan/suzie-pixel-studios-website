import { cookies } from "next/headers";
import { auth } from "@/server/auth";
import type { LinkProblem } from "@/server/auth/types";
import { siteUrl } from "@/server/env";
import { finishSignIn } from "@/server/signup";
import { safePath } from "@/lib/util";
/** Return point for Google sign-in and email links. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, code = p.get("code"), jar = await cookies();
  const next = safePath(p.get("next") ?? jar.get("sps_email_next")?.value, "/account");
  // The sign-in page sends anyone who is already signed in straight on to `next`, so an old link never traps them.
  const back = (why: LinkProblem) => {
    console.warn("Sign-in link not completed:", why); // the reason only, never the address or the code
    return Response.redirect(`${siteUrl()}/login?error=${why}${next === "/account" ? "" : `&next=${encodeURIComponent(next)}`}`, 303);
  };
  if (!code) return back(p.get("error_code") === "otp_expired" ? "expired" : "link");
  const r = await (await auth()).exchangeCode(code);
  if (!r.ok) return back(r.reason);
  // The session is saved by now. A hiccup in the housekeeping must not turn a good sign-in into an error.
  try { if (!(await finishSignIn({}))) return back("link"); }
  catch (e) { console.error("After sign-in:", (e as Error).name); }
  jar.delete("sps_email_next");
  return Response.redirect(siteUrl() + next, 303);
}
