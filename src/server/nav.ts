import "server-only";
import { getCategories } from "./catalog";
import type { NavGroup } from "@/components/shop/header";
export async function navGroups(): Promise<NavGroup[]> {
  const all = await getCategories();
  return all.filter((c) => !c.parentId && (c.count > 0)).map((c) => ({ slug: c.slug, name: c.name, sticker: c.sticker, children: all.filter((k) => k.parentId === c.id && k.count > 0).map((k) => ({ slug: k.slug, name: k.name })) }));
}
