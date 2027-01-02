import Link from "next/link";
import { getUser } from "@/server/auth";
import { billing, foundingOpen, libraryPreview, isPlan, membership, plans, type Plan } from "@/server/plus";
import { Picture } from "@/components/shop/product-image";
import { productPath } from "@/lib/util";
import { Sticker } from "@/components/ui/sticker";
import { Icon } from "@/components/ui/icons";
import { Submit } from "@/components/ui/submit";
import { cancel, join } from "./actions";

export const metadata = { title: "Suzie+ membership" };
const price = (plan: Plan) => "$" + (plans[plan].cents / 100);

const benefits = {
  yearly: {
    fit: "For the whole school year",
    example: "Go from first-day activities to end-of-year keepsakes with one plan for every term.",
    features: ["12 months of library access", "Cancel anytime before renewal", "$10 a month, billed as $120 annually"],
  },
  lifetime: {
    fit: "For favourites you’ll reuse",
    example: "Build a collection of activities and templates you can return to with each new class.",
    features: ["Keep the collection available at signup", "Download it again any time", "One payment, nothing to renew"],
  },
};

async function LibraryIntro() {
  const { total, samples } = await libraryPreview();
  return <section className="under-nav grid-paper wave-b">
    <div className="wrap grid items-center gap-5 pb-10 pt-6 md:grid-cols-[1.1fr_1fr] lg:gap-12 lg:pb-12 lg:pt-8">
      <div>
        <h1 className="font-display text-[clamp(2rem,3.4vw,3.6rem)] leading-[1.06]">
          <span className="mb-2 block text-xl tracking-normal text-butter">Suzie+ membership</span>
          {total.toLocaleString("en-US")} printables, ready when you need them.
        </h1>
        <p className="mt-3 max-w-[52ch] text-base leading-snug lg:text-lg">Pick a worksheet for tomorrow’s class, a planner for the week or a sign for the next celebration. Download from your account and print at home or school.</p>
      </div>
      <ul aria-label="Explore included printables" className="grid grid-cols-3 items-center gap-2 sm:gap-4">
        {samples.map((item, i) => <li key={item.id} style={{ rotate: ["-5deg", "3deg", "-3deg"][i] }}>
          <Link href={productPath(item)} className="block rounded-xl bg-white p-1.5 text-center shadow-lg transition-transform hover:-translate-y-1.5 focus-visible:-translate-y-1.5 sm:p-2">
            <Picture image={item.images[0]} priority sizes="(min-width: 768px) 15vw, 30vw" alt="" className="aspect-[5/4] w-full rounded-lg object-contain" />
            <span className="mt-1.5 line-clamp-2 min-h-[2.5em] text-xs font-bold leading-tight text-ink lg:text-sm">{item.name}</span>
          </Link>
        </li>)}
      </ul>
    </div>
  </section>;
}

/** Folded on a phone, plain text everywhere else. */
const Answer = ({ q, children }: { q: string; children: React.ReactNode }) => <details className="phone-fold max-sm:border-b max-sm:border-line"><summary className="flex list-none items-center justify-between gap-4 max-sm:min-h-13 [&::-webkit-details-marker]:hidden"><h3 className="text-lg">{q}</h3><Icon name="chevron" size={19} className="shrink-0 sm:hidden" /></summary><div className="max-sm:pb-4">{children}</div></details>;

function ComparePlans() {
  return <>
    <div className={foundingOpen ? "mx-auto grid max-w-4xl gap-5 md:grid-cols-2" : "mx-auto max-w-md"}>
      {(["yearly","lifetime"] as const).map(key => {
        if (key === "lifetime" && !foundingOpen) return null;
        const item = plans[key];
        const benefit = benefits[key];
        return <section key={key} className={`panel flex flex-col p-5 shadow-medium xl:p-6 ${key === "yearly" ? "bg-lavender" : "bg-white"}`}>
          <div className="flex items-center gap-3">
            <Sticker name={key === "yearly" ? "planner" : "gift"} size={54} tilt={-6} eager className="shrink-0" />
            <div>
              <h2 className="font-display text-[clamp(1.25rem,1.7vw,1.75rem)]">{item.name}</h2>
              <p className="mt-1 text-sm font-bold text-rust">{benefit.fit}</p>
            </div>
          </div>
          <p className="my-3"><span className="font-display text-4xl">{price(key)}</span> {item.interval ? "/ " + item.interval : "once"}</p>
          <p className="mb-3 rounded-xl bg-butter-soft px-3 py-2 text-[.9375rem] font-bold leading-snug">{key === "yearly" ? "Includes every new printable while you’re a member." : "Covers printables available the day you join. New releases are not included."}</p>
          <p className="mb-4 text-base leading-snug">{benefit.example}</p>
          <ul className="mb-5 mt-auto grid gap-2 border-t border-ink/15 pt-4 text-[.9375rem] leading-snug">
            {benefit.features.map(feature => <li key={feature} className="flex items-start gap-2">
              <Icon name="check" className="shrink-0 text-rust" size={19} weight={2.7} />{feature}
            </li>)}
          </ul>
          <Link href={"/suzie-plus?plan=" + key} className={`btn w-full ${key === "yearly" ? "btn-primary" : "btn-outline"}`}>Choose {key} <Icon name="arrow" size={18} /></Link>
        </section>;
      })}
    </div>
    {foundingOpen && <aside className="mt-7 flex items-start gap-4 rounded-2xl bg-butter-soft p-5">
      <Sticker name="pencil" size={54} tilt={8} className="hidden shrink-0 sm:block" />
      <div>
        <h2 className="text-xl">Yearly or lifetime?</h2>
        <p className="mt-1 text-base">Go yearly if you want new printables as they come out. Go lifetime if today’s collection has what you need: it costs the same as two years of yearly, and you keep those printables for good.</p>
      </div>
    </aside>}
    <div className="mt-6 grid text-base max-sm:border-t max-sm:border-line sm:gap-6 md:grid-cols-3">
      <Answer q="What can I download?"><p className="mt-2">Individual printables for your own home or classroom. School-wide licences and bundle purchases are separate.</p></Answer>
      <Answer q="What happens if I cancel?"><p className="mt-2">The yearly plan renews automatically. Cancel anytime and keep access until the paid year ends. Lifetime is one payment, so there’s nothing to cancel. Separate purchases stay in My downloads.</p></Answer>
      <Answer q="Only need one printable?"><p className="mt-2">Buy just the file you need and keep it in your account without a subscription. <Link className="link" href="/shop">Shop individual printables</Link></p></Answer>
    </div>
    <p className="mt-4 text-sm text-muted">All prices in USD.</p>
  </>;
}

export default async function Plus({ searchParams }: { searchParams: Promise<{plan?: string}> }) {
  const { plan } = await searchParams;
  const selected = isPlan(plan) && (plan !== "lifetime" || foundingOpen) ? plan : null;
  const user = await getUser();
  const member = user && await membership(user.id);
  const enabled = !!(await billing());
  return <>
    {member || selected ? <section className="under-nav grid-paper wave-b text-center">
      <div className="wrap pb-14 pt-10">
        <h1 className="t-hero">Suzie+</h1>
        <p className="mx-auto mt-4 max-w-xl text-lg">Printables for your home or classroom, all in one membership.</p>
      </div>
    </section> : <LibraryIntro />}
    <div className="wrap pt-8">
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
      </section> : <ComparePlans />}
    </div>
  </>;
}
