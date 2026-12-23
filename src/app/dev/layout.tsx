import { notFound } from "next/navigation";
import { demoAllowed } from "@/server/env";
/** Local review helpers. In production every address below /dev is a 404. */
export default function DevLayout({ children }: { children: React.ReactNode }) { if (!demoAllowed()) notFound(); return <main className="wrap max-w-3xl py-10">{children}</main>; }
