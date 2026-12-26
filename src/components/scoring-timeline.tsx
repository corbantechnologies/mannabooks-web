"use client";

import clsx from "clsx";

import { type Layer, tone, useScoringSettings } from "@/components/scoring-palette";
import type { ScoringSpot } from "@/lib/api/types";

export type Part = { at: string; until: string; title: string; text: string; layers: Layer[] | null };
type Bar = { x: Layer; from: number; to: number };

const FPS: Record<string, number> = { "23.976": 24000 / 1001, "24": 24, "25": 25, "29.97": 30000 / 1001, "30": 30 };

/** HH:MM:SS:FF (or HH:MM:SS) as seconds at the project's frame rate; null when it isn't a whole timecode. */
export function timeOf(tc: string | null | undefined, rate = "24"): number | null {
  const m = /^(\d{2}):([0-5]\d):([0-5]\d)(?:[:;](\d{2}))?$/.exec((tc ?? "").trim());
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4] ?? 0) / (FPS[rate] ?? 24) : null;
}

const lengthOf = (s: number) => (s >= 60 ? `${Math.floor(s / 60)} min${Math.round(s % 60) ? ` ${Math.round(s % 60)} s` : ""}` : `${Number(s.toFixed(1))} s`);
const same = (x: Layer) => [x.layer, x.instrument, x.articulation, x.function, x.note].join("|");

/** What a part's own palette adds to the cue's, and what it leaves out. */
export function changes(base: Layer[], own: Layer[]) {
  const key = (x: Layer) => `${x.layer}|${x.instrument}|${x.articulation}|${x.function}`;
  return { added: own.filter((x) => !base.some((y) => key(y) === key(x))), out: base.filter((x) => !own.some((y) => key(y) === key(x))) };
}

/** The cue's length cut into parts: each written part, with the cue's own palette wherever nothing else is written. */
function cut(parts: Part[], from: number, to: number, rate: string) {
  const timed = parts.map((p, i) => ({ p, a: timeOf(p.at, rate) ?? (i === 0 ? from : null), b: timeOf(p.until, rate) })).filter((t): t is { p: Part; a: number; b: number | null } => t.a !== null && t.a < to && (t.b === null || t.b > from))
    .sort((x, y) => x.a - y.a);
  const out: { title: string; from: number; to: number; layers: Layer[] | null; rest?: boolean }[] = [];
  let at = from;
  timed.forEach((t, i) => {
    const start = Math.max(t.a, from);
    const end = Math.min(t.b ?? timed[i + 1]?.a ?? to, to);
    if (end <= start) return;
    if (start > at) out.push({ title: "", from: at, to: start, layers: null, rest: true });
    out.push({ title: t.p.title, from: start, to: end, layers: t.p.layers });
    at = Math.max(at, end);
  });
  if (at < to) out.push({ title: "", from: at, to, layers: null, rest: true });
  return out;
}

/** Seconds as HH:MM:SS:FF at a frame rate. */
function codeOf(t: number, rate: string) {
  const fps = Math.round(FPS[rate] ?? 24);
  let whole = Math.floor(t + 0.0001), frames = Math.round((t - whole) * (FPS[rate] ?? 24));
  if (frames >= fps) { whole += 1; frames = 0; }
  return [Math.floor(whole / 3600), Math.floor(whole / 60) % 60, whole % 60, Math.max(frames, 0)].map((n) => String(n).padStart(2, "0")).join(":");
}

/** Stretches of a cue that none of its written parts cover, from its IN to its OUT. A cue without parts plays its palette throughout. */
export function holes(cue: { smpte_in?: string | null; smpte_out?: string | null }, parts: Part[], rate = "24") {
  const from = timeOf(cue.smpte_in, rate), to = timeOf(cue.smpte_out, rate);
  if (from === null || to === null || to <= from || parts.length === 0) return [];
  return cut(parts, from, to, rate).filter((p) => p.rest && p.to - p.from > 1.01 / (FPS[rate] ?? 24)).map((p) => ({ at: codeOf(p.from, rate), until: codeOf(p.to, rate), length: lengthOf(p.to - p.from) }));
}

/** Bars that overlap go on lines of their own. */
function lanes(bars: Bar[]) {
  const rows: Bar[][] = [];
  for (const b of [...bars].sort((p, q) => p.from - q.from)) {
    const free = rows.find((r) => r[r.length - 1].to <= b.from + 0.001);
    if (free) free.push(b); else rows.push([b]);
  }
  return rows;
}

/** Whether a cue has the timecodes a timeline needs. */
export const hasTimes = (c: { smpte_in?: string | null; smpte_out?: string | null }, rate?: string) => { const a = timeOf(c.smpte_in, rate), b = timeOf(c.smpte_out, rate); return a !== null && b !== null && b > a; };

/** A cue from IN to OUT: what plays in each layer and when, its parts, and its spots as vertical lines. */
export function CueTimeline({ cue, layers, parts, spots, rate = "24" }: { cue: { smpte_in?: string | null; smpte_out?: string | null }; layers: Layer[]; parts: Part[]; spots?: ScoringSpot[]; rate?: string }) {
  const settings = useScoringSettings();
  const functions = settings.data?.functions ?? [];
  const from = timeOf(cue.smpte_in, rate), to = timeOf(cue.smpte_out, rate);
  if (from === null || to === null || to <= from) return null;
  const span = to - from;
  const pct = (t: number) => `${((t - from) / span) * 100}%`;
  const pieces = cut(parts, from, to, rate);
  const bars: Bar[] = [];
  for (const p of pieces) for (const x of p.layers ?? layers) {
    // an instrument that carries on from one part to the next is one bar
    const going = bars.find((b) => same(b.x) === same(x) && Math.abs(b.to - p.from) < 0.001);
    if (going) going.to = p.to; else bars.push({ x, from: p.from, to: p.to });
  }
  const rows = [...new Set(bars.map((b) => b.x.layer))].sort((a, b) => b - a);
  const marks = (spots ?? []).map((s) => ({ s, t: timeOf(s.timecode, rate) })).filter((m): m is { s: ScoringSpot; t: number } => m.t !== null).sort((a, b) => a.t - b.t);
  const inside = marks.filter((m) => m.t >= from && m.t <= to);
  const outside = marks.filter((m) => m.t < from || m.t > to);
  const named = inside.map((m, i) => ({ ...m, n: i + 1 }));
  const step = [0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600].find((x) => span / x <= 8) ?? 1200;
  const ticks = Array.from({ length: Math.floor(span / step + 0.001) + 1 }, (_, i) => i * step).filter((t) => t === 0 || t <= span - step * 0.4);
  const line = (m: { s: ScoringSpot; t: number }) => <span key={m.s.id} aria-hidden className={clsx("pointer-events-none absolute inset-y-0 z-10 -ml-px border-l-2", m.s.kind === "hard" ? "border-red-600" : "border-dashed border-sky-600")} style={{ left: pct(m.t) }} />;
  const track = "relative min-w-0 flex-1";
  const label = "sticky left-0 z-20 w-12 shrink-0 bg-white px-2 font-mono text-xs font-semibold text-stone-600";
  return (
    <div>
      <div className="overflow-x-auto">
        <div className="min-w-[40rem] py-2 pr-4 print:min-w-0">
          <div className="flex">
            <span className={clsx(label, "font-sans font-medium text-stone-500")}>Time</span>
            <div className={clsx(track, "h-5")}>
              {ticks.map((t) => <span key={t} className={clsx("absolute top-0 whitespace-nowrap font-mono text-[11px] text-stone-500", t > 0 && "-translate-x-1/2")} style={{ left: pct(from + t) }}>{lengthOf(t)}</span>)}
              <span className="absolute right-0 top-0 bg-white pl-1 font-mono text-[11px] font-semibold text-stone-700">{lengthOf(span)}</span>
            </div>
          </div>
          <div className="flex">
            <span className={clsx(label, "pt-1.5 font-sans font-medium text-stone-500")}>Parts</span>
            <div className={clsx(track, "h-9 border-y border-stone-200")}>
              {pieces.map((p, i) => (
                <div key={i} title={`${p.title || "The cue's palette"}: ${lengthOf(p.to - p.from)}`} className={clsx("absolute inset-y-0 overflow-hidden border-l border-stone-300 px-1.5 text-xs leading-tight first:border-l-0", p.layers ? "bg-amber-50" : p.rest ? (parts.length ? "bg-red-50 text-red-800" : "bg-white text-stone-500") : "bg-stone-50")} style={{ left: pct(p.from), width: `${((p.to - p.from) / span) * 100}%` }}>
                  <span className={clsx("block truncate pt-0.5", !p.rest && "font-medium")}>{p.title || (p.rest ? (parts.length ? "Nothing written" : "Cue's palette") : `Part ${i + 1}`)}</span>
                  <span className="block truncate text-[11px] text-stone-500">{lengthOf(p.to - p.from)}</span>
                </div>
              ))}
            </div>
          </div>
          {named.length > 0 && (
            <div className="flex">
              <span className={clsx(label, "pt-1 font-sans font-medium text-stone-500")}>Spots</span>
              <div className={clsx(track, "h-6")}>
                {named.map((m) => <span key={m.s.id}>{line(m)}<span title={m.s.text} className={clsx("absolute top-0.5 z-20 flex h-5 min-w-5 -translate-x-1/2 items-center justify-center px-1 text-[11px] font-semibold text-white", m.s.kind === "hard" ? "rounded-sm bg-red-600" : "rounded-full bg-sky-600")} style={{ left: pct(m.t) }}>{m.n}</span></span>)}
              </div>
            </div>
          )}
          {rows.map((n) => (
            <div key={n} className="flex border-t border-stone-100">
              <span className={clsx(label, "pt-2")}><span className="sr-only">Layer </span>{n}</span>
              <div className={clsx(track, "space-y-1 py-1")}>
                {pieces.slice(1).map((p, i) => <span key={i} aria-hidden className="pointer-events-none absolute inset-y-0 border-l border-stone-200" style={{ left: pct(p.from) }} />)}
                {named.map(line)}
                {lanes(bars.filter((b) => b.x.layer === n)).map((lane, i) => (
                  <div key={i} className="relative h-6">
                    {lane.map((b, j) => (
                      <span key={j} title={[b.x.name, b.x.articulation, b.x.function, b.x.note].filter(Boolean).join(" · ")} className={clsx("absolute inset-y-0 truncate rounded border px-1.5 text-xs leading-[1.4rem]", tone(functions, b.x.function))} style={{ left: pct(b.from), width: `calc(${((b.to - b.from) / span) * 100}% - 2px)` }}>
                        <span className="font-semibold">{b.x.name}</span>{b.x.articulation && <span className="italic"> {b.x.articulation.toLowerCase()}</span>}{b.x.function && ` · ${b.x.function}`}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </div>
          ))}
          {rows.length === 0 && <p className="px-2 py-3 text-sm text-stone-500">No instruments yet.</p>}
        </div>
      </div>
      {(named.length > 0 || outside.length > 0) && (
        <ol className="space-y-1 border-t border-stone-200 px-4 py-3 text-sm">
          {named.map((m) => (
            <li key={m.s.id} className="flex items-start gap-2">
              <span className={clsx("mt-0.5 flex h-5 min-w-5 shrink-0 items-center justify-center px-1 text-[11px] font-semibold text-white", m.s.kind === "hard" ? "rounded-sm bg-red-600" : "rounded-full bg-sky-600")}>{m.n}</span>
              <span className="min-w-0"><span className="font-medium">{m.s.kind === "hard" ? "Hard" : "Soft"}</span> <span className="text-stone-500">at {lengthOf(m.t - from)}</span>: {m.s.text}</span>
            </li>
          ))}
          {outside.length > 0 && <li className="text-xs text-amber-800">Outside this cue&apos;s IN and OUT: {outside.map((m) => `${m.s.timecode} ${m.s.text}`).join("; ")}. Check the timecode.</li>}
        </ol>
      )}
    </div>
  );
}
