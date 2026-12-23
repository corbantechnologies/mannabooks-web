"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { MoveDue, RequestDetails } from "@/components/report-dates";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { REPORT_FREQUENCIES, REPORT_STATUS, type ReportSubmission, downloadFile, dueText } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useFormFlag } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";
import { ask } from "@/components/confirm";
import { ReportRecipients } from "@/components/report-recipients";

const notIn = (s: ReportSubmission) => s.status !== "submitted" && s.status !== "accepted";

/** The due date most of a round has: someone given more time on their own shows theirs beside their name. */
function dueOf(list: ReportSubmission[]): string {
  const n = new Map<string, number>();
  for (const s of list) n.set(s.due_date, (n.get(s.due_date) ?? 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1] || b[0].localeCompare(a[0]))[0]?.[0] ?? "";
}

export default function ReportRequestPage() {
  const { slug } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const path = { params: { path: { workspace: slug, id } } };
  const [changing, setChanging] = useState(false);
  const [editing, setEditing] = useFormFlag("details");
  const [moving, setMoving] = useState<string | null>(null);
  const req = useQuery({ queryKey: ["report-request", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/report-requests/{id}/", path)) });
  const subs = useQuery({
    queryKey: ["report-submissions", slug, "request", id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/report-submissions/", { params: { path: { workspace: slug }, query: { request: id, box: "all", page_size: 500 } } })),
  });
  const update = useMutation({
    mutationFn: async (status: "active" | "closed") => unwrap(await api.PATCH("/api/v1/w/{workspace}/report-requests/{id}/", { ...path, body: { status } })),
    onSuccess: (r) => toast.success(r.status === "closed" ? "Request closed: no more rounds" : "Request reopened"),
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/report-requests/{id}/", path)),
    onSuccess: () => { toast.success("Request deleted"); router.replace(`/w/${slug}/work-reports`); },
    onError: (e) => toast.error(e.message),
  });
  if (req.isLoading) return <Spinner />;
  if (req.error) return <ErrorState error={req.error} />;
  const r = req.data!;
  const rounds = new Map<string, NonNullable<typeof subs.data>["results"]>();
  for (const s of subs.data?.results ?? []) { const k = s.round_date ?? s.due_date; rounds.set(k, [...(rounds.get(k) ?? []), s]); }
  const order = [...rounds.keys()].sort().reverse();
  const latest = order[0];
  if (editing && r.can_change) return <RequestDetails req={r} onClose={() => setEditing(false)} />;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/work-reports`} className="text-sm text-stone-500 hover:underline">&larr; Work reports</Link>
      <PageHeader title={r.title} description={`${REPORT_FREQUENCIES.find((f) => f.value === r.frequency)?.label}, from ${r.assignee_names.join(", ")}`} guide="work-reports"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Change details and schedule", onClick: () => setEditing(true), hidden: !r.can_change },
          { label: "Change who", onClick: () => setChanging(true), hidden: !r.can_change },
          { label: "Download the template", hidden: !r.has_template, onClick: () => { downloadFile(`/api/v1/w/${slug}/report-requests/${id}/template/`, r.template_name ?? "template").catch((e) => toast.error(e.message)); } },
          { label: r.status === "active" ? "Close: no more rounds" : "Reopen", onClick: () => update.mutate(r.status === "active" ? "closed" : "active"), hidden: !r.can_change },
          { label: "Delete", danger: true, hidden: !r.can_change, onClick: () => { void ask("Delete this request?").then((ok) => ok && remove.mutate()); } },
        ]} />} />
      <p className="-mt-3 mb-4 text-sm text-stone-600">For {r.requested_by_name ?? "you"}{r.copy_to_names.length ? `, also to ${r.copy_to_names.join(", ")}` : ""}.{r.next_due_date ? ` The next one is due ${dueText(r.next_due_date, r.due_time, fmtDate).replace(/^due /i, "")}.` : ""}</p>
      {moving && <MoveDue requestId={r.id} round={moving} current={dueOf(rounds.get(moving) ?? [])} people={(rounds.get(moving) ?? []).filter(notIn).map((s) => ({ id: s.employee_id, name: s.employee_name }))}
        later={moving === latest && r.status === "active" && (r.frequency === "weekly" || r.frequency === "monthly")} onClose={() => setMoving(null)} />}
      {changing && <ReportRecipients req={{ id: r.id, people: r.people as { id: string; name: string }[], requested_by_name: r.requested_by_name, copy_to_names: r.copy_to_names }} open onClose={() => setChanging(false)} />}
      {r.instructions && <Card className="mb-4 p-4"><p className="whitespace-pre-line text-sm text-stone-700">{r.instructions}</p></Card>}
      {subs.isLoading ? <Spinner /> : rounds.size === 0 ? <Card><EmptyState title="No rounds yet" /></Card> : order.map((due) => [due, rounds.get(due)!] as const).map(([due, list]) => (
        <div key={due} className="mb-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-semibold">Due {fmtDate(dueOf(list))}{list[0]?.period_label ? `, ${list[0].period_label}` : ""}{dueOf(list) !== due && <span className="ml-2 text-xs font-normal text-stone-500">moved from {fmtDate(due)}</span>}</h2>
            {r.can_change && list.some(notIn) && <button type="button" className="text-sm font-medium text-brand-700 hover:underline" onClick={() => setMoving(due)}>Change due date</button>}
          </div>
          <Card>
            <Table head={["Person", "Status", "Submitted", ""]}>
              {list.map((s) => (
                <tr key={s.id} className="hover:bg-stone-50">
                  <Td>{s.employee_name}{s.due_date !== dueOf(list) && <span className="block text-xs text-stone-500">Due {fmtDate(s.due_date)}</span>}</Td>
                  <Td><Badge tone={REPORT_STATUS[s.status ?? "pending"].tone}>{REPORT_STATUS[s.status ?? "pending"].label}</Badge>{s.submitted_late && <span className="ml-1 text-xs text-red-700">late</span>}</Td>
                  <Td className="text-xs">{s.submitted_at ? fmtDate(s.submitted_at) : "-"}</Td>
                  <Td className="text-right"><Link href={`/w/${slug}/work-reports/submissions/${s.id}`}><Button variant="ghost">{s.can_review ? "Review" : "Open"}</Button></Link></Td>
                </tr>
              ))}
            </Table>
          </Card>
        </div>
      ))}
    </div>
  );
}
