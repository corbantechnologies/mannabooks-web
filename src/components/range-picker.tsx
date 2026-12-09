"use client";

import { useState } from "react";

import { Input, Select } from "@/components/ui";
import { fmtDate, todayIso } from "@/lib/format";
import { usePeriod, type FiscalYearBrief } from "@/lib/period";

/**
 * Any period for one page: what is chosen at the top, one day, dates of your choice, this or last month or quarter, a quarter of a
 * financial year, any financial year (past ones too) or a calendar year. Starts on the period at the top.
 */
export type RangeChoice = { mode: string; day: string; from: string; to: string };

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function addMonths(isoDate: string, n: number): Date {
  const [y, m] = isoDate.split("-").map(Number);
  return new Date(y, m - 1 + n, 1);
}

/** The four quarters of a financial year, three months each from its start. */
function quarters(fy: FiscalYearBrief): { key: string; label: string; from: string; to: string }[] {
  return [0, 1, 2, 3].map((q) => {
    const start = addMonths(fy.start_date, q * 3);
    const end = new Date(start.getFullYear(), start.getMonth() + 3, 0);
    const to = q === 3 && fy.end_date < iso(end) ? fy.end_date : iso(end);
    return { key: `q:${fy.id}:${q + 1}`, label: `Q${q + 1} ${fy.name} (${fmtDate(iso(start))} to ${fmtDate(to)})`, from: iso(start), to };
  });
}

export function useRange() {
  const top = usePeriod();
  const [choice, setChoice] = useState<RangeChoice>({ mode: "top", day: todayIso(), from: "", to: "" });
  const t = new Date();
  const today = todayIso();
  const q = Math.floor(t.getMonth() / 3);
  const d = (y: number, m: number, day: number) => iso(new Date(y, m, day));
  let range: { from?: string; to?: string; label: string };
  const m = choice.mode;
  if (m === "top") range = { from: top.from, to: top.to, label: top.label };
  else if (m === "day") range = { from: choice.day, to: choice.day, label: fmtDate(choice.day) };
  else if (m === "range") {
    const from = choice.from || d(t.getFullYear(), t.getMonth(), 1), to = choice.to || today;
    range = { from, to, label: `${fmtDate(from)} to ${fmtDate(to)}` };
  } else if (m === "this_month") range = { from: d(t.getFullYear(), t.getMonth(), 1), to: today, label: "this month" };
  else if (m === "last_month") range = { from: d(t.getFullYear(), t.getMonth() - 1, 1), to: d(t.getFullYear(), t.getMonth(), 0), label: "last month" };
  else if (m === "this_quarter") range = { from: d(t.getFullYear(), q * 3, 1), to: today, label: "this quarter" };
  else if (m === "last_quarter") range = { from: d(t.getFullYear(), q * 3 - 3, 1), to: d(t.getFullYear(), q * 3, 0), label: "last quarter" };
  else if (m.startsWith("fy:")) {
    const fy = top.years.find((y) => y.id === m.slice(3));
    range = fy ? { from: fy.start_date, to: fy.end_date, label: fy.name } : { from: top.from, to: top.to, label: top.label };
  } else if (m.startsWith("q:")) {
    const [, id, n] = m.split(":");
    const fy = top.years.find((y) => y.id === id);
    const x = fy ? quarters(fy)[Number(n) - 1] : null;
    range = x ? { from: x.from, to: x.to, label: x.label } : { from: top.from, to: top.to, label: top.label };
  } else if (m.startsWith("cy:")) {
    const y = Number(m.slice(3));
    range = { from: `${y}-01-01`, to: `${y}-12-31`, label: String(y) };
  } else range = { from: top.from, to: top.to, label: top.label };
  return { choice, setChoice, ...range, years: top.years, topLabel: top.label };
}

export function RangePicker({ r }: { r: ReturnType<typeof useRange> }) {
  const { choice, setChoice, years, topLabel } = r;
  const sorted = [...years].sort((a, b) => b.start_date.localeCompare(a.start_date));
  const thisYear = new Date().getFullYear();
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select aria-label="Period" className="w-64" value={choice.mode} onChange={(e) => setChoice({ ...choice, mode: e.target.value })}>
        <option value="top">As at the top ({topLabel})</option>
        <option value="day">One day</option>
        <option value="range">Dates of my choice</option>
        <optgroup label="Months and quarters">
          <option value="this_month">This month</option><option value="last_month">Last month</option>
          <option value="this_quarter">This quarter</option><option value="last_quarter">Last quarter</option>
        </optgroup>
        {sorted.length > 0 && <optgroup label="Financial years">{sorted.map((y) => <option key={y.id} value={`fy:${y.id}`}>{y.name}</option>)}</optgroup>}
        {sorted.slice(0, 3).map((y) => (
          <optgroup key={y.id} label={`Quarters of ${y.name}`}>{quarters(y).map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</optgroup>
        ))}
        <optgroup label="Calendar years">{[0, 1, 2, 3].map((n) => <option key={n} value={`cy:${thisYear - n}`}>{thisYear - n}</option>)}</optgroup>
      </Select>
      {choice.mode === "day" && <Input type="date" aria-label="Day" className="w-40" value={choice.day} onChange={(e) => setChoice({ ...choice, day: e.target.value })} />}
      {choice.mode === "range" && <>
        <Input type="date" aria-label="From" className="w-40" value={choice.from || r.from || ""} onChange={(e) => setChoice({ ...choice, from: e.target.value })} />
        <Input type="date" aria-label="To" className="w-40" value={choice.to || r.to || ""} onChange={(e) => setChoice({ ...choice, to: e.target.value })} />
      </>}
    </div>
  );
}
