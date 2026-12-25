"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { ProjectTabs, parseSeconds, seconds, useScoreProject } from "@/components/scoring";
import { AsPage, Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { AccountOptions, useAccounts } from "@/lib/api/accounting";
import { useBankAccounts } from "@/lib/api/banking";
import { api, unwrap } from "@/lib/api/client";
import { PAY_METHODS } from "@/lib/api/purchasing";
import type { ScoringLedger, ScoringPayeeLedger } from "@/lib/api/types";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

/** What is paid for each finished cue, and where each one is registered. */
export default function LedgerPage() {
  const { id } = useParams<{ id: string }>();
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const manage = can("scoring.manage");
  const [form, setForm] = useFormParam();
  const [picked, setPicked] = useState<string[]>([]);
  const [paying, setPaying] = useState(false);
  const [who, setWho] = useState("");
  const p = useScoreProject(id);
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({ queryKey: ["scoring-ledger", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/ledger/", path)) });
  const refresh = () => { for (const k of ["scoring-ledger", "scoring-project", "scoring-cues", "scoring-activity"]) void qc.invalidateQueries({ queryKey: [k, slug, id] }); };
  const undo = useMutation({
    mutationFn: async (body: { cue_id: string; payee_id: string }) => unwrap(await api.POST("/api/v1/w/{workspace}/scoring/projects/{id}/ledger/undo/", { ...path, body })),
    onSuccess: () => { toast.success("Payment undone"); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  if (p.isLoading || q.isLoading) return <Spinner />;
  if (!p.data || !q.data) return <ErrorState error={p.error ?? q.error} />;
  const d = q.data;
  const row = d.rows.find((r) => r.cue === form);
  if (row) {
    return (
      <AsPage guide="scoring-instalments-and-soundtrack">
        <h1 className="mb-4 text-xl font-semibold">Registration of {row.code} {row.title}</h1>
        <RegistrationForm row={row} ledger={d} onCancel={() => setForm(null)} onDone={() => { refresh(); void qc.invalidateQueries({ queryKey: ["scoring-cue", slug, row.cue] }); setForm(null); }} />
      </AsPage>
    );
  }
  const one = d.payees.find((x) => x.id === who) ?? d.payees[0];
  const mine = new Map((one?.rows ?? []).map((r) => [r.cue, r]));
  const ready = (one?.rows ?? []).filter((r) => r.ready);
  const chosen = ready.filter((r) => picked.includes(r.cue));
  const total = chosen.reduce((n, r) => n + Number(r.amount), 0);
  const money = (v: string | number | null) => `${d.currency} ${fmt(v)}`;
  const undoRow = async (r: ScoringPayeeLedger["rows"][number]) => {
    const same = r.expense ? one.rows.filter((x) => x.expense === r.expense).map((x) => x.code) : [r.code];
    if (await ask(`Undo the payment to ${one.paid_to} for ${same.join(", ")}?${r.expense && !r.expense_void ? ` Its expense ${r.expense_number} is voided in the books.` : ""}`, { confirmLabel: "Undo the payment" })) undo.mutate({ cue_id: r.cue, payee_id: one.id });
  };
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${p.data.code} instalments and rights`} guide="scoring-instalments-and-soundtrack"
        description={d.payees.length ? "What everyone is paid as cues are finished, and where each cue is registered." : "Where each cue is registered. Add the people you pay on the project to pay for finished cues here too."}
        actions={manage && <ActionMenu label="Actions" actions={[
          { label: `Pay ${one?.paid_to ?? ""} for finished cues`, onClick: () => { setPicked(ready.map((r) => r.cue)); setPaying(true); }, hidden: ready.length === 0 },
          { label: "People paid, rates and rights", href: `/w/${slug}/scoring/${id}?form=edit` },
          { label: "Print or save as PDF", onClick: () => window.print() },
        ]} />} />
      <ProjectTabs id={id} />
      {d.payees.length > 1 && (
        <div role="tablist" aria-label="Who is paid" className="flex flex-wrap gap-2">
          {d.payees.map((x) => (
            <button key={x.id} type="button" role="tab" aria-selected={x.id === one.id} onClick={() => { setWho(x.id); setPicked([]); }}
              className={clsx("min-w-0 rounded-lg border px-3 py-2 text-left text-sm", x.id === one.id ? "border-brand-600 bg-brand-50" : "border-stone-200 bg-white hover:bg-stone-50")}>
              <span className="block font-medium">{x.role || x.paid_to}</span><span className="block text-xs text-stone-500">{x.role ? `${x.paid_to} · ` : ""}{Number(x.ready) > 0 ? `${money(x.ready)} ready` : `${money(x.paid)} paid`}</span>
            </button>
          ))}
        </div>
      )}
      {one && <p className="text-sm text-stone-600"><strong>{one.paid_to}</strong>{one.role ? `, ${one.role.toLowerCase()},` : ""} {one.rate ? `is paid ${money(one.rate)} for each finished ${one.basis === "cue" ? "cue" : "minute"}${one.cap ? `, up to ${money(one.cap)}` : ""}.` : "has no rate yet."}{d.payees.length > 1 ? ` Everyone together: ${money(d.paid)} paid, ${money(d.ready)} ready to pay.` : ""}</p>}
      {one && (
        <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
          {([["Paid so far", money(one.paid)], ["Ready to pay", money(one.ready)], ["Still to come", money(one.due)], ["Approved music", seconds(d.seconds)]] as const).map(([k, v]) => (
            <Card key={k} className="p-4"><p className="text-xs text-stone-500">{k}</p><p className="break-words text-xl tabular-nums sm:text-2xl">{v}</p></Card>
          ))}
        </div>
      )}
      {d.rows.length === 0 ? <EmptyState title="No cues yet">Each cue gets a line here once it&apos;s added.</EmptyState> : (
        <Card>
          <Table head={[...(one && manage ? [<span key="pick" className="sr-only">Pay</span>] : []), "Cue", "Length", ...(one ? ["Instalment", "Total so far", "Payment"] : []), "ISRC", "Work no.", ...d.registries, ""]}>
            {d.rows.map((r) => { const x = mine.get(r.cue); return (
              <tr key={r.cue}>
                {one && manage && <Td>{x?.ready && <input type="checkbox" aria-label={`Pay for ${r.code}`} checked={picked.includes(r.cue)} onChange={(e) => setPicked(e.target.checked ? [...picked, r.cue] : picked.filter((x) => x !== r.cue))} />}</Td>}
                <Td className="min-w-32"><Link className="font-medium text-brand-700 hover:underline" href={`/w/${slug}/scoring/${id}/cues/${r.cue}`}>{r.code}</Link> {r.title}</Td>
                <Td className="text-right tabular-nums">{seconds(r.seconds)}</Td>
                {x && <><Td className="whitespace-nowrap text-right tabular-nums">{fmt(x.amount)}</Td><Td className="whitespace-nowrap text-right tabular-nums">{fmt(x.cumulative)}</Td></>}
                {x && <Td className="min-w-40 text-sm">{x.paid_on ? (
                  <><Badge tone={x.expense_void ? "red" : "green"}>{x.expense_void ? "Expense voided" : `Paid ${fmtDate(x.paid_on)}`}</Badge>
                    <span className="block text-xs text-stone-500">{x.expense ? <Link className="underline" href={`/w/${slug}/banking/expenses/${x.expense}`}>{x.expense_number}</Link> : "Not in the books"}{x.reference ? ` · ${x.reference}` : ""}</span></>
                ) : x.ready ? <Badge tone="blue">Ready to pay</Badge> : <span className="text-xs text-stone-500">{x.waiting.join(", ")}</span>}</Td>}
                <Td className="whitespace-nowrap font-mono text-xs">{r.isrc || "—"}</Td>
                <Td className="whitespace-nowrap">{r.work_number || "—"}</Td>
                {d.registries.map((k) => <Td key={k}>{r.registered[k] ? <Badge tone="green">{r.registered[k]}</Badge> : "—"}</Td>)}
                <Td>{manage && <ActionMenu actions={[{ label: "Length and registration", onClick: () => setForm(r.cue) }, { label: "Undo the payment", danger: true, onClick: () => { if (x) void undoRow(x); }, hidden: !x?.paid_on }]} />}</Td>
              </tr>
            ); })}
          </Table>
        </Card>
      )}
      {chosen.length > 0 && !paying && (
        <div className="sticky bottom-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-300 bg-white px-4 py-3 shadow-lg print:hidden">
          <p className="text-sm">{chosen.length} cue{chosen.length === 1 ? "" : "s"}: <strong>{money(total)}</strong></p>
          <Button onClick={() => setPaying(true)}>Record the payment</Button>
        </div>
      )}
      {paying && one && <PayModal projectId={id} ledger={d} payee={one} cues={chosen} total={total} onClose={() => setPaying(false)} onDone={() => { setPaying(false); setPicked([]); refresh(); }} />}
    </div>
  );
}

function PayModal({ projectId, ledger, payee, cues, total, onClose, onDone }: { projectId: string; ledger: ScoringLedger; payee: ScoringPayeeLedger; cues: ScoringPayeeLedger["rows"]; total: number; onClose: () => void; onDone: () => void }) {
  const { slug, can } = useWorkspace();
  const books = can("banking.spend");
  const banks = useBankAccounts(slug);
  const accounts = useAccounts(slug);
  const [f, setF] = useState({ paid_on: todayIso(), method: "bank", reference: "", paid_from_id: "", account_id: "", account_amount: "" });
  const bank = (banks.data?.results ?? []).find((b) => b.id === f.paid_from_id);
  const other = bank?.currency && bank.currency !== ledger.currency ? bank.currency : "";
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/scoring/projects/{id}/ledger/", {
      params: { path: { workspace: slug, id: projectId } },
      body: { ...f, payee_id: payee.id, cue_ids: cues.map((c) => c.cue), paid_from_id: f.paid_from_id || null, account_id: f.paid_from_id ? f.account_id || null : null, account_amount: other ? f.account_amount || null : null } as never,
    })),
    onSuccess: () => { toast.success("Payment recorded"); onDone(); },
  });
  return (
    <Modal open title={`Pay ${payee.paid_to}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-stone-600">{cues.map((c) => c.code).join(", ")}: <strong>{ledger.currency} {fmt(total)}</strong>. This records a payment you made; it doesn&apos;t send money.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Paid on"><Input type="date" required value={f.paid_on} onChange={set("paid_on")} /></Field>
          <Field label="How"><Select value={f.method} onChange={set("method")}>{PAY_METHODS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}</Select></Field>
          <Field label="Reference"><Input value={f.reference} onChange={set("reference")} maxLength={60} /></Field>
          {books && <Field label="Paid from" hint={f.paid_from_id ? "Goes in the books as an expense" : "Only noted here, not in the books"}>
            <Select value={f.paid_from_id} onChange={set("paid_from_id")}><option value="">Recorded elsewhere</option>{(banks.data?.results ?? []).filter((b) => b.is_active).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select>
          </Field>}
          {f.paid_from_id && <Field label="Expense account"><Select required value={f.account_id} onChange={set("account_id")}><option value="">Choose</option><AccountOptions accounts={(accounts.data ?? []).filter((a) => a.account_type === "expense")} /></Select></Field>}
          {other && <Field label={`What left the account (${other})`}><Input required inputMode="decimal" value={f.account_amount} onChange={set("account_amount")} /></Field>}
        </div>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending} disabled={cues.length === 0}>Record it</Button></div>
      </form>
    </Modal>
  );
}

function RegistrationForm({ row, ledger, onDone, onCancel }: { row: ScoringLedger["rows"][number]; ledger: ScoringLedger; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ length: seconds(row.seconds), isrc: row.isrc, work_number: row.work_number });
  const [reg, setReg] = useState<Record<string, string>>({ ...row.registered });
  const length = parseSeconds(f.length);
  const save = useMutation({
    mutationFn: async () => {
      const body = { isrc: f.isrc, work_number: f.work_number, registered: reg, ...(length !== row.seconds ? { approved_seconds: length } : {}) };
      return unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/cues/{id}/", { params: { path: { workspace: slug, id: row.cue } }, body: body as never }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (length !== null) save.mutate(); }}>
      <Card className="space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Approved length" hint="Minutes and seconds, 1:30" error={length === null ? "Write it as 1:30" : undefined}><Input value={f.length} disabled={row.paid} onChange={(e) => setF({ ...f, length: e.target.value })} /></Field>
          <div className="min-w-0 space-y-1">
            <Field label="ISRC"><Input value={f.isrc} maxLength={20} className="uppercase" onChange={(e) => setF({ ...f, isrc: e.target.value })} /></Field>
            {!f.isrc && ledger.next_isrc && <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => setF({ ...f, isrc: ledger.next_isrc })}>Use the next one, {ledger.next_isrc}</button>}
          </div>
          <Field label="Collecting society work no."><Input value={f.work_number} maxLength={40} onChange={(e) => setF({ ...f, work_number: e.target.value })} /></Field>
          {ledger.registries.map((x) => (
            <Field key={x} label={x} hint="The date or a reference; blank: not registered"><Input value={reg[x] ?? ""} maxLength={60} onChange={(e) => setReg({ ...reg, [x]: e.target.value })} /></Field>
          ))}
        </div>
      </Card>
      <FormError error={save.error} />
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
    </form>
  );
}
