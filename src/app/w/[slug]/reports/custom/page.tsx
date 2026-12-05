"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { SaveReport, ScheduleReport } from "@/components/report-actions";
import { PeriodBar, ReportTable, presetRange, type Preset, type ReportResult } from "@/components/report-view";
import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

type Source = { key: string; label: string; has_dates: boolean; fields: { key: string; label: string; type: string }[] };
type Cond = { field: string; op: string; value: string };
type Design = { source: string; columns: string[]; group_by: string; conditions: Cond[]; name: string };

/** A report of your own: what it is about, the columns, conditions and grouping. Then download, save or schedule it. */
export default function CustomReportPage() {
  const { slug } = useWorkspace();
  const sp = useSearchParams();
  const catalog = useQuery({
    queryKey: ["report-catalog", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/report-center/", { params: { path: { workspace: slug } } })) as unknown as {
      custom_sources: Source[]; saved: { id: string; name: string; params: Design & { preset?: Preset } }[] },
  });
  const saved = catalog.data?.saved.find((s) => s.id === sp.get("saved"));
  const [edit, setEdit] = useState<Design | null>(null);
  const sources = catalog.data?.custom_sources ?? [];
  const d: Design = edit ?? (saved ? { ...saved.params, name: saved.name } : { source: "", columns: [], group_by: "", conditions: [], name: "" });
  const src = sources.find((s) => s.key === d.source);
  const [period, setPeriod] = useState<{ preset: Preset; from: string; to: string; compare: string }>({ preset: saved?.params.preset ?? "this_month", from: "", to: "", compare: "" });
  const [dialog, setDialog] = useState<"" | "save" | "schedule">("");
  const range = presetRange(period.preset, period.from, period.to);
  const runIt = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/report-center/custom/run/", { params: { path: { workspace: slug }, query: range as never }, body: d as never })) as unknown as ReportResult,
  });
  const download = async (format: string) => {
    const res = await fetch(`/api/backend/api/v1/w/${slug}/report-center/custom/run/?from=${range.from}&to=${range.to}&format=${format}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) });
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${d.name || src?.label || "Report"}.${format}`;
    a.click();
  };
  const set = (patch: Partial<Design>) => setEdit({ ...d, ...patch });
  if (catalog.isLoading) return <Spinner />;
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/reports`} className="text-sm text-stone-500 hover:underline">&larr; Reports</Link>
      <PageHeader title={d.name || "Custom report"} guide="reports" description="Choose what the report is about, the columns you want, any conditions, and whether to add it up by one column."
        actions={runIt.data && <ActionMenu primary label="Actions" actions={[
          { label: "Download PDF", onClick: () => void download("pdf") }, { label: "Download Excel", onClick: () => void download("xlsx") },
          { label: "Save this report", onClick: () => setDialog("save") }, { label: "Email it on a schedule", onClick: () => setDialog("schedule") },
        ]} />} />
      <Card className="space-y-4 p-4">
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="About"><Select value={d.source} onChange={(e) => { const s = sources.find((x) => x.key === e.target.value); set({ source: e.target.value, columns: s ? s.fields.slice(0, 5).map((f) => f.key) : [], group_by: "", conditions: [] }); }}>
            <option value="">Choose</option>{sources.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}</Select></Field>
          <Field label="Add up by (optional)" hint="One row per value, with counts and totals"><Select value={d.group_by} disabled={!src} onChange={(e) => set({ group_by: e.target.value })}>
            <option value="">No grouping: every record</option>{(src?.fields ?? []).filter((f) => f.type === "text" || f.type === "date").map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</Select></Field>
          <Field label="Name (optional)"><Input maxLength={150} value={d.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Invoices by branch" /></Field>
        </div>
        {src && (
          <>
            <div>
              <p className="mb-1 text-sm font-medium text-stone-700">Columns</p>
              <div className="flex flex-wrap gap-2">
                {src.fields.map((f) => (
                  <label key={f.key} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${d.columns.includes(f.key) ? "border-brand-600 bg-brand-50" : "border-stone-200"}`}>
                    <input type="checkbox" className="hidden" checked={d.columns.includes(f.key)} onChange={(e) => set({ columns: e.target.checked ? [...d.columns, f.key] : d.columns.filter((c) => c !== f.key) })} />{f.label}
                  </label>
                ))}
              </div>
            </div>
            <div className="space-y-2">
              <p className="text-sm font-medium text-stone-700">Conditions (optional)</p>
              {d.conditions.map((c, i) => (
                <div key={i} className="flex flex-wrap items-center gap-2">
                  <Select className="w-48" aria-label="Field" value={c.field} onChange={(e) => set({ conditions: d.conditions.map((x, j) => (j === i ? { ...x, field: e.target.value } : x)) })}>
                    {src.fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}</Select>
                  <Select className="w-36" aria-label="Condition" value={c.op} onChange={(e) => set({ conditions: d.conditions.map((x, j) => (j === i ? { ...x, op: e.target.value } : x)) })}>
                    <option value="is">is</option><option value="contains">contains</option><option value="over">is more than</option><option value="under">is less than</option></Select>
                  <Input className="w-48" aria-label="Value" value={c.value} onChange={(e) => set({ conditions: d.conditions.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })} />
                  <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => set({ conditions: d.conditions.filter((_, j) => j !== i) })}>Remove</button>
                </div>
              ))}
              <Button type="button" variant="secondary" onClick={() => set({ conditions: [...d.conditions, { field: src.fields[0].key, op: "is", value: "" }] })}>Add a condition</Button>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              {src.has_dates ? <PeriodBar preset={period.preset} from={period.from || range.from} to={period.to || range.to} compare="" showCompare={false} onChange={setPeriod} /> : <span className="text-xs text-stone-500">These records have no dates: all of them are included.</span>}
              <Button disabled={!d.columns.length} loading={runIt.isPending} onClick={() => runIt.mutate()}>Run the report</Button>
            </div>
          </>
        )}
        <FormError error={runIt.error} />
      </Card>
      {runIt.data && <Card>{runIt.isPending ? <Spinner /> : <ReportTable result={runIt.data} />}</Card>}
      {!src && sources.length === 0 && <ErrorState error={new Error("Your role can't see any records to report on.")} />}
      {dialog === "save" && <SaveReport reportKey="custom" params={{ ...d, preset: period.preset }} onClose={() => setDialog("")} />}
      {dialog === "schedule" && <ScheduleReport reportKey="custom" params={d} onClose={() => setDialog("")} />}
    </div>
  );
}
