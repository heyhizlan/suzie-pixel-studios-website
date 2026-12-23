"use client";
import { useEffect, useRef, type ReactNode } from "react";

/** Thin wrapper around <dialog>: focus trap, Escape and an inert page come from the browser. */
export function Dialog({ open, onClose, kind, className = "", label, children }: { open: boolean; onClose: () => void; kind: "drawer" | "drawer left" | "modal" | "topsheet"; className?: string; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (open && !d.open) {
      const gap = window.innerWidth - document.documentElement.clientWidth;
      d.showModal();
      document.documentElement.style.overflow = "hidden";
      document.documentElement.style.paddingRight = gap ? `${gap}px` : "";
    } else if (!open && d.open) d.close();
    return () => { document.documentElement.style.overflow = ""; document.documentElement.style.paddingRight = ""; };
  }, [open]);
  return (
    <dialog ref={ref} className={`${kind} ${className}`} aria-label={label} onClose={onClose} onCancel={onClose} onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {children}
    </dialog>
  );
}
