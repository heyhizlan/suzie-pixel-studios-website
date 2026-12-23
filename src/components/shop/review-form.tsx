"use client";
import { useActionState, useState } from "react";
import { addReview } from "@/app/actions";
import { Icon } from "@/components/ui/icons";
import { Submit } from "@/components/ui/submit";
import { useShop } from "./shop-provider";
/** Only offered to people who own the printable. */
export function ReviewForm({ productId }: { productId: string }) {
  const { owned, user } = useShop(), [s, act] = useActionState(addReview, null), [n, setN] = useState(0);
  if (!owned[productId]) return null;
  if (s?.ok) return <p role="status" className="mt-6 rounded-lg bg-mint px-4 py-3 font-semibold text-ink">{s.note}</p>;
  return (
    <details className="mt-6 max-w-xl"><summary className="btn btn-outline list-none [&::-webkit-details-marker]:hidden">Write a review</summary>
      <form action={act} className="mt-5 grid gap-4"><input type="hidden" name="productId" value={productId} />
        <fieldset><legend className="label">Rating</legend><div className="flex">{[1, 2, 3, 4, 5].map((i) => <label key={i} className="cursor-pointer p-1 text-coral has-focus-visible:rounded has-focus-visible:outline-3 has-focus-visible:outline-cobalt"><input type="radio" name="rating" value={i} required className="sr-only" onChange={() => setN(i)} /><span className="sr-only">{i} {i === 1 ? "star" : "stars"}</span><Icon name="star" size={30} filled={i <= n} /></label>)}</div></fieldset>
        <div><label className="label" htmlFor="rv-name">Display name</label><input id="rv-name" name="name" required maxLength={60} defaultValue={user?.firstName} className="field" /></div>
        <div><label className="label" htmlFor="rv-body">What was it like to use? (optional)</label><textarea id="rv-body" name="body" maxLength={2000} className="field" /></div>
        {s?.error && <p role="alert" className="font-semibold text-brick">{s.error}</p>}<Submit className="btn btn-primary justify-self-start">Send review</Submit>
      </form>
    </details>
  );
}
