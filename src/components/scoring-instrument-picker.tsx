"use client";

import { ChevronDown, ChevronRight, Search } from "lucide-react";
import { useState } from "react";

import { Input } from "@/components/ui";
import type { ScoringInstrumentGroup } from "@/lib/api/types";

/** Whether the library lets an instrument play in a layer. */
export const fits = (i: { lowest_layer?: number | null; highest_layer?: number | null }, n: number) => (i.lowest_layer ?? 0) <= n && n <= (i.highest_layer ?? 99);

/**
 * Choose an instrument from a long library: type to find it, or open a group. Groups start closed, so 166 instruments
 * are a short list of groups. Opens in place, in the page's own flow, so it scrolls like the page does on a tablet or phone.
 */
export function InstrumentPicker({ groups, layer, chosen, label, onPick }: { groups: ScoringInstrumentGroup[]; layer: number; chosen?: { instrument: string; name: string }; label: string; onPick: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const [shown, setShown] = useState<string | null>(null);
  const words = find.trim().toLowerCase();
  const lists = groups.map((g) => ({ g, items: (g.instruments ?? []).filter((i) => i.is_active !== false && fits(i, layer) && (!words || `${g.name} ${i.name}`.toLowerCase().includes(words))) })).filter((x) => x.items.length > 0);
  const close = () => { setOpen(false); setFind(""); setShown(null); };
  return (
    <div className={open ? "col-span-full min-w-0" : "min-w-0"}>
      <button type="button" aria-expanded={open} aria-label={chosen ? `Instrument: ${chosen.name}` : label} onClick={() => (open ? close() : setOpen(true))}
        className="flex w-full items-center justify-between gap-2 rounded-md border border-stone-300 bg-white px-3 py-2 text-left text-sm hover:border-stone-500">
        <span className={chosen ? "min-w-0 truncate font-medium" : "min-w-0 truncate text-stone-600"}>{chosen?.name ?? label}</span>
        {open ? <ChevronDown size={16} className="shrink-0 text-stone-500" /> : <ChevronRight size={16} className="shrink-0 text-stone-500" />}
      </button>
      {open && (
        <div className="mt-1 rounded-md border border-stone-300 bg-white">
          <div className="relative border-b border-stone-200 p-2">
            <Search size={14} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-stone-500" />
            <Input aria-label="Find an instrument" className="pl-8" placeholder="Find an instrument" value={find} onChange={(e) => setFind(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") e.preventDefault(); if (e.key === "Escape") close(); }} />
          </div>
          <ul className="max-h-80 divide-y divide-stone-100 overflow-y-auto overscroll-contain">
            {lists.map(({ g, items }) => {
              const on = Boolean(words) || shown === g.id;
              return (
                <li key={g.id}>
                  <button type="button" aria-expanded={on} disabled={Boolean(words)} className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-sm font-semibold enabled:hover:bg-stone-50" onClick={() => setShown(on ? null : g.id)}>
                    {on ? <ChevronDown size={14} /> : <ChevronRight size={14} />} {g.name} <span className="font-normal text-stone-500">{items.length}</span>
                  </button>
                  {on && (
                    <ul className="grid pb-2 sm:grid-cols-2 lg:grid-cols-3">
                      {items.map((i) => (
                        <li key={i.id}><button type="button" aria-pressed={i.id === chosen?.instrument} className="w-full px-9 py-2 text-left text-sm hover:bg-brand-50 aria-pressed:font-semibold" onClick={() => { onPick(i.id ?? ""); close(); }}>{i.name}{i.solo && <span className="ml-1.5 text-xs font-normal text-stone-500">solo</span>}</button></li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
            {lists.length === 0 && <li className="px-3 py-3 text-sm text-stone-500">{words ? "Nothing in your library matches." : "No instrument in your library goes in this layer."}</li>}
          </ul>
        </div>
      )}
    </div>
  );
}
