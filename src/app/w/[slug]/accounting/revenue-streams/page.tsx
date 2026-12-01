"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { useRevenueStreams } from "@/lib/api/control";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const STREAM_KINDS = [["saas", "SaaS or subscription"], ["app", "App"], ["licence", "Licence or royalty (IP)"], ["platform", "Platform or marketplace"],
  ["services", "Services or consulting"], ["hosting", "Hosting or infrastructure"], ["products", "Products"], ["other", "Other"]] as const;

type Stream = NonNullable<ReturnType<typeof useRevenueStreams>["data"]>[number];

/**
 * Revenue streams: where the money comes from (a SaaS product, an app, a licence, consulting). Tag sales, other income,
 * bills and expenses with one, and this page shows each stream's income, costs and profit, month by month.
 */
export default function RevenueStreamsPage() {
  const { slug, can } = useWorkspace();
  const year = new Date().getFullYear();
  const [range, setRange] = useState({ from: `${year}-01-01`, to: new Date().toISOString().slice(0, 10) });
  const streams = useRevenueStreams(slug);
  const results = useQuery({
    queryKey: ["revenue-stream-results", slug, range.from, range.to], enabled: can("reports.view"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/revenue-streams/results/", { params: { path: { workspace: slug }, query: { from: range.from, to: range.to } } })),
  });
  const [editing, setEditing] = useState<Stream | "new" | null>(null);
  const r = results.data;
  const share = r && Number(r.income) ? (Number(r.tagged_income) / Number(r.income)) * 100 : null;
  const months = r ? [...new Set(r.streams.flatMap((s) => s.months.map((m) => m.month)))].sort() : [];
  return (
    <div className="w-full">
      <PageHeader title="Revenue streams" guide="cost-centres"
        description="Where your money comes from: each SaaS product, app, licence, platform or service line. Tag invoices, receipts, other income, bills and expenses with a stream to see its income, costs and profit over time."
        actions={can("budgets.manage") ? <ActionMenu actions={[
          { label: "New revenue stream", onClick: () => setEditing("new") },
          { label: "Profit and loss by stream", href: `/w/${slug}/accounting/reports/by-department?dimension=revenue_stream` },
        ]} /> : undefined} />
      {streams.isLoading ? <Spinner /> : streams.error ? <ErrorState error={streams.error} /> : (streams.data ?? []).length === 0 ? (
        <Card><EmptyState title="No revenue streams yet">Add one for each product or platform that brings in money. Then invoices, bills and expenses get a Revenue stream box.</EmptyState></Card>
      ) : (
        <>
          {can("reports.view") && (
            <div className="mb-3 flex flex-wrap items-end gap-3">
              <Field label="From"><Input type="date" value={range.from} onChange={(e) => setRange({ ...range, from: e.target.value })} /></Field>
              <Field label="To"><Input type="date" value={range.to} onChange={(e) => setRange({ ...range, to: e.target.value })} /></Field>
              {share !== null && <p className="pb-2 text-sm text-stone-600"><span className="font-medium">{share.toFixed(0)}%</span> of your income in this period is tagged with a stream.</p>}
            </div>
          )}
          <Card className="mb-4">
            <Table head={["Stream", "Kind", ...(r ? ["Income", "Costs", "Profit", "Margin"] : []), ""]}>
              {(streams.data ?? []).map((s) => {
                const x = r?.streams.find((y) => y.id === s.id);
                return (
                  <tr key={s.id} className="hover:bg-stone-50">
                    <Td><span className="font-mono text-xs text-stone-500">{s.code}</span> <Link href={`/w/${slug}/accounting/revenue-streams/${s.id}`} className="font-medium text-brand-700 hover:underline">{s.name}</Link>{s.description && <span className="block text-xs text-stone-500">{s.description}</span>}</Td>
                    <Td className="text-sm">{STREAM_KINDS.find(([k]) => k === s.kind)?.[1] ?? s.kind}</Td>
                    {r && <>
                      <Td className="text-right font-mono">{fmt(x?.income ?? 0)}</Td>
                      <Td className="text-right font-mono">{fmt(x?.costs ?? 0)}</Td>
                      <Td className={clsx("text-right font-mono", Number(x?.profit ?? 0) < 0 && "text-red-700")}>{fmt(x?.profit ?? 0)}</Td>
                      <Td className="text-right">{x?.margin_percent != null ? `${Number(x.margin_percent).toFixed(0)}%` : "-"}</Td>
                    </>}
                    <Td className="text-right">{!s.is_active && <Badge>Inactive</Badge>} {can("budgets.manage") && <Button variant="ghost" onClick={() => setEditing(s)}>Edit</Button>}</Td>
                  </tr>
                );
              })}
            </Table>
          </Card>
          {r && months.length > 1 && (
            <Card>
              <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">Profit month by month</h2>
              <Table head={["Stream", ...months.map((m) => new Date(`${m}T00:00:00`).toLocaleDateString(undefined, { month: "short", year: "2-digit" }))]}>
                {r.streams.filter((s) => s.months.length).map((s) => (
                  <tr key={s.id ?? s.name}>
                    <Td className="font-medium">{s.name}</Td>
                    {months.map((m) => {
                      const v = s.months.find((y) => y.month === m);
                      const p = v ? Number(v.income) - Number(v.costs) : 0;
                      return <Td key={m} className={clsx("text-right font-mono text-sm", p < 0 && "text-red-700")}>{v ? fmt(p) : "-"}</Td>;
                    })}
                  </tr>
                ))}
              </Table>
            </Card>
          )}
          <p className="mt-3 text-xs text-stone-500">From the books: income and expense lines tagged with each stream. <Link className="text-brand-700 hover:underline" href={`/w/${slug}/accounting/reports/by-department?dimension=revenue_stream`}>Profit and loss by stream</Link> shows every account.</p>
        </>
      )}
      {editing && <StreamForm stream={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function StreamForm({ stream, onClose }: { stream: Stream | null; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ code: stream?.code ?? "", name: stream?.name ?? "", kind: stream?.kind ?? "saas", description: stream?.description ?? "", is_active: stream?.is_active ?? true });
  const save = useMutation({
    mutationFn: async () => stream
      ? unwrap(await api.PATCH("/api/v1/w/{workspace}/revenue-streams/{id}/", { params: { path: { workspace: slug, id: stream.id } }, body: f as never }))
      : unwrap(await api.POST("/api/v1/w/{workspace}/revenue-streams/", { params: { path: { workspace: slug } }, body: f as never })),
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/revenue-streams/{id}/", { params: { path: { workspace: slug, id: stream!.id } } })),
    onSuccess: () => { toast.success("Deleted"); onClose(); },
  });
  return (
    <Modal open title={stream ? "Edit revenue stream" : "New revenue stream"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Code" hint="Blank: numbered for you." error={fieldError(save.error, "code")}><Input value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} placeholder="SAAS1" /></Field>
          <div className="sm:col-span-2"><Field label="Name"><Input required maxLength={120} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="e.g. MannaBooks subscriptions" /></Field></div>
        </div>
        <Field label="Kind"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as typeof f.kind })}>{STREAM_KINDS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
        <Field label="Description"><Input maxLength={255} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> Active (offered on new documents)</label>
        <FormError error={save.error || remove.error} />
        <div className="flex justify-between gap-2">
          {stream ? <Button type="button" variant="ghost" className="text-red-600" onClick={() => void ask("Delete this revenue stream?").then((ok) => ok && remove.mutate())}>Delete</Button> : <span />}
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </div>
      </form>
    </Modal>
  );
}
