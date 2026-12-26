"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { cleanPayItems, PayItemsEditor } from "@/components/pay-items";
import { DayPicker, MON_TO_FRI } from "@/components/working-week";
import { Button, Card, Field, FormError, Input, PageHeader, Select } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { type PayItem, pickedPerson, RELIEFS, usePeoplePicker } from "@/lib/api/people";
import type { Employee } from "@/lib/api/types";
import { useWorkspace, wsPath } from "@/lib/workspace";

const EMPTY = {
  first_name: "", last_name: "", other_names: "", email: "", personal_email: "", phone: "", national_id: "", kra_pin: "",
  job_title: "", department_id: "", other_department_ids: [] as string[], employment_type: "permanent", contract_end: "", branch_id: "", reports_to_id: "", hire_date: "", status: "active" as "active" | "on_leave" | "exited",
  on_payroll: false, pay_type: "salary" as "salary" | "daily" | "hourly", basic_salary: "", pay_rate: "",
  pay_method: "bank" as "bank" | "mpesa" | "cash", bank_name: "", bank_account_number: "", mpesa_phone: "",
  nssf_number: "", shif_number: "", annual_leave_days: "21", recurring_items: [] as PayItem[],
  deduct_paye: true, deduct_nssf: true, deduct_shif: true, deduct_housing_levy: true,
  pension_contribution: "", mortgage_interest: "", medical_fund: "", insurance_premium: "", resident: true, disability_exempt: false, disability_certificate_expires: "",
  own_week: false, working_days: [] as number[], emergency_contact_name: "", emergency_contact_phone: "",
};
const DEDUCTIONS = [["deduct_paye", "PAYE"], ["deduct_nssf", "NSSF"], ["deduct_shif", "SHIF"], ["deduct_housing_levy", "Housing Levy"]] as const;
type Form = typeof EMPTY;

const shown = (v?: string | null) => (v && Number(v) ? String(Number(v)) : "");

function toForm(e: Employee): Form {
  return {
    first_name: e.first_name, last_name: e.last_name, other_names: e.other_names ?? "", email: e.email ?? "", personal_email: e.personal_email ?? "", phone: e.phone ?? "",
    national_id: e.national_id ?? "", kra_pin: e.kra_pin ?? "", job_title: e.job_title ?? "", department_id: e.department_id ?? "", other_department_ids: (e.other_department_ids as string[] | undefined) ?? [], employment_type: e.employment_type ?? "permanent", contract_end: e.contract_end ?? "",
    branch_id: e.branch_id ?? "", reports_to_id: e.reports_to_id ?? "", hire_date: e.hire_date ?? "", status: e.status ?? "active",
    on_payroll: e.on_payroll ?? false, pay_type: e.pay_type ?? "salary", basic_salary: e.basic_salary ? String(Number(e.basic_salary)) : "",
    pay_rate: e.pay_rate && Number(e.pay_rate) ? String(Number(e.pay_rate)) : "", pay_method: e.pay_method ?? "bank",
    deduct_paye: e.deduct_paye ?? true, deduct_nssf: e.deduct_nssf ?? true, deduct_shif: e.deduct_shif ?? true, deduct_housing_levy: e.deduct_housing_levy ?? true,
    pension_contribution: shown(e.pension_contribution), mortgage_interest: shown(e.mortgage_interest), medical_fund: shown(e.medical_fund),
    insurance_premium: shown(e.insurance_premium), resident: e.resident ?? true, disability_exempt: e.disability_exempt ?? false,
    disability_certificate_expires: e.disability_certificate_expires ?? "",
    own_week: Boolean((e.working_days as number[] | null)?.length), working_days: (e.working_days as number[] | null) ?? [],
    emergency_contact_name: e.emergency_contact_name ?? "", emergency_contact_phone: e.emergency_contact_phone ?? "",
    bank_name: e.bank_name ?? "", bank_account_number: e.bank_account_number ?? "", mpesa_phone: e.mpesa_phone ?? "", nssf_number: e.nssf_number ?? "",
    shif_number: e.shif_number ?? "", annual_leave_days: String(Number(e.annual_leave_days ?? 21)), recurring_items: (e.recurring_items as PayItem[] | undefined) ?? [],
  };
}

const CHANGE_LABEL: Record<string, string> = {
  personal_email: "Personal email", national_id: "National ID", kra_pin: "KRA PIN", nssf_number: "NSSF number", shif_number: "SHIF number",
  pay_method: "Paid by", bank_name: "Bank", bank_account_number: "Bank account number", mpesa_phone: "M-Pesa number",
};

/** Details the employee asked to change themselves, waiting for HR. */
function PendingChanges({ employee, onDone }: { employee: Employee; onDone: () => void }) {
  const { slug } = useWorkspace();
  const pending = Object.entries((employee.pending_changes ?? {}) as Record<string, string>).filter(([k]) => k !== "requested_at");
  const decide = useMutation({
    mutationFn: async (action: "approve" | "reject") => unwrap(await api.POST("/api/v1/w/{workspace}/employees/{id}/changes/", {
      params: { path: { workspace: slug, id: employee.id } }, body: { action } as never,
    })),
    onSuccess: (_, action) => { toast.success(action === "approve" ? "Changes applied" : "Changes rejected"); onDone(); },
    onError: (e) => toast.error(e.message),
  });
  if (!pending.length) return null;
  return (
    <div className="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm">
      <p className="font-medium text-amber-900">{employee.first_name} asked to change these details</p>
      <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
        {pending.map(([k, v]) => (
          <div key={k} className="contents"><dt className="text-amber-900">{CHANGE_LABEL[k] ?? k}</dt><dd className="font-mono">{String(v) || "(blank)"}</dd></div>
        ))}
      </dl>
      <p className="mt-2 text-xs text-amber-900">Check them with {employee.first_name} before approving, above all a new bank account or M-Pesa number. They were emailed when they asked.</p>
      <div className="mt-2 flex justify-end gap-2">
        <Button type="button" variant="secondary" loading={decide.isPending && decide.variables === "reject"} onClick={() => decide.mutate("reject")}>Reject</Button>
        <Button type="button" loading={decide.isPending && decide.variables === "approve"} onClick={() => decide.mutate("approve")}>Approve</Button>
      </div>
    </div>
  );
}

/** Add an employee, or change one: details, working week, login invitation, changes they asked for, and pay. */
/** A titled block of the employee page. */
function Section({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return (
    <Card className="p-4 sm:p-5">
      <h2 className="text-sm font-semibold text-stone-900">{title}</h2>
      {hint && <p className="mt-0.5 text-xs text-stone-500">{hint}</p>}
      <div className="mt-3 space-y-3">{children}</div>
    </Card>
  );
}

/**
 * Add or change an employee, on a page of its own (too many fields for a pop-up). `onClose` leaves without saving;
 * `onSaved` gets the saved record (the new page opens their profile).
 */
export function EmployeeEditor({ employee, onClose, onSaved }: { employee: Employee | "new"; onClose: () => void; onSaved?: (e: Employee) => void }) {
  const { slug, can, context } = useWorkspace();
  const p = wsPath(slug);
  const editing = employee;
  const [form, setForm] = useState<Form>(() => (employee === "new" ? EMPTY : toForm(employee)));
  const manage = can("employees.manage");
  const departments = useQuery({ queryKey: ["departments", slug], enabled: manage, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", p)) });
  const people = usePeoplePicker(slug, manage);
  const branches = useQuery({ queryKey: ["branches", slug], enabled: manage, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/branches/", p)) });

  const save = useMutation({
    mutationFn: async () => {
      const body = {
        ...form,
        department_id: form.department_id || null,
        contract_end: form.employment_type === "contract" ? form.contract_end || null : null,
        branch_id: form.branch_id || null,
        ...pickedPerson(form.reports_to_id, "reports_to_id", "reports_to_membership_id"),
        hire_date: form.hire_date || null,
        basic_salary: form.basic_salary || "0",
        pay_rate: form.pay_rate || "0",
        ...Object.fromEntries(RELIEFS.map(([k]) => [k, form[k].replace(/[,\s]/g, "") || "0"])),
        disability_certificate_expires: form.disability_exempt ? form.disability_certificate_expires || null : null,
        recurring_items: cleanPayItems(form.recurring_items),
        own_week: undefined,
        working_days: form.own_week && form.working_days.length ? form.working_days : null,
        ...(can("payroll.manage") ? {} : {
          on_payroll: undefined, pay_type: undefined, basic_salary: undefined, pay_rate: undefined, recurring_items: undefined, pay_method: undefined,
          annual_leave_days: undefined, deduct_paye: undefined, deduct_nssf: undefined, deduct_shif: undefined, deduct_housing_levy: undefined,
          pension_contribution: undefined, mortgage_interest: undefined, medical_fund: undefined, insurance_premium: undefined,
          resident: undefined, disability_exempt: undefined, disability_certificate_expires: undefined,
        }),
      } as never;
      if (editing === "new") {
        const made = unwrap(await api.POST("/api/v1/w/{workspace}/employees/", { ...p, body }));
        if (inviteNew && form.email) {  // the invitation is linked to this record, so accepting it links their login
          unwrap(await api.POST("/api/v1/w/{workspace}/employees/{id}/invite/", {
            params: { path: { workspace: slug, id: made.id } }, body: { role_id: inviteRole || selfService || null } as never,
          }));
          return { ...made, invited: true };
        }
        return made;
      }
      const id = (editing as Employee).id;
      return unwrap(await api.PATCH("/api/v1/w/{workspace}/employees/{id}/", { params: { path: { workspace: slug, id } }, body }));
    },
    onSuccess: (emp) => {
      toast.success("invited" in emp ? `${emp.full_name} saved and invited to sign in` : `${emp.full_name} saved`);
      if (onSaved) onSaved(emp as Employee); else onClose();
    },
  });
  const roles = useQuery({ queryKey: ["roles", slug], enabled: can("invitations.manage"), queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/roles/", p)) });
  const [inviteRole, setInviteRole] = useState("");
  const [inviteNew, setInviteNew] = useState(false);
  const selfService = (roles.data?.results ?? []).find((r) => r.slug === "self-service")?.id ?? "";
  const invite = useMutation({
    mutationFn: async (id: string) => unwrap(await api.POST("/api/v1/w/{workspace}/employees/{id}/invite/", {
      params: { path: { workspace: slug, id } }, body: { role_id: inviteRole || selfService || null } as never,
    })),
    onSuccess: (inv) => toast.success(`Invitation sent to ${inv.email}`),
    onError: (e) => toast.error(e.message),
  });

  const set = (key: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((prev) => ({ ...prev, [key]: e.target.value }));
  const current = editing !== "new" ? editing : null;

  return (
  <div className="w-full">
    <button type="button" onClick={onClose} className="mb-2 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800">← {current ? current.full_name : "Employees"}</button>
    <PageHeader title={current ? `Change ${current.full_name}` : "New employee"} description={current ? `Staff number ${current.staff_number}` : "Their details, where they work, and how they are paid."} />
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Section title="Personal details">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        <Field label="First name" error={fieldError(save.error, "first_name")}><Input required value={form.first_name} onChange={set("first_name")} /></Field>
        <Field label="Last name" error={fieldError(save.error, "last_name")}><Input required value={form.last_name} onChange={set("last_name")} /></Field>
        <Field label="Work email" hint="May pass to whoever takes the role next" error={fieldError(save.error, "email")}><Input type="email" value={form.email} onChange={set("email")} /></Field>
        <Field label="Personal email" hint="Their own: payslips and private letters go here" error={fieldError(save.error, "personal_email")}><Input type="email" value={form.personal_email} onChange={set("personal_email")} /></Field>
        <Field label="Phone" error={fieldError(save.error, "phone")}><Input value={form.phone} onChange={set("phone")} /></Field>
        <Field label="National ID" error={fieldError(save.error, "national_id")}><Input value={form.national_id} onChange={set("national_id")} /></Field>
        <Field label="KRA PIN" error={fieldError(save.error, "kra_pin")}><Input value={form.kra_pin} onChange={set("kra_pin")} maxLength={11} autoCapitalize="characters" className="uppercase" placeholder="P051234567X" /></Field>
        <Field label="Emergency contact"><Input value={form.emergency_contact_name} onChange={set("emergency_contact_name")} placeholder="Name" /></Field>
        <Field label="Emergency contact phone"><Input value={form.emergency_contact_phone} onChange={set("emergency_contact_phone")} /></Field>
      </div>
      </Section>
      <Section title="Work">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
        <Field label="Job title" error={fieldError(save.error, "job_title")}><Input value={form.job_title} onChange={set("job_title")} /></Field>
        <Field label="Hire date" error={fieldError(save.error, "hire_date")}><Input type="date" value={form.hire_date} onChange={set("hire_date")} /></Field>
        <Field label="Employment" error={fieldError(save.error, "employment_type")}>
          <Select value={form.employment_type} onChange={set("employment_type")}>
            <option value="permanent">Permanent (salaried)</option><option value="contract">Fixed-term contract</option><option value="casual">Casual</option>
            <option value="work_for_hire">Work for hire</option><option value="volunteer">Volunteer</option><option value="intern">Intern or attachment</option>
          </Select>
        </Field>
        {form.employment_type === "contract" && <Field label="Contract ends" error={fieldError(save.error, "contract_end")}><Input type="date" value={form.contract_end} onChange={set("contract_end")} /></Field>}
        <Field label="Branch" error={fieldError(save.error, "branch_id")}>
          <Select value={form.branch_id} onChange={set("branch_id")}>
            <option value="">None</option>
            {(branches.data?.results ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
        </Field>
        <Field label="Reports to" error={fieldError(save.error, "reports_to_id")}>
          <Select value={form.reports_to_id} onChange={set("reports_to_id")}>
            <option value="">Nobody</option>
            {people.employees.filter((o) => o.value !== current?.id).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            {people.members.length > 0 && <optgroup label="Team members">{people.members.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</optgroup>}
          </Select>
        </Field>
        <Field label="Status" error={fieldError(save.error, "status")}>
          <Select value={form.status} onChange={set("status")}>
            <option value="active">Active</option>
            <option value="on_leave">On leave</option>
            <option value="exited">Exited</option>
          </Select>
        </Field>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <Field label="Department" hint="Their main department: pay counts against it." error={fieldError(save.error, "department_id")}>
          <Select value={form.department_id} onChange={set("department_id")}>
            <option value="">None</option>
            {(departments.data?.results ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
          </Select>
        </Field>
        <Field label="Also works in" hint="Other departments they work in, if any.">
          {(departments.data?.results ?? []).filter((d) => d.id !== form.department_id).length === 0 ? <p className="py-2 text-sm text-stone-500">No other departments.</p> : (
            <div className="flex flex-wrap gap-2">
              {(departments.data?.results ?? []).filter((d) => d.id !== form.department_id).map((d) => {
                const on = form.other_department_ids.includes(d.id);
                return (
                  <label key={d.id} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${on ? "border-brand-600 bg-brand-50 text-brand-800" : "border-stone-200 text-stone-700 hover:bg-stone-50"}`}>
                    <input type="checkbox" className="sr-only" checked={on}
                      onChange={(e) => setForm((p) => ({ ...p, other_department_ids: e.target.checked ? [...p.other_department_ids, d.id] : p.other_department_ids.filter((x) => x !== d.id) }))} />
                    {d.name}
                  </label>
                );
              })}
            </div>
          )}
        </Field>
      </div>
      </Section>
      <div className="space-y-2 rounded-lg border border-stone-200 bg-white p-4">
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" className="mt-1" checked={form.own_week}
            onChange={(e) => setForm((p) => ({ ...p, own_week: e.target.checked, working_days: p.working_days.length ? p.working_days : ((context.workspace.working_days as number[] | null) ?? MON_TO_FRI) }))} />
          <span>Works different days from the company<span className="block text-xs text-stone-500">For example off on Wednesdays only, or working weekends. Leave and unpaid-leave pay follow these days.</span></span>
        </label>
        {form.own_week && <DayPicker value={form.working_days} onChange={(days) => setForm((p) => ({ ...p, working_days: days }))} />}
      </div>
      {editing === "new" && can("invitations.manage") && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-stone-200 bg-white p-4">
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" className="mt-1" checked={inviteNew} disabled={!form.email} onChange={(e) => setInviteNew(e.target.checked)} />
            <span>Invite them to sign in<span className="block text-xs text-stone-500">{form.email ? `An email goes to ${form.email}; their login is linked to this record.` : "Add their email address first."}</span></span>
          </label>
          {inviteNew && form.email && (
            <Select aria-label="Role to give them" className="w-48" value={inviteRole || selfService} onChange={(e) => setInviteRole(e.target.value)}>
              {(roles.data?.results ?? []).filter((r) => r.slug !== "owner").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
          )}
        </div>
      )}
      {current && Boolean(current.pending_changes) && manage && <PendingChanges employee={current} onDone={onClose} />}
      {can("payroll.manage") && (
        <Section title="Pay">
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={form.on_payroll} onChange={(e) => setForm((p) => ({ ...p, on_payroll: e.target.checked }))} />
            <span>On the monthly payroll<span className="block text-xs text-stone-500">Leave it off for casuals paid now and then: pay them with Casual pay on the Payroll page.</span></span></label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
            <Field label="Paid as">
              <Select value={form.pay_type} onChange={(e) => setForm((p) => ({ ...p, pay_type: e.target.value as Form["pay_type"] }))}>
                <option value="salary">A monthly salary</option><option value="daily">A daily wage</option><option value="hourly">An hourly wage</option>
              </Select>
            </Field>
            {form.pay_type === "salary"
              ? <Field label="Basic salary (a month)" error={fieldError(save.error, "basic_salary")}><Input inputMode="decimal" value={form.basic_salary} onChange={set("basic_salary")} /></Field>
              : <Field label={form.pay_type === "daily" ? "Rate a day" : "Rate an hour"} hint="Days or hours are entered on each payslip." error={fieldError(save.error, "pay_rate")}>
                  <Input inputMode="decimal" value={form.pay_rate} onChange={set("pay_rate")} />
                </Field>}
            <Field label="Annual leave days"><Input inputMode="decimal" value={form.annual_leave_days} onChange={set("annual_leave_days")} /></Field>
            <Field label="Paid by"><Select value={form.pay_method} onChange={set("pay_method")}><option value="bank">Bank transfer</option><option value="mpesa">M-Pesa</option><option value="cash">Cash</option></Select></Field>
            {form.pay_method === "bank" && <Field label="Bank"><Input value={form.bank_name} onChange={set("bank_name")} /></Field>}
            {form.pay_method === "bank" && <Field label="Account number"><Input value={form.bank_account_number} onChange={set("bank_account_number")} /></Field>}
            {form.pay_method === "mpesa" && <Field label="M-Pesa number"><Input value={form.mpesa_phone} onChange={set("mpesa_phone")} /></Field>}
            <Field label="NSSF number"><Input value={form.nssf_number} onChange={set("nssf_number")} /></Field>
            <Field label="SHIF number"><Input value={form.shif_number} onChange={set("shif_number")} /></Field>
          </div>
          <div>
            <p className="text-sm font-medium text-stone-700">Statutory deductions</p>
            <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {DEDUCTIONS.map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form[key]} onChange={(e) => setForm((p) => ({ ...p, [key]: e.target.checked }))} /> {label}</label>
              ))}
            </div>
            <p className="mt-1 text-xs text-stone-500">Untick what this person doesn&apos;t pay, for example a casual with no NSSF, SHIF or Housing Levy. Employer shares follow the same ticks.</p>
          </div>
          <div>
            <p className="text-sm font-medium text-stone-700">Tax reliefs they have declared</p>
            <p className="text-xs text-stone-500">Each lowers their PAYE, up to KRA&apos;s limits. Keep their proof (certificate, statement, policy) in their files. If it is also taken from their pay, add it as a deduction below.</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {RELIEFS.map(([k, label, hint]) => (
                <Field key={k} label={label} hint={hint} error={fieldError(save.error, k)}><Input inputMode="decimal" value={form[k]} onChange={set(k)} /></Field>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.resident} onChange={(e) => setForm((p) => ({ ...p, resident: e.target.checked }))} /> Lives in Kenya for tax (gets personal relief)</label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={form.disability_exempt} onChange={(e) => setForm((p) => ({ ...p, disability_exempt: e.target.checked }))} /> Has a disability exemption certificate</label>
              {form.disability_exempt && <Field label="Certificate expires"><Input type="date" value={form.disability_certificate_expires} onChange={set("disability_certificate_expires")} /></Field>}
            </div>
          </div>
          <PayItemsEditor items={form.recurring_items} onChange={(items) => setForm((p) => ({ ...p, recurring_items: items }))} hint="Every month, e.g. house allowance, SACCO." />
          {fieldError(save.error, "recurring_items") && <p className="text-sm text-red-600">{fieldError(save.error, "recurring_items")}</p>}
        </Section>
      )}
      <FormError error={save.error} />
      <div className="sticky bottom-0 z-10 flex flex-wrap justify-between gap-2 rounded-lg border border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
        {current && !current.has_login && can("invitations.manage") ? (
          <div className="flex items-center gap-2">
            <Select aria-label="Role to give them" className="w-44" value={inviteRole || selfService} onChange={(e) => setInviteRole(e.target.value)}>
              {(roles.data?.results ?? []).filter((r) => r.slug !== "owner").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
            <Button type="button" variant="secondary" loading={invite.isPending} disabled={!current.email} title={current.email ? "Self-service: their own payslips and leave. Pick another role for managers." : "Add an email first"} onClick={() => invite.mutate(current.id)}>
              Invite to sign in
            </Button>
          </div>
        ) : <span />}
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={save.isPending}>Save</Button>
        </div>
      </div>
    </form>
  </div>
  );
}
