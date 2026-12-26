"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ApprovalPanel } from "@/components/approval-panel";
import { Meta } from "@/components/document-view";
import { cleanPayItems, PayItemsEditor } from "@/components/pay-items";
import { ActionMenu } from "@/components/action-menu";
import { Badge, Button, Card, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { useBankAccounts } from "@/lib/api/banking";
import { api, unwrap } from "@/lib/api/client";
import { useApprovalStatus } from "@/lib/api/control";
import { PayItem, REMITTANCES, RUN_STATUS } from "@/lib/api/people";
import type { Payslip } from "@/lib/api/types";
import { downloadCsv, fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { ask } from "@/components/confirm";
import { Pager, usePage } from "@/components/pager";

export default function PayRunPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const approval = useApprovalStatus(slug, "pay_run", id);
  const router = useRouter();
  const path = { params: { path: { workspace: slug, id } } };
  const accounts = useBankAccounts(slug);
  const [editing, setEditing] = useState<Payslip | null>(null);
  const [paying, setPaying] = useState<null | "pay" | "paye" | "shif" | "nssf" | "housing_levy">(null);
  const [payForm, setPayForm] = useState({ bank_account_id: "", date: todayIso(), reference: "" });
  const run = useQuery({ queryKey: ["pay-run", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/pay-runs/{id}/", path)) });
  const [listPage, setListPage] = usePage(["payslips", slug, id]);
  const slips = useQuery({
    queryKey: ["payslips", slug, id, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/payslips/", { params: { path: { workspace: slug }, query: { page: listPage, pay_run: id, page_size: 500 } } })),
  });
  const act = useMutation({
    mutationFn: async (body: Record<string, unknown>) => unwrap(await api.POST("/api/v1/w/{workspace}/pay-runs/{id}/action/", { ...path, body: body as never })),
    onSuccess: (r, body) => { toast.success(body.action === "send_payslips" ? "Payslips sent to staff" : RUN_STATUS[r.status ?? "draft"].label); setPaying(null); },
    onError: (e) => { if (!paying) toast.error(e.message); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/pay-runs/{id}/", path)),
    onSuccess: () => { toast.success("Payroll deleted"); router.replace(`/w/${slug}/payroll`); },
  });
  const [adding, setAdding] = useState(false);
  const [addId, setAddId] = useState("");
  const staff = useQuery({
    queryKey: ["employees", slug, "for-pay"], enabled: adding,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 200 } } })),
  });
  const dropSlip = useMutation({
    mutationFn: async (slipId: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/payslips/{id}/", { params: { path: { workspace: slug, id: slipId } } })),
    onSuccess: () => toast.success("Taken out of this payroll"),
    onError: (e) => toast.error(e.message),
  });
  if (run.isLoading) return <Spinner />;
  if (run.error) return <ErrorState error={run.error} />;
  const r = run.data!;
  const rows = slips.data?.results ?? [];
  const draft = r.status === "draft";
  const remitted = (r.remittances ?? {}) as Record<string, { amount: string; date: string; reference: string }>;
  const active = (accounts.data?.results ?? []).filter((a) => a.is_active);
  function exportBank() {
    downloadCsv(`salaries-${r.year}-${r.month}.csv`, [["Staff no.", "Name", "Paid by", "Pay to", "Net pay"], ...rows.map((s) => [s.staff_number, s.employee_name, s.pay_method, s.pay_to, s.net_pay])]);
  }
  function exportStatutory() {
    downloadCsv(`statutory-${r.year}-${r.month}.csv`, [["Staff no.", "Name", "KRA PIN", "NSSF no.", "SHIF no.", "Gross", "Taxable", "PAYE", "SHIF", "NSSF (employee)", "NSSF (employer)", "Housing Levy (employee)", "Housing Levy (employer)"],
      ...rows.map((s) => [s.staff_number, s.employee_name, s.kra_pin, s.nssf_number, s.shif_number, s.gross_pay, s.taxable_pay, s.paye, s.shif, s.nssf_employee, s.nssf_employer, s.housing_levy_employee, s.housing_levy_employer])]);
  }
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/payroll`} className="text-sm text-stone-500 hover:underline">&larr; Payroll</Link>
      <PageHeader title={r.kind === "casual" ? r.name : `Payroll ${r.name}`} guide="payroll"
        description={`${r.kind === "casual" ? "Casual pay" : "Monthly payroll"} · pay date ${fmtDate(r.pay_date)} · ${r.employees} staff${r.apply_statutory ? "" : " · no statutory deductions"}`}
        actions={
          <ActionMenu label="Actions" primary actions={[
            { label: "Approve", onClick: () => act.mutate({ action: "approve" }), hidden: !(draft && can("payroll.approve") && !approval.data?.required) },
            { label: "Record salaries paid", onClick: () => { act.reset(); setPaying("pay"); }, hidden: !(r.status === "approved" && can("payroll.manage")) },
            { label: r.payslips_sent_at ? "Send payslips again" : "Send payslips now", hidden: !(r.status !== "draft" && can("payroll.manage")),
              onClick: () => void ask(r.payslips_sent_at ? `Payslips were sent on ${fmtDate(r.payslips_sent_at)}. Send them again?` : "Email every person their payslip now? Otherwise they go when you record the salaries as paid.", { confirmLabel: "Send" })
                .then((ok) => ok && act.mutate({ action: "send_payslips" })) },
            { label: "Add someone", onClick: () => { act.reset(); setAddId(""); setAdding(true); }, hidden: !(draft && can("payroll.manage")) },
            { label: "Bank / M-Pesa list", onClick: exportBank },
            { label: "Files for KRA, NSSF and SHA", href: `/w/${slug}/payroll/files?year=${r.year}&month=${r.month}`, hidden: draft },
            { label: "Statutory schedule", onClick: exportStatutory },
            { label: "Reopen", onClick: () => void ask("Reopen to change payslips?").then((ok) => ok && act.mutate({ action: "reopen" })), hidden: !(r.status === "approved" && can("payroll.approve")) },
            { label: "Delete", danger: true, onClick: () => void ask("Delete this payroll?").then((ok) => ok && remove.mutate()), hidden: !(draft && can("payroll.manage")) },
          ]} />
        } />
      <ApprovalPanel docType="pay_run" id={id} />
      {r.status !== "draft" && (
        <p className="mb-3 text-sm text-stone-600">
          {r.payslips_sent_at ? `Payslips emailed to staff on ${fmtDate(r.payslips_sent_at)}.`
            : r.status === "approved" ? "Payslips will be emailed to staff when you record the salaries as paid, or send them now from Actions." : "Payslips haven't been emailed: send them from Actions."}
        </p>
      )}
      <Card className="mb-4 grid gap-4 p-4 sm:grid-cols-4">
        <Meta label="Status"><Badge tone={RUN_STATUS[r.status ?? "draft"].tone}>{RUN_STATUS[r.status ?? "draft"].label}</Badge></Meta>
        <Meta label="Gross pay">{fmt(r.gross_pay)}</Meta>
        <Meta label="Net pay">{fmt(r.net_pay)}</Meta>
        <Meta label="Cost to the business">{fmt(r.employer_cost)}</Meta>
      </Card>
      {(r.apply_statutory || REMITTANCES.some((m) => Number((r as Record<string, unknown>)[m.total]))) && <>
      <h2 className="mb-2 text-sm font-semibold">Statutory deductions</h2>
      <Card className="mb-6">
        <Table head={["", "Amount", "Pay to", "Paid"]}>
          {REMITTANCES.map((m) => (
            <tr key={m.kind}>
              <Td className="font-medium">{m.label}</Td>
              <Td className="text-right font-mono">{fmt((r as Record<string, unknown>)[m.total] as string)}</Td>
              <Td className="text-stone-500">{m.to}</Td>
              <Td>{remitted[m.kind] ? <Badge tone="green">Paid {fmtDate(remitted[m.kind].date)}</Badge> : r.status !== "draft" && can("payroll.manage") ? <Button variant="ghost" className="px-2 py-1" onClick={() => { act.reset(); setPaying(m.kind); }}>Record paid</Button> : "-"}</Td>
            </tr>
          ))}
        </Table>
      </Card>
      </>}
      <Card className="overflow-x-auto">
        <><Table head={["Employee", "Gross", "PAYE", "SHIF", "NSSF", "Housing", "Other", "Net pay", ""]}>
          {rows.map((s) => (
            <tr key={s.id}>
              <Td><span className="font-medium">{s.employee_name}</span><div className="text-xs text-stone-500">{s.staff_number}{wageText(s)}{Number(s.unpaid_leave_days) ? ` · ${Number(s.unpaid_leave_days)} unpaid days` : ""}</div></Td>
              <Td className="text-right font-mono">{fmt(s.gross_pay)}</Td>
              <Td className="text-right font-mono">{fmt(s.paye)}</Td>
              <Td className="text-right font-mono">{fmt(s.shif)}</Td>
              <Td className="text-right font-mono">{fmt(s.nssf_employee)}</Td>
              <Td className="text-right font-mono">{fmt(s.housing_levy_employee)}</Td>
              <Td className="text-right font-mono">{Number(s.other_deductions) ? fmt(s.other_deductions) : ""}</Td>
              <Td className="text-right font-mono font-semibold">{fmt(s.net_pay)}</Td>
              <Td className="whitespace-nowrap">
                {draft && can("payroll.manage") && <Button variant="ghost" className="px-2 py-1" onClick={() => setEditing(s)}>Edit</Button>}
                {draft && can("payroll.manage") && <Button variant="ghost" className="px-2 py-1 text-red-600"
                  onClick={() => void ask(`Take ${s.employee_name} out of this payroll?`, { confirmLabel: "Take out" }).then((ok) => ok && dropSlip.mutate(s.id))}>Remove</Button>}
                <Link href={`/w/${slug}/payroll/payslips/${s.id}`} className="ml-1 text-sm text-brand-700 hover:underline">Payslip</Link>
              </Td>
            </tr>
          ))}
        </Table><Pager page={listPage} setPage={setListPage} count={slips.data?.count} pageSize={500} /></>
      </Card>
      {editing && <EditSlip slip={editing} casual={r.kind === "casual"} statutory={r.apply_statutory ?? true} onClose={() => setEditing(null)} />}
      <Modal open={adding} title="Add someone to this payroll" onClose={() => setAdding(false)}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (addId) act.mutate({ action: "add_employee", employee_id: addId }, { onSuccess: () => setAdding(false) }); }}>
          <Field label="Employee">
            <Select required value={addId} onChange={(e) => setAddId(e.target.value)}>
              <option value="">Choose</option>
              {(staff.data?.results ?? []).filter((e) => e.status !== "exited" && !rows.some((s) => s.employee === e.id)).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}
            </Select>
          </Field>
          <p className="text-xs text-stone-500">Anyone active can be added, on the monthly payroll or not. Enter their days, hours or amount next.</p>
          <FormError error={act.error} />
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setAdding(false)}>Cancel</Button><Button type="submit" loading={act.isPending}>Add</Button></div>
        </form>
      </Modal>
      <Modal open={paying !== null} title={paying === "pay" ? `Net salaries ${fmt(r.net_pay)}` : `${REMITTANCES.find((m) => m.kind === paying)?.label ?? ""} paid`} onClose={() => setPaying(null)}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act.mutate(paying === "pay" ? { action: "pay", ...payForm, bank_account_id: payForm.bank_account_id || active.find((a) => a.kind === "bank")?.id } : { action: "remit", kind: paying, ...payForm, bank_account_id: payForm.bank_account_id || active.find((a) => a.kind === "bank")?.id }); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Paid from"><Select value={payForm.bank_account_id || active.find((a) => a.kind === "bank")?.id || ""} onChange={(e) => setPayForm((p) => ({ ...p, bank_account_id: e.target.value }))}>{active.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</Select></Field>
            <Field label="Date"><Input type="date" value={payForm.date} onChange={(e) => setPayForm((p) => ({ ...p, date: e.target.value }))} /></Field>
            {paying !== "pay" && <div className="sm:col-span-2"><Field label="Payment reference" hint="e.g. the KRA payment registration number (PRN)."><Input value={payForm.reference} onChange={(e) => setPayForm((p) => ({ ...p, reference: e.target.value }))} /></Field></div>}
          </div>
          <FormError error={act.error} />
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setPaying(null)}>Cancel</Button><Button type="submit" loading={act.isPending}>Record</Button></div>
        </form>
      </Modal>
    </div>
  );
}

const UNIT = { daily: ["Days worked", "Rate a day", "day"], hourly: ["Hours worked", "Rate an hour", "hour"] } as Record<string, [string, string, string]>;
const DEDUCTIONS = [["deduct_paye", "PAYE"], ["deduct_nssf", "NSSF"], ["deduct_shif", "SHIF"], ["deduct_housing_levy", "Housing Levy"]] as const;

function wageText(s: Payslip): string {
  const unit = s.pay_type ? UNIT[s.pay_type] : undefined;
  return unit ? ` · ${Number(s.units)} ${unit[2]}${Number(s.units) === 1 ? "" : "s"} × ${fmt(s.rate ?? "0")}` : "";
}

function EditSlip({ slip, casual, statutory, onClose }: { slip: Payslip; casual: boolean; statutory: boolean; onClose: () => void }) {
  const { slug } = useWorkspace();
  const wage = slip.pay_type ? UNIT[slip.pay_type] : undefined;
  const [form, setForm] = useState({
    basic_salary: String(Number(slip.basic_salary)), unpaid_leave_days: String(Number(slip.unpaid_leave_days)), items: (slip.items ?? []) as PayItem[],
    units: String(Number(slip.units ?? 0)), rate: String(Number(slip.rate ?? 0)),
    deduct_paye: slip.deduct_paye ?? true, deduct_nssf: slip.deduct_nssf ?? true, deduct_shif: slip.deduct_shif ?? true, deduct_housing_levy: slip.deduct_housing_levy ?? true,
  });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/payslips/{id}/", {
      params: { path: { workspace: slug, id: slip.id } },
      body: {
        ...(wage ? { units: form.units || "0", rate: form.rate || "0" } : { basic_salary: form.basic_salary || "0", unpaid_leave_days: form.unpaid_leave_days || "0" }),
        deduct_paye: form.deduct_paye, deduct_nssf: form.deduct_nssf, deduct_shif: form.deduct_shif, deduct_housing_levy: form.deduct_housing_levy,
        items: cleanPayItems(form.items),
      } as never,
    })),
    onSuccess: (s) => { toast.success(`${s.employee_name}: net pay ${fmt(s.net_pay)}`); onClose(); },
  });
  return (
    <Modal open title={`${slip.employee_name}, ${casual ? "this pay" : "this month"}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          {wage ? <>
            <Field label={wage[0]}><Input inputMode="decimal" autoFocus value={form.units} onChange={(e) => setForm((p) => ({ ...p, units: e.target.value }))} /></Field>
            <Field label={wage[1]}><Input inputMode="decimal" value={form.rate} onChange={(e) => setForm((p) => ({ ...p, rate: e.target.value }))} /></Field>
            <p className="text-sm text-stone-600 sm:col-span-2">Pay: <span className="font-mono">{fmt((Number(form.units) || 0) * (Number(form.rate) || 0))}</span></p>
          </> : <>
            <Field label={casual ? "Amount" : "Basic salary"}><Input inputMode="decimal" autoFocus={casual} value={form.basic_salary} onChange={(e) => setForm((p) => ({ ...p, basic_salary: e.target.value }))} /></Field>
            {!casual && <Field label="Unpaid leave days"><Input inputMode="decimal" value={form.unpaid_leave_days} onChange={(e) => setForm((p) => ({ ...p, unpaid_leave_days: e.target.value }))} /></Field>}
          </>}
        </div>
        <div>
          <p className="text-sm font-medium text-stone-700">Statutory deductions</p>
          {statutory ? (
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {DEDUCTIONS.map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form[key]} onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.checked }))} /> {label}</label>
              ))}
            </div>
          ) : <p className="mt-1 text-sm text-stone-500">None: this pay run is paid without statutory deductions.</p>}
        </div>
        <PayItemsEditor items={form.items} onChange={(items) => setForm((p) => ({ ...p, items }))} hint={casual ? "Extras for this pay: overtime, transport, an advance taken off." : "This month only: overtime, bonus, advance."} />
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save and recalculate</Button></div>
      </form>
    </Modal>
  );
}
