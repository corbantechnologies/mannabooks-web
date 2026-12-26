"use client";

import type { ScoringNoteLine } from "@/lib/api/types";

export type Line = { name: string; bars: string[] };
export const toLines = (rows?: ScoringNoteLine[]): Line[] => (rows ?? []).map((x) => ({ name: x.name ?? "", bars: [...x.bars] }));
const MOST = 400;

/** The lines the business writes notes on, plus any a section already has under another name. */
const linesOf = (names: string[], value: Line[]) => [...names, ...value.map((x) => x.name).filter((n) => !names.includes(n))];

/** Under a section's bars: a line each for the melody, harmony and so on, and what each plays in every bar. */
export function NotesGrid({ names, from, bars, value, onChange }: { names: string[]; from: number; bars: number; value: Line[]; onChange: (rows: Line[]) => void }) {
  const lines = linesOf(names, value);
  if (lines.length === 0 || bars < 1) return null;
  if (bars > MOST) return <p className="text-xs text-stone-500">Notes can be typed in sections of up to {MOST} bars. Split this one to write them.</p>;
  const put = (name: string, bar: number, text: string) => {
    const row = value.find((x) => x.name === name) ?? { name, bars: [] };
    const cells = Array.from({ length: Math.max(bars, row.bars.length) }, (_, i) => (i === bar ? text : row.bars[i] ?? ""));
    onChange(lines.map((n) => (n === name ? { name, bars: cells } : value.find((x) => x.name === n))).filter((x): x is Line => Boolean(x)));
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-stone-700">Notes, bar by bar <span className="font-normal text-stone-500">such as D, D–F–A or Dm/F</span></p>
      <div className="overflow-x-auto rounded-md border border-stone-200">
        <table className="border-collapse text-sm">
          <thead><tr><th scope="col" className="sticky left-0 z-10 bg-white px-3 py-1.5 text-left text-xs font-medium text-stone-500">Bar</th>
            {Array.from({ length: bars }, (_, i) => <th key={i} scope="col" className="min-w-20 border-l border-stone-200 px-2 py-1.5 text-left font-mono text-xs font-medium text-stone-600">{from + i}</th>)}</tr></thead>
          <tbody>
            {lines.map((name) => (
              <tr key={name} className="border-t border-stone-200">
                <th scope="row" className="sticky left-0 z-10 whitespace-nowrap bg-white px-3 text-left text-xs font-medium text-stone-700">{name}</th>
                {Array.from({ length: bars }, (_, i) => (
                  <td key={i} className="border-l border-stone-200 p-0">
                    <input aria-label={`${name}, bar ${from + i}`} maxLength={60} value={value.find((x) => x.name === name)?.bars[i] ?? ""} onChange={(e) => put(name, i, e.target.value)}
                      className="h-10 w-20 bg-transparent px-2 text-base focus:bg-brand-50 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-brand-600 sm:text-sm" />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** The notes written in a song's sections, to read: eight bars to a row, so a phone or a printed sheet has no long line. */
export function NotesSheet({ sections, notes }: { sections?: { title?: string; from_bar: number; to_bar: number; note?: string; lines?: ScoringNoteLine[] }[]; notes?: boolean }) {
  const written = (sections ?? []).filter((s) => (s.lines ?? []).length > 0 || notes);
  if (written.length === 0) return null;
  // words only: two or three to a row; bars of notes need the whole width
  const wordy = written.every((s) => !(s.lines ?? []).length);
  return (
    <div className={wordy ? "grid gap-x-4 py-1 lg:grid-cols-2 2xl:grid-cols-3" : "divide-y divide-stone-200"}>
      {written.map((s, i) => (
        <div key={i} className={wordy ? "space-y-1 px-4 py-2" : "space-y-2 px-4 py-3"}>
          <p className="text-sm font-semibold">{s.title || "Section"} <span className="font-normal text-stone-500">bars {s.from_bar} to {s.to_bar}</span></p>
          {notes && s.note && <p className="whitespace-pre-line text-sm text-stone-700">{s.note}</p>}
          {(s.lines ?? []).length > 0 && Array.from({ length: Math.ceil((s.to_bar - s.from_bar + 1) / 8) }, (_, row) => {
            const first = row * 8, count = Math.min(8, s.to_bar - s.from_bar + 1 - first);
            const cells = Array.from({ length: count }, (_, k) => first + k);
            if (!(s.lines ?? []).some((l) => cells.some((c) => l.bars[c]))) return null;
            return (
              <div key={row} className="overflow-x-auto">
                <table className="w-full table-fixed border-collapse text-sm max-sm:min-w-[40rem]">
                  <thead><tr><th scope="col" className="w-32 border border-stone-200 px-2 py-1 text-left text-xs font-medium text-stone-500">Bar</th>{cells.map((c) => <th key={c} scope="col" className="border border-stone-200 px-2 py-1 text-left font-mono text-xs font-medium text-stone-600">{s.from_bar + c}</th>)}</tr></thead>
                  <tbody>{(s.lines ?? []).map((l, k) => <tr key={k}><th scope="row" className="break-words border border-stone-200 px-2 py-1 text-left text-xs font-medium text-stone-700">{l.name}</th>{cells.map((c) => <td key={c} className="break-words border border-stone-200 px-2 py-1">{l.bars[c]}</td>)}</tr>)}</tbody>
                </table>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
