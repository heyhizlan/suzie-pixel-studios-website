import type { MetadataRoute } from "next";
import { siteUrl } from "@/server/env";
export const dynamic = "force-dynamic";
// The admin address is left out on purpose: robots.txt is public. Those pages send noindex and need a sign-in.
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/account", "/checkout", "/cart"] }, sitemap: `${siteUrl()}/sitemap.xml` }; }
