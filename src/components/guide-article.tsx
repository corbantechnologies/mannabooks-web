import { readFile } from "node:fs/promises";
import path from "node:path";

import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** A guide's markdown. `base` is where guides live (/guide or /w/<workspace>/guide); /guide links are rewritten to it. */
/** A heading's anchor, so search results open at the section they were found in. */
export function anchorOf(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

function plain(node: React.ReactNode): string {
  if (typeof node === "string" || typeof node === "number") return String(node);
  if (Array.isArray(node)) return node.map(plain).join("");
  if (node && typeof node === "object" && "props" in node) return plain((node as { props: { children?: React.ReactNode } }).props.children);
  return "";
}

/** Every guide's text, by section, for searching. Read on the server. */
export async function guideIndex(guides: { slug: string; title: string; summary: string; section: string }[]) {
  return Promise.all(guides.map(async (g) => {
    let md = "";
    try { md = await readFile(path.join(process.cwd(), "src", "content", "guides", `${g.slug}.md`), "utf8"); } catch { /* a guide still to write */ }
    const parts: { heading: string; anchor: string; text: string }[] = [];
    let heading = "";
    let buf: string[] = [];
    const flush = () => {
      const text = buf.join(" ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_`>#|]/g, "").replace(/\s+/g, " ").trim();
      if (text || heading) parts.push({ heading, anchor: heading ? anchorOf(heading) : "", text });
    };
    for (const line of md.split(/\r?\n/)) {
      const m = /^#{2,3}\s+(.*)$/.exec(line);
      if (m) { flush(); heading = m[1].trim(); buf = []; } else if (!/^#\s/.test(line)) buf.push(line);
    }
    flush();
    return { slug: g.slug, title: g.title, summary: g.summary, section: g.section, parts };
  }));
}

export async function GuideArticle({ slug, base, children }: { slug: string; base: string; children?: React.ReactNode }) {
  const markdown = await readFile(path.join(process.cwd(), "src", "content", "guides", `${slug}.md`), "utf8");
  return (
    <article className="prose-guide max-w-4xl rounded-lg border border-stone-200 bg-white p-6 sm:p-8">
      {children}
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children: text }) => <h2 id={anchorOf(plain(text))} className="scroll-mt-20">{text}</h2>,
          h3: ({ children: text }) => <h3 id={anchorOf(plain(text))} className="scroll-mt-20">{text}</h3>,
          a: ({ href = "", children: text }) =>
            href.startsWith("/guide") ? <Link href={base + href.slice("/guide".length)}>{text}</Link> : <a href={href}>{text}</a>,
        }}
      >
        {markdown}
      </ReactMarkdown>
    </article>
  );
}

export function GuideCards({ guides, base }: { guides: { slug: string; title: string; summary: string; section: string }[]; base: string }) {
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2">
      {guides.map((g) => (
        <Link key={g.slug} href={`${base}/${g.slug}`} className="rounded-lg border border-stone-200 bg-white p-4 hover:border-brand-600">
          <p className="text-xs uppercase tracking-wide text-stone-400">{g.section}</p>
          <p className="mt-1 font-medium text-stone-900">{g.title}</p>
          <p className="mt-1 text-sm text-stone-600">{g.summary}</p>
        </Link>
      ))}
    </div>
  );
}
