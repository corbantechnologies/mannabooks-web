"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { type AssetBrief, type AssetHandover, CONDITIONS, JOB_STATUS, type MaintenancePlan } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

import { ask } from "./confirm";
import { Badge, Button, Card, Field, FormError, Input, Modal, Select } from "./ui";

const num = (v: string | number | null | undefined) => Number(v ?? 0).toLocaleString("en-KE");

type Plan = Pick<MaintenancePlan, "every_months" | "every_days" | "every_use" | "next_due" | "next_due_use" | "remind_use" | "meter_unit" | "meter_reading">;
/** "Every 6 months or 5,000 km" */
export function planEvery(p: Plan): string {
  const parts = [p.every_months ? `${p.every_months} month${p.every_months === 1 ? "" : "s"}` : p.every_days ? `${p.every_days} days` : "", Number(p.every_use) ? `${num(p.every_use)} ${p.meter_unit}` : ""];
  return `Every ${parts.filter(Boolean).join(" or ")}`;
}
/** "14 Jan 2027, or at 85,000 km" */
export function planDue(p: Plan): string {
  return [p.next_due ? fmtDate(p.next_due) : "", p.next_due_use != null ? `at ${num(p.next_due_use)} ${p.meter_unit}` : ""].filter(Boolean).join(", or ") || "-";
}
export function planLate(p: Plan): boolean {
  return Boolean(p.next_due && p.next_due < todayIso()) || (p.next_due_use != null && p.meter_reading != null && Number(p.meter_reading) >= Number(p.next_due_use));
}

export function useMyAssets(slug: string, enabled = true) {
  return useQuery({
    queryKey: ["my-assets", slug], enabled,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/mine/", { params: { path: { workspace: slug } } })),
  });
}

/** confirm or dispute (the person given it), paper or cancel (whoever manages assets). */
export function useHandoverAnswer(onDone?: () => void) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...body }: { id: string; step: "confirm" | "dispute" | "paper" | "cancel"; condition?: string; note?: string }) =>
      unwrap(await api.POST("/api/v1/w/{workspace}/assets/handovers/{id}/answer/", { params: { path: { workspace: slug, id } }, body: body as never })),
    onSuccess: () => { toast.success("Saved"); for (const key of ["my-assets", "asset-handovers", "employee-profile"]) void qc.invalidateQueries({ queryKey: [key, slug] }); onDone?.(); },
    onError: (e) => toast.error(e.message),
  });
}

export function ReadingDialog({ asset, manage, onDone, onClose }: { asset: Pick<AssetBrief, "id" | "name" | "meter_unit" | "meter_reading"> | { id: string; name: string; meter_unit: string; meter_reading?: string | null }; manage?: boolean; onDone: () => void; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ reading: "", read_on: todayIso(), replaced: false, note: "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/assets/readings/", { params: { path: { workspace: slug } }, body: { asset_id: asset.id, ...f } as never })),
    onSuccess: () => { toast.success("Reading saved"); onDone(); },
  });
  const last = asset.meter_reading != null ? Number(asset.meter_reading) : null;
  return (
    <Modal open title={`Meter reading: ${asset.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label={`What it shows now (${asset.meter_unit})`} hint={last != null ? `The last reading was ${num(last)}.` : "The first reading."}><Input required inputMode="decimal" value={f.reading} onChange={(e) => setF((p) => ({ ...p, reading: e.target.value }))} /></Field>
        <Field label="Read on"><Input type="date" required max={todayIso()} value={f.read_on} onChange={(e) => setF((p) => ({ ...p, read_on: e.target.value }))} /></Field>
        <Field label="Note (optional)"><Input maxLength={255} value={f.note} onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))} /></Field>
        {manage && last != null && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.replaced} onChange={(e) => setF((p) => ({ ...p, replaced: e.target.checked }))} />
          <span>The meter was changed <span className="block text-xs text-stone-500">It starts again from this reading, and what was left until the next service is kept.</span></span></label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

function AnswerDialog({ handover, step, onClose }: { handover: AssetHandover; step: "confirm" | "dispute"; onClose: () => void }) {
  const [f, setF] = useState({ condition: handover.condition as string, note: "" });
  const answer = useHandoverAnswer(onClose);
  return (
    <Modal open title={step === "confirm" ? `You have ${handover.asset_name}` : `You don't have ${handover.asset_name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); answer.mutate({ id: handover.id, step, note: f.note, ...(step === "confirm" ? { condition: f.condition } : {}) }); }}>
        {step === "confirm" && <Field label="Its condition"><Select value={f.condition} onChange={(e) => setF((p) => ({ ...p, condition: e.target.value }))}>{CONDITIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>}
        <Field label={step === "confirm" ? "Anything to point out (optional)" : "What happened"}><Input required={step === "dispute"} maxLength={255} value={f.note} placeholder={step === "confirm" ? "Scratch on the lid, no charger" : "I gave it to stores in May"} onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={answer.isPending}>{step === "confirm" ? "I have it" : "Tell them"}</Button></div>
      </form>
    </Modal>
  );
}

/** On My page: the company's items in my name, those to confirm, and the faults I reported. */
export function MyItems() {
  const { slug, context } = useWorkspace();
  const on = ((context.addons_on ?? []) as string[]).includes("assets");
  const mine = useMyAssets(slug, on);
  const [answering, setAnswering] = useState<{ handover: AssetHandover; step: "confirm" | "dispute" } | null>(null);
  const [reading, setReading] = useState<AssetBrief | null>(null);
  const d = mine.data;
  if (!on || !d || (!d.items.length && !d.handovers.length && !d.faults.length && !d.can_report)) return null;
  return (
    <section>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-sm font-semibold">Company items I hold</h2>
        {d.can_report && <Link className="text-sm text-brand-700 underline" href={`/w/${slug}/assets/report`}>Report a fault</Link>}
      </div>
      <div className="space-y-2">
        {d.handovers.map((h) => (
          <Card key={h.id} className="space-y-2 border-amber-300 bg-amber-50 p-3">
            <div><p className="font-medium">Do you have {h.asset_name}?</p><p className="text-xs text-stone-600">{h.asset_number}{h.asset_serial ? `, serial ${h.asset_serial}` : ""}. In your name since {fmtDate(h.handed_on)}.</p></div>
            <div className="flex flex-wrap gap-2"><Button onClick={() => setAnswering({ handover: h, step: "confirm" })}>Yes, I have it</Button><Button variant="secondary" onClick={() => setAnswering({ handover: h, step: "dispute" })}>No, I don&apos;t</Button></div>
          </Card>
        ))}
        {d.items.length === 0 && <p className="text-sm text-stone-500">Nothing is in your name.</p>}
        {d.items.map((i) => (
          <Card key={i.id} className="flex items-center justify-between gap-3 p-3">
            <div className="min-w-0"><p className="font-medium">{i.name}</p>
              <p className="break-words text-xs text-stone-500">{[i.number, i.serial_number, i.meter_unit && i.meter_reading != null ? `${num(i.meter_reading)} ${i.meter_unit}` : ""].filter(Boolean).join(" · ")}</p></div>
            <div className="flex shrink-0 flex-col items-end gap-1 text-xs">
              {i.meter_unit && <button type="button" className="text-brand-700 underline" onClick={() => setReading(i)}>Enter {i.meter_unit}</button>}
              {d.can_report && <Link className="text-brand-700 underline" href={`/w/${slug}/assets/report?asset=${i.id}`}>Report a fault</Link>}
            </div>
          </Card>
        ))}
      </div>
      {d.faults.length > 0 && <>
        <h3 className="mb-2 mt-4 text-sm font-semibold">Faults I reported</h3>
        <MyFaults faults={d.faults} />
      </>}
      {answering && <AnswerDialog {...answering} onClose={() => setAnswering(null)} />}
      {reading && <ReadingDialog asset={reading} onDone={() => { setReading(null); void mine.refetch(); }} onClose={() => setReading(null)} />}
    </section>
  );
}

type Fault = NonNullable<ReturnType<typeof useMyAssets>["data"]>["faults"][number];
export function MyFaults({ faults }: { faults: Fault[] }) {
  return (
    <Card className="divide-y divide-stone-100">
      {faults.map((j) => (
        <div key={j.id} className="flex items-center justify-between gap-3 p-3 text-sm">
          <div className="min-w-0"><p className="font-medium">{j.asset_name}: {j.title}</p><p className="text-xs text-stone-500">{j.number}, {fmtDate(j.reported_on)}{j.outcome ? `. ${j.outcome}` : ""}</p></div>
          <Badge tone={JOB_STATUS[j.status]?.tone}>{JOB_STATUS[j.status]?.label}</Badge>
        </div>
      ))}
    </Card>
  );
}

/** Ask whoever manages assets: did they sign the paper form, or was it asked by mistake? */
export function askCancelHandover(name: string) {
  return ask(`Cancel asking ${name} to confirm?`, { confirmLabel: "Stop asking" });
}
