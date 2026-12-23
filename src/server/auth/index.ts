import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { env } from "../env";
import { one, query } from "../db";
import type { AuthAdapter } from "./types";

export async function auth(): Promise<AuthAdapter> {
  return env.auth().mode === "live" ? (await import("./supabase")).supabaseAuth : (await import("./demo")).demoAuth;
}

export type Role = "owner" | "manager" | "support";
export interface CurrentUser { id: string; email: string; firstName: string; roles: Role[]; aal: "aal1" | "aal2"; deletionRequestedAt: string | null }

export const getUser = cache(async (): Promise<CurrentUser | null> => {
  const id = await (await auth()).current();
  if (!id) return null;
  const load = () => one(`select p.*, coalesce((select array_agg(role) from user_roles where user_id = p.id), '{}') as roles from profiles p where p.id = $1`, [id.id]);
  let p = await load();
  if (!p) {
    // Accounts created before the sign-up trigger existed.
    await query("insert into profiles (id, email) values ($1, $2) on conflict do nothing", [id.id, id.email]);
    p = await load();
  }
  return p && { id: p.id, email: id.email, firstName: p.first_name, roles: p.roles, aal: id.aal, deletionRequestedAt: p.deletion_requested_at?.toString() ?? null };
});

export async function requireUser(next = "/account"): Promise<CurrentUser> {
  return (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(next)}`);
}

/** Who may do what in /admin. Checked again inside every action, not only when a page renders. */
export type Permission = "overview" | "catalog" | "content" | "orders" | "refunds" | "customers" | "customers.export" | "discounts" | "reviews" | "files" | "analytics" | "settings";
const GRANTS: Record<Role, Permission[] | "all"> = {
  owner: "all",
  manager: ["overview", "catalog", "content", "orders", "refunds", "customers", "discounts", "reviews", "files", "analytics"],
  support: ["overview", "orders", "customers", "reviews"],
};
export const can = (u: { roles: Role[] }, p: Permission) => u.roles.some((r) => GRANTS[r] === "all" || (GRANTS[r] as Permission[]).includes(p));

export async function requireStaff(permission: Permission): Promise<CurrentUser> {
  const u = await getUser();
  if (!u) redirect("/login?next=/admin");
  if (!u.roles.length) notFound(); // do not confirm to customers that an admin exists
  if (env.auth().mode === "live" && env.adminMfaRequired() && u.aal !== "aal2") redirect("/admin-security");
  if (!can(u, permission)) redirect("/admin?denied=1");
  return u;
}

export async function audit(actor: CurrentUser, action: string, entity: string, entityId: string | null, summary = "") {
  await query("insert into admin_audit_logs (actor_id, actor_email, action, entity, entity_id, summary) values ($1,$2,$3,$4,$5,$6)", [actor.id, actor.email, action, entity, entityId, summary.slice(0, 500)]);
}
