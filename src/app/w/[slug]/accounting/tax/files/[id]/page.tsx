"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { sendForm } from "@/lib/api/assets";
import { useBankAccounts } from "@/lib/api/banking";
import { api, unwrap } from "@/lib/api/client";
import { FILING_STATUS, type Filing } from "@/lib/api/tax";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const KINDS: [string, string][] = [["return", "Filed return"], ["acknowledgement", "KRA acknowledgement"], ["receipt", "Payment receipt"],
  ["certificate", "Tax compliance certificate"], ["assessment", "Assessment or notice"], ["other", "Other"]];

/** One tax file: what was due, every payment towards it and the balance, and its documents. */
export default function TaxFilePage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const manage = can("tax.manage");
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({ queryKey: ["tax-file", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax/files/{id}/", path)) as unknown as Filing });
  const [dialog, setDialog] = useState<"" | "pay" | "upload" | "edit">("");
  const removePay = useMutation({
    mutationFn: async (pid: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/tax/files/{id}/payments/{pid}/", { params: { path: { workspace: slug, id, pid } } })),
    onSuccess: () => { toast.success("Payment removed"); void q.refetch(); }, onError: (e) => toast.error(e.message),
  });
  const removeDoc = useMutation({
    mutationFn: async (fid: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/tax/files/{id}/documents/{fid}/", { params: { path: { workspace: slug, id, fid } } })),
    onSuccess: () => { toast.success("Document removed"); void q.refetch(); }, onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/tax/files/{id}/", path)),
    onSuccess: () => router.push(`/w/${slug}/accounting/tax`), onError: (e) => toast.error(e.message),
  });
  const filed = useMutation({
    mutationFn: async (on: string | null) => unwrap(await api.PATCH("/api/v1/w/{workspace}/tax/files/{id}/", { ...path, body: { filed_on: on } as never })),
    onSuccess: () => { toast.success("Saved"); void q.refetch(); },
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const f = q.data;
  const paidPct = Number(f.amount_due) ? Math.min(100, Math.round((Number(f.paid) / Number(f.amount_due)) * 100)) : 0;
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/accounting/tax`} className="text-sm text-stone-500 hover:underline">&larr; Tax</Link>
      <PageHeader title={f.title} guide="tax"
        description={<>{f.tax_type_label}{f.period_start ? ` · ${fmtDate(f.period_start)} to ${fmtDate(f.period_end)}` : ""}{f.due_date ? ` · due ${fmtDate(f.due_date)}` : ""} <Badge tone={FILING_STATUS[f.status][1]}>{FILING_STATUS[f.status][0]}</Badge></>}
        actions={manage && <ActionMenu primary label="Actions" actions={[
          { label: "Record a payment", onClick: () => setDialog("pay") },
          { label: "Add a document", onClick: () => setDialog("upload") },
          { label: f.filed_on ? "Mark not filed" : "Mark filed today", onClick: () => filed.mutate(f.filed_on ? null : todayIso()) },
          { label: "Change the details", onClick: () => setDialog("edit") },
          { label: "Delete the tax file", danger: true, onClick: () => void ask("Delete this tax file with its payments and documents?").then((ok) => ok && remove.mutate()) },
        ]} />} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile label="Amount due" value={fmt(f.amount_due)} />
        <Tile label="Paid so far" value={fmt(f.paid)} note={`${f.payments.length} payment${f.payments.length === 1 ? "" : "s"}`} />
        <Tile label="Balance" value={fmt(f.balance)} strong />
        <Tile label="Return" value={f.filed_on ? `Filed ${fmtDate(f.filed_on)}` : "Not filed yet"} />
      </div>
      {Number(f.amount_due) > 0 && <div className="h-2.5 overflow-hidden rounded-full bg-stone-100"><div className="h-full rounded-full bg-emerald-500" style={{ width: `${paidPct}%` }} /></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-2.5"><h2 className="text-sm font-semibold">Payments to KRA</h2>
            {manage && <Button variant="secondary" onClick={() => setDialog("pay")}>Record a payment</Button>}</div>
          {f.payments.length === 0 ? <EmptyState title="No payments yet" /> : (
            <Table head={["Date", "Reference", "From", "Amount", ""]}>
              {f.payments.map((p) => (
                <tr key={p.id}>
                  <Td className="whitespace-nowrap">{fmtDate(p.paid_on)}</Td><Td>{p.reference || "-"}</Td><Td className="text-sm">{p.paid_from_name ?? "Not in the books"}</Td>
                  <Td className="text-right font-mono">{fmt(p.amount)}</Td>
                  <Td>{manage && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => void ask("Remove this payment? If it was posted, its entry is taken out too.").then((ok) => ok && removePay.mutate(p.id))}>Remove</button>}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
        <Card>
          <div className="flex items-center justify-between border-b border-stone-200 px-4 py-2.5"><h2 className="text-sm font-semibold">Documents</h2>
            {manage && <Button variant="secondary" onClick={() => setDialog("upload")}>Add a document</Button>}</div>
          {f.files.length === 0 ? <EmptyState title="No documents yet">The filed return, KRA&apos;s acknowledgement, payment receipts and the compliance certificate.</EmptyState> : (
            <ul className="divide-y divide-stone-100 text-sm">
              {f.files.map((x) => (
                <li key={x.id} className="flex flex-wrap items-center gap-2 px-4 py-2">
                  <Badge>{x.kind_label}</Badge>
                  <a className="min-w-0 flex-1 truncate text-brand-700 hover:underline" target="_blank" rel="noreferrer" href={`/api/backend/api/v1/w/${slug}/tax/files/${f.id}/documents/${x.id}/`}>{x.name}</a>
                  <span className="text-xs text-stone-500">{fmtDate(x.created_at)}</span>
                  {manage && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => void ask(`Remove ${x.name}?`).then((ok) => ok && removeDoc.mutate(x.id))}>Remove</button>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {f.notes && <p className="whitespace-pre-wrap text-sm text-stone-600">{f.notes}</p>}
      {dialog === "pay" && <PayDialog f={f} onClose={() => setDialog("")} onDone={() => { setDialog(""); void q.refetch(); }} />}
      {dialog === "upload" && <UploadDialog f={f} onClose={() => setDialog("")} onDone={() => { setDialog(""); void q.refetch(); }} />}
      {dialog === "edit" && <EditDialog f={f} onClose={() => setDialog("")} onDone={() => { setDialog(""); void q.refetch(); }} />}
    </div>
  );
}

function Tile({ label, value, note, strong }: { label: string; value: string; note?: string; strong?: boolean }) {
  return <Card className="p-4"><p className="text-xs text-stone-500">{label}</p><p className={`break-words text-xl tabular-nums sm:text-2xl ${strong ? "font-semibold" : ""}`}>{value}</p>{note && <p className="text-xs text-stone-500">{note}</p>}</Card>;
}

function PayDialog({ f, onClose, onDone }: { f: Filing; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const banks = useBankAccounts(slug);
  const [p, setP] = useState({ paid_on: todayIso(), amount: String(Math.max(0, Number(f.balance))), reference: "", paid_from_id: "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/tax/files/{id}/payments/", { params: { path: { workspace: slug, id: f.id } }, body: { ...p, paid_from_id: p.paid_from_id || null } as never })),
    onSuccess: () => { toast.success("Payment recorded"); onDone(); },
  });
  return (
    <Modal open title="Record a payment to KRA" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Date"><Input type="date" required value={p.paid_on} onChange={(e) => setP({ ...p, paid_on: e.target.value })} /></Field>
          <Field label="Amount"><Input required inputMode="decimal" value={p.amount} onChange={(e) => setP({ ...p, amount: e.target.value })} /></Field>
        </div>
        <Field label="Reference" hint="The payment slip (PRN) or receipt number"><Input maxLength={80} value={p.reference} onChange={(e) => setP({ ...p, reference: e.target.value })} /></Field>
        <Field label="Paid from" hint="An account in MannaBooks posts it in the books. Leave blank for a payment made before you used MannaBooks.">
          <Select value={p.paid_from_id} onChange={(e) => setP({ ...p, paid_from_id: e.target.value })}>
            <option value="">Not in the books (before MannaBooks)</option>
            {(banks.data?.results ?? []).filter((b) => b.is_active).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select></Field>
        <p className="text-xs text-stone-500">Add the KRA receipt under Documents.</p>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

function UploadDialog({ f, onClose, onDone }: { f: Filing; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [kind, setKind] = useState("receipt");
  const [file, setFile] = useState<File | null>(null);
  const save = useMutation({
    mutationFn: async () => { const form = new FormData(); form.append("file", file!); form.append("kind", kind); return sendForm(`/api/v1/w/${slug}/tax/files/${f.id}/documents/`, form); },
    onSuccess: () => { toast.success("Document added"); onDone(); },
  });
  return (
    <Modal open title="Add a document" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="What it is"><Select value={kind} onChange={(e) => setKind(e.target.value)}>{KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="File" hint="PDF or a photo, up to 15 MB"><input type="file" required onChange={(e) => setFile(e.target.files?.[0] ?? null)} className="block text-sm" /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!file} loading={save.isPending}>Add</Button></div>
      </form>
    </Modal>
  );
}

function EditDialog({ f, onClose, onDone }: { f: Filing; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [d, setD] = useState({ title: f.title, amount_due: f.amount_due, due_date: f.due_date ?? "", period_start: f.period_start ?? "", period_end: f.period_end ?? "", notes: f.notes });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/tax/files/{id}/", { params: { path: { workspace: slug, id: f.id } },
      body: { ...d, due_date: d.due_date || null, period_start: d.period_start || null, period_end: d.period_end || null } as never })),
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <Modal open title="Change the details" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Title"><Input maxLength={150} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount due"><Input inputMode="decimal" value={d.amount_due} onChange={(e) => setD({ ...d, amount_due: e.target.value })} /></Field>
          <Field label="Due by"><Input type="date" value={d.due_date} onChange={(e) => setD({ ...d, due_date: e.target.value })} /></Field>
          <Field label="Period from"><Input type="date" value={d.period_start} onChange={(e) => setD({ ...d, period_start: e.target.value })} /></Field>
          <Field label="Period to"><Input type="date" value={d.period_end} onChange={(e) => setD({ ...d, period_end: e.target.value })} /></Field>
        </div>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
