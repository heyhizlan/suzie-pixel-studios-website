import type { Metadata } from "next";
import { AccountNav } from "@/components/shop/account-nav";
import { signOut } from "@/app/actions";
import { requireUser } from "@/server/auth";
export const metadata: Metadata = { robots: { index: false, follow: false } };
export default async function AccountLayout({ children }: { children: React.ReactNode }) {
  await requireUser("/account");
  return (
    <div className="wrap grid gap-x-14 pt-6 lg:grid-cols-[13rem_1fr] lg:pt-12">
      <div className="min-w-0"><AccountNav /><form action={signOut} className="mt-3 hidden border-t border-line pt-3 lg:block"><button className="min-h-11 font-semibold text-muted hover:text-brick">Sign out</button></form></div>
      <div className="min-w-0 pt-7 lg:pt-0">{children}</div>
    </div>
  );
}
