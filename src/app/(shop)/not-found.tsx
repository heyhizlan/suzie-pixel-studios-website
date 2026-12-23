import Link from "next/link";
import { CategoryStickers } from "@/components/shop/home";
import { Sticker } from "@/components/ui/sticker";
import { getCategories } from "@/server/catalog";
export default async function NotFound() {
  const cats = (await getCategories()).filter((c) => !c.parentId && c.count).slice(0, 6);
  return <><div className="grid-paper"><div className="wrap flex flex-col items-start gap-6 py-14 sm:flex-row sm:items-center lg:py-20"><Sticker name="printer" size={170} tilt={-8} eager /><div><h1 className="t-h1">Paper jam. This page is not here.</h1><p className="mt-3 max-w-lg text-lg">The link may be old, or the printable may have a new name. Try the search, or pick a shelf below.</p><p className="mt-5 flex flex-wrap gap-3"><Link href="/shop" className="btn btn-primary">Shop all printables</Link><Link href="/" className="btn btn-outline">Back home</Link></p></div></div></div><CategoryStickers cats={cats} /></>;
}
