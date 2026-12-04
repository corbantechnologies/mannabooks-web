"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Settings2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { ApprovalChain, DecideModal, NudgeButton } from "@/components/approval-panel";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { APPROVAL_STATUS, type ApprovalRequest } from "@/lib/api/control";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const BOXES = [
  { key: "waiting", label: "Waiting for me" },
  { key: "mine", label: "I asked" },
  { key: "all", label: "Everything", perm: "approvals.view" },
] as const;

export default function ApprovalsPage() {
  const { slug, can } = useWorkspace();
  const [box, setBox] = useState<"waiting" | "mine" | "all">("waiting");
  const [deciding, setDeciding] = useState<{ req: ApprovalRequest; decision: "approved" | "rejected" } | null>(null);
  const list = useQuery({
    queryKey: ["approvals", slug, box],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/approvals/", { params: { path: { workspace: slug }, query: { box, page_size: 100 } } })),
  });
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader title="Approvals" description="Orders, vouchers, payroll and budgets that need someone's go-ahead, level by level." guide="approvals"
        actions={can("approvals.view") && <Link href={`/w/${slug}/approvals/rules`}><Button variant="secondary"><Settings2 className="h-4 w-4" /> Rules</Button></Link>} />
      <div className="mb-4 flex gap-1 overflow-x-auto border-b border-stone-200">
        {BOXES.filter((b) => !("perm" in b) || can(b.perm)).map((b) => (
          <button key={b.key} onClick={() => setBox(b.key)}
            className={clsx("shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm", box === b.key ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-stone-500 hover:text-stone-800")}>
            {b.label}{b.key === "waiting" && box === "waiting" && rows.length > 0 ? ` (${rows.length})` : ""}
          </button>
        ))}
      </div>
      {box === "waiting" && <TasksToCheck />}
      {box === "waiting" && <StandInsToDecide />}
      {box === "waiting" && <WaitingElsewhere />}
      {list.isLoading ? <Spinner /> : list.error ? <ErrorState error={list.error} /> : rows.length === 0 ? (
        <Card><EmptyState title={box === "waiting" ? "Nothing is waiting for you" : "No requests"}>{box === "waiting" ? "When something needs your approval it shows here, and you get an email." : null}</EmptyState></Card>
      ) : (
        <div className="space-y-3">
          {rows.map((r) => (
            <Card key={r.id} className="space-y-3 p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/w/${slug}${r.link}`} className="font-medium text-stone-900 hover:underline">{r.document_label} {r.document_number}</Link>
                    <Badge tone={APPROVAL_STATUS[r.status ?? "pending"].tone}>{APPROVAL_STATUS[r.status ?? "pending"].label}</Badge>
                  </div>
                  <p className="text-sm text-stone-600">{r.summary}</p>
                  {r.note && <p className="mt-1 max-w-xl whitespace-pre-line rounded-md bg-stone-50 px-3 py-2 text-sm text-stone-700">{r.note}</p>}
                  <p className="text-xs text-stone-500">Asked by {r.requested_by_name} on {fmtDate(r.created_at)}</p>
                </div>
                <div className="text-right">
                  <p className="font-mono text-lg font-semibold">{fmt(r.amount)}</p>
                  {r.status === "pending" && r.can_nudge && !r.can_decide && <div className="mt-2"><NudgeButton id={r.id} nudgedAt={r.nudged_at} /></div>}
                  {r.can_decide && (
                    <div className="mt-2 flex gap-2">
                      <Button variant="secondary" onClick={() => setDeciding({ req: r, decision: "rejected" })}>Don&apos;t approve</Button>
                      <Button onClick={() => setDeciding({ req: r, decision: "approved" })}>Approve</Button>
                    </div>
                  )}
                </div>
              </div>
              <ApprovalChain req={r} />
              {r.steps.filter((s) => s.comment).map((s) => <p key={s.id} className="text-sm text-stone-600"><span className="font-medium">{s.decided_by_name}:</span> {s.comment}</p>)}
            </Card>
          ))}
        </div>
      )}
      <DecideModal req={deciding?.req ?? null} decision={deciding?.decision ?? "approved"} onClose={() => setDeciding(null)} />
    </div>
  );
}

/** Tasks this person gave that are done and waiting for their check: signing off work, next to signing off documents. */
function TasksToCheck() {
  const { slug } = useWorkspace();
  const q = useQuery({
    queryKey: ["tasks", slug, "to_check", true],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/", { params: { path: { workspace: slug }, query: { box: "to_check", open: true, page_size: 200 } as never } })),
  });
  const rows = q.data?.results ?? [];
  if (!rows.length) return null;
  return (
    <section className="mb-5">
      <h2 className="mb-2 text-sm font-semibold">Tasks done, waiting for your check ({rows.length})</h2>
      <Card className="divide-y divide-stone-100">
        {rows.map((t) => (
          <Link key={t.id} href={`/w/${slug}/tasks/${t.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-stone-50">
            <span className="min-w-0 flex-1 font-medium text-stone-900">{t.title}</span>
            <span className="text-stone-500">{t.assigned_to_name ?? t.department_name}{t.done_at ? `, done ${fmtDate(t.done_at)}` : ""}</span>
            {t.done_late && <Badge tone="amber">Late</Badge>}
            <span className="text-brand-700">Check &rarr;</span>
          </Link>
        ))}
      </Card>
    </section>
  );
}

/** Stand-ins asking for your approval: someone going away, and who they want in charge. */
function StandInsToDecide() {
  const { slug } = useWorkspace();
  const q = useQuery({ queryKey: ["stand-ins", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/stand-ins/", { params: { path: { workspace: slug } } })) });
  const rows = (q.data ?? []).filter((s) => s.can_decide);
  if (!rows.length) return null;
  return (
    <section className="mb-5">
      <h2 className="mb-2 text-sm font-semibold">Stand-ins waiting for your approval ({rows.length})</h2>
      <Card className="divide-y divide-stone-100">
        {rows.map((s) => (
          <Link key={s.id} href={`/w/${slug}/stand-ins`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm hover:bg-stone-50">
            <span className="min-w-0 flex-1 font-medium text-stone-900">{s.stand_in_name} for {s.absent_name}</span>
            <span className="text-stone-500">{fmtDate(s.start_date)} to {fmtDate(s.end_date)}</span>
            <span className="text-brand-700">Decide &rarr;</span>
          </Link>
        ))}
      </Card>
    </section>
  );
}

type Elsewhere = { kind: string; label: string; number: string; summary: string; amount: string | null; since: string | null; link: string };

/** Vouchers, claims, leave and advances waiting for you with no approval rule behind them: they wait here too. */
function WaitingElsewhere() {
  const { slug } = useWorkspace();
  const q = useQuery({
    queryKey: ["approvals-elsewhere", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/approvals/elsewhere/", { params: { path: { workspace: slug } } })) as unknown as Elsewhere[],
  });
  const rows = q.data ?? [];
  if (!rows.length) return null;
  return (
    <Card className="mb-4">
      <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Also waiting for you ({rows.length})</h2>
      <ul className="divide-y divide-stone-100">
        {rows.map((r, i) => (
          <li key={i}>
            <Link href={`/w/${slug}${r.link}`} className="flex flex-wrap items-center gap-3 px-4 py-2.5 text-sm hover:bg-stone-50">
              <Badge>{r.label}</Badge>
              {r.number && <span className="font-mono text-xs">{r.number}</span>}
              <span className="min-w-0 flex-1 text-stone-700">{r.summary}</span>
              {r.amount != null && <span className="font-mono">{Number(r.amount).toLocaleString("en-KE", { minimumFractionDigits: 2 })}</span>}
              {r.since && <span className="text-xs text-stone-500">{new Date(r.since).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
