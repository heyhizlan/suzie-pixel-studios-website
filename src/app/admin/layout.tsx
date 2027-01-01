import type { Metadata } from "next";
import { AdminNav } from "@/components/admin/shell";
import { can, requireStaff, type Permission } from "@/server/auth";
export const metadata: Metadata = { title: { default: "Admin", template: "%s, admin" }, robots: { index: false, follow: false, nocache: true } };
const NAV: { title: string; links: [string, string, Permission][] }[] = [
  { title: "Sales", links: [["Overview", "/admin", "overview"], ["Orders", "/admin/orders", "orders"], ["Customers", "/admin/customers", "customers"], ["Analytics", "/admin/analytics", "analytics"]] },
  { title: "Shop", links: [["Products", "/admin/products", "catalog"], ["Bundles", "/admin/bundles", "catalog"], ["Categories", "/admin/categories", "catalog"], ["Collections", "/admin/collections", "catalog"], ["Digital files", "/admin/files", "files"], ["Import from Etsy", "/admin/import", "catalog"]] },
  { title: "Marketing", links: [["Homepage", "/admin/homepage", "content"], ["Pages and guides", "/admin/pages", "content"], ["Discounts", "/admin/discounts", "discounts"], ["Reviews", "/admin/reviews", "reviews"]] }, { title: "Studio", links: [["Settings", "/admin/settings", "settings"]] },
];
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const u = await requireStaff("overview");
  return <div className="admin lg:flex"><AdminNav who={u.email} groups={NAV.map((g) => ({ title: g.title, links: g.links.filter(([, , p]) => can(u, p)).map(([l, h]) => [l, h] as [string, string]) })).filter((g) => g.links.length)} /><main id="main" className="min-w-0 flex-1 px-4 pb-24 pt-6 sm:px-8 lg:px-10 lg:pt-9"><div className="mx-auto max-w-[80rem]">{children}</div></main></div>;
}
