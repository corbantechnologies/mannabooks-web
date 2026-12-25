"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Light } from "@/components/asset-light";
import { planDue, planEvery, planLate, ReadingDialog, useHandoverAnswer } from "@/components/asset-care";
import { AssetForm } from "@/components/asset-form";
import { ask } from "@/components/confirm";
import { Meta } from "@/components/document-view";
import { AsPage, Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { useAssetChecklists, useTechnicians } from "@/components/job-work";
import { ASSET_STATUS, AVAILABILITY, CONDITIONS, JOB_STATUS, METHODS, type AssetHandover, type AssetJob, HANDOVER_STATUS, type MaintenancePlan, type MeterReading, useAssetLocations } from "@/lib/api/assets";
import { useBankAccounts } from "@/lib/api/banking";
import { api, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useFormItem } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

type Move = { id: string; moved_on: string; from_place?: string | null; to_place?: string | null; from_branch?: string | null; to_branch?: string | null;
  from_custodian?: string | null; to_custodian?: string | null; note: string; by?: string | null };
type Change = { id: string; kind: string; kind_label: string; changed_on: string; amount: string; book_before: string; book_after: string; reason: string; job_number?: string | null };
type Activity = { addon: boolean; readings?: MeterReading[]; handovers?: AssetHandover[]; value_changes: Change[]; moves?: Move[]; plans?: MaintenancePlan[]; jobs?: AssetJob[];
  costs?: { jobs: number; cost: string; contractors?: string; labour?: string; parts?: string; days_away: number }; parts?: { id: string; number: string; name: string; status: string }[] };
type Dialog = null | "dispose" | "value" | "move" | "split" | "reading";

export default function AssetPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const path = { params: { path: { workspace: slug, id } } };
  const [editing, setEditing] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);
  const asset = useQuery({ queryKey: ["fixed-asset", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/{id}/", path)) });
  const schedule = useQuery({ queryKey: ["fixed-asset-schedule", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/{id}/schedule/", path)) });
  const activity = useQuery({ queryKey: ["fixed-asset-activity", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/{id}/activity/", path)) as unknown as Activity });
  const [planning, setPlanning] = useFormItem<MaintenancePlan>(activity.data?.plans, undefined, "plan");
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["fixed-asset", slug, id] }); void qc.invalidateQueries({ queryKey: ["fixed-asset-activity", slug, id] }); void qc.invalidateQueries({ queryKey: ["fixed-asset-schedule", slug, id] }); };
  const act = useMutation({
    mutationFn: async (body: Record<string, unknown>) => unwrap(await api.POST("/api/v1/w/{workspace}/fixed-assets/{id}/action/", { ...path, body: body as never })),
    onSuccess: (a) => { toast.success(a.id === id ? "Saved" : `${a.number} recorded`); setDialog(null); if (a.id !== id) router.push(`/w/${slug}/accounting/fixed-assets/${a.id}`); else refresh(); },
    onError: (e) => { if (!dialog) toast.error(e.message); },
  });
  const undoChange = useMutation({
    mutationFn: async (changeId: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/fixed-assets/value-changes/{id}/", { params: { path: { workspace: slug, id: changeId } } })),
    onSuccess: () => { toast.success("Undone"); refresh(); }, onError: (e) => toast.error(e.message),
  });
  const askAgain = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/assets/handovers/", { params: { path: { workspace: slug } }, body: { asset_id: id } as never })),
    onSuccess: (h) => { toast.success(h.has_login ? `${h.employee_name} was asked to confirm` : `${h.employee_name} has no login. Print the form for them to sign.`); refresh(); }, onError: (e) => toast.error(e.message),
  });
  const answer = useHandoverAnswer(refresh);
  const removeReading = useMutation({
    mutationFn: async (readingId: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/assets/readings/{id}/", { params: { path: { workspace: slug, id: readingId } } })),
    onSuccess: () => { toast.success("Reading removed"); refresh(); }, onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/fixed-assets/{id}/", path)),
    onSuccess: () => { toast.success("Asset removed"); router.replace(`/w/${slug}/accounting/fixed-assets`); },
    onError: (e) => toast.error(e.message),
  });
  if (asset.isLoading) return <Spinner />;
  if (asset.error) return <ErrorState error={asset.error} />;
  const a = asset.data!;
  if (editing) return <div className="w-full"><PageHeader title={`Edit ${a.number}`} guide="fixed-assets" /><AssetForm existing={a} /></div>;
  if (planning) return <AsPage guide="fixed-assets"><PlanDialog assetId={a.id} meter={a.meter_unit ?? ""} reading={Number(a.meter_reading ?? 0)} plan={planning === "new" ? undefined : planning} onDone={() => { setPlanning(null); refresh(); }} onClose={() => setPlanning(null)} /></AsPage>;
  const s = schedule.data;
  const x = activity.data;
  const manage = can("fixedassets.manage");
  const addon = Boolean(x?.addon);
  const assetsManage = can("assets.manage") || manage;
  const disposed = a.status === "disposed";
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title={`${a.number} ${a.name}${(a.quantity ?? 1) > 1 ? ` × ${a.quantity}` : ""}`} description={[a.serial_number, a.tag].filter(Boolean).join(" · ") || undefined} guide="fixed-assets"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Edit", onClick: () => setEditing(true), hidden: !manage },
          { label: "Move or hand over", onClick: () => { act.reset(); setDialog("move"); }, hidden: !addon || !assetsManage || disposed },
          { label: "Report a repair or book a service", href: `/w/${slug}/assets/maintenance/new?asset=${a.id}`, hidden: !addon || !can("assets.manage") || disposed },
          { label: "Enter a meter reading", onClick: () => setDialog("reading"), hidden: !addon || !can("assets.manage") || disposed || !a.meter_unit },
          { label: "Ask them to confirm they have it", onClick: () => askAgain.mutate(), hidden: !addon || !can("assets.manage") || disposed || !a.custodian_id || Boolean(x?.handovers?.some((h) => h.status === "pending")) },
          { label: "Print its label", href: `/w/${slug}/assets/labels?ids=${a.id}`, hidden: !addon || !can("assets.view") || disposed },
          { label: "Add a maintenance plan", onClick: () => setPlanning("new"), hidden: !addon || !can("assets.manage") || disposed },
          { label: "Revalue or impair", onClick: () => setDialog("value"), hidden: !manage || !a.capitalised || disposed },
          { label: "Split off a part", onClick: () => { act.reset(); setDialog("split"); }, hidden: !manage || disposed },
          { label: "Sell or scrap", onClick: () => { act.reset(); setDialog("dispose"); }, hidden: !manage || disposed },
          { label: "Undo disposal", onClick: () => void ask("Undo the sale or scrapping?").then((ok) => ok && act.mutate({ action: "undo_disposal" })), hidden: !manage || !disposed },
          { label: "Remove from the register", danger: true, onClick: () => void ask("Remove this asset from the register?").then((ok) => ok && remove.mutate()), hidden: !manage || Boolean(a.depreciated_to) || disposed },
        ]} />} />
      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card className="p-4"><p className="text-xs uppercase text-stone-500">Cost</p><p className="mt-1 break-words font-mono text-xl font-semibold tabular-nums sm:text-2xl">{fmt(a.cost)}</p>
          {!a.capitalised && <p className="text-xs text-stone-500">Tracked only: not in the books</p>}</Card>
        {a.capitalised ? <>
          <Card className="p-4"><p className="text-xs uppercase text-stone-500">Depreciation so far</p><p className="mt-1 break-words font-mono text-xl font-semibold tabular-nums sm:text-2xl">{fmt(a.accumulated_depreciation)}</p>
            <p className="text-xs text-stone-500">{a.depreciated_to ? `Up to ${fmtDate(a.depreciated_to)}` : "None yet"}</p></Card>
          <Card className="p-4"><p className="text-xs uppercase text-stone-500">Book value</p><p className="mt-1 break-words font-mono text-xl font-semibold tabular-nums sm:text-2xl">{fmt(a.book_value)}</p></Card>
        </> : <Card className="p-4"><p className="text-xs uppercase text-stone-500">Where</p><p className="mt-1 text-lg font-semibold">{a.place_name ?? a.location_name ?? "Not set"}</p></Card>}
        {addon && <Card className="p-4"><p className="text-xs uppercase text-stone-500">Repairs and servicing</p><p className="mt-1 break-words font-mono text-xl font-semibold tabular-nums sm:text-2xl">{fmt(x?.costs?.cost ?? 0)}</p>
          <p className="text-xs text-stone-500">{x?.costs?.jobs ?? 0} job{x?.costs?.jobs === 1 ? "" : "s"}, {x?.costs?.days_away ?? 0} days away</p>
          {(Number(x?.costs?.labour) > 0 || Number(x?.costs?.parts) > 0) && <p className="text-xs text-stone-500">Contractors {fmt(x?.costs?.contractors ?? 0)}, own time {fmt(x?.costs?.labour ?? 0)}, parts {fmt(x?.costs?.parts ?? 0)}</p>}</Card>}
      </div>
      <Card className="mb-4 grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4">
        {a.light && <Meta label="Now"><Light light={a.light} /></Meta>}
        <Meta label="Status"><span className="space-x-1"><Badge tone={ASSET_STATUS[a.status ?? "active"].tone}>{ASSET_STATUS[a.status ?? "active"].label}</Badge>
          {addon && a.availability && a.availability !== "in_use" && !disposed && <Badge tone={AVAILABILITY[a.availability].tone}>{AVAILABILITY[a.availability].label}</Badge>}</span></Meta>
        <Meta label="Bought">{a.purchase_date ? fmtDate(a.purchase_date) : "-"}{a.supplier_name ? `, ${a.supplier_name}` : ""}</Meta>
        {a.capitalised && <>
          <Meta label="In use from">{fmtDate(a.in_service_date)}</Meta>
          <Meta label="Method">{METHODS.find((m) => m.value === a.method)?.label}{a.method === "straight_line" ? `, ${(a.useful_life_months ?? 0) / 12} years` : a.method === "reducing_balance" ? `, ${a.rate_percent}% a year` : ""}</Meta>
          <Meta label="Cost account">{a.asset_account_name}</Meta>
          <Meta label="Charged to">{a.expense_account_name}{a.cost_center_name ? `, ${a.cost_center_name}` : ""}</Meta>
          <Meta label="KRA wear and tear class">{a.tax_class || "Usual for the category"}</Meta>
        </>}
        <Meta label="Branch">{a.location_name ?? "-"}</Meta>
        {addon && <Meta label="Location">{a.place_name ?? "-"}</Meta>}
        <Meta label="Looked after by">{a.custodian_name ?? "-"}</Meta>
        {addon && <Meta label="Condition">{CONDITIONS.find(([k]) => k === a.condition)?.[1] ?? "-"}</Meta>}
        {addon && a.meter_unit && <Meta label="Meter">{a.meter_reading != null ? `${Number(a.meter_reading).toLocaleString("en-KE")} ${a.meter_unit}, ${fmtDate(a.meter_read_on)}` : `No ${a.meter_unit} reading yet`}</Meta>}
        {addon && <Meta label="Supplier in charge">{a.service_supplier_name ?? "-"}</Meta>}
        <Meta label="Warranty until">{a.warranty_until ? fmtDate(a.warranty_until) : "-"}</Meta>
        <Meta label="Insurance">{Number(a.insured_value) ? `${fmt(a.insured_value)}${a.insurance_until ? ` until ${fmtDate(a.insurance_until)}` : ""}` : "-"}</Meta>
        {a.parent_number && <Meta label="Split from"><Link className="text-brand-700 hover:underline" href={`/w/${slug}/accounting/fixed-assets/${a.parent_id}`}>{a.parent_number}</Link></Meta>}
        {a.bill_id && <Meta label="Bill"><Link className="text-brand-700 hover:underline" href={`/w/${slug}/purchasing/bills/${a.bill_id}`}>{a.bill_number || "Open the bill"}</Link></Meta>}
        {disposed && <>
          <Meta label="Disposed of">{fmtDate(a.disposal_date)}</Meta>
          <Meta label="Received">{fmt(a.disposal_proceeds)}{a.disposal_account_name ? ` into ${a.disposal_account_name}` : ""}</Meta>
          {a.capitalised && <Meta label={Number(a.disposal_gain) >= 0 ? "Gain" : "Loss"}>{fmt(Math.abs(Number(a.disposal_gain)))}</Meta>}
        </>}
      </Card>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {addon && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Repairs, services and inspections</h2>
            {!x?.jobs?.length ? <EmptyState title="None yet">Report a repair or book a service from Actions.</EmptyState> : (
              <Table head={["Job", "What", "Contractor", "Cost", "Status"]}>
                {x.jobs.map((j) => (
                  <tr key={j.id} className="hover:bg-stone-50">
                    <Td className="font-mono text-xs"><Link className="hover:underline" href={`/w/${slug}/assets/maintenance/${j.id}`}>{j.number}</Link></Td>
                    <Td>{j.title}<span className="block text-xs text-stone-500">{j.kind_label}, {fmtDate(j.reported_on)}</span></Td>
                    <Td className="text-xs">{j.contractor_name ?? "-"}</Td>
                    <Td className="text-right font-mono">{fmt(Number(j.actual_cost) ? j.actual_cost : j.estimated_cost)}</Td>
                    <Td><Badge tone={JOB_STATUS[j.status ?? "reported"].tone}>{JOB_STATUS[j.status ?? "reported"].label}</Badge></Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        )}
        {addon && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Maintenance plans</h2>
            {!x?.plans?.length ? <EmptyState title="No plans">Add one for regular servicing, refills or inspections; MannaBooks reminds you when it is due.</EmptyState> : (
              <Table head={["Plan", "How often", "Next due", "Contractor", ""]}>
                {x.plans.map((p) => (
                  <tr key={p.id}>
                    <Td>{p.name}{!p.is_active && <Badge>Off</Badge>}</Td>
                    <Td className="text-xs">{planEvery(p)}</Td>
                    <Td className={`text-xs ${planLate(p) ? "font-semibold text-red-700" : ""}`}>{planDue(p)}</Td>
                    <Td className="text-xs">{p.contractor_name ?? "-"}</Td>
                    <Td>{can("assets.manage") && <Link className="text-xs text-brand-700 hover:underline" href={`/w/${slug}/assets/maintenance/new?asset=${a.id}&plan=${p.id}`}>Book it</Link>}
                      {can("assets.manage") && <button type="button" className="ml-3 text-xs text-brand-700 hover:underline" onClick={() => setPlanning(p)}>Change</button>}</Td>
                  </tr>
                ))}
              </Table>
            )}
          </Card>
        )}
        {a.capitalised && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Depreciation in the next 10 years</h2>
            {!s?.projection.length ? <EmptyState title={a.status === "active" ? "Nothing more to charge" : "Not being depreciated"} /> : (
              <Table head={["Year", "Start", "Depreciation", "End"]}>
                {s.projection.map((r) => <tr key={r.year}><Td>{r.year}</Td><Td className="text-right font-mono">{fmt(r.opening)}</Td><Td className="text-right font-mono">{fmt(r.depreciation)}</Td><Td className="text-right font-mono">{fmt(r.closing)}</Td></tr>)}
              </Table>
            )}
          </Card>
        )}
        {a.capitalised && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Charged so far</h2>
            {!s?.history.length ? <EmptyState title="No depreciation charged yet">It runs each month from the Depreciation page, or by itself if switched on in Settings.</EmptyState> : (
              <Table head={["Month", "Amount"]}>
                {[...s.history].reverse().map((h) => <tr key={h.month_end}><Td>{new Date(`${h.month_end}T00:00:00`).toLocaleDateString("en-KE", { month: "long", year: "numeric" })}</Td><Td className="text-right font-mono">{fmt(h.amount)}</Td></tr>)}
              </Table>
            )}
          </Card>
        )}
        {(x?.value_changes.length ?? 0) > 0 && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Revaluations, impairments and improvements</h2>
            <Table head={["Date", "What", "Change", "Book value after", ""]}>
              {x!.value_changes.map((c, i) => (
                <tr key={c.id}>
                  <Td className="text-xs">{fmtDate(c.changed_on)}</Td>
                  <Td>{c.kind_label}{c.job_number ? ` (${c.job_number})` : ""}<span className="block text-xs text-stone-500">{c.reason}</span></Td>
                  <Td className={`text-right font-mono ${Number(c.amount) < 0 ? "text-red-700" : "text-emerald-700"}`}>{Number(c.amount) > 0 ? "+" : ""}{fmt(c.amount)}</Td>
                  <Td className="text-right font-mono">{fmt(c.book_after)}</Td>
                  <Td>{manage && i === 0 && !disposed && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => void ask("Undo this change? Its journal is removed.").then((ok) => ok && undoChange.mutate(c.id))}>Undo</button>}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        )}
        {addon && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Moves and custody</h2>
            {!x?.moves?.length ? <EmptyState title="No moves recorded" /> : (
              <ul className="divide-y divide-stone-100 text-sm">
                {x.moves.map((m) => (
                  <li key={m.id} className="px-4 py-2.5">
                    <p className="text-xs text-stone-500">{fmtDate(m.moved_on)}{m.by ? `, by ${m.by}` : ""}</p>
                    {(m.from_place !== m.to_place) && <p>Location: {m.from_place ?? "not set"} &rarr; <span className="font-medium">{m.to_place ?? "not set"}</span></p>}
                    {(m.from_branch !== m.to_branch) && <p>Branch: {m.from_branch ?? "not set"} &rarr; <span className="font-medium">{m.to_branch ?? "not set"}</span></p>}
                    {(m.from_custodian !== m.to_custodian) && <p>Held by: {m.from_custodian ?? "nobody"} &rarr; <span className="font-medium">{m.to_custodian ?? "nobody"}</span></p>}
                    {m.note && <p className="text-stone-600">{m.note}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
        {addon && (x?.handovers?.length ?? 0) > 0 && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Given out and back</h2>
            <ul className="divide-y divide-stone-100 text-sm">
              {x!.handovers!.map((h) => (
                <li key={h.id} className="flex flex-wrap items-start justify-between gap-2 px-4 py-2.5">
                  <div className="min-w-0"><p>{h.kind === "return" ? "Back from" : "Given to"} <span className="font-medium">{h.employee_name}</span></p>
                    <p className="text-xs text-stone-500">{fmtDate(h.handed_on)}{h.condition ? `, ${CONDITIONS.find(([k]) => k === h.condition)?.[1].toLowerCase()}` : ""}</p>
                    {h.note && <p className="text-stone-600">{h.note}</p>}</div>
                  <div className="text-right">{h.kind === "issue" && <Badge tone={HANDOVER_STATUS[h.status ?? "pending"].tone}>{HANDOVER_STATUS[h.status ?? "pending"].label}</Badge>}
                    {can("assets.manage") && (h.status === "pending" || h.status === "disputed") && <button type="button" className="mt-1 block text-xs text-brand-700 hover:underline" onClick={() => answer.mutate({ id: h.id, step: "paper" })}>They signed the form</button>}</div>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {addon && (x?.readings?.length ?? 0) > 0 && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Meter readings</h2>
            <Table head={["Date", a.meter_unit || "Reading", "Since the one before", "By", ""]}>
              {x!.readings!.map((r, i, all) => (
                <tr key={r.id}>
                  <Td className="text-xs">{fmtDate(r.read_on)}{r.note && <span className="block text-stone-500">{r.note}</span>}</Td>
                  <Td className="text-right font-mono">{Number(r.reading).toLocaleString("en-KE")}</Td>
                  <Td className="text-right font-mono text-stone-500">{r.replaced ? "New meter" : all[i + 1] ? (Number(r.reading) - Number(all[i + 1].reading)).toLocaleString("en-KE") : ""}</Td>
                  <Td className="text-xs">{r.by ?? "-"}</Td>
                  <Td>{i === 0 && !r.replaced && can("assets.manage") && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => void ask("Remove this reading?").then((ok) => ok && removeReading.mutate(r.id))}>Remove</button>}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        )}
        {(x?.parts?.length ?? 0) > 0 && (
          <Card>
            <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">Parts split off</h2>
            <ul className="divide-y divide-stone-100 text-sm">{x!.parts!.map((p) => <li key={p.id} className="px-4 py-2.5"><Link className="text-brand-700 hover:underline" href={`/w/${slug}/accounting/fixed-assets/${p.id}`}>{p.number} {p.name}</Link> <Badge tone={ASSET_STATUS[p.status].tone}>{ASSET_STATUS[p.status].label}</Badge></li>)}</ul>
          </Card>
        )}
      </div>
      {a.notes && <p className="mt-4 whitespace-pre-line text-sm text-stone-600">{a.notes}</p>}
      {dialog === "reading" && <ReadingDialog asset={{ id: a.id, name: a.name, meter_unit: a.meter_unit ?? "", meter_reading: a.meter_reading }} manage onDone={() => { setDialog(null); refresh(); }} onClose={() => setDialog(null)} />}
      {dialog === "dispose" && <DisposeDialog a={a} act={act} onClose={() => setDialog(null)} />}
      {dialog === "split" && <SplitDialog a={a} act={act} onClose={() => setDialog(null)} />}
      {dialog === "move" && <MoveDialog a={a} act={act} onClose={() => setDialog(null)} />}
      {dialog === "value" && <ValueDialog a={a} onDone={() => { setDialog(null); refresh(); }} onClose={() => setDialog(null)} />}
    </div>
  );
}

type A = { id: string; number: string; book_value: string; quantity?: number; capitalised?: boolean; place_id?: string | null; custodian_id?: string | null };
type Act = { mutate: (b: Record<string, unknown>) => void; isPending: boolean; error: Error | null };

function DisposeDialog({ a, act, onClose }: { a: A; act: Act; onClose: () => void }) {
  const { slug } = useWorkspace();
  const banks = useBankAccounts(slug);
  const [d, setD] = useState({ date: todayIso(), proceeds: "0", received_into_id: "", quantity: "" });
  const many = (a.quantity ?? 1) > 1;
  const share = many && d.quantity ? Number(d.quantity) / (a.quantity ?? 1) : 1;
  const book = Number(a.book_value) * share;
  return (
    <Modal open title={`Sell or scrap ${a.number}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: "dispose", date: d.date, proceeds: d.proceeds || "0", received_into_id: d.received_into_id || null, quantity: d.quantity ? Number(d.quantity) : null }); }}>
        {a.capitalised && <p className="text-sm text-stone-600">Book value of what goes: <span className="font-mono">{fmt(book)}</span>. Run depreciation up to the month before first.</p>}
        <Field label="Date"><Input type="date" required value={d.date} onChange={(e) => setD((x) => ({ ...x, date: e.target.value }))} /></Field>
        {many && <Field label={`How many of the ${a.quantity}`} hint="Blank: all of them."><Input type="number" min="1" max={(a.quantity ?? 1) - 1} value={d.quantity} onChange={(e) => setD((x) => ({ ...x, quantity: e.target.value }))} /></Field>}
        <Field label="Money received" hint="0 if it was scrapped or written off."><Input type="number" min="0" step="0.01" value={d.proceeds} onChange={(e) => setD((x) => ({ ...x, proceeds: e.target.value }))} /></Field>
        {Number(d.proceeds) > 0 && <Field label="Received into"><Select required value={d.received_into_id} onChange={(e) => setD((x) => ({ ...x, received_into_id: e.target.value }))}>
          <option value="">Choose the account</option>{(banks.data?.results ?? []).filter((b) => b.is_active).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>}
        {a.capitalised && d.proceeds !== "" && <p className="text-sm">{Number(d.proceeds) - book >= 0 ? "Gain" : "Loss"} on disposal: <span className="font-mono">{fmt(Math.abs(Number(d.proceeds) - book))}</span></p>}
        <FormError error={act.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={act.isPending}>Record disposal</Button></div>
      </form>
    </Modal>
  );
}

function SplitDialog({ a, act, onClose }: { a: A; act: Act; onClose: () => void }) {
  const many = (a.quantity ?? 1) > 1;
  const [v, setV] = useState("");
  return (
    <Modal open title={`Split off part of ${a.number}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate(many ? { action: "split", quantity: Number(v) } : { action: "split", portion: v }); }}>
        <p className="text-sm text-stone-600">The part becomes its own asset with its share of the cost and depreciation, so it can be moved, sold or scrapped on its own. Nothing is posted.</p>
        <Field label={many ? `How many of the ${a.quantity}` : "Share of it (%)"}><Input type="number" required min="1" max={many ? (a.quantity ?? 1) - 1 : 99} value={v} onChange={(e) => setV(e.target.value)} /></Field>
        <FormError error={act.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={act.isPending}>Split</Button></div>
      </form>
    </Modal>
  );
}

function MoveDialog({ a, act, onClose }: { a: A; act: Act; onClose: () => void }) {
  const { slug } = useWorkspace();
  const places = useAssetLocations(slug);
  const staff = useQuery({ queryKey: ["employees", slug, "picker"], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 200 } } })) });
  const [m, setM] = useState({ date: todayIso(), place_id: a.place_id ?? "", custodian_id: a.custodian_id ?? "", note: "" });
  return (
    <Modal open title={`Move or hand over ${a.number}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: "move", date: m.date, place_id: m.place_id || null, custodian_id: m.custodian_id || null, note: m.note }); }}>
        <Field label="Date"><Input type="date" required value={m.date} onChange={(e) => setM((x) => ({ ...x, date: e.target.value }))} /></Field>
        <Field label="To location" hint="Its branch follows the location's branch."><Select value={m.place_id} onChange={(e) => setM((x) => ({ ...x, place_id: e.target.value }))}><option value="">Not set</option>
          {(places.data ?? []).filter((p) => p.is_active).sort((x, y) => x.path.localeCompare(y.path)).map((p) => <option key={p.id} value={p.id}>{p.path}</option>)}</Select></Field>
        <Field label="Held by"><Select value={m.custodian_id} onChange={(e) => setM((x) => ({ ...x, custodian_id: e.target.value }))}><option value="">Nobody in particular</option>
          {(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
        <Field label="Note"><Input value={m.note} onChange={(e) => setM((x) => ({ ...x, note: e.target.value }))} placeholder="New office, given to the new hire..." /></Field>
        <FormError error={act.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={act.isPending}>Record the move</Button></div>
      </form>
    </Modal>
  );
}

function ValueDialog({ a, onDone, onClose }: { a: A; onDone: () => void; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [v, setV] = useState({ kind: "revaluation", changed_on: todayIso(), new_value: "", reason: "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/fixed-assets/{id}/value-changes/", { params: { path: { workspace: slug, id: a.id } }, body: v as never })),
    onSuccess: () => { toast.success("Value changed"); onDone(); },
  });
  const diff = v.new_value ? Number(v.new_value) - Number(a.book_value) : 0;
  return (
    <Modal open title={`Revalue or impair ${a.number}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-stone-600">Book value now: <span className="font-mono">{fmt(a.book_value)}</span>. A rise goes to the revaluation surplus; a fall comes out of any surplus first, the rest is an impairment expense. Straight-line depreciation then spreads the new value over the life left.</p>
        <Field label="What"><Select value={v.kind} onChange={(e) => setV((x) => ({ ...x, kind: e.target.value }))}><option value="revaluation">Revaluation (a valuer&apos;s figure)</option><option value="impairment">Impairment (damaged or worth less)</option></Select></Field>
        <Field label="Date"><Input type="date" required value={v.changed_on} onChange={(e) => setV((x) => ({ ...x, changed_on: e.target.value }))} /></Field>
        <Field label="New book value"><Input type="number" required min="0" step="0.01" value={v.new_value} onChange={(e) => setV((x) => ({ ...x, new_value: e.target.value }))} /></Field>
        <Field label="Reason"><Input value={v.reason} onChange={(e) => setV((x) => ({ ...x, reason: e.target.value }))} placeholder="Valuation by a registered valuer, flood damage..." /></Field>
        {diff !== 0 && <p className="text-sm">{diff > 0 ? "Up" : "Down"} by <span className="font-mono">{fmt(Math.abs(diff))}</span></p>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Change the value</Button></div>
      </form>
    </Modal>
  );
}

function PlanDialog({ assetId, meter, reading, plan, onDone, onClose }: { assetId: string; meter: string; reading: number; plan?: MaintenancePlan; onDone: () => void; onClose: () => void }) {
  const { slug } = useWorkspace();
  const suppliers = useSuppliers(slug);
  const staff = useTechnicians(slug);
  const checklists = useAssetChecklists(slug);
  const [p, setP] = useState({ name: plan?.name ?? "Service", every: plan ? String(plan.every_months || plan.every_days || "") : "6", unit: plan?.every_days && !plan.every_months ? "days" : "months",
    every_use: Number(plan?.every_use) ? String(Number(plan!.every_use)) : "", next_due_use: plan?.next_due_use != null ? String(Number(plan.next_due_use)) : "", remind_use: Number(plan?.remind_use) ? String(Number(plan!.remind_use)) : "",
    next_due: plan?.next_due ?? todayIso(), contractor_id: plan?.contractor_id ?? "", estimated_cost: plan?.estimated_cost ?? "0",
    technician_id: plan?.technician_id ?? "", checklist_id: plan?.checklist_id ?? "", is_active: plan?.is_active ?? true });
  const save = useMutation({
    mutationFn: async () => {
      const body = { asset_id: assetId, name: p.name, every_months: p.unit === "months" ? Number(p.every) : 0, every_days: p.unit === "days" ? Number(p.every) : 0,
        next_due: Number(p.every) ? p.next_due : null, every_use: p.every_use || "0", next_due_use: Number(p.every_use) ? p.next_due_use || null : null, remind_use: p.remind_use || "0", contractor_id: p.contractor_id || null, estimated_cost: p.estimated_cost || "0", technician_id: p.technician_id || null, checklist_id: p.checklist_id || null, is_active: p.is_active };
      return plan
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/assets/plans/{id}/", { params: { path: { workspace: slug, id: plan.id } }, body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/assets/plans/", { params: { path: { workspace: slug } }, body: body as never }));
    },
    onSuccess: () => { toast.success("Maintenance plan saved"); onDone(); },
  });
  return (
    <Modal open title={plan ? "Change the maintenance plan" : "Add a maintenance plan"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="What"><Input required value={p.name} onChange={(e) => setP((x) => ({ ...x, name: e.target.value }))} placeholder="Service, gas refill, filter change" /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Every" hint={meter ? `Blank: by ${meter} only.` : undefined}><Input type="number" min="1" required={!meter || !Number(p.every_use)} value={p.every} onChange={(e) => setP((x) => ({ ...x, every: e.target.value }))} /></Field>
          <Field label="Unit"><Select value={p.unit} onChange={(e) => setP((x) => ({ ...x, unit: e.target.value }))}><option value="months">Months</option><option value="days">Days</option></Select></Field>
        </div>
        {meter && <>
          <Field label={`Or every so many ${meter}`} hint={`Whichever comes first. Now at ${reading.toLocaleString("en-KE")} ${meter}.`}><Input inputMode="decimal" placeholder={meter === "km" ? "5000" : "250"} value={p.every_use} onChange={(e) => setP((x) => ({ ...x, every_use: e.target.value }))} /></Field>
          <Field label={`Next due at (${meter})`} hint="Blank: counted from now."><Input inputMode="decimal" disabled={!Number(p.every_use)} value={p.next_due_use} onChange={(e) => setP((x) => ({ ...x, next_due_use: e.target.value }))} /></Field>
          <Field label={`Remind this many ${meter} before`}><Input inputMode="decimal" disabled={!Number(p.every_use)} placeholder="0" value={p.remind_use} onChange={(e) => setP((x) => ({ ...x, remind_use: e.target.value }))} /></Field>
        </>}
        <Field label="Next due"><Input type="date" required={Boolean(Number(p.every))} disabled={!Number(p.every)} value={p.next_due} onChange={(e) => setP((x) => ({ ...x, next_due: e.target.value }))} /></Field>
        <Field label="Usual contractor"><Select value={p.contractor_id} onChange={(e) => setP((x) => ({ ...x, contractor_id: e.target.value }))}><option value="">Not set</option>
          {(suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <Field label="Your technician"><Select value={p.technician_id} onChange={(e) => setP((x) => ({ ...x, technician_id: e.target.value }))}><option value="">Not set</option>
          {(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
        <Field label="Checklist" hint="Copied onto each job it books"><Select value={p.checklist_id} onChange={(e) => setP((x) => ({ ...x, checklist_id: e.target.value }))}><option value="">None</option>
          {(checklists.data ?? []).filter((c) => c.is_active).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
        <Field label="Usual cost"><Input type="number" min="0" step="0.01" value={p.estimated_cost} onChange={(e) => setP((x) => ({ ...x, estimated_cost: e.target.value }))} /></Field>
        </div>
        {plan && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={p.is_active} onChange={(e) => setP((x) => ({ ...x, is_active: e.target.checked }))} /> In use: remind when it is due</label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
