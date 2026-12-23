"use client";
import { useEffect, useRef } from "react";
declare global { interface Window { turnstile?: { render(el: HTMLElement, o: object): string; remove(id: string): void } } }
/** Renders nothing until Turnstile keys are configured. Adds cf-turnstile-response to the surrounding form. */
export function Turnstile({ siteKey }: { siteKey: string | null }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteKey || !el.current) return;
    let id: string | undefined, stop = false;
    const draw = () => { if (!stop && el.current && window.turnstile) id = window.turnstile.render(el.current, { sitekey: siteKey, appearance: "interaction-only" }); };
    if (window.turnstile) draw();
    else {
      let s = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
      if (!s) { s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.dataset.turnstile = ""; document.head.append(s); }
      s.addEventListener("load", draw);
    }
    return () => { stop = true; if (id) window.turnstile?.remove(id); };
  }, [siteKey]);
  return siteKey ? <div ref={el} /> : null;
}
