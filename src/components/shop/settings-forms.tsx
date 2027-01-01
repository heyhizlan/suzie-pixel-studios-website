"use client";
import { useActionState } from "react";
import { requestDeletion, saveProfile } from "@/app/actions";
import { Submit } from "@/components/ui/submit";
export function ProfileForm({ firstName, email, marketing }: { firstName: string; email: string; marketing: boolean }) {
  const [s, act] = useActionState(saveProfile, null);
  return <form action={act} className="grid gap-5"><div><label className="label" htmlFor="fn">First name</label><input id="fn" name="firstName" defaultValue={firstName} className="field" maxLength={80} autoComplete="given-name" /></div><div><p className="label">Email address</p><p>{email}</p><p className="mt-1 text-sm text-muted">Your downloads are tied to this address. Contact us if you need to change it.</p></div><label className="flex cursor-pointer gap-3"><input type="checkbox" name="marketing" className="check mt-0.5" defaultChecked={marketing} /><span>I agree to get occasional emails about new printables.</span></label><div className="flex items-center gap-4"><Submit pending="Saving…">Save changes</Submit>{s?.ok && <span role="status" className="font-semibold text-leaf">{s.note}</span>}</div></form>;
}
export function DeleteForm({ requested }: { requested: boolean }) {
  const [s, act] = useActionState(requestDeletion, null);
  return <form action={act} className="mt-2">{s?.note && <p role="status" className="mb-3 rounded-lg bg-peach px-4 py-3 font-semibold text-ink">{s.note}</p>}<p className="text-muted">{requested ? "Your deletion request is waiting. You can still cancel it." : "Your downloads stop working once the account is gone, so save what you need first. We keep the order records that the law asks for."}</p><input type="hidden" name="undo" value={requested ? "yes" : "no"} /><Submit className={`btn mt-4 ${requested ? "btn-outline" : "btn-danger"}`}>{requested ? "Cancel the request" : "Request deletion"}</Submit></form>;
}
