"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Meta } from "@/components/document-view";
import { Button, Card, ErrorState, Field, FormError, Input, Modal, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { downloadCsv, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Batch = components["schemas"]["StockBatch"];
const LINKS: Record<string, string> = {
  invoice: "/sales/invoices", receipt: "/sales/cash-sales", credit_note: "/sales/credit-notes", goods_receipt: "/purchasing/receipts", bill: "/purchasing/bills",
  stock_transfer: "/inventory/transfers", stock_adjustment: "/inventory/adjustments", stock_take: "/inventory/stock-takes", production_order: "/manufacturing/production",
};

/** One batch: where it is, and everyone it came from or went to. */
export default function BatchPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const [editing, setEditing] = useState(false);
  const q = useQuery({ queryKey: ["stock-batch", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/stock/batches/{id}/", { params: { path: { workspace: slug, id } } })) });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const { batch: b, lots, trace } = q.data;
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/inventory/batches`} className="text-sm text-stone-500 hover:underline">&larr; Batches</Link>
      <PageHeader title={`${b.product_name}, batch ${b.number}`} guide="batches-and-bins"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Correct its number or dates", onClick: () => setEditing(true), hidden: !can("inventory.manage") },
          { label: "Export who it went to", onClick: () => downloadCsv(`batch-${b.number}.csv`, [["Date", "What", "Document", "Who", "Warehouse", "Quantity"], ...trace.map((t) => [t.date, t.what, t.source_number, t.party, t.warehouse_name, t.quantity])]) },
        ]} />} />
      <Card className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Meta label="Left">{Number(b.quantity)} {b.unit}</Meta><Meta label="Expires">{b.expires_on ? fmtDate(b.expires_on) : "No date"}</Meta>
        {b.made_on && <Meta label="Made on">{fmtDate(b.made_on)}</Meta>}{b.notes && <Meta label="Notes">{b.notes}</Meta>}
      </Card>
      <Card>
        <h2 className="p-4 pb-2 font-semibold">Where it is now</h2>
        {lots.length === 0 ? <p className="px-4 pb-4 text-sm text-stone-500">None left.</p> : (
          <Table head={["Warehouse", "Bin", "Quantity"]}>{lots.map((x) => <tr key={`${x.warehouse_id}${x.bin_id}`}><Td>{x.warehouse_name}</Td><Td>{x.bin_code || "None"}</Td><Td className="text-right font-mono">{Number(x.quantity)} {x.unit}</Td></tr>)}</Table>
        )}
      </Card>
      <Card>
        <h2 className="p-4 pb-2 font-semibold">Where it came from and went</h2>
        <Table head={["Date", "What", "Document", "Who, or what was made", "Warehouse", "Quantity"]}>
          {trace.map((t, i) => (
            <tr key={i}>
              <Td className="whitespace-nowrap">{fmtDate(t.date)}</Td><Td>{t.what}</Td>
              <Td>{LINKS[t.source_type] ? <Link className="font-mono text-xs text-brand-700 hover:underline" href={`/w/${slug}${LINKS[t.source_type]}/${t.source_id}`}>{t.source_number}</Link> : t.source_number}</Td>
              <Td>{t.party}</Td><Td>{t.warehouse_name}</Td>
              <Td className={`text-right font-mono ${Number(t.quantity) < 0 ? "text-red-600" : "text-green-700"}`}>{Number(t.quantity) > 0 ? "+" : ""}{Number(t.quantity)}</Td>
            </tr>
          ))}
        </Table>
      </Card>
      {editing && <EditBatch b={b} onClose={() => setEditing(false)} />}
    </div>
  );
}

function EditBatch({ b, onClose }: { b: Batch; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [f, setF] = useState({ number: b.number, made_on: b.made_on ?? "", expires_on: b.expires_on ?? "", notes: b.notes ?? "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/stock/batches/{id}/", { params: { path: { workspace: slug, id: b.id } }, body: { ...f, made_on: f.made_on || null, expires_on: f.expires_on || null } })),
    onSuccess: (r) => { toast.success("Saved"); qc.setQueryData(["stock-batch", slug, b.id], r); void qc.invalidateQueries({ queryKey: ["stock-batches", slug] }); onClose(); },
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open title="Correct this batch" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Batch number" error={fieldError(save.error, "number")}><Input required maxLength={60} value={f.number} onChange={set("number")} /></Field>
        <div className="grid gap-3 sm:grid-cols-2"><Field label="Made on"><Input type="date" value={f.made_on} onChange={set("made_on")} /></Field><Field label="Expires on"><Input type="date" value={f.expires_on} onChange={set("expires_on")} /></Field></div>
        <Field label="Notes"><Input maxLength={255} value={f.notes} onChange={set("notes")} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
