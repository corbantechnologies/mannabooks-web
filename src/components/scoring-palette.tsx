"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { ChevronDown, ChevronRight, Copy, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringInstrumentGroup, ScoringLayer, ScoringSection, ScoringStep } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

export type Layer = { layer: number; instrument: string; name: string; group: string; function: string; articulation: string; note: string };
export type Section = { title: string; from_bar: string; to_bar: string; note: string; layers: Layer[] };

export const toLayers = (rows?: ScoringLayer[]): Layer[] => (rows ?? []).map((x) => ({ layer: x.layer, instrument: x.instrument, name: x.name, group: x.group, function: x.function ?? "", articulation: x.articulation ?? "", note: x.note ?? "" }));
export const toParts = (rows?: ScoringStep[]) => (rows ?? []).map((x) => ({ at: x.at ?? "", until: x.until ?? "", title: x.title ?? "", text: x.text ?? "", layers: x.layers ? toLayers(x.layers) : null }));
export const toSections = (rows?: ScoringSection[]): Section[] => (rows ?? []).map((x) => ({ title: x.title ?? "", from_bar: String(x.from_bar), to_bar: String(x.to_bar), note: x.note ?? "", layers: toLayers(x.layers) }));
export const barsIn = (s: { from_bar: number | string; to_bar: number | string }) => Math.max(0, Number(s.to_bar) - Number(s.from_bar) + 1) || 0;
const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? "" : "s"}`;

export function useScoringSettings() {
  const { slug } = useWorkspace();
  return useQuery({ queryKey: ["scoring-settings", slug], staleTime: 60_000, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/settings/", { params: { path: { workspace: slug } } })) });
}

export function useLibrary() {
  const { slug } = useWorkspace();
  return useQuery({ queryKey: ["scoring-library", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/library/", { params: { path: { workspace: slug } } })) });
}

const TONES = ["border-blue-300 bg-blue-50 text-blue-950", "border-amber-300 bg-amber-50 text-amber-950", "border-green-300 bg-green-50 text-green-950",
  "border-rose-300 bg-rose-50 text-rose-950", "border-violet-300 bg-violet-50 text-violet-950", "border-teal-300 bg-teal-50 text-teal-950"];
export const tone = (functions: string[], f: string) => TONES[functions.indexOf(f)] ?? "border-stone-300 bg-stone-50 text-stone-900";

export function Chip({ x, functions }: { x: Layer; functions: string[] }) {
  return (
    <span className={clsx("inline-block max-w-full rounded-md border px-2 py-1 text-left text-xs leading-snug", tone(functions, x.function))} title={`${x.group}: ${x.name}`}>
      <span className="font-semibold">{x.name}</span>{x.articulation && <span className="italic"> {x.articulation.toLowerCase()}</span>}{x.function && <span> · {x.function}</span>}
      {x.note && <span className="block whitespace-pre-line break-words opacity-80">{x.note}</span>}
    </span>
  );
}

/** Layers from the top one down to 0. */
const rowsOf = (top: number, layers: Layer[]) => {
  const n = Math.max(top, ...layers.map((x) => x.layer));
  return Array.from({ length: n + 1 }, (_, i) => n - i);
};

/** Palettes side by side: a row a layer, top to bottom, with the instruments in it and what they do. One column for a cue, one a section for a song. */
export function PaletteGrid({ columns }: { columns: { title: string; sub?: string; note?: string; layers: Layer[] }[] }) {
  const settings = useScoringSettings();
  const functions = settings.data?.functions ?? [];
  const rows = rowsOf(settings.data?.top_layer ?? 8, columns.flatMap((c) => c.layers));
  const one = columns.length === 1 && !columns[0].title;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead className={clsx(one && "sr-only")}>
          <tr className="align-bottom">
            <th scope="col" className="sticky left-0 z-10 w-14 bg-white px-3 py-2 text-left text-xs font-medium text-stone-500">Layer</th>
            {columns.map((c, i) => (
              <th key={i} scope="col" className="min-w-44 border-l border-stone-200 px-3 py-2 text-left font-semibold">{c.title || "Instruments"}{c.sub && <span className="block text-xs font-normal text-stone-500">{c.sub}</span>}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((n) => (
            <tr key={n} className="border-t border-stone-200 align-top">
              <th scope="row" className="sticky left-0 z-10 w-14 bg-white px-3 py-2 text-left font-mono text-sm font-semibold text-stone-600">{n}</th>
              {columns.map((c, i) => (
                <td key={i} className={clsx("px-3 py-1.5", !one && "border-l border-stone-200")}>
                  <div className="flex min-h-6 flex-wrap gap-1.5">{c.layers.filter((x) => x.layer === n).map((x, j) => <Chip key={j} x={x} functions={functions} />)}</div>
                </td>
              ))}
            </tr>
          ))}
          {columns.some((c) => c.note) && (
            <tr className="border-t border-stone-200 align-top">
              <th scope="row" className="sticky left-0 z-10 bg-white px-3 py-2 text-left text-xs font-medium text-stone-500">Notes</th>
              {columns.map((c, i) => <td key={i} className="whitespace-pre-line border-l border-stone-200 px-3 py-2 text-sm text-stone-700">{c.note}</td>)}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

/** A song's sections as columns for the grid. */
export const sectionColumns = (sections?: ScoringSection[]) => (sections ?? []).map((s) => ({ title: s.title || "Section", sub: `Bars ${s.from_bar} to ${s.to_bar} (${barsIn(s)})`, note: s.note, layers: toLayers(s.layers) }));

/** Whether the library lets an instrument play in a layer. */
const fits = (i: { lowest_layer?: number | null; highest_layer?: number | null }, n: number) => (i.lowest_layer ?? 0) <= n && n <= (i.highest_layer ?? 99);

function InstrumentOptions({ groups, keep, layer }: { groups: ScoringInstrumentGroup[]; keep?: Layer; layer: number }) {
  const usable = (g: ScoringInstrumentGroup) => (g.instruments ?? []).filter((i) => i.is_active !== false && (fits(i, layer) || i.id === keep?.instrument));
  const known = groups.some((g) => usable(g).some((i) => i.id === keep?.instrument));
  return (
    <>
      {keep && !known && <option value={keep.instrument}>{keep.name} (not in use now)</option>}
      {groups.filter((g) => usable(g).length > 0).map((g) => (
        <optgroup key={g.id} label={g.name}>{usable(g).map((i) => <option key={i.id} value={i.id ?? ""}>{i.name}</option>)}</optgroup>
      ))}
    </>
  );
}

/** Build a palette: click a layer, then choose instruments for it and what each does. */
export function PaletteEditor({ value, onChange }: { value: Layer[]; onChange: (rows: Layer[]) => void }) {
  const { slug, can } = useWorkspace();
  const settings = useScoringSettings();
  const library = useLibrary();
  const [open, setOpen] = useState<number | null>(null);
  const functions = settings.data?.functions ?? [];
  const groups = library.data ?? [];
  const rows = rowsOf(settings.data?.top_layer ?? 8, value);
  const find = (id: string) => { for (const g of groups) { const i = (g.instruments ?? []).find((x) => x.id === id); if (i) return { instrument: id, name: i.name, group: g.name }; } return null; };
  const played = (id: string, now: string) => { for (const g of groups) { const i = (g.instruments ?? []).find((x) => x.id === id); if (i) return [...new Set([...(i.articulations ?? []), now])].filter(Boolean); } return now ? [now] : []; };
  const put = (i: number, patch: Partial<Layer>) => onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const allowed = (id: string, n: number) => { for (const g of groups) { const i = (g.instruments ?? []).find((x) => x.id === id); if (i) return fits(i, n); } return true; };
  if (library.isSuccess && groups.length === 0 && value.length === 0) {
    return (
      <p className="rounded-md bg-stone-50 px-4 py-3 text-sm text-stone-700">Palettes choose from your own instruments, and your library is empty.{" "}
        {can("scoring.manage") ? <Link className="font-medium text-brand-700 underline" href={`/w/${slug}/scoring/library`} target="_blank">Build your instrument library</Link> : "Ask a scoring manager to build it, under Scoring."}</p>
    );
  }
  return (
    <div className="divide-y divide-stone-200 rounded-md border border-stone-200">
      {rows.map((n) => {
        const here = value.map((x, i) => ({ x, i })).filter((r) => r.x.layer === n);
        const on = open === n;
        return (
          <div key={n} className={clsx(on && "bg-stone-50")}>
            <button type="button" aria-expanded={on} className="flex w-full items-start gap-3 px-3 py-2 text-left hover:bg-stone-50" onClick={() => setOpen(on ? null : n)}>
              <span className="w-5 shrink-0 pt-0.5 font-mono text-sm font-semibold text-stone-600">{n}</span>
              <span className="flex min-h-6 min-w-0 flex-1 flex-wrap items-center gap-1.5">
                {here.map(({ x, i }) => <Chip key={i} x={x} functions={functions} />)}
                {here.length === 0 && <span className="text-xs text-stone-400">{n === rows[0] ? "Top layer" : n === 0 ? "Bottom layer" : ""}</span>}
              </span>
              {on ? <ChevronDown size={16} className="mt-1 shrink-0 text-stone-500" /> : <Plus size={16} className="mt-1 shrink-0 text-stone-500" />}
            </button>
            {on && (
              <div className="space-y-3 px-3 pb-3">
                {here.map(({ x, i }) => (
                  <div key={i} className="grid grid-cols-2 gap-2 md:grid-cols-[1fr_9rem_9rem_1.3fr_6rem_auto]">
                    <Select aria-label="Instrument" value={x.instrument} onChange={(e) => { const f = find(e.target.value); if (f) put(i, { ...f, articulation: played(f.instrument, "").includes(x.articulation) ? x.articulation : "" }); }}><InstrumentOptions groups={groups} keep={x} layer={n} /></Select>
                    <Select aria-label={`How ${x.name} is played`} value={x.articulation} disabled={played(x.instrument, x.articulation).length === 0} onChange={(e) => put(i, { articulation: e.target.value })}>
                      <option value="">{played(x.instrument, x.articulation).length ? "Articulation…" : "No articulations"}</option>{played(x.instrument, x.articulation).map((a) => <option key={a} value={a}>{a}</option>)}
                    </Select>
                    <Select aria-label={`What ${x.name} does`} value={x.function} onChange={(e) => put(i, { function: e.target.value })}>
                      <option value="">Function…</option>{[...new Set([...functions, x.function])].filter(Boolean).map((f) => <option key={f} value={f}>{f}</option>)}
                    </Select>
                    <Input aria-label={`Note on ${x.name}`} className="max-md:col-span-2" maxLength={300} placeholder="Note: how it's played" value={x.note} onChange={(e) => put(i, { note: e.target.value })} />
                    <Select aria-label={`Layer of ${x.name}`} value={x.layer} onChange={(e) => { put(i, { layer: Number(e.target.value) }); setOpen(Number(e.target.value)); }}>{rows.filter((r) => r === x.layer || allowed(x.instrument, r)).map((r) => <option key={r} value={r}>Layer {r}</option>)}</Select>
                    <Button type="button" variant="ghost" aria-label={`Remove ${x.name}`} onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
                  </div>
                ))}
                <Select aria-label={`Add an instrument to layer ${n}`} className="w-full sm:w-72" value="" onChange={(e) => { const f = find(e.target.value); if (f) onChange([...value, { ...f, layer: n, function: "", articulation: "", note: "" }]); }}>
                  <option value="">+ Add an instrument to layer {n}</option><InstrumentOptions groups={groups} layer={n} />
                </Select>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

/** A song from its first bar to its last: each section's title, its bars and its palette. */
export function SectionsEditor({ value, onChange }: { value: Section[]; onChange: (rows: Section[]) => void }) {
  const [open, setOpen] = useState<number | null>(value.length === 1 ? 0 : null);
  const last = value.reduce((n, s) => Math.max(n, Number(s.to_bar) || 0), 0);
  const put = (i: number, patch: Partial<Section>) => onChange(value.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const add = (from?: Section) => {
    const size = from ? barsIn(from) || 8 : 8;
    onChange([...value, { title: from?.title ?? "", note: from?.note ?? "", layers: from ? from.layers.map((x) => ({ ...x })) : [], from_bar: String(last + 1), to_bar: String(last + size) }]);
    setOpen(value.length);
  };
  return (
    <div className="space-y-3">
      {value.map((s, i) => (
        <Card key={i} className="overflow-hidden">
          <button type="button" aria-expanded={open === i} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-stone-50" onClick={() => setOpen(open === i ? null : i)}>
            {open === i ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
            <span className="font-semibold">{s.title || `Section ${i + 1}`}</span>
            <span className="text-sm text-stone-500">Bars {s.from_bar || "?"} to {s.to_bar || "?"} ({plural(barsIn(s), "bar")}) · {plural(s.layers.length, "instrument")}</span>
          </button>
          {open === i && (
            <div className="space-y-3 border-t border-stone-200 p-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-[1fr_8rem_8rem]">
                <div className="max-sm:col-span-2"><Field label="Title"><Input value={s.title} onChange={(e) => put(i, { title: e.target.value })} maxLength={80} placeholder="Intro" /></Field></div>
                <Field label="First bar"><Input type="number" min={1} required value={s.from_bar} onChange={(e) => put(i, { from_bar: e.target.value })} /></Field>
                <Field label="Last bar" hint="1 to 8 is 8 bars"><Input type="number" min={1} required value={s.to_bar} onChange={(e) => put(i, { to_bar: e.target.value })} /></Field>
              </div>
              <PaletteEditor value={s.layers} onChange={(layers) => put(i, { layers })} />
              <Field label="Notes"><Textarea rows={2} value={s.note} onChange={(e) => put(i, { note: e.target.value })} /></Field>
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="secondary" onClick={() => add(s)}><Copy size={14} /> Copy to the end</Button>
                <Button type="button" variant="ghost" className="text-red-600" onClick={() => { onChange(value.filter((_, j) => j !== i)); setOpen(null); }}><Trash2 size={14} /> Remove</Button>
              </div>
            </div>
          )}
        </Card>
      ))}
      <Button type="button" variant="secondary" onClick={() => add()}><Plus size={14} /> Add a section{value.length ? ` from bar ${last + 1}` : ""}</Button>
    </div>
  );
}
