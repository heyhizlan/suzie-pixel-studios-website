import Link from "next/link";
import { getUser } from "@/server/auth";
import { billing, foundingOpen, isPlan, membership, plans, type Plan } from "@/server/plus";
import { Sticker } from "@/components/ui/sticker";
import { Icon } from "@/components/ui/icons";
import { Submit } from "@/components/ui/submit";
import { cancel, join } from "./actions";

export const metadata = { title: "Suzie+ membership" };
const price = (plan: Plan) => "$" + (plans[plan].cents / 100).toFixed(plan === "monthly" ? 2 : 0);

export default async function Plus({ searchParams }: { searchParams: Promise<{plan?: string}> }) {
  const { plan } = await searchParams;
  const selected = isPlan(plan) && (plan !== "lifetime" || foundingOpen) ? plan : null;
  const user = await getUser();
  const member = user && await membership(user.id);
  const enabled = !!(await billing());
  return <>
    <section className="under-nav grid-paper wave-b text-center">
      <div className="wrap pb-14 pt-10">
        <h1 className="t-hero">Suzie+</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg">Printables for your home or classroom, all in one membership.</p>
      </div>
    </section>
    <div className="wrap pt-10">
      {member ? <section className="panel mx-auto max-w-lg bg-lavender p-7">
        <h2 className="t-h2">{plans[member.plan].name}</h2>
        <p className="my-4">{member.active ? "Your collection is ready in My downloads." : member.resume ? "Finish checkout to start your membership." : "Your payment needs confirmation."}</p>
        {member.active && <Link className="btn btn-primary" href="/account/downloads">My downloads <Icon name="download" /></Link>}
        {member.resume && <a className="btn btn-primary" href={member.resume}>Resume checkout</a>}
        {member.ending && member.end ? <p className="mt-4">Access ends on {new Date(member.end * 1000).toLocaleDateString("en-US")}.</p>
          : (member.subscription || member.resume) && <form action={cancel} className="mt-5"><Submit className="link">{member.resume ? "Cancel checkout" : "Cancel at the end of this billing period"}</Submit></form>}
      </section> : selected ? <section className="panel mx-auto max-w-lg bg-white p-7">
        <h2 className="t-h2">Suzie+ {plans[selected].name}</h2>
        <p className="mt-4 text-xl font-bold">{price(selected)} USD {selected === "lifetime" ? "once" : "per " + plans[selected].interval}</p>
        <p className="my-4">{plans[selected].description}</p>
        {selected !== "lifetime" && <p className="mb-5">Renews automatically until canceled. Access includes new releases and continues through the paid period.</p>}
        {enabled ? <form action={join}><input type="hidden" name="plan" value={selected} /><Submit className="btn btn-primary">{user ? "Continue to checkout" : "Sign in to continue"}</Submit></form>
          : <p className="rounded-xl bg-lavender p-4">Membership checkout is closed in this preview. You can still explore the collection.</p>}
        <Link className="link mt-5 inline-block" href="/suzie-plus">Compare plans</Link>
      </section> : <div className={foundingOpen ? "grid gap-6 md:grid-cols-3" : "mx-auto grid max-w-3xl gap-6 md:grid-cols-2"}>
        {(["monthly","yearly","lifetime"] as const).map(key => {
          if (key === "lifetime" && !foundingOpen) return null;
          const item = plans[key];
          return <section key={key} className={`panel relative flex flex-col items-start p-6 shadow-medium lg:p-8 ${key === "yearly" ? "bg-lavender" : "bg-white"}`}>
            {key === "yearly" && <span className="absolute -top-4 right-5 rotate-3 rounded-full border-2 border-ink bg-butter px-4 py-1 text-sm font-bold">Save 59%</span>}
            <Sticker name={key === "monthly" ? "calendar" : key === "yearly" ? "planner" : "gift"} size={76} tilt={-6} eager />
            <h2 className="t-h3 mt-5">{item.name}</h2>
            <p className="mt-4"><span className="font-display text-4xl">{price(key)}</span> {item.interval ? "/ " + item.interval : "once"}</p>
            <p className="mb-6 mt-3 text-muted">{item.description}</p>
            <Link href={"/suzie-plus?plan=" + key} className={`btn mt-auto w-full ${key === "yearly" ? "btn-primary" : "btn-outline"}`}>Choose {key} <Icon name="arrow" size={18} /></Link>
          </section>;
        })}
      </div>}
      <div className="mx-auto mt-10 max-w-2xl text-center">
        <p>All prices in USD. Monthly and yearly members get new releases while subscribed. Founding lifetime members keep only the printables available when they join.</p>
        <p className="mt-3">Prefer individual downloads? <Link className="link" href="/shop">Shop printables</Link></p>
      </div>
    </div>
  </>;
}
