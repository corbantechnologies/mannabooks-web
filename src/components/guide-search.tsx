"use client";

import { Search } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

export interface GuideEntry {
  slug: string;
  title: string;
  summary: string;
  section: string;
  parts: { heading: string; anchor: string; text: string }[];
}

/** A short piece of `text` around the first match, for the result list. */
function snippet(text: string, words: string[]): string {
  const low = text.toLowerCase();
  const at = Math.min(...words.map((w) => low.indexOf(w)).filter((i) => i >= 0));
  if (!Number.isFinite(at)) return text.slice(0, 160);
  const start = Math.max(0, at - 60);
  return `${start > 0 ? "…" : ""}${text.slice(start, start + 180).trim()}${start + 180 < text.length ? "…" : ""}`;
}

/**
 * Search every guide: titles, summaries, headings and the text under them. Matching guides come first by title, then by
 * heading, then by text; each result links straight to the section it was found in. With no search, the guide cards show.
 */
export function GuideSearch({ entries, base, children }: { entries: GuideEntry[]; base: string; children: React.ReactNode }) {
  const [q, setQ] = useState("");
  const key = q.trim().toLowerCase();
  const results = useMemo(() => {
    const words = key.split(/\s+/).filter((w) => w.length > 1);
    if (!words.length) return [];
    const out: { entry: GuideEntry; heading: string; anchor: string; text: string; score: number }[] = [];
    for (const e of entries) {
      const head = `${e.title} ${e.summary}`.toLowerCase();
      const all = `${head} ${e.parts.map((p) => `${p.heading} ${p.text}`).join(" ")}`.toLowerCase();
      if (!words.every((w) => all.includes(w))) continue;  // every word somewhere in the guide
      // the best section: the one holding most of the words, a heading match counting double
      let best = { heading: "", anchor: "", text: e.summary, score: 0 };
      for (const p of e.parts) {
        const h = p.heading.toLowerCase();
        const t = p.text.toLowerCase();
        const score = words.reduce((s, w) => s + (h.includes(w) ? 2 : 0) + (t.includes(w) ? 1 : 0), 0);
        if (score > best.score) best = { heading: p.heading, anchor: p.anchor, text: p.text, score };
      }
      const titleHits = words.filter((w) => head.includes(w)).length;
      out.push({ entry: e, heading: best.heading, anchor: best.anchor, text: best.text, score: titleHits * 5 + best.score });
    }
    return out.sort((a, b) => b.score - a.score).slice(0, 30);
  }, [entries, key]);
  const words = key.split(/\s+/).filter((w) => w.length > 1);

  return (
    <div>
      <div className="relative mt-4 max-w-xl">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the guides"
          placeholder="Search the guides: e.g. reconcile, exchange rate, payslip, clock in"
          className="w-full rounded-md border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-1 focus:ring-brand-600" />
      </div>
      {!words.length ? children : results.length === 0 ? (
        <p className="mt-6 text-sm text-stone-500">No guide mentions &ldquo;{q.trim()}&rdquo;. Try another word.</p>
      ) : (
        <ul className="mt-6 divide-y divide-stone-100 rounded-lg border border-stone-200 bg-white">
          {results.map((r) => (
            <li key={r.entry.slug}>
              <Link href={`${base}/${r.entry.slug}${r.anchor ? `#${r.anchor}` : ""}`} className="block px-4 py-3 hover:bg-stone-50">
                <p className="text-xs uppercase tracking-wide text-stone-400">{r.entry.section}</p>
                <p className="font-medium text-stone-900">{r.entry.title}{r.heading && <span className="font-normal text-stone-500"> · {r.heading}</span>}</p>
                <p className="mt-0.5 text-sm text-stone-600">{snippet(r.text, words)}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
