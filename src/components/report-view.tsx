"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { Input, Select } from "@/components/ui";
import { useAccounts } from "@/lib/api/accounting";
import { api, unwrap } from "@/lib/api/client";
import { useCostCenters, useProjects } from "@/lib/api/control";
import { useSuppliers, useWarehouses } from "@/lib/api/purchasing";
import { useCustomers, useProducts } from "@/lib/api/sales";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export type ReportColumn = { key: string; label: string; type: "text" | "money" | "number" | "percent" | "date" };
export type ReportResult = {
  key: string; title: string; from: string; to: string; columns: ReportColumn[]; rows: Record<string, unknown>[]; totals: Record<string, unknown>; note: string;
  compare: { how: string; from: string; to: string; columns: string[] } | null;
};
export type Preset = "today" | "yesterday" | "this_week" | "last_week" | "this_month" | "last_month" | "this_quarter" | "last_quarter" | "this_year" | "last_year" | "range";

export const PRESETS: [Preset, string][] = [["today", "Today"], ["yesterday", "Yesterday"], ["this_week", "This week"], ["last_week", "Last week"], ["this_month", "This month"],
  ["last_month", "Last month"], ["this_quarter", "This quarter"], ["last_quarter", "Last quarter"], ["this_year", "This year"], ["last_year", "Last year"], ["range", "Dates of my choice"]];

const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export function presetRange(p: Preset, from: string, to: string): { from: string; to: string } {
  const n = new Date();
  const t = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  const mon = new Date(t); mon.setDate(t.getDate() - ((t.getDay() + 6) % 7));
  const q = Math.floor(t.getMonth() / 3);
  const d = (y: number, m: number, day: number) => new Date(y, m, day);
  switch (p) {
    case "today": return { from: iso(t), to: iso(t) };
    case "yesterday": { const y = new Date(t); y.setDate(t.getDate() - 1); return { from: iso(y), to: iso(y) }; }
    case "this_week": return { from: iso(mon), to: iso(t) };
    case "last_week": { const s = new Date(mon); s.setDate(mon.getDate() - 7); const e = new Date(mon); e.setDate(mon.getDate() - 1); return { from: iso(s), to: iso(e) }; }
    case "this_month": return { from: iso(d(t.getFullYear(), t.getMonth(), 1)), to: iso(t) };
    case "last_month": return { from: iso(d(t.getFullYear(), t.getMonth() - 1, 1)), to: iso(d(t.getFullYear(), t.getMonth(), 0)) };
    case "this_quarter": return { from: iso(d(t.getFullYear(), q * 3, 1)), to: iso(t) };
    case "last_quarter": return { from: iso(d(t.getFullYear(), q * 3 - 3, 1)), to: iso(d(t.getFullYear(), q * 3, 0)) };
    case "this_year": return { from: iso(d(t.getFullYear(), 0, 1)), to: iso(t) };
    case "last_year": return { from: iso(d(t.getFullYear() - 1, 0, 1)), to: iso(d(t.getFullYear() - 1, 11, 31)) };
    default: return { from: from || iso(d(t.getFullYear(), t.getMonth(), 1)), to: to || iso(t) };
  }
}

export function PeriodBar({ preset, from, to, compare, onChange, showCompare = true, asOf = false }: {
  preset: Preset; from: string; to: string; compare: string; showCompare?: boolean; asOf?: boolean;
  onChange: (v: { preset: Preset; from: string; to: string; compare: string }) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {asOf ? (
        <label className="flex items-center gap-2 text-sm text-stone-600">As at <Input type="date" className="w-40" value={to} onChange={(e) => onChange({ preset: "range", from: e.target.value, to: e.target.value, compare })} /></label>
      ) : (
        <>
          <Select aria-label="Period" className="w-48" value={preset} onChange={(e) => onChange({ preset: e.target.value as Preset, from, to, compare })}>
            {PRESETS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </Select>
          {preset === "range" && <>
            <Input type="date" aria-label="From" className="w-40" value={from} onChange={(e) => onChange({ preset, from: e.target.value, to, compare })} />
            <Input type="date" aria-label="To" className="w-40" value={to} onChange={(e) => onChange({ preset, from, to: e.target.value, compare })} />
          </>}
          {showCompare && (
            <Select aria-label="Compare" className="w-56" value={compare} onChange={(e) => onChange({ preset, from, to, compare: e.target.value })}>
              <option value="">No comparison</option><option value="previous">Compare with the period before</option><option value="last_year">Compare with last year</option>
            </Select>
          )}
        </>
      )}
    </div>
  );
}

const FILTER_LABEL: Record<string, string> = { customer: "Customer", supplier: "Supplier", product: "Product", branch: "Branch", department: "Department",
  cost_center: "Cost centre", project: "Project", warehouse: "Warehouse", account: "Account" };

/** The filters a report takes, each a dropdown of the business's own records. */
export function ReportFilters({ keys, values, onChange }: { keys: string[]; values: Record<string, string>; onChange: (v: Record<string, string>) => void }) {
  const { slug } = useWorkspace();
  const has = (k: string) => keys.includes(k);
  const customers = useCustomers(slug);
  const suppliers = useSuppliers(slug);
  const products = useProducts(slug);
  const warehouses = useWarehouses(slug);
  const centres = useCostCenters(slug);
  const projects = useProjects(slug);
  const accounts = useAccounts(slug);
  const branches = useQuery({ queryKey: ["branches", slug], enabled: has("branch"), queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/branches/", { params: { path: { workspace: slug } } })) });
  const depts = useQuery({ queryKey: ["departments", slug, "list"], enabled: has("department"), queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", { params: { path: { workspace: slug }, query: { page_size: 200 } as never } })) });
  const list = (x: unknown) => ((x as { results?: unknown[] })?.results ?? (Array.isArray(x) ? x : [])) as { id: string; name?: string; full_name?: string; code?: string; account_type?: string }[];
  const options: Record<string, { id: string; name?: string; full_name?: string; code?: string; account_type?: string }[]> = {
    customer: list(customers.data), supplier: list(suppliers.data), product: list(products.data), warehouse: list(warehouses.data), cost_center: list(centres.data),
    project: list(projects.data), branch: list(branches.data), department: list(depts.data), account: list(accounts.data).filter((a) => a.account_type === "expense"),
  };
  if (!keys.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {keys.filter((k) => FILTER_LABEL[k]).map((k) => (
        <Select key={k} aria-label={FILTER_LABEL[k]} className="w-48" value={values[k] ?? ""} onChange={(e) => onChange({ ...values, [k]: e.target.value })}>
          <option value="">Every {FILTER_LABEL[k].toLowerCase()}</option>
          {(options[k] ?? []).map((o) => <option key={o.id} value={o.id}>{o.code ? `${o.code} ` : ""}{o.name ?? o.full_name}</option>)}
        </Select>
      ))}
    </div>
  );
}

function cell(v: unknown, type: ReportColumn["type"]) {
  if (v === null || v === undefined || v === "") return <span className="text-stone-300">-</span>;
  if (type === "money") return fmt(v as string);
  if (type === "number") { const n = Number(v); return Number.isInteger(n) ? n.toLocaleString("en-KE") : n.toLocaleString("en-KE", { maximumFractionDigits: 2 }); }
  if (type === "percent") return `${Number(v)}%`;
  if (type === "date") return fmtDate(v as string);
  return String(v);
}

/** The table: every column, the comparison next to its figure, a totals row, and drill-down on each row. */
export function ReportTable({ result, onDrill }: { result: ReportResult; onDrill?: (report: string, filters: Record<string, string>) => void }) {
  const { slug } = useWorkspace();
  const cmp = new Set(result.compare?.columns ?? []);
  const right = (t: string) => ["money", "number", "percent"].includes(t);
  if (!result.rows.length) return <p className="p-6 text-center text-sm text-stone-500">Nothing in this period.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="min-w-full text-sm">
        <thead className="bg-stone-50 text-xs text-stone-600">
          <tr>{result.columns.map((c) => (
            <th key={c.key} colSpan={cmp.has(c.key) ? 3 : 1} className={`px-3 py-2 font-medium ${right(c.type) ? "text-right" : "text-left"}`}>
              {c.label}{cmp.has(c.key) && <span className="block font-normal text-stone-400">now · before · change</span>}
            </th>
          ))}</tr>
        </thead>
        <tbody className="divide-y divide-stone-100">
          {result.rows.map((r, i) => {
            const drill = r._drill as { report: string; filters: Record<string, string> } | undefined;
            const link = r._link as string | undefined;
            return (
              <tr key={String(r._key ?? i)} className={drill || link ? "hover:bg-stone-50" : ""}>
                {result.columns.map((c, j) => {
                  const content = cell(r[c.key], c.type);
                  const first = j === 0 && (link || drill);
                  return [
                    <td key={c.key} className={`whitespace-nowrap px-3 py-2 ${right(c.type) ? "text-right font-mono tabular-nums" : ""}`}>
                      {first && link ? <Link className="text-brand-700 hover:underline" href={`/w/${slug}/${link}`}>{content}</Link>
                        : first && drill ? <button type="button" className="text-left text-brand-700 hover:underline" onClick={() => onDrill?.(drill.report, drill.filters)}>{content}</button> : content}
                    </td>,
                    ...(cmp.has(c.key) ? [
                      <td key={`${c.key}-b`} className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums text-stone-500">{cell(r[`${c.key}__compare`], c.type)}</td>,
                      <td key={`${c.key}-c`} className="whitespace-nowrap px-3 py-2 text-right text-xs">{change(r[c.key], r[`${c.key}__compare`])}</td>,
                    ] : []),
                  ];
                })}
              </tr>
            );
          })}
        </tbody>
        {Object.keys(result.totals ?? {}).length > 0 && (
          <tfoot>
            <tr className="border-t-2 border-stone-800 font-semibold">
              {result.columns.map((c, j) => [
                <td key={c.key} className={`whitespace-nowrap px-3 py-2 ${right(c.type) ? "text-right font-mono tabular-nums" : ""}`}>{c.key in result.totals ? cell(result.totals[c.key], c.type) : j === 0 ? "Total" : ""}</td>,
                ...(cmp.has(c.key) ? [
                  <td key={`${c.key}-b`} className="whitespace-nowrap px-3 py-2 text-right font-mono tabular-nums text-stone-500">{cell(result.totals[`${c.key}__compare`], c.type)}</td>,
                  <td key={`${c.key}-c`} className="whitespace-nowrap px-3 py-2 text-right text-xs">{change(result.totals[c.key], result.totals[`${c.key}__compare`])}</td>,
                ] : []),
              ])}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}

function change(now: unknown, before: unknown) {
  const a = Number(now ?? 0), b = Number(before ?? 0);
  if (!b) return a ? <span className="text-emerald-700">new</span> : <span className="text-stone-300">-</span>;
  const pct = Math.round(((a - b) / Math.abs(b)) * 100);
  return <span className={pct > 0 ? "text-emerald-700" : pct < 0 ? "text-red-600" : "text-stone-500"}>{pct > 0 ? "+" : ""}{pct}%</span>;
}
