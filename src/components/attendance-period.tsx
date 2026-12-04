"use client";

import { Input, Select } from "@/components/ui";

export type Period = "this_week" | "last_week" | "two_weeks" | "this_month" | "last_month" | "this_quarter" | "last_quarter" | "this_year" | "range";

export const PERIODS: [Period, string][] = [
  ["this_week", "This week"], ["last_week", "Last week"], ["two_weeks", "The last two weeks"], ["this_month", "This month"], ["last_month", "Last month"],
  ["this_quarter", "This quarter"], ["last_quarter", "Last quarter"], ["this_year", "This year"], ["range", "Dates of my choice"],
];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** The from and to dates of a period (to is never after today). A year at most: the server's limit. */
export function rangeOf(p: Period, from: string, to: string): { from: string; to: string } {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7));
  const q = Math.floor(today.getMonth() / 3);
  const end = (d: Date) => iso(d > today ? today : d);
  switch (p) {
    case "this_week": return { from: iso(monday), to: iso(today) };
    case "last_week": { const s = new Date(monday); s.setDate(s.getDate() - 7); const e = new Date(monday); e.setDate(e.getDate() - 1); return { from: iso(s), to: iso(e) }; }
    case "this_month": return { from: iso(new Date(today.getFullYear(), today.getMonth(), 1)), to: iso(today) };
    case "last_month": return { from: iso(new Date(today.getFullYear(), today.getMonth() - 1, 1)), to: iso(new Date(today.getFullYear(), today.getMonth(), 0)) };
    case "this_quarter": return { from: iso(new Date(today.getFullYear(), q * 3, 1)), to: iso(today) };
    case "last_quarter": return { from: iso(new Date(today.getFullYear(), q * 3 - 3, 1)), to: end(new Date(today.getFullYear(), q * 3, 0)) };
    case "this_year": return { from: iso(new Date(today.getFullYear(), 0, 1)), to: iso(today) };
    case "range": return { from: from || iso(today), to: to || iso(today) };
    default: { const s = new Date(today); s.setDate(s.getDate() - 13); return { from: iso(s), to: iso(today) }; }
  }
}

export const periodLabel = (p: Period) => PERIODS.find(([k]) => k === p)?.[1] ?? "";

export function PeriodPicker({ period, from, to, onChange }: {
  period: Period; from: string; to: string; onChange: (v: { period: Period; from: string; to: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select aria-label="Period" className="w-52" value={period} onChange={(e) => onChange({ period: e.target.value as Period, from, to })}>
        {PERIODS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </Select>
      {period === "range" && (
        <>
          <Input type="date" aria-label="From" className="w-40" value={from} onChange={(e) => onChange({ period, from: e.target.value, to })} />
          <Input type="date" aria-label="To" className="w-40" value={to} onChange={(e) => onChange({ period, from, to: e.target.value })} />
        </>
      )}
    </div>
  );
}

type Day = { status: string; minutes: number; late_minutes: number };
const WORKED = ["in", "on_break", "gone_home", "no_clock_out", "present", "half_day"];

/** The period at a glance: days worked, hours, late, absent and missing clock-outs. */
export function PeriodTotals({ days }: { days: Day[] }) {
  const worked = days.filter((d) => WORKED.includes(d.status)).length;
  const minutes = days.reduce((a, d) => a + (d.minutes || 0), 0);
  const late = days.filter((d) => d.late_minutes > 0);
  const tile = (label: string, value: string, note?: string) => (
    <div className="rounded-lg border border-stone-200 bg-white p-3"><p className="text-xs text-stone-500">{label}</p><p className="text-lg font-semibold tabular-nums">{value}</p>{note && <p className="text-xs text-stone-500">{note}</p>}</div>
  );
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
      {tile("Days worked", String(worked))}
      {tile("Hours worked", `${Math.floor(minutes / 60)} h ${minutes % 60} min`, worked ? `about ${Math.round(minutes / worked / 6) / 10} h a day` : undefined)}
      {tile("Days late", String(late.length), late.length ? `${late.reduce((a, d) => a + d.late_minutes, 0)} min in all` : undefined)}
      {tile("Days absent", String(days.filter((d) => d.status === "absent").length))}
      {tile("No clock-out", String(days.filter((d) => d.status === "no_clock_out").length))}
    </div>
  );
}
