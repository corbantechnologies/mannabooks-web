"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { useState } from "react";

import { Pager, usePage } from "@/components/pager";
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";

const STATUS: Record<string, { label: string; tone: "green" | "red" | "amber" | "blue" | "stone" }> = {
  sent: { label: "Sent", tone: "green" },
  failed: { label: "Failed", tone: "red" },
  queued: { label: "Held for the digest", tone: "blue" },
  digested: { label: "Sent in a digest", tone: "green" },
  skipped: { label: "Not sent (limit or bell only)", tone: "amber" },
  scheduled: { label: "Held until send time", tone: "blue" },
  off: { label: "Switched off", tone: "stone" },
};

export default function AdminEmailsPage() {
  const [kind, setKind] = useState("");
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const qc = useQueryClient();
  const jobs = useQuery({ queryKey: ["platform-jobs"], queryFn: async () => unwrap(await api.GET("/api/v1/platform/jobs/")) });
  const switchKind = useMutation({
    mutationFn: async (body: { kind: string; channel: string }) => unwrap(await api.POST("/api/v1/platform/emails/switch/", { body: body as never })),
    onSuccess: () => { toast.success("Changed for every business"); void qc.invalidateQueries({ queryKey: ["platform-email-summary"] }); },
    onError: (e) => toast.error(e.message),
  });
  const runNow = useMutation({
    mutationFn: async (key: string) => unwrap(await api.POST("/api/v1/platform/jobs/{key}/run/", { params: { path: { key } } })),
    onSuccess: () => { toast.success("Started. Refresh in a moment for the result."); window.setTimeout(() => void qc.invalidateQueries({ queryKey: ["platform-jobs"] }), 4000); },
    onError: (e) => toast.error(e.message),
  });
  const pause = useMutation({
    mutationFn: async ({ key, paused }: { key: string; paused: boolean }) => unwrap(await api.POST("/api/v1/platform/jobs/{key}/pause/", { params: { path: { key } }, body: { paused } })),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["platform-jobs"] }),
    onError: (e) => toast.error(e.message),
  });
  const summary = useQuery({ queryKey: ["platform-email-summary"], queryFn: async () => unwrap(await api.GET("/api/v1/platform/emails/summary/")) });
  const [listPage, setListPage] = usePage([kind, status, search]);
  const list = useQuery({
    queryKey: ["platform-emails", kind, status, search, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/platform/emails/", {
      params: { query: { page: listPage, page_size: 100, kind: kind || undefined, status: status || undefined, search: search || undefined } as never },
    })),
  });
  const s = summary.data;
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full space-y-4">
      <PageHeader title="Emails" description="Every email MannaBooks sent, held for the morning digest or skipped, and each kind of email with this month's numbers. Sign-in, invitation and billing emails are never held." />
      {s && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {([["Sent today", s.sent_today], ["Automatic today", `${s.automated_today}${s.daily_cap != null ? ` of ${s.daily_cap}` : ""}`], ["Sent this month", s.sent_month],
            ["Held for the digest", s.held], ["Failed this month", s.failed_month]] as [string, string | number][]).map(([label, value]) => (
            <Card key={label} className="p-4"><p className="text-xs text-stone-500">{label}</p><p className="break-words text-xl tabular-nums sm:text-2xl">{value}</p></Card>
          ))}
        </div>
      )}
      {s && s.daily_cap == null && (
        <p className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          No daily limit for automatic emails. Set EMAIL_AUTOMATED_DAILY_CAP on the API (for example 60 on a 100-a-day plan) so reminders stop before sign-in emails are refused.
        </p>
      )}
      <Card>
        <div className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Kinds of email</div>
        {summary.isLoading ? <div className="px-4"><Spinner /></div> : summary.error ? <div className="p-4"><ErrorState error={summary.error} /></div> : (
          <Table head={["Kind", "Module", "How it goes", "For every business", "Today", "This month", "Held", "Failed", "Skipped"]}>
            {(s?.kinds ?? []).map((k) => (
              <tr key={k.key} className="hover:bg-stone-50">
                <Td>{k.label}{k.protected && <span className="ml-2"><Badge tone="green">Always sent</Badge></span>}</Td>
                <Td className="capitalize">{k.module}</Td>
                <Td>{k.delivery === "digest" ? "Morning digest" : k.automated ? "Automatic, at once" : "At once"}</Td>
                <Td>{k.automated && !k.protected && k.key !== "digest" ? (
                  <Select className="min-w-40" value={k.staff_channel} disabled={switchKind.isPending} onChange={(e) => switchKind.mutate({ kind: k.key, channel: e.target.value })}>
                    <option value="normal">As each business chose</option><option value="digest">Morning digest</option><option value="app">Only the bell</option><option value="off">Off</option>
                  </Select>) : <span className="text-xs text-stone-500">Always as is</span>}</Td>
                <Td className="text-right tabular-nums">{k.sent_today}</Td>
                <Td className="text-right tabular-nums">{k.sent_month}</Td>
                <Td className="text-right tabular-nums">{k.held}</Td>
                <Td className="text-right tabular-nums">{k.failed_month}</Td>
                <Td className="text-right tabular-nums">{k.skipped_month}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card>
        <div className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Scheduled jobs</div>
        {jobs.isLoading ? <div className="px-4"><Spinner /></div> : jobs.error ? <div className="p-4"><ErrorState error={jobs.error} /></div> : (
          <Table head={["Job", "When", "Last run", "Result", "Runs today", ""]}>
            {(jobs.data ?? []).map((j) => (
              <tr key={j.key} className="hover:bg-stone-50">
                <Td>{j.label}{j.paused && <span className="ml-2"><Badge tone="amber">Paused</Badge></span>}</Td>
                <Td className="whitespace-nowrap text-xs">{j.schedule}</Td>
                <Td className="whitespace-nowrap text-xs text-stone-500">{j.last_run_at ? new Date(j.last_run_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" }) : "Not yet"}</Td>
                <Td className="text-xs">{j.last_ok === false ? <span className="text-red-600">{j.last_result}</span> : j.last_result}</Td>
                <Td className="text-right tabular-nums">{j.runs_today}</Td>
                <Td className="whitespace-nowrap text-right">
                  <Button variant="ghost" className="px-2 py-1" disabled={runNow.isPending} onClick={() => runNow.mutate(j.key)}>Run now</Button>
                  <Button variant="ghost" className="px-2 py-1" disabled={pause.isPending} onClick={() => pause.mutate({ key: j.key, paused: !j.paused })}>{j.paused ? "Resume" : "Pause"}</Button>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <div className="flex flex-wrap gap-2">
        <Select className="max-w-60" value={kind} onChange={(e) => setKind(e.target.value)}>
          <option value="">Every kind</option>
          {(s?.kinds ?? []).map((k) => <option key={k.key} value={k.key}>{k.label}</option>)}
        </Select>
        <Select className="max-w-52" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Any outcome</option>
          {Object.entries(STATUS).map(([v, x]) => <option key={v} value={v}>{x.label}</option>)}
        </Select>
        <Input className="max-w-sm" placeholder="Search address or subject" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? <EmptyState title="No emails" /> : (
          <><Table head={["When", "To", "Subject", "Kind", "Business", "Outcome"]}>
            {rows.map((e) => (
              <tr key={e.id}>
                <Td className="whitespace-nowrap text-stone-500">{new Date(e.created_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</Td>
                <Td className="break-all">{e.to_email}</Td>
                <Td>{e.subject}</Td>
                <Td className="text-xs text-stone-600">{e.kind_label}</Td>
                <Td className="text-xs">{e.workspace_name ?? ""}</Td>
                <Td><Badge tone={STATUS[e.status]?.tone ?? "stone"}>{STATUS[e.status]?.label ?? e.status}</Badge>{e.error && <div className="mt-1 text-xs text-red-600">{e.error}</div>}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={100} /></>
        )}
      </Card>
    </div>
  );
}
