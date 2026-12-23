"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Plus, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, FormError, PageHeader } from "@/components/ui";
import { matchByName, realDate } from "@/lib/bulk-file";
import { ApiError } from "@/lib/api/client";

type Option = { id: string; name: string; code?: string };
export type BulkColumn = {
  key: string; label: string; width?: string; required?: boolean; type?: "text" | "number" | "date" | "select"; options?: Option[]; upper?: boolean;
  /** what an untouched row starts with; it doesn't make the row count as filled */
  start?: string;
  /** the API's name for this column's errors, when it isn't `key` */
  errors?: string[];
};
type Row = Record<string, string>;
type RowErrors = Record<string, unknown>;

const MAX = 100;
const cell = "w-full rounded border border-stone-300 bg-white px-2 py-1.5 text-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500";
const words = (v: unknown): string => (Array.isArray(v) ? v.map(words).join(" ") : v && typeof v === "object" ? Object.values(v).map(words).join(" ") : String(v ?? ""));
const plain = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/**
 * Many records at once, typed or pasted from Excel in the order of the columns. Saved together: one wrong row stops the
 * save and is shown. Words pasted into a list column (a department's name) are matched to the list, or marked to choose.
 */
export function RecordsBulk({ title, guide, many, one, back, columns, note, invalidate, send }: {
  title: string; guide: string; many: string; one: string; back: { href: string; label: string }; columns: BulkColumn[]; note?: React.ReactNode;
  invalidate: string; send: (rows: Row[]) => Promise<unknown>;
}) {
  const router = useRouter();
  const qc = useQueryClient();
  const blank = (): Row => Object.fromEntries(columns.map((c) => [c.key, c.start ?? ""]));
  const [rows, setRows] = useState<Row[]>(() => Array.from({ length: 10 }, blank));
  const [errors, setErrors] = useState<Record<number, RowErrors>>({});
  const table = useRef<HTMLTableElement>(null);
  const used = (r: Row) => columns.some((c) => (r[c.key] ?? "").trim() && r[c.key] !== (c.start ?? ""));
  const filled = rows.map((r, i) => ({ r, i })).filter(({ r }) => used(r));
  const set = (i: number, key: string, value: string) => {
    setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [key]: value } : r)));
    setErrors((e) => { if (!e[i]) return e; const next = { ...e }; delete next[i]; return next; });
  };

  function read(c: BulkColumn, text: string): { value: string; problem?: string } {
    const v = text.trim();
    if (!v) return { value: c.start ?? "" };
    if (c.type === "select") { const hit = matchByName(c.options ?? [], v); return hit ? { value: hit.id } : { value: "", problem: `"${v}" isn't on the list. Choose one, or leave it blank.` }; }
    if (c.type === "date") { const d = realDate(v); return d ? { value: d } : { value: "", problem: `"${v}" isn't a date.` }; }
    if (c.type === "number") return { value: v.replace(/[^0-9.]/g, "") };
    return { value: c.upper ? v.toUpperCase() : v };
  }

  function paste(i: number, at: number, e: React.ClipboardEvent) {
    const text = e.clipboardData.getData("text");
    if (!text.includes("\n") && !text.includes("\t")) return;
    e.preventDefault();
    let lines = text.replace(/\r/g, "").split("\n").filter((l) => l.trim()).map((l) => l.split("\t"));
    const known = new Set(columns.map((c) => plain(c.label)));
    if (lines[0].filter((h) => known.has(plain(h))).length >= Math.min(2, columns.length)) lines = lines.slice(1); // the headings came along
    const left = lines.length - (MAX - i);
    lines = lines.slice(0, MAX - i);
    const next = [...rows];
    const wrong: Record<number, RowErrors> = {};
    while (next.length < i + lines.length) next.push(blank());
    lines.forEach((line, k) => {
      const row = { ...next[i + k] };
      columns.slice(at).forEach((c, n) => {
        if (line[n] === undefined) return;
        const got = read(c, line[n]);
        row[c.key] = got.value;
        if (got.problem) wrong[i + k] = { ...wrong[i + k], [c.key]: [got.problem] };
      });
      next[i + k] = row;
    });
    setRows(next);
    setErrors(wrong);
    toast.success(`${lines.length} row${lines.length === 1 ? "" : "s"} pasted${left > 0 ? `; ${left} more didn't fit` : ""}`);
  }

  const save = useMutation({
    mutationFn: async () => {
      const missing: Record<number, RowErrors> = {};
      for (const { r, i } of filled) for (const c of columns) if (c.required && !r[c.key]?.trim()) missing[i] = { ...missing[i], [c.key]: ["Fill this in."] };
      setErrors(missing);
      if (Object.keys(missing).length) return null;
      await send(filled.map(({ r }) => Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.trim()]))));
      return filled.length;
    },
    onSuccess: (n) => {
      if (n === null) return;
      void qc.invalidateQueries({ queryKey: [invalidate] });
      toast.success(`${n} ${n === 1 ? one : many} added`);
      router.push(back.href);
    },
    onError: (e) => {
      const byRow = (e instanceof ApiError ? (e.fieldErrors as unknown as { rows?: Record<string, RowErrors> }).rows : undefined) ?? {};
      const mapped: Record<number, RowErrors> = {};
      if (!Array.isArray(byRow)) for (const [n, errs] of Object.entries(byRow)) if (filled[Number(n)]) mapped[filled[Number(n)].i] = errs;
      setErrors(mapped);
      table.current?.scrollIntoView({ block: "start" });
    },
  });
  const problems = Object.keys(errors).length;
  const nameOf = (field: string) => columns.find((c) => c.key === field || c.errors?.includes(field))?.label ?? (field === "non_field_errors" ? "" : field.replace(/_id$/, "").replace(/_/g, " "));

  return (
    <div className="w-full">
      <Link href={back.href} className="text-sm text-stone-500 hover:underline">&larr; {back.label}</Link>
      <PageHeader title={title} guide={guide} description={`One ${one} on each row. You can copy rows from Excel and paste them into the first box, with the columns in this order: ${columns.map((c) => c.label.toLowerCase()).join(", ")}.`} />
      <Card className="overflow-x-auto">
        <table ref={table} className="w-full border-collapse text-sm" style={{ minWidth: `${columns.length * 9 + 5}rem` }}>
          <thead className="border-b border-stone-200 bg-stone-50 text-left text-xs uppercase tracking-wide text-stone-500">
            <tr><th className="w-10 px-2 py-2 text-right font-medium">#</th>{columns.map((c) => <th key={c.key} className="whitespace-nowrap px-2 py-2 font-medium">{c.label}{c.required ? " *" : ""}</th>)}<th className="w-8" /></tr>
          </thead>
          <tbody>
            {rows.map((r, i) => {
              const err = errors[i];
              return (
                <tr key={i} className={clsx("border-b border-stone-100 align-top", err && "bg-red-50/60")}>
                  <td className="w-10 px-2 py-2 text-right text-xs tabular-nums text-stone-400">{i + 1}</td>
                  {columns.map((c, n) => {
                    const bad = Boolean(err && (err[c.key] || c.errors?.some((k) => err[k])));
                    const common = { className: clsx(cell, bad && "border-red-500", c.type === "number" && "text-right", c.upper && "uppercase"), "aria-label": `Row ${i + 1} ${c.label}`, onPaste: (e: React.ClipboardEvent) => paste(i, n, e) };
                    return (
                      <td key={c.key} className={clsx("px-1 py-1", c.width ?? "min-w-[9rem]")}>
                        {c.type === "select" ? (
                          <select {...common} value={r[c.key]} onChange={(e) => set(i, c.key, e.target.value)}><option value="">{c.required ? "Choose" : "None"}</option>{(c.options ?? []).map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
                        ) : (
                          <input {...common} type={c.type === "date" ? "date" : "text"} inputMode={c.type === "number" ? "decimal" : undefined} value={r[c.key]} onChange={(e) => set(i, c.key, e.target.value)} />
                        )}
                        {n === 0 && err && <p className="mt-1 text-xs text-red-700">{Object.entries(err).map(([f, m]) => `${nameOf(f) ? `${nameOf(f)}: ` : ""}${words(m)}`).join(" · ")}</p>}
                      </td>
                    );
                  })}
                  <td className="w-8 px-1 py-2"><button type="button" className="text-stone-400 hover:text-red-600" aria-label={`Remove row ${i + 1}`}
                    onClick={() => { setRows((rs) => (rs.length > 1 ? rs.filter((_, j) => j !== i) : [blank()])); setErrors({}); }}><X className="h-4 w-4" /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Card>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Button variant="secondary" disabled={rows.length >= MAX} onClick={() => setRows((rs) => [...rs, ...Array.from({ length: Math.min(10, MAX - rs.length) }, blank)])}><Plus className="h-4 w-4" /> Add 10 rows</Button>
        <div className="flex flex-wrap items-center gap-3">
          {problems > 0 && <span className="text-sm text-red-700">{problems} row{problems === 1 ? "" : "s"} to fix. Nothing was saved.</span>}
          <span className="text-sm text-stone-500">{filled.length} to add</span>
          <Button disabled={!filled.length} loading={save.isPending} onClick={() => save.mutate()}>Save {filled.length || ""} {filled.length === 1 ? one : many}</Button>
        </div>
      </div>
      {problems === 0 && <div className="mt-2"><FormError error={save.error} /></div>}
      <p className="mt-4 text-xs text-stone-500">Up to {MAX} at a time, saved together or not at all. {note}</p>
    </div>
  );
}
