"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import toast from "react-hot-toast";

import { WhereStockIs } from "@/components/stock-places";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Modal, PageHeader, Select, Spinner, Table, Td, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWarehouses } from "@/lib/api/purchasing";
import { useStockSettings } from "@/lib/api/stock";
import { useWorkspace } from "@/lib/workspace";

function Bins() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const rules = useStockSettings(slug);
  const places = useWarehouses(slug);
  const withBins = (places.data?.results ?? []).filter((w) => w.use_bins);
  const asked = useSearchParams().get("warehouse");
  const [chosen, setChosen] = useState(asked ?? "");
  const [open, setOpen] = useState("");
  const [adding, setAdding] = useState(false);
  const warehouse = chosen || withBins[0]?.id || "";
  const q = useQuery({
    queryKey: ["stock-bins", slug, warehouse, "all"], enabled: !!warehouse,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/stock/bins/", { params: { path: { workspace: slug }, query: { warehouse, page_size: 200 } } })),
  });
  const act = useMutation({
    mutationFn: async ({ id, body }: { id: string; body: { is_active: boolean } | null }) => {
      const path = { params: { path: { workspace: slug, id } } };
      return body ? unwrap(await api.PATCH("/api/v1/w/{workspace}/stock/bins/{id}/", { ...path, body })) : unwrap(await api.DELETE("/api/v1/w/{workspace}/stock/bins/{id}/", path));
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["stock-bins", slug] }), onError: (e) => toast.error(e.message),
  });
  const manage = can("inventory.manage");
  const ready = rules.data?.use_bins && withBins.length > 0;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/inventory`} className="text-sm text-stone-500 hover:underline">&larr; Stock</Link>
      <PageHeader title="Bins and shelves" guide="batches-and-bins" description="The places inside a warehouse, and what is in each." actions={manage && ready ? <Button onClick={() => setAdding(true)}>Add bins</Button> : undefined} />
      {rules.isLoading || places.isLoading ? <Spinner /> : !ready ? (
        <Card className="p-4 text-sm text-stone-600">Switch bins on in <Link className="text-brand-700 underline" href={`/w/${slug}/inventory/settings`}>Stock settings</Link>, then tick it on each <Link className="text-brand-700 underline" href={`/w/${slug}/inventory/warehouses`}>warehouse</Link> that has them.</Card>
      ) : <>
        <div className="mb-4 max-w-sm"><Field label="Warehouse"><Select value={warehouse} onChange={(e) => { setChosen(e.target.value); setOpen(""); }}>{withBins.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</Select></Field></div>
        {open && <WhereStockIs bin={open} />}
        <Card>
          {q.isLoading ? <div className="px-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : q.data?.results.length === 0 ? <EmptyState title="No bins yet">Add the codes written on your shelves.</EmptyState> : (
            <Table head={["Bin", "Products in it", ""]}>
              {(q.data?.results ?? []).map((b) => (
                <tr key={b.id} className={open === b.id ? "bg-brand-50" : ""}>
                  <Td className="font-mono">{b.code} {!b.is_active && <Badge>Not in use</Badge>}</Td><Td>{b.products}</Td>
                  <Td><span className="flex flex-wrap justify-end gap-3 text-sm">
                    <button type="button" className="text-brand-700 hover:underline" onClick={() => setOpen(open === b.id ? "" : b.id)}>{open === b.id ? "Close" : "What is in it"}</button>
                    {manage && <button type="button" className="text-stone-600 hover:underline" onClick={() => act.mutate({ id: b.id, body: { is_active: !b.is_active } })}>{b.is_active ? "Stop using" : "Use again"}</button>}
                    {manage && b.products === 0 && <button type="button" className="text-red-600 hover:underline" onClick={() => act.mutate({ id: b.id, body: null })}>Delete</button>}
                  </span></Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      </>}
      {adding && <AddBins warehouse={warehouse} onClose={() => setAdding(false)} />}
    </div>
  );
}

function AddBins({ warehouse, onClose }: { warehouse: string; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const codes = text.split(/[\n,]+/).map((c) => c.trim()).filter(Boolean);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/stock/bins/many/", { params: { path: { workspace: slug } }, body: { warehouse_id: warehouse, codes } })),
    onSuccess: (r) => { toast.success(`${r.length} added`); void qc.invalidateQueries({ queryKey: ["stock-bins", slug] }); onClose(); },
  });
  return (
    <Modal open title="Add bins" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Codes, one on each line" hint="Codes this warehouse already has are skipped."><Textarea required rows={8} placeholder={"A-01\nA-02\nB-01"} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending} disabled={!codes.length}>Add {codes.length || ""}</Button></div>
      </form>
    </Modal>
  );
}

export default function BinsPage() {
  return <Suspense><Bins /></Suspense>;
}
