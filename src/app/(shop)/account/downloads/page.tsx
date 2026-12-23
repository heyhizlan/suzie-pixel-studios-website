import type { Metadata } from "next";
import { Library } from "@/components/shop/library";
import { getLibrary } from "@/server/account";
import { requireUser } from "@/server/auth";
export const metadata: Metadata = { title: "My downloads" };
const PROBLEM: Record<string, string> = { "not-yours": "That file is not part of your library. If you think it should be, contact us with your order number.", "too-many": "That is a lot of downloads in a short time. Wait an hour and try again, your files are not going anywhere.", missing: "We could not find that file just now. We have been told about it and will put it back. Contact us if you need it today.", "try-again": "The file storage did not answer. Try the download again in a minute." };
export default async function Downloads({ searchParams }: { searchParams: Promise<{ problem?: string; added?: string }> }) {
  const u = await requireUser("/account/downloads"), s = await searchParams;
  return <><h1 className="t-h1">My downloads</h1><p className="mt-3 max-w-xl text-muted">Everything you own, as often as you need it. Downloading on a computer gives you the best print options.</p>{s.problem && PROBLEM[s.problem] && <p role="alert" className="mt-5 rounded-lg bg-[#ffe9e5] px-4 py-3 font-semibold text-ink">{PROBLEM[s.problem]}</p>}{s.added && <p role="status" className="mt-5 rounded-lg bg-mint px-4 py-3 font-semibold text-ink">It is yours. Find it at the top of the list.</p>}<Library items={await getLibrary(u.id)} /></>;
}
