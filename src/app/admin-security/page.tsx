import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { MfaForm } from "@/components/admin/mfa-form";
import { Logo } from "@/components/ui/logo";
import { auth, getUser } from "@/server/auth";
export const metadata: Metadata = { title: "Two-step sign-in", robots: { index: false, follow: false } };
export default async function AdminSecurity() {
  const u = await getUser();
  if (!u?.roles.length) notFound();
  const a = await auth();
  if (!a.mfa || u.aal === "aal2") redirect("/admin");
  const s = await a.mfa.status();
  return <main id="main" className="wrap max-w-xl py-14"><Logo className="h-10 w-auto" /><h1 className="t-h2 mt-10">Two-step sign-in</h1><p className="mt-3">{s.enrolled ? "Open your authenticator app and type the code for this shop." : "The admin holds customer details and refunds, so it asks for a second step."}</p><MfaForm enrolled={s.enrolled} /><form action={signOut} className="mt-10"><button className="link">Sign out</button></form></main>;
}
