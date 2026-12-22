"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

/**
 * The page of a long list. Goes back to page 1 when anything in `deps` changes (a search, a filter, the period), so a
 * new search never opens on an empty page 4.
 */
export function usePage(deps: unknown[]): [number, (page: number) => void] {
  const key = JSON.stringify(deps);
  const [state, setState] = useState({ page: 1, key });
  return [state.key === key ? state.page : 1, (page: number) => setState({ page, key })];
}

/** "101–200 of 340" with Previous and Next under a list; shows nothing when everything fits on one page. */
export function Pager({ page, setPage, count, pageSize = 50 }: { page: number; setPage: (page: number) => void; count?: number | null; pageSize?: number }) {
  const total = count ?? 0;
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1 && page <= 1) return null;
  const go = (p: number) => { setPage(p); window.scrollTo({ top: 0, behavior: "smooth" }); };
  const first = (page - 1) * pageSize + 1;
  const last = Math.min(page * pageSize, total);
  const btn = "inline-flex items-center gap-1 rounded-md border border-stone-300 bg-white px-2.5 py-1.5 text-sm text-stone-700 hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40";
  return (
    <nav aria-label="Pages" className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-200 px-4 py-3 text-sm text-stone-600">
      <span className="tabular-nums">{total ? `${first.toLocaleString()}–${last.toLocaleString()} of ${total.toLocaleString()}` : "Nothing on this page"}</span>
      <span className="flex items-center gap-2">
        <button type="button" className={btn} disabled={page <= 1} onClick={() => go(page - 1)}><ChevronLeft className="h-4 w-4" /> Previous</button>
        <span className="tabular-nums text-xs text-stone-500">Page {page} of {pages}</span>
        <button type="button" className={btn} disabled={page >= pages} onClick={() => go(page + 1)}>Next <ChevronRight className="h-4 w-4" /></button>
      </span>
    </nav>
  );
}
