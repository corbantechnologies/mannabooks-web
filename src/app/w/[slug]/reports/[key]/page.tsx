"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { SaveReport, ScheduleReport } from "@/components/report-actions";
import { PeriodBar, ReportFilters, ReportTable, presetRange, type Preset, type ReportResult } from "@/components/report-view";
import { Card, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";
import { openFile } from "@/lib/download";

type Item = { key: string; title: string; description: string; link: string; period: string; filters: string[] };

/** One ready-made report: period and comparison, filters, the table with drill-down, downloads, save and schedule. */
export default function ReportPage() {
  const { slug } = useWorkspace();
  const { key } = useParams<{ key: string }>();
  const router = useRouter();
  const sp = useSearchParams();
  const catalog = useQuery({
    queryKey: ["report-catalog", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/report-center/", { params: { path: { workspace: slug } } })) as unknown as {
      modules: { reports: Item[] }[]; saved: { id: string; params: Record<string, unknown> }[] },
  });
  const saved = catalog.data?.saved.find((s) => s.id === sp.get("saved"))?.params as { filters?: Record<string, string>; preset?: Preset; compare?: string } | undefined;
  const initialFilters: Record<string, string> = {};
  sp.forEach((v, k) => { if (!["from", "to", "compare", "saved", "preset"].includes(k)) initialFilters[k] = v; });
  const [state, setState] = useState<{ preset: Preset; from: string; to: string; compare: string } | null>(null);
  const [filtersEdit, setFilters] = useState<Record<string, string> | null>(null);
  const [dialog, setDialog] = useState<"" | "save" | "schedule">("");
  const item = catalog.data?.modules.flatMap((m) => m.reports).find((r) => r.key === key);
  const p = state ?? { preset: (sp.get("from") ? "range" : saved?.preset ?? (item?.period === "range" ? "this_month" : "today")) as Preset, from: sp.get("from") ?? "", to: sp.get("to") ?? "", compare: saved?.compare ?? sp.get("compare") ?? "" };
  const filters = filtersEdit ?? { ...(saved?.filters ?? {}), ...initialFilters };
  const range = item?.period === "range" ? presetRange(p.preset, p.from, p.to) : { from: p.to || presetRange("today", "", "").to, to: p.to || presetRange("today", "", "").to };
  const query = { from: range.from, to: range.to, ...(p.compare && item?.period === "range" ? { compare: p.compare } : {}), ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)) };
  const q = useQuery({
    queryKey: ["report", slug, key, query], enabled: Boolean(item && !item.link),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/report-center/run/{key}/", { params: { path: { workspace: slug, key }, query: query as never } })) as unknown as ReportResult,
  });
  if (catalog.isLoading) return <Spinner />;
  if (!item) return <ErrorState error={new Error("This report isn't there, or your role can't see it.")} />;
  if (item.link) return <Card className="p-6 text-sm">{item.title} has its own page. <Link className="text-brand-700 hover:underline" href={`/w/${slug}/${item.link}`}>Open it</Link></Card>;
  const qs = new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString();
  const download = (format: string) => void openFile(`/api/backend/api/v1/w/${slug}/report-center/run/${key}/?${qs}&format=${format}`);
  const drill = (report: string, f: Record<string, string>) => router.push(`/w/${slug}/reports/${report}?${new URLSearchParams({ from: range.from, to: range.to, ...f }).toString()}`);
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/reports`} className="text-sm text-stone-500 hover:underline">&larr; Reports</Link>
      <PageHeader title={item.title} description={item.description} guide="reports"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Download PDF", onClick: () => download("pdf") },
          { label: "Download Excel", onClick: () => download("xlsx") },
          { label: "Save this view", onClick: () => setDialog("save") },
          { label: "Email it on a schedule", onClick: () => setDialog("schedule") },
        ]} />} />
      <div className="flex flex-wrap items-center gap-3">
        {item.period !== "none" && <PeriodBar preset={p.preset} from={p.from || range.from} to={p.to || range.to} compare={p.compare} asOf={item.period === "as_of"} onChange={setState} />}
        <ReportFilters keys={item.filters} values={filters} onChange={setFilters} />
      </div>
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error || !q.data ? <div className="p-4"><ErrorState error={q.error} /></div> : (
          <>
            <ReportTable result={q.data} onDrill={drill} />
            {q.data.note && <p className="border-t border-stone-100 px-4 py-2 text-sm text-stone-600">{q.data.note}</p>}
          </>
        )}
      </Card>
      {dialog === "save" && <SaveReport reportKey={key} params={{ filters, preset: p.preset, compare: p.compare }} onClose={() => setDialog("")} />}
      {dialog === "schedule" && <ScheduleReport reportKey={key} params={{ filters, compare: p.compare }} onClose={() => setDialog("")} />}
    </div>
  );
}
