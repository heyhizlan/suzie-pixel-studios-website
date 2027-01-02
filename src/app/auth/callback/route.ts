import { cookies } from "next/headers";
import { env, siteUrl } from "@/server/env";
import { finishSignIn } from "@/server/signup";
import { safePath } from "@/lib/util";
/** Return point for Google sign-in and email links. */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams, code = p.get("code");
  if (env.auth().mode === "live" && code) {
    const { supabaseServer } = await import("@/server/auth/supabase");
    const { error } = await (await supabaseServer()).auth.exchangeCodeForSession(code);
    if (!error && (await finishSignIn({}))) {
      const jar = await cookies();
      const next = safePath(p.get("next") ?? jar.get("sps_email_next")?.value, "/account");
      jar.delete("sps_email_next");
      return Response.redirect(siteUrl() + next, 303);
    }
  }
  return Response.redirect(`${siteUrl()}/login?error=link`, 303);
}
