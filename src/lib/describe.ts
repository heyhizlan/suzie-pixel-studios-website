export interface Part { title: string; text: string }
const RECEIVE = /\b(you(?:'|’)?(?: wi)?ll (?:receive|get)|what you get|what(?:'|’)?s included)\b/i;
const POLICY = /^(shop policies|you may not|terms of use|please note( before buying)?)$/i;

/** Splits a long description at its "## " headings: the opening text, the list of what the buyer gets, and the rest. Policy parts are joined at the end. */
export function splitDescription(text: string): { intro: string; receive: Part | null; rest: Part[] } {
  const [intro, ...sections] = `\n${text.replace(/\r/g, "")}`.split(/\n## /);
  const parts = sections.map((s) => { const at = s.indexOf("\n"); return at < 0 ? { title: s.trim(), text: "" } : { title: s.slice(0, at).trim(), text: s.slice(at + 1).trim() }; });
  const receive = parts.find((p) => p.text && RECEIVE.test(p.title)) ?? null, others = parts.filter((p) => p !== receive && p.text);
  const policy = others.filter((p) => POLICY.test(p.title)), rest = others.filter((p) => !policy.includes(p));
  if (policy.length) rest.push({ title: policy[0].title, text: policy.map((p, i) => (i ? `### ${p.title}\n\n${p.text}` : p.text)).join("\n\n") });
  return { intro: intro.trim(), receive, rest };
}
