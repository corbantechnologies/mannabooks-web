"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate, todayIso } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

const TONE: Record<string, "amber" | "green" | "red" | "stone"> = { requested: "amber", approved: "green", declined: "red", ended: "stone", cancelled: "stone" };

/**
 * Stand-ins: someone in charge for you while you're away (your department, your team and the approvals waiting on you), for the
 * dates you set. Your supervisor, department or group head, or HR approves it.
 */
export default function StandInsPage() {
  const { slug, can, context } = useWorkspace();
  const hr = can("employees.manage") || can("leave.manage");
  const list = useQuery({ queryKey: ["stand-ins", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/stand-ins/", wsPath(slug))) });
  const [asking, setAsking] = useState(false);
  const [scopeOpen, setScopeOpen] = useState(false);
  const [declining, setDeclining] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const act = useMutation({
    mutationFn: async ({ id, action, body }: { id: string; action: "decide" | "end"; body?: object }) =>
      unwrap(await api.POST("/api/v1/w/{workspace}/departments/stand-ins/{id}/{action}/", { params: { path: { workspace: slug, id, action } }, body: (body ?? {}) as never })),
    onSuccess: (s) => { toast.success(s.status_label); setDeclining(null); setNote(""); },
    onError: (e) => toast.error(e.message),
  });
  const all = list.data ?? [];
  const waiting = all.filter((s) => s.can_decide);
  const rows = [...waiting, ...all.filter((s) => !s.can_decide)];  // the ones waiting for you first
  const me = context.employee_id;
  return (
    <div className="w-full">
      <PageHeader title="Stand-ins" guide="departments"
        description="Going on leave or travelling? Name someone to be in charge for you: your department, your team and the approvals waiting on you, for the dates you set. It's approved by your supervisor, department or group head, or HR, and ends by itself."
        actions={<ActionMenu actions={[
          { label: hr ? "Set a stand-in" : "Ask for a stand-in", onClick: () => setAsking(true), hidden: !me && !hr },
          { label: "What a stand-in takes over", onClick: () => setScopeOpen(true), hidden: !can("workspace.manage") && !hr },
        ]} />} />
      {waiting.length > 0 && <p className="mb-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">{waiting.length} waiting for your approval: Approve or Decline below.</p>}
      <Card>
        {list.isLoading ? <div className="p-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No stand-ins yet">Ask for one before you go away; whoever you name is told once it&apos;s approved.</EmptyState>
        ) : (
          <Table head={["Away", "Stands in", "Dates", "Takes over", "Status", ""]}>
            {rows.map((s) => (
              <tr key={s.id}>
                <Td className="font-medium">{s.absent_name}{s.reason && <span className="block text-xs font-normal text-stone-500">{s.reason}</span>}</Td>
                <Td>{s.stand_in_name}</Td>
                <Td className="whitespace-nowrap text-sm">{fmtDate(s.start_date)} to {fmtDate(s.end_date)}</Td>
                <Td className="text-xs text-stone-600">{s.covers.join("; ")}</Td>
                <Td><Badge tone={TONE[s.status ?? "requested"]}>{s.status_label}</Badge>{s.note && <span className="block text-xs text-stone-500">{s.note}</span>}</Td>
                <Td className="space-x-2 whitespace-nowrap text-right">
                  {s.can_decide && <>
                    <Button variant="secondary" className="px-2 py-1" onClick={() => setDeclining(s.id)}>Decline</Button>
                    <Button className="px-2 py-1" loading={act.isPending} onClick={() => act.mutate({ id: s.id, action: "decide", body: { approve: true } })}>Approve</Button>
                  </>}
                  {s.can_end && <button type="button" className="text-xs text-red-700 hover:underline"
                    onClick={() => void ask(s.status === "requested" ? "Withdraw this request?" : "End this stand-in now?").then((ok) => ok && act.mutate({ id: s.id, action: "end" }))}>
                    {s.status === "requested" ? "Withdraw" : "End now"}</button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {asking && <AskStandIn hr={hr} onClose={() => setAsking(false)} />}
      {scopeOpen && <ScopeSetting onClose={() => setScopeOpen(false)} />}
      <Modal open={declining !== null} title="Decline the stand-in" onClose={() => setDeclining(null)}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (declining) act.mutate({ id: declining, action: "decide", body: { approve: false, note } }); }}>
          <Field label="Why"><Input required value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setDeclining(null)}>Cancel</Button><Button type="submit" variant="danger" loading={act.isPending}>Decline</Button></div>
        </form>
      </Modal>
    </div>
  );
}

function AskStandIn({ hr, onClose }: { hr: boolean; onClose: () => void }) {
  const { slug } = useWorkspace();
  // everyone on the staff list, whatever their department: anyone may stand in
  const colleagues = useQuery({ queryKey: ["stand-in-people", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/stand-ins/people/", wsPath(slug))) });
  const people = { employees: (colleagues.data ?? []).map((p) => ({ value: p.id, label: `${p.name}${p.department ? `, ${p.department}` : ""}${p.job_title ? ` (${p.job_title})` : ""}`, me: p.is_me })) };
  const [f, setF] = useState({ absent_id: "", stand_in_id: "", start_date: todayIso(), end_date: todayIso(), reason: "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/departments/stand-ins/", { ...wsPath(slug), body: { ...f, absent_id: f.absent_id || undefined } as never })),
    onSuccess: (s) => { toast.success(s.status === "approved" ? "Stand-in set" : "Sent for approval"); onClose(); },
  });
  return (
    <Modal open title={hr ? "Set a stand-in" : "Ask for a stand-in"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {hr && <Field label="Who is away" hint="Blank: you"><Select value={f.absent_id} onChange={(e) => setF({ ...f, absent_id: e.target.value })}>
          <option value="">Me</option>{people.employees.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></Field>}
        <Field label="Who stands in" hint="They act for the person away: department, team and approvals"><Select required value={f.stand_in_id} onChange={(e) => setF({ ...f, stand_in_id: e.target.value })}>
          <option value="">Choose</option>{people.employees.filter((o) => !o.me || hr).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</Select></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="From"><Input type="date" required value={f.start_date} onChange={(e) => setF({ ...f, start_date: e.target.value })} /></Field>
          <Field label="To"><Input type="date" required value={f.end_date} onChange={(e) => setF({ ...f, end_date: e.target.value })} /></Field>
        </div>
        <Field label="Reason (optional)"><Input maxLength={255} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} placeholder="e.g. Annual leave" /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>{hr ? "Set it" : "Send for approval"}</Button></div>
      </form>
    </Modal>
  );
}

/** Admins choose what a stand-in takes over: everything the absent person does (the default), or only their team and approvals. */
function ScopeSetting({ onClose }: { onClose: () => void }) {
  const { slug, context } = useWorkspace();
  const [scope, setScope] = useState(String((context.workspace as { stand_in_scope?: string }).stand_in_scope ?? "everything"));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/", { ...wsPath(slug), body: { stand_in_scope: scope } as never })),
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  return (
    <Modal open title="What a stand-in takes over" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        {[["everything", "Everything they do (recommended)", "The absent person's role and permissions, their departments and team, their approvals, and what they own: portfolios, registers, tasks and alerts. Never their own payslips, leave, profile or personal goals."],
          ["team", "Only their team and approvals", "Leading their departments and direct reports, and approvals waiting on them. Their role's permissions are not handed over."]].map(([v, l, h]) => (
          <label key={v} className="flex items-start gap-2 text-sm">
            <input type="radio" name="scope" className="mt-1" checked={scope === v} onChange={() => setScope(v)} />
            <span><span className="font-medium">{l}</span><span className="block text-xs text-stone-500">{h}</span></span>
          </label>
        ))}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
