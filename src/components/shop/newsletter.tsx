"use client";
import { useActionState } from "react";
import { subscribe } from "@/app/actions";
import { Submit } from "@/components/ui/submit";
import { Turnstile } from "@/components/ui/turnstile";
export function NewsletterForm({ turnstileKey }: { turnstileKey: string | null }) {
  const [s, act] = useActionState(subscribe, null);
  if (s?.ok) return <p role="status" className="mt-6 rounded-lg border-[2.5px] border-ink bg-cream px-4 py-3 font-semibold">You are on the list. Every email has an unsubscribe link.</p>;
  return (
    <form action={act} className="mt-4 max-w-md sm:mt-6">
      <label htmlFor="nl-email" className="mb-1.5 block font-bold">Email address</label>
      <div className="flex gap-2.5"><input id="nl-email" name="email" type="email" required autoComplete="email" className="field min-w-0 flex-1" aria-describedby="nl-note" /><Submit className="btn btn-primary shrink-0 max-sm:px-4">Join the list</Submit></div>
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-px w-px" />
      <p id="nl-note" className="mt-2 text-sm text-white">By joining you agree to get occasional emails about new printables. Unsubscribe whenever you like.</p>
      {s && !s.ok && <p role="alert" className="mt-2 rounded-lg border-2 border-brick bg-white px-3 py-2 text-sm font-semibold text-brick">{s.error}</p>}
      <Turnstile siteKey={turnstileKey} />
    </form>
  );
}
