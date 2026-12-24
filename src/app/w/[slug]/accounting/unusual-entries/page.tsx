"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { AsPage, Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner } from "@/components/ui";
import { type EntryAlert, documentPath, useReviewAlert } from "@/components/unusual";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate } from "@/lib/format";
import { useFormFlag } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

type Settings = components["schemas"]["AlertSettings"];
const TONE = { duplicate: "red", price: "amber", large: "blue" } as const;

/** Bills and expenses that look like duplicates, cost far more than last time, or are much bigger than normal. */
export default function UnusualEntriesPage() {
  const { slug, can } = useWorkspace();
  const [status, setStatus] = useState("open");
  const [kind, setKind] = useState("");
  const [page, setPage] = useState(1);
  const [settings, setSettings] = useFormFlag("settings");
  const [noting, setNoting] = useState<EntryAlert | null>(null);
  const [scanning, setScanning] = useState(false);
  const review = useReviewAlert(slug);
  const q = useQuery({
    queryKey: ["unusual", slug, "list", status, kind, page],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/unusual-entries/", { params: { path: { workspace: slug }, query: { page, ...(status ? { status: status as never } : {}), ...(kind ? { kind: kind as never } : {}) } } })),
  });
  if (settings) return <AsPage guide="unusual-entries"><SettingsForm onClose={() => setSettings(false)} /></AsPage>;
  const rows = q.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader title="Unusual entries" guide="unusual-entries"
        description="Bills and expenses worth a second look: entered twice, a price far above the last one, or much bigger than normal. Nothing is stopped or changed; you decide."
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "Check past entries", onClick: () => setScanning(true), hidden: !can("reports.view") },
          { label: "Settings", onClick: () => setSettings(true), hidden: !can("workspace.manage") },
        ]} />} />
      <div className="mb-4 grid gap-3 sm:flex sm:flex-wrap">
        <Field label="Show"><Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}><option value="open">To review</option><option value="fine">Checked: fine</option><option value="cleared">No longer applies</option><option value="">All</option></Select></Field>
        <Field label="Kind"><Select value={kind} onChange={(e) => { setKind(e.target.value); setPage(1); }}><option value="">Any</option><option value="duplicate">Possible duplicates</option><option value="price">Price far above the last one</option><option value="large">Much bigger than normal</option></Select></Field>
      </div>
      <Card>
        {q.isLoading ? <div className="px-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title={status === "open" ? "Nothing to review" : "Nothing here"}>New bills and expenses are checked as they are saved. Use Check past entries to look at the ones already in the books.</EmptyState>
        ) : (
          <ul className="divide-y divide-stone-100">
            {rows.map((a) => (
              <li key={a.id} className="flex flex-wrap items-start gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 flex-1 basis-72">
                  <div className="flex flex-wrap items-center gap-2"><Badge tone={TONE[a.kind as keyof typeof TONE] ?? "stone"}>{a.kind_label}</Badge>{a.status !== "open" && <Badge tone={a.status === "fine" ? "green" : "stone"}>{a.status_label}</Badge>}<span className="font-medium">{a.title}</span></div>
                  <p className="mt-1 text-stone-600">{a.detail}</p>
                  <p className="mt-1 text-xs text-stone-500">
                    <Link className="text-brand-700 hover:underline" href={`/w/${slug}${documentPath(a.document_type, a.object_id)}`}>{a.document_label}</Link> · {fmtDate(a.document_date)} · {fmt(a.amount)}{a.entered_by_name ? ` · entered by ${a.entered_by_name}` : ""}
                    {a.other_id && <> · <Link className="text-brand-700 hover:underline" href={`/w/${slug}${documentPath(a.other_type, a.other_id)}`}>Open {a.other_label}</Link></>}
                  </p>
                  {a.reviewed_by_name && <p className="mt-1 text-xs text-stone-500">Checked by {a.reviewed_by_name}{a.note ? `: ${a.note}` : ""}</p>}
                </div>
                {a.can_review && a.status === "open" && <div className="flex gap-2"><Button variant="secondary" onClick={() => review.mutate({ id: a.id, status: "fine" })}>It&apos;s fine</Button><Button variant="ghost" onClick={() => setNoting(a)}>With a note</Button></div>}
                {a.can_review && a.status === "fine" && <Button variant="ghost" onClick={() => review.mutate({ id: a.id, status: "open", note: "" })}>Look again</Button>}
              </li>
            ))}
          </ul>
        )}
      </Card>
      {(q.data?.next || page > 1) && <div className="mt-3 flex justify-end gap-2"><Button variant="secondary" disabled={page === 1} onClick={() => setPage(page - 1)}>Newer</Button><Button variant="secondary" disabled={!q.data?.next} onClick={() => setPage(page + 1)}>Older</Button></div>}
      {noting && <NoteForm alert={noting} onClose={() => setNoting(null)} />}
      {scanning && <ScanForm onClose={() => setScanning(false)} />}
    </div>
  );
}

function NoteForm({ alert, onClose }: { alert: EntryAlert; onClose: () => void }) {
  const { slug } = useWorkspace();
  const review = useReviewAlert(slug);
  const [note, setNote] = useState("");
  return (
    <Modal open title="Why it's fine" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); review.mutate({ id: alert.id, status: "fine", note }, { onSuccess: onClose }); }}>
        <p className="text-sm text-stone-600">{alert.title}</p>
        <Field label="Note"><Input required maxLength={255} value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Two deliveries on the same day" /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={review.isPending}>It&apos;s fine</Button></div>
      </form>
    </Modal>
  );
}

function ScanForm({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const [months, setMonths] = useState("3");
  const scan = useMutation({
    mutationFn: async () => { const r = await api.POST("/api/v1/w/{workspace}/unusual-entries/scan/", { params: { path: { workspace: slug } }, body: { months: Number(months) } }); if (r.error) unwrap(r as never); },
    onSuccess: () => { toast.success("Checking now. You'll get a message in the bell when it's done."); onClose(); },
  });
  return (
    <Modal open title="Check past entries" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); scan.mutate(); }}>
        <Field label="Bills and expenses from the last"><Select value={months} onChange={(e) => setMonths(e.target.value)}>{["1", "3", "6", "12"].map((m) => <option key={m} value={m}>{m} {m === "1" ? "month" : "months"}</option>)}</Select></Field>
        <FormError error={scan.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={scan.isPending}>Check</Button></div>
      </form>
    </Modal>
  );
}

function SettingsForm({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const q = useQuery({
    queryKey: ["unusual-settings", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/unusual-entries/settings/", { params: { path: { workspace: slug } } })),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  return <SettingsFields initial={q.data} onClose={onClose} />;
}

function SettingsFields({ initial, onClose }: { initial: Settings; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [f, setF] = useState<Settings>(initial);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/unusual-entries/settings/", { params: { path: { workspace: slug } }, body: f })),
    onSuccess: (d) => { toast.success("Saved"); qc.setQueryData(["unusual-settings", slug], d); void qc.invalidateQueries({ queryKey: ["unusual", slug] }); onClose(); },
  });
  const num = (key: "bill_days" | "expense_days" | "price_percent" | "min_history" | "lookback_months") => ({ type: "number", inputMode: "numeric" as const, required: true, value: String(f[key] ?? ""), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [key]: e.target.value === "" ? undefined : Number(e.target.value) }) });
  const tick = (key: "duplicates" | "prices" | "large" | "notify" | "own_review", label: string, hint: string) => (
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={!!f[key]} onChange={(e) => setF({ ...f, [key]: e.target.checked })} /><span><span className="font-medium">{label}</span><span className="block text-xs text-stone-500">{hint}</span></span></label>
  );
  const grid = "grid gap-3 sm:grid-cols-2 xl:grid-cols-3";
  return (
    <Modal open title="Unusual entry settings" onClose={onClose}>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset className="space-y-3">
          {tick("duplicates", "Possible duplicates", "The same supplier and amount, invoice number, payment code or eTIMS number as another entry.")}
          {f.duplicates && <div className={grid}><Field label="Bills: same amount within (days)"><Input {...num("bill_days")} min={0} max={365} /></Field><Field label="Expenses: same amount within (days)"><Input {...num("expense_days")} min={0} max={365} /></Field></div>}
        </fieldset>
        <fieldset className="space-y-3 border-t border-stone-100 pt-4">
          {tick("prices", "Price far above the last one", "Compared with the last time you bought the same thing, before VAT.")}
          {f.prices && <div className={grid}><Field label="Above the last price by more than (%)"><Input {...num("price_percent")} min={1} max={1000} /></Field></div>}
        </fieldset>
        <fieldset className="space-y-3 border-t border-stone-100 pt-4">
          {tick("large", "Much bigger than normal", "Compared with the usual amount on the same expense account.")}
          {f.large && <div className={grid}>
            <Field label="More than this many times the usual"><Input type="number" inputMode="decimal" step="0.1" min={1.1} required value={f.large_times ?? ""} onChange={(e) => setF({ ...f, large_times: e.target.value })} /></Field>
            <Field label="Earlier entries needed"><Input {...num("min_history")} min={2} max={100} /></Field>
            <Field label="Look back (months)"><Input {...num("lookback_months")} min={1} max={36} /></Field>
          </div>}
        </fieldset>
        <fieldset className="space-y-3 border-t border-stone-100 pt-4">
          <div className={grid}><Field label="Leave out anything below" hint="Small amounts aren't worth the time"><Input type="number" inputMode="decimal" step="0.01" min={0} required value={f.min_amount ?? ""} onChange={(e) => setF({ ...f, min_amount: e.target.value })} /></Field></div>
          {tick("notify", "Message the people who can review them", "In the bell only, never an email. Whoever entered it isn't messaged.")}
          {tick("own_review", "People may review their own entries", "Off: someone else has to say it's fine.")}
        </fieldset>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
