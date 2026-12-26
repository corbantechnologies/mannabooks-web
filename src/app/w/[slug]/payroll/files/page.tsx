"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { MONTHS } from "@/lib/api/people";
import type { components } from "@/lib/api/schema";
import { openFile } from "@/lib/download";
import { fmt } from "@/lib/format";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

type Setting = components["schemas"]["StatutorySetting"];
const KINDS = [
  { kind: "paye", title: "KRA: PAYE return", text: "The employee details sheet of the simplified PAYE return. In iTax, use Import CSV on that sheet." },
  { kind: "nssf", title: "NSSF contributions", text: "Upload it on the NSSF employer portal." },
  { kind: "shif", title: "SHIF contributions", text: "Upload it on the SHA employer portal." },
] as const;

/** The month's files to upload to KRA, NSSF and SHA. */
export default function StatutoryFilesPage() {
  const { slug, can } = useWorkspace();
  const sp = useSearchParams();
  const last = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1);  // returns are for the month before
  const [year, setYear] = useState(Number(sp.get("year")) || last.getFullYear());
  const [month, setMonth] = useState(Number(sp.get("month")) || last.getMonth() + 1);
  const [form, setForm] = useFormParam();
  const settings = useQuery({ queryKey: ["statutory-file-settings", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/statutory-files/settings/", { params: { path: { workspace: slug } } })) });
  const now = new Date().getFullYear();
  if (form) {
    const row = settings.data?.files.find((f) => f.kind === form);
    return row ? <LayoutForm key={form} row={row} fields={settings.data!.fields_available} onClose={() => setForm(null)} /> : settings.error ? <ErrorState error={settings.error} /> : <Spinner />;
  }
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/payroll`} className="text-sm text-stone-500 hover:underline">&larr; Payroll</Link>
      <PageHeader title="Files for KRA, NSSF and SHA" guide="p9-and-statutory-files" description="Made from every approved payroll of the month. Payments are due by the 9th of the next month." />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-40"><Field label="Month"><Select value={month} onChange={(e) => setMonth(Number(e.target.value))}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</Select></Field></div>
        <div className="w-28"><Field label="Year"><Select value={year} onChange={(e) => setYear(Number(e.target.value))}>{[now - 2, now - 1, now, now + 1].map((y) => <option key={y} value={y}>{y}</option>)}</Select></Field></div>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {KINDS.map((k) => <FileCard key={k.kind} {...k} year={year} month={month} onLayout={can("payroll.manage") ? () => setForm(k.kind) : undefined} />)}
      </div>
      <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        The agencies change their templates from time to time. Before the first upload, compare the columns with the sample file on their portal, and change them here with <strong>Columns</strong> if they differ.
      </p>
    </div>
  );
}

function FileCard({ kind, title, text, year, month, onLayout }: { kind: string; title: string; text: string; year: number; month: number; onLayout?: () => void }) {
  const { slug } = useWorkspace();
  const q = useQuery({
    queryKey: ["statutory-file", slug, kind, year, month],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/statutory-files/{kind}/", { params: { path: { workspace: slug, kind }, query: { year, month } } })),
  });
  const d = q.data;
  return (
    <Card className="flex flex-col p-4">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-0.5 text-sm text-stone-500">{text}</p>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : d && (
        <>
          <p className="mt-3 text-xl font-semibold tabular-nums">{fmt(d.total)}</p>
          <p className="text-sm text-stone-600">{d.total_people} {d.total_people === 1 ? "person" : "people"}</p>
          {d.missing.length > 0 && (
            <div className="mt-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
              <p className="font-medium">{d.left_out > 0 ? `${d.left_out} left out: KRA needs a PIN for each person` : "Missing numbers"}</p>
              <ul className="mt-1 max-h-40 space-y-0.5 overflow-y-auto">
                {d.missing.map((m) => <li key={m.employee}><Link className="underline" href={`/w/${slug}/employees/${m.employee}/edit`}>{m.name}</Link>: {m.missing.join(", ")}</li>)}
              </ul>
            </div>
          )}
        </>
      )}
      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        <Button disabled={!d?.total_people} onClick={() => void openFile(`/api/backend/api/v1/w/${slug}/statutory-files/${kind}/download/?year=${year}&month=${month}`, undefined, {})}>Download</Button>
        {onLayout && <Button variant="secondary" onClick={onLayout}>Columns</Button>}
      </div>
    </Card>
  );
}

/** The columns of one file, in order. */
function LayoutForm({ row, fields, onClose }: { row: Setting; fields: { value: string; label: string }[]; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [form, setForm] = useState({
    employer_number: row.employer_number ?? "", file_type: row.file_type ?? "csv", include_header: row.include_header ?? true, detailed: row.detailed ?? false,
    columns: (row.columns ?? []).map((c) => ({ header: c.header, field: c.field as string })),
  });
  const save = useMutation({
    mutationFn: async (reset: boolean) => unwrap(await api.PATCH("/api/v1/w/{workspace}/statutory-files/settings/{kind}/", {
      params: { path: { workspace: slug, kind: row.kind } }, body: { ...form, columns: reset ? [] : form.columns } as never,
    })),
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  const cols = form.columns;
  const setCols = (columns: typeof cols) => setForm((p) => ({ ...p, columns }));
  const move = (i: number, by: number) => { const c = [...cols]; const [x] = c.splice(i, 1); c.splice(i + by, 0, x); setCols(c); };
  return (
    <div className="w-full">
      <button type="button" onClick={onClose} className="mb-2 text-sm text-stone-500 hover:text-stone-800">&larr; Files</button>
      <PageHeader title={`${row.label}: columns`} description="Match the agency's own template: the same columns in the same order." />
      <Card className="p-4 sm:p-5">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(false); }}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {row.kind !== "paye" && <Field label={row.kind === "nssf" ? "Your NSSF employer number" : "Your SHA employer number"}><Input value={form.employer_number} onChange={(e) => setForm((p) => ({ ...p, employer_number: e.target.value }))} /></Field>}
            <Field label="File type"><Select value={form.file_type} disabled={form.detailed} onChange={(e) => setForm((p) => ({ ...p, file_type: e.target.value as "csv" | "xlsx" }))}><option value="csv">CSV</option><option value="xlsx">Excel</option></Select></Field>
          </div>
          {row.kind === "nssf" && (
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={form.detailed} onChange={(e) => setForm((p) => ({ ...p, detailed: e.target.checked }))} />
              <span>Use NSSF&apos;s long layout<span className="block text-xs text-stone-500">Your details in the first ten rows, then a row for each tier of each person, as in NSSF&apos;s Return Specifications. The columns below aren&apos;t used.</span></span></label>
          )}
          {!form.detailed && <>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.include_header} onChange={(e) => setForm((p) => ({ ...p, include_header: e.target.checked }))} /> Column names on the first row</label>
            <div className="space-y-2">
              {cols.map((c, i) => (
                <div key={i} className="grid grid-cols-[1.5rem_1fr_auto] items-center gap-2 border-b border-stone-100 pb-2 sm:grid-cols-[1.5rem_1fr_1fr_auto] sm:border-0 sm:pb-0">
                  <span className="text-right text-xs text-stone-500">{i + 1}</span>
                  <Input aria-label={`Name of column ${i + 1}`} value={c.header} onChange={(e) => setCols(cols.map((x, n) => (n === i ? { ...x, header: e.target.value } : x)))} />
                  <Select aria-label={`What column ${i + 1} holds`} className="max-sm:col-start-2" value={c.field} onChange={(e) => setCols(cols.map((x, n) => (n === i ? { ...x, field: e.target.value } : x)))}>
                    {fields.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
                  </Select>
                  <div className="flex max-sm:col-start-3 max-sm:row-start-1">
                    <button type="button" aria-label="Move up" disabled={i === 0} className="p-1.5 text-stone-500 hover:text-stone-800 disabled:opacity-30" onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button>
                    <button type="button" aria-label="Move down" disabled={i === cols.length - 1} className="p-1.5 text-stone-500 hover:text-stone-800 disabled:opacity-30" onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button>
                    <button type="button" aria-label="Remove" className="p-1.5 text-stone-400 hover:text-red-600" onClick={() => setCols(cols.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </div>
              ))}
              <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => setCols([...cols, { header: "", field: "blank" }])}><Plus className="h-4 w-4" /> Add a column</Button>
            </div>
          </>}
          <FormError error={save.error} />
          <div className="flex flex-wrap justify-end gap-2">
            {!row.is_default && <Button type="button" variant="secondary" onClick={() => save.mutate(true)}>Back to MannaBooks&apos;s columns</Button>}
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" loading={save.isPending}>Save</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
