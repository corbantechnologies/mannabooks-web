"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { ChevronDown, ChevronRight, CircleAlert } from "lucide-react";
import Link from "next/link";
import { Fragment, useState } from "react";
import toast from "react-hot-toast";

import { MonthChart } from "@/components/charts";
import { Button, Card, ErrorState, Field, FormError, Input, Modal, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Line = components["schemas"]["WeeklyLine"];
type Settings = components["schemas"]["CashForecastSettings"];

const day = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

export function useForecastSettings(slug: string, enabled = true) {
  return useQuery({
    queryKey: ["cash-forecast-settings", slug], enabled,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/reports/cash-forecast/settings/", { params: { path: { workspace: slug } } })),
  });
}

/** Cash week by week: the weeks that could run short, by how much, and what makes them short. */
export function WeeklyForecast() {
  const { slug } = useWorkspace();
  const [openWeek, setOpenWeek] = useState<string | null>(null);
  const [onTime, setOnTime] = useState(false);
  const q = useQuery({
    queryKey: ["cash-forecast-weeks", slug, onTime],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/reports/cash-forecast/weeks/", {
      params: { path: { workspace: slug }, query: onTime ? { use_lateness: false } : {} },
    })),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorState error={q.error} />;
  const f = q.data!;
  const short = f.weeks.filter((w) => w.short);
  const first = short[0];
  const chart = {
    rows: f.weeks.map((w) => ({ label: new Date(`${w.start}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" }), lowest: Number(w.lowest) })),
    floor: Number(f.floor), series: [{ key: "lowest", label: "Lowest cash in the week", color: "#047857", kind: "line" as const }],
  };
  const shown = openWeek ?? first?.start ?? null;  // the first short week starts open
  return (
    <>
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <Card className="p-4"><p className="text-xs uppercase tracking-wide text-stone-500">Cash and bank today</p><p className="mt-1 break-words font-mono text-xl font-semibold tabular-nums">{fmt(f.cash_now)}</p></Card>
        <Card className={clsx("p-4", first ? "border-red-300 bg-red-50" : "border-emerald-200")}>
          <p className="text-xs uppercase tracking-wide text-stone-500">{first ? "Money may run short" : `Next ${f.weeks.length} weeks`}</p>
          {first ? (
            <>
              <p className="mt-1 flex items-center gap-1.5 text-lg font-semibold text-red-700"><CircleAlert className="h-5 w-5 shrink-0" />{first.label}</p>
              <p className="mt-0.5 text-sm text-red-900">{fmt(first.short_by)} short on {day(first.lowest_on)}.{short.length > 1 ? ` ${short.length} of the next ${f.weeks.length} weeks are short.` : ""}</p>
            </>
          ) : <p className="mt-1 text-lg font-semibold text-emerald-700">No short week</p>}
        </Card>
        <Card className="p-4">
          <p className="text-xs uppercase tracking-wide text-stone-500">Your floor</p>
          <p className="mt-1 break-words font-mono text-xl font-semibold tabular-nums">{fmt(f.floor)}</p>
          {!f.floor_set && <p className="mt-0.5 text-xs text-stone-500">Nobody has set one, so a week is short only when cash goes below zero.</p>}
        </Card>
      </div>
      <Card className="mb-4 p-4">
        <h2 className="mb-2 text-sm font-semibold">The lowest cash gets each week</h2>
        <div className="sm:hidden"><MonthChart {...chart} width={340} height={200} /></div>
        <div className="max-sm:hidden"><MonthChart {...chart} /></div>
      </Card>
      <Card className="mb-4 overflow-x-auto">
        <table className="w-full text-sm max-sm:text-xs max-sm:[&_td]:px-2 max-sm:[&_th]:px-2">
          <thead className="border-b border-stone-200 bg-stone-50 text-xs uppercase tracking-wide text-stone-500">
            <tr><th className="px-4 py-2 text-left font-medium">Week</th><th className="px-3 py-2 text-right font-medium max-sm:hidden">Money in</th><th className="px-3 py-2 text-right font-medium max-sm:hidden">Money out</th><th className="px-3 py-2 text-right font-medium">Lowest</th><th className="px-3 py-2 text-right font-medium">End</th></tr>
          </thead>
          <tbody className="divide-y divide-stone-100">
            {f.weeks.map((w) => {
              const open = shown === w.start;
              return (
                <Fragment key={w.start}>
                  <tr className={clsx("cursor-pointer hover:bg-stone-50", w.short && "bg-red-50/60")} onClick={() => setOpenWeek(open ? "" : w.start)}>
                    <td className="px-4 py-2">
                      <button type="button" aria-expanded={open} className="flex items-center gap-1 whitespace-nowrap text-left">{open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}{w.label}</button>
                      {w.short && <span className="ml-5 block text-xs font-medium text-red-700">Short by {fmt(w.short_by)}</span>}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-emerald-700 max-sm:hidden">{fmt(w.money_in)}</td>
                    <td className="px-3 py-2 text-right font-mono text-red-700 max-sm:hidden">{fmt(w.money_out)}</td>
                    <td className={clsx("px-3 py-2 text-right font-mono", w.short && "font-semibold text-red-700")}>{fmt(w.lowest)}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{fmt(w.closing)}</td>
                  </tr>
                  {open && (
                    <tr><td colSpan={5} className="bg-stone-50 px-4 py-3">
                      {w.short && <p className="mb-3 text-sm text-stone-700">Cash is at its lowest, {fmt(w.lowest)}, on {day(w.lowest_on)}.{Number(w.late_money) > 0 ? ` Customers will owe ${fmt(w.late_money)} by then that usually comes in later: chasing it would help.` : ""}</p>}
                      <div className="grid gap-x-8 gap-y-4 lg:grid-cols-2">
                        <Lines title={`Money in: ${fmt(w.money_in)}`} lines={w.lines_in} rest={Number(w.parts.cash_sales)} restLabel="Cash sales and other income (average)" slug={slug} />
                        <Lines title={`Money out: ${fmt(w.money_out)}`} lines={w.lines_out} rest={Number(w.parts.spending)} restLabel="Direct spending (average)" slug={slug} />
                        {w.late_lines.length > 0 && <Lines title="Due by then, but usually paid later" lines={w.late_lines} rest={0} restLabel="" slug={slug} />}
                      </div>
                    </td></tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>
      </Card>
      <Card className="mb-4 p-4">
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={onTime} onChange={(e) => setOnTime(e.target.checked)} />
          <span><span className="font-medium">See it as if every customer paid on time</span><span className="block text-xs text-stone-500">The difference is what late payment costs you.</span></span></label>
        {f.use_lateness && (
          <div className="mt-3 border-t border-stone-100 pt-3">
            <h2 className="text-sm font-semibold">How late your customers usually pay</h2>
            <p className="text-xs text-stone-500">From the invoices they paid before. Customers without enough paid invoices are taken as {f.usual_days_late ? `${days(f.usual_days_late)} late, what is usual across your business` : "paying on time"}.</p>
            {f.customers.length === 0 ? <p className="mt-2 text-sm text-stone-600">No customer with enough paid invoices usually pays late.</p> : (
              <ul className="mt-2 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2 xl:grid-cols-3">
                {f.customers.map((c) => <li key={c.id} className="flex justify-between gap-3"><Link href={`/w/${slug}/sales/customers/${c.id}`} className="min-w-0 truncate text-brand-700 hover:underline">{c.name}</Link><span className="shrink-0 text-stone-600">{days(c.days_late)} late</span></li>)}
              </ul>
            )}
          </div>
        )}
      </Card>
      <p className="text-xs text-stone-500">It knows only what is in the books and what you plan here: a guide, not a promise. Salaries, statutory payments and VAT are taken from the last ones until the real ones are in.</p>
    </>
  );
}

function Lines({ title, lines, rest, restLabel, slug }: { title: string; lines: Line[]; rest: number; restLabel: string; slug: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">{title}</p>
      {!lines.length && !rest && <p className="text-sm text-stone-500">Nothing known.</p>}
      <ul className="space-y-1 text-sm">
        {lines.map((l, i) => (
          <li key={i} className="flex justify-between gap-3">
            <span className="min-w-0">
              {l.path ? <Link href={`/w/${slug}${l.path}`} className="text-brand-700 hover:underline">{l.label}</Link> : l.label}
              <span className="block text-xs text-stone-500">{fmtDate(l.date)}{l.days_late > 0 ? `, due ${fmtDate(l.due)}` : ""}{l.overdue ? " (overdue)" : ""}</span>
            </span>
            <span className="shrink-0 font-mono">{fmt(l.amount)}</span>
          </li>
        ))}
        {rest > 0 && <li className="flex justify-between gap-3"><span className="text-stone-600">{restLabel}</span><span className="shrink-0 font-mono">{fmt(rest)}</span></li>}
      </ul>
    </div>
  );
}

/** How the forecast is worked out and when people are warned (more than six settings: shown as a page). */
export function ForecastSettingsForm({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const q = useForecastSettings(slug);
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  return <SettingsFields initial={q.data} onClose={onClose} />;
}

function SettingsFields({ initial, onClose }: { initial: Settings; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [f, setF] = useState({
    weeks: String(initial.weeks ?? 13), floor: initial.floor ?? "", use_lateness: initial.use_lateness ?? true, min_invoices: String(initial.min_invoices ?? 3),
    lookback_months: String(initial.lookback_months ?? 12), overdue_days: String(initial.overdue_days ?? 7), warn: initial.warn ?? true, warn_weeks: String(initial.warn_weeks ?? 4),
  });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/reports/cash-forecast/settings/", {
      params: { path: { workspace: slug } },
      body: { weeks: Number(f.weeks), floor: f.floor === "" ? null : f.floor, use_lateness: f.use_lateness, min_invoices: Number(f.min_invoices), lookback_months: Number(f.lookback_months),
        overdue_days: Number(f.overdue_days), warn: f.warn, warn_weeks: Number(f.warn_weeks) },
    })),
    onSuccess: () => {
      toast.success("Saved");
      void qc.invalidateQueries({ queryKey: ["cash-forecast-settings", slug] });
      void qc.invalidateQueries({ queryKey: ["cash-forecast-weeks", slug] });
      onClose();
    },
  });
  const num = (key: "weeks" | "floor" | "min_invoices" | "lookback_months" | "overdue_days" | "warn_weeks") => ({ type: "number", inputMode: "numeric" as const, value: f[key], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [key]: e.target.value }) });
  return (
    <Modal open title="Weekly forecast settings" onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <Field label="Weeks to look ahead"><Input {...num("weeks")} required min={4} max={26} /></Field>
          <Field label="Floor" hint="A week is short when cash goes below this. Blank: your accounts' minimums added up."><Input {...num("floor")} step="0.01" placeholder="e.g. 150000" /></Field>
        </div>
        <fieldset className="space-y-3 border-t border-stone-100 pt-4">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.use_lateness} onChange={(e) => setF({ ...f, use_lateness: e.target.checked })} />
            <span><span className="font-medium">Expect customers to pay as late as they usually do</span><span className="block text-xs text-stone-500">Off: every invoice is expected on its due date.</span></span></label>
          {f.use_lateness && (
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Paid invoices needed" hint="Before a customer's own habit is used"><Input {...num("min_invoices")} required min={1} max={50} /></Field>
              <Field label="Look back (months)"><Input {...num("lookback_months")} required min={1} max={36} /></Field>
            </div>
          )}
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><Field label="Money already later than usual" hint="Expected this many days from today"><Input {...num("overdue_days")} required min={0} max={90} /></Field></div>
        </fieldset>
        <fieldset className="space-y-3 border-t border-stone-100 pt-4">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.warn} onChange={(e) => setF({ ...f, warn: e.target.checked })} />
            <span><span className="font-medium">Warn people when a week could run short</span><span className="block text-xs text-stone-500">Everyone who sees both reports and banking, once for each shortage.</span></span></label>
          {f.warn && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3"><Field label="Only for the next (weeks)"><Input {...num("warn_weeks")} required min={1} max={26} /></Field></div>}
        </fieldset>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
