import type { Metadata } from "next";
import { DeleteForm, ProfileForm } from "@/components/shop/settings-forms";
import { signOut } from "@/app/actions";
import { requireUser } from "@/server/auth";
import { one } from "@/server/db";
export const metadata: Metadata = { title: "Account settings" };
export default async function Settings() {
  const u = await requireUser("/account/settings"), c = await one("select status from marketing_consents where lower(email) = lower($1)", [u.email]);
  return <><h1 className="t-h1">Settings</h1><section className="mt-7 max-w-lg"><ProfileForm firstName={u.firstName} email={u.email} marketing={c?.status === "subscribed"} /></section>
    <section className="mt-12 max-w-lg border-t border-line pt-7"><h2 className="t-h3">Signed in somewhere else?</h2><p className="mt-2 text-muted">This signs you out on every device, including this one.</p><form action={signOut} className="mt-4"><input type="hidden" name="everywhere" value="yes" /><button className="btn btn-outline">Sign out everywhere</button></form></section>
    <section className="mt-12 max-w-lg border-t border-line pt-7"><h2 className="t-h3">Delete your account</h2><DeleteForm requested={!!u.deletionRequestedAt} /></section></>;
}
