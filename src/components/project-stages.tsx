"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Attachments } from "@/components/attachments";
import { Badge, Button, Card, ErrorState, Field, FormError, Input, Modal, Select, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useAssignees } from "@/lib/api/crm";
import type { ProjectStage } from "@/lib/api/types";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const TONE = { open: "stone", submitted: "amber", approved: "green" } as const;
type Action = "send" | "sign_off" | "send_back" | "invoice";
const DONE: Record<Action, string> = { send: "Sent for sign-off", sign_off: "Signed off", send_back: "Open again", invoice: "Draft invoice made" };

export function useStages(projectId: string) {
  const { slug } = useWorkspace();
  return useQuery({ queryKey: ["project-stages", slug, projectId],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/projects/{id}/stages/", { params: { path: { workspace: slug, id: projectId } } })) });
}

/** Each stage: what it is worth, who signs it off, and the next thing to do. Without a project it acts through the person's own stages. */
export function StageRows({ rows, projectId }: { rows: ProjectStage[]; projectId?: string }) {
  const { slug, can } = useWorkspace();
  const [doing, setDoing] = useState<{ stage: ProjectStage; action: Exclude<Action, "invoice"> } | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const act = useMutation({
    mutationFn: async ({ id, note = "", client_name = "", ...rest }: { id: string; action: Action; note?: string; client_name?: string; client_signed_on?: string | null }): Promise<unknown> => {
      const body = { ...rest, note, client_name };
      return projectId
        ? unwrap(await api.POST("/api/v1/w/{workspace}/projects/{id}/stages/{stage_pk}/action/", { params: { path: { workspace: slug, id: projectId, stage_pk: id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/project-stages/{stage_pk}/action/", { params: { path: { workspace: slug, stage_pk: id } }, body }));
    },
    onSuccess: (_, v) => { toast.success(DONE[v.action]); setDoing(null); },
    onError: (e, v) => { if (v.action === "invoice") toast.error(e.message); },
  });
  const start = (stage: ProjectStage, action: Exclude<Action, "invoice">) => { act.reset(); setDoing({ stage, action }); };
  return (
    <>
      <ol className="divide-y divide-stone-100">
        {rows.map((s) => (
          <li key={s.id} className="space-y-2 px-4 py-3 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div className="min-w-0 flex-1 basis-60">
                <p className="font-medium text-stone-900">{s.order}. {s.name} <Badge tone={TONE[s.status]}>{s.status_label}</Badge></p>
                <p className="text-xs text-stone-500">{[Number(s.percent) ? `${Number(s.percent)}% of the contract` : "", s.due_on ? `due ${fmtDate(s.due_on)}` : "", s.assignee_name ? `done by ${s.assignee_name}` : "",
                  `signed off by ${s.approver_name || "the project manager"}`, s.bill_after ? "" : "invoiced up front"].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="sm:text-right">
                {s.amount !== null && <p className="font-mono font-medium">{fmt(s.amount)}</p>}
                {s.invoice_id && (can("invoices.view") ? <Link className="text-xs text-brand-700 hover:underline" href={`/w/${slug}/sales/invoices/${s.invoice_id}`}>{s.invoice_number} · {s.invoice_status}</Link>
                  : <span className="text-xs text-stone-500">Invoiced</span>)}
              </div>
            </div>
            {s.description && <p className="whitespace-pre-line text-stone-700">{s.description}</p>}
            {s.status === "submitted" && <p className="text-xs text-stone-600">Sent by {s.submitted_by_name || "someone"}, {fmtDate(s.submitted_at ?? "")}.</p>}
            {s.status === "approved" && <p className="text-xs text-stone-600">Signed off by {s.approved_by_name || "someone"}, {fmtDate(s.approved_at ?? "")}.{s.client_name && ` ${s.client_name} signed for the client on ${fmtDate(s.client_signed_on ?? "")}.`}</p>}
            {s.waiting_for && <p className="text-xs text-stone-500">{s.waiting_for}</p>}
            <div className="flex flex-wrap items-center gap-2">
              {s.can_send && <Button variant="secondary" onClick={() => start(s, "send")}>Send for sign-off</Button>}
              {s.can_sign && <><Button onClick={() => start(s, "sign_off")}>Sign off</Button><Button variant="secondary" onClick={() => start(s, "send_back")}>Send back</Button></>}
              {s.can_invoice && <Button variant={s.status === "approved" ? "primary" : "secondary"} loading={act.isPending && act.variables?.action === "invoice" && act.variables.id === s.id} onClick={() => act.mutate({ id: s.id!, action: "invoice" })}>Make the invoice</Button>}
              <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => setOpen(open === s.id ? null : s.id!)}>{open === s.id ? "Hide files and history" : "Files and history"}</button>
              {s.can_reopen && <button type="button" className="text-xs text-stone-600 hover:underline" onClick={() => start(s, "send_back")}>Open it again</button>}
            </div>
            {open === s.id && (
              <div className="space-y-2 pt-1">
                <Attachments docType="project_stage" id={s.id!} side="signed" canAdd />
                {s.history.length === 0 ? <p className="text-xs text-stone-500">Nothing has happened yet.</p> : (
                  <ul className="space-y-1 text-xs text-stone-600">{s.history.map((h, i) => <li key={i}>{fmtDate(h.at)}: {h.text}{h.by && ` by ${h.by}`}{h.note && `. "${h.note}"`}</li>)}</ul>
                )}
              </div>
            )}
          </li>
        ))}
      </ol>
      {doing && <StageDialog key={doing.stage.id + doing.action} {...doing} pending={act.isPending} error={act.error} onClose={() => setDoing(null)}
        onSave={(body) => act.mutate({ id: doing.stage.id!, action: doing.action, ...body })} />}
    </>
  );
}

/** The contract's stages on the project's page. */
export function ProjectStages({ projectId, onEdit }: { projectId: string; onEdit: () => void }) {
  const { can } = useWorkspace();
  const q = useStages(projectId);
  const manage = can("projects.manage");
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorState error={q.error} />;
  const rows = q.data?.stages ?? [];
  if (!rows.length) {
    return manage ? (
      <Card className="mb-4 flex flex-wrap items-center justify-between gap-3 p-4 text-sm">
        <p className="min-w-0 flex-1 text-stone-600"><span className="font-medium text-stone-900">Contract stages.</span> Split the contract into parts, such as 30% on design. Each is signed off before it is invoiced.</p>
        <Button variant="secondary" onClick={onEdit}>Set up stages</Button>
      </Card>
    ) : null;
  }
  const done = rows.filter((s) => s.status === "approved").length;
  return (
    <Card className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-2.5">
        <h2 className="text-sm font-semibold">Contract stages <span className="font-normal text-stone-500">({done} of {rows.length} signed off)</span></h2>
        {manage && <button type="button" className="text-sm text-brand-700 hover:underline" onClick={onEdit}>Change the stages</button>}
      </div>
      <StageRows rows={rows} projectId={projectId} />
    </Card>
  );
}

function StageDialog({ stage: s, action, pending, error, onClose, onSave }: {
  stage: ProjectStage; action: "send" | "sign_off" | "send_back"; pending: boolean; error: unknown; onClose: () => void;
  onSave: (b: { note: string; client_name?: string; client_signed_on?: string | null }) => void;
}) {
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [on, setOn] = useState("");
  const back = action === "send_back";
  const reopen = back && s.status === "approved";
  const title = action === "send" ? "Send for sign-off" : action === "sign_off" ? "Sign off" : reopen ? "Open again" : "Send back";
  return (
    <Modal open title={`${title}: ${s.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSave({ note, ...(action === "sign_off" ? { client_name: name, client_signed_on: on || null } : {}) }); }}>
        {s.description && action !== "send_back" && <p className="whitespace-pre-line rounded-md bg-stone-50 p-3 text-sm text-stone-700">{s.description}</p>}
        {action === "sign_off" && s.client_signs && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Who signed for the client"><Input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} /></Field>
            <Field label="The day they signed"><Input type="date" required value={on} onChange={(e) => setOn(e.target.value)} /></Field>
          </div>
        )}
        <Field label={back ? "Why" : "Note (optional)"}><Textarea rows={3} required={back} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <FormError error={error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={pending}>{title}</Button></div>
      </form>
    </Modal>
  );
}

type Row = { key: string; id?: string; name: string; percent: string; description: string; due_on: string; assignee_id: string; assignee_name: string; approver_id: string; approver_name: string;
  client_signs: boolean; bill_after: boolean; locked: boolean };
let made = 0;
const blank = (client_signs: boolean, bill_after: boolean, name = "", percent = ""): Row => ({ key: `new-${++made}`, name, percent, description: "", due_on: "", assignee_id: "", assignee_name: "",
  approver_id: "", approver_name: "", client_signs, bill_after, locked: false });

/** The stages as a page: each folds to one line; the shares must add up to 100%. */
export function StagesEditor({ projectId, contract, onDone }: { projectId: string; contract: string; onDone: () => void }) {
  const { slug } = useWorkspace();
  const q = useStages(projectId);
  const conf = useQuery({ queryKey: ["project-settings", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/projects/settings/", { params: { path: { workspace: slug } } })) });
  if (q.isLoading || conf.isLoading) return <Spinner />;
  if (q.error || conf.error) return <ErrorState error={q.error ?? conf.error} />;
  const signs = conf.data?.client_signs ?? false, after = conf.data?.bill_after_sign_off ?? true;
  const saved: Row[] = (q.data?.stages ?? []).map((s) => ({ key: s.id!, id: s.id!, name: s.name, percent: String(Number(s.percent)), description: s.description ?? "", due_on: s.due_on ?? "",
    assignee_id: s.assignee_id ?? "", assignee_name: s.assignee_name, approver_id: s.approver_id ?? "", approver_name: s.approver_name, client_signs: s.client_signs ?? false, bill_after: s.bill_after ?? true, locked: s.locked }));
  return <StagesForm projectId={projectId} contract={contract} onDone={onDone} make={(n, p, b) => blank(signs, b ?? after, n, p)}
    initial={saved.length ? saved : [blank(signs, false, "Deposit", "30"), blank(signs, after, "First delivery", "40"), blank(signs, after, "Completion", "30")]} />;
}

function StagesForm({ projectId, contract, initial, make, onDone }: {
  projectId: string; contract: string; initial: Row[]; onDone: () => void; make: (name?: string, percent?: string, billAfter?: boolean) => Row;
}) {
  const { slug } = useWorkspace();
  const people = useAssignees(slug);
  const [rows, setRows] = useState(initial);
  const [open, setOpen] = useState<string | null>(initial[0]?.key ?? null);
  const total = Math.round(rows.reduce((n, r) => n + (Number(r.percent) || 0), 0) * 100) / 100;
  const set = (key: string, patch: Partial<Row>) => setRows((p) => p.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, by: number) => setRows((p) => { const a = [...p]; const [x] = a.splice(i, 1); a.splice(i + by, 0, x); return a; });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PUT("/api/v1/w/{workspace}/projects/{id}/stages/", { params: { path: { workspace: slug, id: projectId } }, body: { stages: rows.map((r) => ({
      id: r.id ?? null, name: r.name.trim(), percent: r.percent || "0", description: r.description, due_on: r.due_on || null, assignee_id: r.assignee_id || null, approver_id: r.approver_id || null,
      client_signs: r.client_signs, bill_after: r.bill_after })) } as never })),
    onSuccess: () => { toast.success("Stages saved"); onDone(); },
  });
  const who = (id: string, name: string, none: string, on: (v: string) => void) => (
    <Select value={id} onChange={(e) => on(e.target.value)}><option value="">{none}</option>
      {id && !people.some((p) => p.value === id) && <option value={id}>{name}</option>}{people.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}</Select>
  );
  const unnamed = rows.some((r) => !r.name.trim());
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <p className="text-sm text-stone-600">Shares are of the contract value before VAT ({fmt(contract)}). A stage already sent, signed off or invoiced keeps its name and share.</p>
      {rows.map((r, i) => (
        <Card key={r.key} className="p-4">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="min-w-0 flex-1 text-left text-sm font-medium" aria-expanded={open === r.key} onClick={() => setOpen(open === r.key ? null : r.key)}>
              {i + 1}. {r.name || "New stage"} <span className="font-normal text-stone-500">{r.percent || 0}% · {fmt(String((Number(contract) * (Number(r.percent) || 0)) / 100))}</span>
            </button>
            <button type="button" aria-label={`Move ${r.name} up`} disabled={i === 0} className="px-1 text-stone-500 disabled:opacity-30" onClick={() => move(i, -1)}>↑</button>
            <button type="button" aria-label={`Move ${r.name} down`} disabled={i === rows.length - 1} className="px-1 text-stone-500 disabled:opacity-30" onClick={() => move(i, 1)}>↓</button>
            {!r.locked && <button type="button" className="text-xs text-red-600" onClick={() => setRows((p) => p.filter((x) => x.key !== r.key))}>Remove</button>}
          </div>
          {open === r.key && (
            <div className="mt-3 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Field label="Name"><Input maxLength={120} disabled={r.locked} value={r.name} onChange={(e) => set(r.key, { name: e.target.value })} /></Field>
                <Field label="Share of the contract (%)"><Input inputMode="decimal" disabled={r.locked} value={r.percent} onChange={(e) => set(r.key, { percent: e.target.value })} /></Field>
                <Field label="Due (optional)"><Input type="date" value={r.due_on} onChange={(e) => set(r.key, { due_on: e.target.value })} /></Field>
                <Field label="Who does it">{who(r.assignee_id, r.assignee_name, "Nobody named", (v) => set(r.key, { assignee_id: v }))}</Field>
                <Field label="Who signs it off">{who(r.approver_id, r.approver_name, "The project manager", (v) => set(r.key, { approver_id: v }))}</Field>
              </div>
              <Field label="What must be done for it to be signed off"><Textarea rows={2} value={r.description} onChange={(e) => set(r.key, { description: e.target.value })} /></Field>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={!r.bill_after} onChange={(e) => set(r.key, { bill_after: !e.target.checked })} /> Can be invoiced before it is signed off, such as a deposit</label>
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={r.client_signs} onChange={(e) => set(r.key, { client_signs: e.target.checked })} /> The client signs too: ask for their name and the date</label>
            </div>
          )}
        </Card>
      ))}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="secondary" onClick={() => { const r = make("", total < 100 ? String(Math.round((100 - total) * 100) / 100) : ""); setRows((p) => [...p, r]); setOpen(r.key); }}>Add a stage</Button>
        <p className={`text-sm font-medium ${total === 100 || !rows.length ? "text-emerald-700" : "text-red-700"}`}>{rows.length ? `Total ${total}%${total === 100 ? "" : ", must be 100%"}` : "No stages"}</p>
      </div>
      <FormError error={save.error} />
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onDone}>Cancel</Button><Button type="submit" disabled={unnamed || (rows.length > 0 && total !== 100)} loading={save.isPending}>Save stages</Button></div>
    </form>
  );
}
