"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/server/auth";
import { billing, isPlan, membership, startCheckout } from "@/server/plus";

export async function join(data: FormData) {
  const plan = data.get("plan");
  if (!isPlan(plan)) redirect("/suzie-plus");
  const user = await requireUser("/suzie-plus?plan=" + plan);
  redirect(await startCheckout(user, plan));
}

export async function cancel() {
  const user = await requireUser("/suzie-plus");
  const client = await billing();
  const member = await membership(user.id);
  if (client && member?.subscription) {
    await client.stripe.subscriptions.update(member.subscription, { cancel_at_period_end: true });
  } else if (client && member?.sessionId) {
    await client.stripe.checkout.sessions.expire(member.sessionId);
  }
  redirect("/suzie-plus");
}
