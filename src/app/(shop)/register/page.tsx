import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/shop/auth-form";
import { Sticker } from "@/components/ui/sticker";
import { safePath } from "@/lib/util";
import { getUser } from "@/server/auth";
import { env } from "@/server/env";
export const metadata: Metadata = { title: "Create your account", robots: { index: false } };
const ERRORS: Record<string, string> = { link: "That sign-in link has expired or was already used. Ask for a new code.", google: "Google sign-in is not available right now. Use your email instead." };
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const s = await searchParams, next = safePath(s.next, "/account");
  if (await getUser()) redirect(next);
  const live = env.auth().mode === "live";
  return (
    <div className="under-nav grid-paper wave-b"><div className="wrap flex justify-center pb-16 pt-12 sm:pb-24 sm:pt-16"><div className="relative w-full max-w-md panel bg-cream p-6 shadow-medium sm:shadow-large sm:p-9">
      <Sticker name="envelope" size={92} tilt={10} eager className="absolute -right-1 -top-9 w-20 sm:-right-9 sm:w-24" />
      <h1 className="pr-14 text-[2.25rem]">Create your account</h1><p className="mt-2 text-muted">{next === "/checkout" ? "Sign in to check out. Your bag comes with you." : "One place for everything you print. Buy once, download whenever you need it."}</p>
      {s.error && ERRORS[s.error] && <p role="alert" className="mt-4 font-semibold text-brick">{ERRORS[s.error]}</p>}
      <AuthForm mode="new" next={next} google={live && env.googleSignIn()} siteKey={env.turnstile()?.siteKey ?? null} demo={!live} />
    </div></div></div>
  );
}
