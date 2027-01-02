"use client";
import { useEffect, useRef } from "react";
declare global { interface Window { turnstile?: { render(el: HTMLElement, o: object): string; remove(id: string): void } } }
function load() {
  let s = document.querySelector<HTMLScriptElement>("script[data-turnstile]");
  if (!s) { s = document.createElement("script"); s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"; s.async = true; s.dataset.turnstile = ""; document.head.append(s); }
  return s;
}
/** Runs one check in `box` and hands back its token. Usually invisible; Cloudflare draws a checkbox there when it has doubts. */
export function solveTurnstile(box: HTMLElement, siteKey: string) {
  return new Promise<string>((resolve, reject) => {
    const draw = () => {
      if (!window.turnstile) return reject(new Error("Turnstile did not load"));
      const done = () => queueMicrotask(() => window.turnstile?.remove(id));
      const id = window.turnstile.render(box, { sitekey: siteKey, appearance: "interaction-only", callback: (t: string) => { done(); resolve(t); }, "error-callback": () => { done(); reject(new Error("Turnstile failed")); return true; }, "timeout-callback": () => { done(); reject(new Error("Turnstile timed out")); } });
    };
    if (window.turnstile) return draw();
    const s = load();
    s.addEventListener("load", draw, { once: true });
    s.addEventListener("error", () => { s.remove(); reject(new Error("Turnstile did not load")); }, { once: true });
  });
}
/** Renders nothing until Turnstile keys are configured. Adds cf-turnstile-response to the surrounding form. */
export function Turnstile({ siteKey }: { siteKey: string | null }) {
  const el = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!siteKey || !el.current) return;
    let id: string | undefined, stop = false;
    const box = el.current, form = box.closest("form") ?? box;
    const draw = () => { if (!stop && el.current && window.turnstile) id = window.turnstile.render(el.current, { sitekey: siteKey, appearance: "interaction-only" }); };
    // Fetched the first time someone uses the form, so pages that only carry a form in the footer stay light.
    const start = () => {
      form.removeEventListener("focusin", start); form.removeEventListener("pointerover", start);
      if (window.turnstile) return draw();
      load().addEventListener("load", draw);
    };
    if (form.contains(document.activeElement)) start();
    else { form.addEventListener("focusin", start); form.addEventListener("pointerover", start); }
    return () => { stop = true; form.removeEventListener("focusin", start); form.removeEventListener("pointerover", start); if (id) window.turnstile?.remove(id); };
  }, [siteKey]);
  return siteKey ? <div ref={el} /> : null;
}
