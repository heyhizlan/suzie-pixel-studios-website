"use client";
import { useActionState } from "react";
import { unsubscribe } from "@/app/actions";
import { Submit } from "@/components/ui/submit";
export function UnsubscribeForm({ token }: { token: string }) {
  const [s, act] = useActionState(unsubscribe, null);
  if (s?.ok) return <p role="status" className="mt-5 text-lg">Done. You will not get any more news emails. Order emails still arrive when you buy something.</p>;
  return <form action={act} className="mt-5"><p className="text-lg">Stop the emails about new printables?</p><input type="hidden" name="token" value={token} />{s?.error && <p role="alert" className="mt-3 font-semibold text-brick">{s.error}</p>}<Submit className="btn btn-primary mt-5">Unsubscribe</Submit></form>;
}
