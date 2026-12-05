"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { ExternalLink, Star } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Badge, Card, ErrorState, Input, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Item = { key: string; title: string; description: string; link: string; period: string; filters: string[] };
type Catalog = {
  modules: { key: string; label: string; reports: Item[] }[];
  saved: { id: string; name: string; report_key: string; params: Record<string, unknown>; shared: boolean; mine: boolean }[];
  schedules: { id: string; title: string; frequency_label: string; recipients: string[]; extra_emails: string; file_format: string; is_active: boolean; last_sent_on: string | null }[];
};
const STAR_KEY = "mb.reports.starred";

function readStars(): string[] {
  try { return JSON.parse(localStorage.getItem(STAR_KEY) ?? "[]"); } catch { return []; }
}

/** Every report in one place, by module: ready-made ones, your saved views, custom reports and what is scheduled to your inbox. */
export default function ReportsPage() {
  const { slug } = useWorkspace();
  const [search, setSearch] = useState("");
  const [stars, setStars] = useState<string[]>(readStars);
  const q = useQuery({
    queryKey: ["report-catalog", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/report-center/", { params: { path: { workspace: slug } } })) as unknown as Catalog,
  });
  const delSaved = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/report-center/saved/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Removed"); void q.refetch(); },
  });
  const delSchedule = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/report-center/schedules/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Schedule stopped"); void q.refetch(); },
  });
  const star = (k: string) => setStars((s) => { const n = s.includes(k) ? s.filter((x) => x !== k) : [...s, k]; try { localStorage.setItem(STAR_KEY, JSON.stringify(n)); } catch { /* not remembered */ } return n; });
  const href = (r: Item) => (r.link ? `/w/${slug}/${r.link}` : `/w/${slug}/reports/${r.key}`);
  const needle = search.trim().toLowerCase();
  const match = (r: Item) => !needle || `${r.title} ${r.description}`.toLowerCase().includes(needle);
  const all = (q.data?.modules ?? []).flatMap((m) => m.reports);
  const starred = all.filter((r) => stars.includes(r.key) && match(r));
  const card = (r: Item) => (
    <div key={r.key} className="group relative rounded-lg border border-stone-200 bg-white p-3 hover:border-stone-300">
      <Link href={href(r)} className="block pr-6">
        <p className="flex items-center gap-1 font-medium text-stone-900">{r.title}{r.link && <ExternalLink className="h-3 w-3 text-stone-400" aria-label="Opens its own page" />}</p>
        <p className="mt-0.5 text-xs text-stone-500">{r.description}</p>
      </Link>
      <button type="button" aria-label={stars.includes(r.key) ? "Unstar" : "Star"} onClick={() => star(r.key)} className="absolute right-2 top-2 text-stone-300 hover:text-amber-500">
        <Star className={`h-4 w-4 ${stars.includes(r.key) ? "fill-amber-400 text-amber-500" : ""}`} />
      </button>
    </div>
  );
  return (
    <div className="w-full space-y-6">
      <PageHeader title="Reports" guide="reports"
        description="Every report in one place. Pick any period, compare it with the one before or last year, filter it, open the documents behind each figure, download it as PDF or Excel, save it, or have it emailed on a schedule."
        actions={<ActionMenu primary label="Actions" actions={[{ label: "Build a custom report", href: `/w/${slug}/reports/custom` }, { label: "Financial statements", href: `/w/${slug}/accounting/reports` }]} />} />
      <div className="max-w-sm"><Input placeholder="Find a report" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      {q.isLoading ? <Spinner /> : q.error || !q.data ? <ErrorState error={q.error} /> : (
        <>
          {starred.length > 0 && <section><h2 className="mb-2 text-sm font-semibold text-stone-600">Starred</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{starred.map(card)}</div></section>}
          {q.data.saved.length > 0 && !needle && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">Saved</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {q.data.saved.map((s) => (
                  <Card key={s.id} className="flex items-start justify-between gap-2 p-3">
                    <Link className="min-w-0" href={s.report_key === "custom" ? `/w/${slug}/reports/custom?saved=${s.id}` : `/w/${slug}/reports/${s.report_key}?saved=${s.id}`}>
                      <p className="truncate font-medium text-brand-700">{s.name}</p><p className="text-xs text-stone-500">{s.report_key === "custom" ? "Custom report" : all.find((r) => r.key === s.report_key)?.title}{s.shared ? " · shared" : ""}</p>
                    </Link>
                    {s.mine && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => delSaved.mutate(s.id)}>Remove</button>}
                  </Card>
                ))}
              </div>
            </section>
          )}
          {q.data.modules.map((m) => {
            const list = m.reports.filter(match);
            return list.length ? <section key={m.key}><h2 className="mb-2 text-sm font-semibold text-stone-600">{m.label}</h2><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{list.map(card)}</div></section> : null;
          })}
          {q.data.schedules.length > 0 && (
            <section>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">Scheduled to email</h2>
              <Card>
                <ul className="divide-y divide-stone-100 text-sm">
                  {q.data.schedules.map((x) => (
                    <li key={x.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                      <span className="font-medium">{x.title}</span><Badge>{x.frequency_label}</Badge><Badge>{x.file_format.toUpperCase()}</Badge>
                      <span className="min-w-0 flex-1 text-xs text-stone-500">to {[...x.recipients, ...(x.extra_emails ? [x.extra_emails] : [])].join(", ")}{x.last_sent_on ? ` · last sent ${fmtDate(x.last_sent_on)}` : ""}</span>
                      <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => delSchedule.mutate(x.id)}>Stop</button>
                    </li>
                  ))}
                </ul>
              </Card>
            </section>
          )}
        </>
      )}
    </div>
  );
}
