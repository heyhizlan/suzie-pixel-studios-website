"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useShop } from "./shop-provider";
export function AutoRefresh({ every, times, refreshShop }: { every: number; times: number; refreshShop?: boolean }) {
  const r = useRouter(), { refresh } = useShop(), n = useRef(0);
  useEffect(() => { if (refreshShop) void refresh(); }, [refreshShop, refresh]);
  useEffect(() => { if (!every) return; const t = setInterval(() => { if (++n.current > times) clearInterval(t); else r.refresh(); }, every); return () => clearInterval(t); }, [every, times, r]);
  return null;
}
