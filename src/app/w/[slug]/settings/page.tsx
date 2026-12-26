"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import toast from "react-hot-toast";

import { LogoSettings } from "@/components/logo-settings";
import { MenuNamesSettings } from "@/components/menu-names-settings";
import { ModuleSettings } from "@/components/module-settings";
import { PaymentOptions } from "@/components/payment-options";
import { SigningSettings } from "@/components/signing-settings";
import { StoreSettings } from "@/components/store-settings";
import { TermsSettings } from "@/components/terms-settings";
import { WorkingWeekCard } from "@/components/working-week";
import { Button, Card, Field, FormError, Input, PageHeader, Select, Table, Td, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { useWorkspace, wsPath } from "@/lib/workspace";
import { ask } from "@/components/confirm";
import { useFormParam } from "@/lib/page-form";
import { ActionMenu } from "@/components/action-menu";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

function onHash(listener: () => void) {
  window.addEventListener("hashchange", listener);
  return () => window.removeEventListener("hashchange", listener);
}

export default function SettingsPage() {
  const [paymentOption] = useFormParam("payment-option");
  const [asked, setTab] = useFormParam("tab");
  const { slug, context, can } = useWorkspace();
  const router = useRouter();
  const p = wsPath(slug);
  const ws = context.workspace;
  const [form, setForm] = useState({
    name: ws.name, legal_name: ws.legal_name ?? "", kra_pin: ws.kra_pin ?? "", registration_number: ws.registration_number ?? "", vat_registered: !!ws.vat_registered,
    vat_number: ws.vat_number ?? "", currency: ws.currency ?? "KES", phone: ws.phone ?? "", email: ws.email ?? "",
    address: ws.address ?? "", fiscal_year_start_month: ws.fiscal_year_start_month ?? 1, timezone: ws.timezone ?? "Africa/Nairobi",
    setup_hidden: Boolean(ws.setup_hidden), email_payslips: ws.email_payslips ?? true, show_presence: (ws.show_presence ?? "supervisors") as "everyone" | "supervisors" | "off",
  });
  const zones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : ["Africa/Nairobi"];

  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/", { ...p, body: form })),
    onSuccess: () => { toast.success("Settings saved"); if (form.setup_hidden !== Boolean(ws.setup_hidden) || form.timezone !== ws.timezone || form.show_presence !== ws.show_presence) window.location.reload(); },
  });
  const sequences = useQuery({ queryKey: ["sequences", slug], enabled: can("sequences.view"), queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sequences/", p)) });
  const updateSeq = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: { prefix?: string; next_number?: number; padding?: number; include_year?: boolean } }) =>
      unwrap(await api.PATCH("/api/v1/w/{workspace}/sequences/{id}/", { params: { path: { workspace: slug, id } }, body })),
    onSuccess: () => toast.success("Numbering saved"),
    onError: (e) => toast.error(e.message),
  });
  const destroy = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/", p)),
    onSuccess: () => { toast.success("Workspace deleted"); router.replace("/workspaces"); },
    onError: (e) => toast.error(e.message),
  });

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((prev) => ({ ...prev, [key]: key === "fiscal_year_start_month" ? Number(e.target.value) : e.target.value }));

  const performance = ((context.addons_on ?? []) as string[]).includes("performance");
  const tabs = ([["business", "Business"], ["documents", "Documents"], ["payments", "Payments"], ["people", "People"], ["shop", "Online shop"],
    ["numbering", "Numbering"], ["menu", "Menu names"]] as const).filter(([k]) => k !== "numbering" || can("sequences.view"));
  // links from before the tabs (settings#shop) still land in the right place
  const hash = useSyncExternalStore(onHash, () => window.location.hash.slice(1), () => "");
  const tab = tabs.find(([k]) => k === asked)?.[0] ?? tabs.find(([k]) => k === hash)?.[0] ?? "business";

  if (paymentOption) return <PaymentOptions />;  // its form, as a page
  return (
    <div className="space-y-6">
      <PageHeader title="Settings" description="Your business details appear on documents and KRA submissions." guide="workspace-settings"
        actions={<ActionMenu label="More settings" actions={[
          { label: "Reminders and emails", href: `/w/${slug}/settings/reminders` },
          { label: "Company profile card", href: `/w/${slug}/settings/company-card` },
          { label: "Assistant", href: `/w/${slug}/settings/assistant`, hidden: !(context.addon_catalog as { key: string }[]).some((a) => a.key === "assistant") },
        ]} />} />
      <div role="tablist" aria-label="Settings" className="flex gap-1 overflow-x-auto border-b border-stone-200">
        {tabs.map(([k, label]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}
            className={`-mb-px shrink-0 border-b-2 px-3 py-2 text-sm ${tab === k ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-stone-500 hover:text-stone-800"}`}>{label}</button>
        ))}
      </div>
      {tab === "business" && <>
      <Card className="p-5">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <h2 className="font-semibold">Business details</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Business name" error={fieldError(save.error, "name")}><Input required value={form.name} onChange={set("name")} /></Field>
            <Field label="Registered (legal) name" error={fieldError(save.error, "legal_name")}><Input value={form.legal_name} onChange={set("legal_name")} /></Field>
            <Field label="KRA PIN" error={fieldError(save.error, "kra_pin")}><Input value={form.kra_pin} onChange={set("kra_pin")} placeholder="P051234567X" maxLength={11} autoCapitalize="characters" className="uppercase" /></Field>
            <Field label="Registration number" hint="Company or business registration number" error={fieldError(save.error, "registration_number")}><Input value={form.registration_number} onChange={set("registration_number")} maxLength={40} placeholder="PVT-..." /></Field>
            <Field label="Currency" error={fieldError(save.error, "currency")}><Input value={form.currency} onChange={set("currency")} maxLength={3} /></Field>
            <Field label="Phone" error={fieldError(save.error, "phone")}><Input value={form.phone} onChange={set("phone")} /></Field>
            <Field label="Email" error={fieldError(save.error, "email")}><Input type="email" value={form.email} onChange={set("email")} /></Field>
            <Field label="Financial year starts in" error={fieldError(save.error, "fiscal_year_start_month")}>
              <Select value={form.fiscal_year_start_month} onChange={set("fiscal_year_start_month")}>
                {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </Select>
            </Field>
            <Field label="Time zone" hint="Task and report deadlines, and reminders, follow this clock." error={fieldError(save.error, "timezone")}>
              <Select value={form.timezone} onChange={set("timezone")}>
                {(zones.includes(form.timezone) ? zones : [form.timezone, ...zones]).map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}
              </Select>
            </Field>
          </div>
          <Field label="Address" error={fieldError(save.error, "address")}><Textarea value={form.address} onChange={set("address")} /></Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.vat_registered} onChange={(e) => setForm((prev) => ({ ...prev, vat_registered: e.target.checked }))} /> Registered for VAT</label>
          {form.vat_registered && (
            <Field label="VAT number" error={fieldError(save.error, "vat_number")}><Input value={form.vat_number} onChange={set("vat_number")} /></Field>
          )}
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!form.setup_hidden} onChange={(e) => setForm((prev) => ({ ...prev, setup_hidden: !e.target.checked }))} /> Show the setup checklist on the overview until it&apos;s done</label>
          <FormError error={save.error} />
          <Button type="submit" loading={save.isPending}>Save settings</Button>
        </form>
      </Card>

      <LogoSettings />

      <ModuleSettings />
      </>}

      {tab === "payments" && <PaymentOptions />}

      {tab === "people" && <>
      <Card className="p-5">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <h2 className="font-semibold">Staff</h2>
          <Field label="Who sees who's active" hint="The small dot beside people's names: active now, or with Attendance on, clocked in, on a break or out. Everyone always sees their own.">
            <Select value={form.show_presence} onChange={set("show_presence")}>
              <option value="supervisors">Only supervisors see their team (and HR)</option>
              <option value="everyone">Everyone sees everyone</option>
              <option value="off">Nobody: each person sees only their own</option>
            </Select>
          </Field>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={form.email_payslips} onChange={(e) => setForm((prev) => ({ ...prev, email_payslips: e.target.checked }))} /> Email each person their payslip when a payroll is recorded as paid (to their personal email, or their work email when they have none). They also see it in MannaBooks. You can send them earlier from the payroll&apos;s Actions.</label>
          <FormError error={save.error} />
          <Button type="submit" loading={save.isPending}>Save</Button>
        </form>
      </Card>

      <WorkingWeekCard />

      {can("workspace.manage") && performance && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
          <div>
            <h2 className="text-sm font-semibold text-stone-900">Daily checklist</h2>
            <p className="mt-1 text-sm text-stone-600">The lines everyone&apos;s My day starts with on the Overview, and who each line is for.</p>
          </div>
          <Link href={`/w/${slug}/settings/checklist`}><Button variant="secondary">Set the checklist</Button></Link>
        </Card>
      )}

      </>}

      {tab === "documents" && <><TermsSettings canEdit={can("workspace.manage")} /><SigningSettings /></>}

      {tab === "shop" && <StoreSettings />}

      {tab === "menu" && <MenuNamesSettings />}

      {tab === "numbering" && (
        <Card>
          <div className="p-5 pb-2">
            <h2 className="font-semibold">Numbering</h2>
            <p className="mt-1 text-sm text-stone-600">How records are numbered. Each kind appears here the first time it is used. Numbers only go up, so none is ever reused.</p>
          </div>
          <Table head={["Numbers", "Prefix", "Next number", "Next looks like"]}>
            {(sequences.data?.results ?? []).map((s) => (
              <tr key={s.id}>
                <Td className="first-letter:uppercase">{s.key.replace(/_/g, " ")}</Td>
                <Td>
                  <Input className="max-w-28 py-1" defaultValue={s.prefix} disabled={!can("sequences.manage")} onBlur={(e) => e.target.value !== s.prefix && updateSeq.mutate({ id: s.id, body: { prefix: e.target.value } })} />
                </Td>
                <Td>
                  <Input type="number" className="max-w-28 py-1" defaultValue={s.next_number} disabled={!can("sequences.manage")} onBlur={(e) => Number(e.target.value) !== s.next_number && updateSeq.mutate({ id: s.id, body: { next_number: Number(e.target.value) } })} />
                </Td>
                <Td className="font-mono text-xs">{s.preview}</Td>
              </tr>
            ))}
            {sequences.data?.results.length === 0 && <tr><Td colSpan={4} className="text-stone-500">Nothing numbered yet.</Td></tr>}
          </Table>
        </Card>
      )}

      {tab === "business" && context.is_owner && (
        <Card className="border-red-200 p-5">
          <h2 className="font-semibold text-red-700">Delete workspace</h2>
          <p className="mt-1 text-sm text-stone-600">Removes {ws.name} for everyone. The records are kept for audit but nobody can open it.</p>
          <Button variant="danger" className="mt-3" loading={destroy.isPending} onClick={() => void ask(`Delete ${ws.name} and everything in it? This can't be undone.`, { typeToConfirm: ws.name, confirmLabel: "Delete workspace" }).then((ok) => ok && destroy.mutate())}>
            Delete {ws.name}
          </Button>
        </Card>
      )}
    </div>
  );
}
