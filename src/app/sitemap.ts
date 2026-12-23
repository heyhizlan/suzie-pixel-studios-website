import type { MetadataRoute } from "next";
import { getCategories, getCollections, getPages } from "@/server/catalog";
import { LIVE } from "@/server/catalog";
import { query } from "@/server/db";
import { siteUrl } from "@/server/env";
import { productPath } from "@/lib/util";
export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const u = siteUrl(), [cats, cols, pages, products] = [await getCategories(), await getCollections(), await getPages(), await query(`select p.slug, p.kind, p.updated_at, (select i.url from product_images i where i.product_id = p.id order by position limit 1) as image from products p where ${LIVE} order by p.updated_at desc limit 20000`)];
  return [
    ...["", "/shop", "/bundles", "/free-printables", "/contact"].map((p) => ({ url: u + (p || "/"), changeFrequency: "weekly" as const })),
    ...cats.filter((c) => c.count).map((c) => ({ url: `${u}/categories/${c.slug}` })), ...cols.filter((c) => c.count).map((c) => ({ url: `${u}/collections/${c.slug}` })),
    ...products.map((p) => ({ url: u + productPath(p as never), lastModified: new Date(p.updated_at), images: p.image ? [p.image.startsWith("/") ? u + p.image : p.image] : undefined })), ...pages.map((p) => ({ url: `${u}${p.kind === "article" ? "/guides" : ""}/${p.slug}`, lastModified: new Date(p.updatedAt) })),
  ];
}
