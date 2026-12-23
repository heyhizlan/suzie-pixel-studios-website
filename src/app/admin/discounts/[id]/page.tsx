import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DiscountForm } from "@/components/admin/discount-form";
import { Head } from "@/components/admin/ui";
import { currency, zone } from "@/server/admin/core";
import { pickList } from "@/server/admin/products";
import { requireStaff } from "@/server/auth";
import { query } from "@/server/db";
import { minorFactor } from "@/lib/money";
export const metadata: Metadata = { title: "Discount" };
export default async function Discount({ params }: { params: Promise<{ id: string }> }) {
  await requireStaff("discounts");
  const { id } = await params, tz = await zone(), cur = await currency(), f = `'YYYY-MM-DD"T"HH24:MI'`, [d] = /^[0-9a-f-]{36}$/.test(id) ? await query(`select *, to_char(starts_at at time zone $2, ${f}) as s, to_char(ends_at at time zone $2, ${f}) as e from discount_codes where id = $1`, [id, tz]) : [];
  if (id !== "new" && !d) notFound();
  const m = (n?: number | null) => (n ? (n / minorFactor(cur)).toFixed(2) : "");
  return <><p className="mb-2"><Link href="/admin/discounts" className="link text-[.9375rem]">All discounts</Link></p><Head title={d ? (d.code ?? d.description) : "New discount"} /><DiscountForm currency={cur} timezone={tz} products={await pickList()} categories={(await query("select id, name from categories order by position")).map((c) => [c.id, c.name])}
    d={d ? { id, code: d.code ?? "", description: d.description, kind: d.kind, value: d.kind === "percent" ? String(d.value) : m(d.value), automatic: d.is_automatic, active: d.is_active, min: m(d.min_subtotal_minor), startsAt: d.s ?? "", endsAt: d.e ?? "", max: d.max_redemptions ? String(d.max_redemptions) : "", perCustomer: d.per_customer_limit ? String(d.per_customer_limit) : "", scope: d.scope, categories: d.category_ids, items: d.product_ids } : { code: "", description: "", kind: "percent", value: "", automatic: false, active: true, min: "", startsAt: "", endsAt: "", max: "", perCustomer: "1", scope: "all", categories: [], items: [] }} /></>;
}
