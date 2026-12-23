"use client";
import Link from "next/link";
export default function Error({ reset }: { error: Error; reset: () => void }) {
  return <div className="wrap py-20"><h1 className="t-h1">This page did not load</h1><p className="mt-4 max-w-lg text-lg">Something on our side got stuck. Your bag and downloads are safe.</p><p className="mt-6 flex gap-3"><button type="button" className="btn btn-primary" onClick={reset}>Try again</button><Link href="/" className="btn btn-outline">Back home</Link></p></div>;
}
