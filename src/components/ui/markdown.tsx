import Link from "next/link";
import { Fragment, type ReactNode } from "react";

/** Small, safe formatter for text typed in the admin: headings, lists, quotes, bold and links. No raw HTML ever. */
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|\[[^\]]+\]\([^)\s]+\))/g).map((t, i) => {
    if (t.startsWith("**") && t.endsWith("**")) return <strong key={i}>{t.slice(2, -2)}</strong>;
    const m = t.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
    if (m && /^(https?:\/\/|\/(?!\/)|mailto:|#)/.test(m[2])) return m[2].startsWith("/") ? <Link key={i} href={m[2]} className="link">{m[1]}</Link> : <a key={i} href={m[2]} className="link" rel="noopener">{m[1]}</a>;
    return <Fragment key={i}>{m ? m[1] : t}</Fragment>;
  });
}
export function Markdown({ text, className = "prose-studio" }: { text: string; className?: string }) {
  const blocks = text.replace(/\r/g, "").split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className={className}>
      {blocks.map((b, i) => {
        const lines = b.split("\n");
        if (b.startsWith("### ")) return <h3 key={i}>{inline(b.slice(4))}</h3>;
        if (b.startsWith("## ")) return <h2 key={i}>{inline(b.slice(3))}</h2>;
        if (b.startsWith("> ")) return <blockquote key={i}>{inline(lines.map((l) => l.replace(/^>\s?/, "")).join(" "))}</blockquote>;
        if (lines.every((l) => /^[-*] /.test(l))) return <ul key={i} className="pixel-list">{lines.map((l, k) => <li key={k}>{inline(l.slice(2))}</li>)}</ul>;
        if (lines.every((l) => /^\d+\. /.test(l))) return <ol key={i}>{lines.map((l, k) => <li key={k}>{inline(l.replace(/^\d+\. /, ""))}</li>)}</ol>;
        return <p key={i}>{lines.map((l, k) => <Fragment key={k}>{k > 0 && <br />}{inline(l)}</Fragment>)}</p>;
      })}
    </div>
  );
}
