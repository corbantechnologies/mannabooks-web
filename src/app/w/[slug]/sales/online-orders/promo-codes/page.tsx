"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import toast from "react-hot-toast";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { AsPage, Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useFormItem } from "@/lib/page-form";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Promo = components["schemas"]["PromoCode"];

const gives = (p: Promo) => [Number(p.percent) ? `${Number(p.percent)}% off` : Number(p.amount) ? `${fmt(p.amount)} off` : "", p.free_delivery ? "free delivery" : ""].filter(Boolean).join(", ");

function state(p: Promo): { label: string; tone: "green" | "amber" | "stone" } {
  const today = todayIso();
  if (!p.is_active) return { label: "Off", tone: "stone" };
  if (p.ends_on && p.ends_on < today) return { label: "Ended", tone: "stone" };
  if (p.max_uses && p.used >= p.max_uses) return { label: "Used up", tone: "stone" };
  if (p.starts_on && p.starts_on > today) return { label: `From ${fmtDate(p.starts_on)}`, tone: "amber" };
  return { label: "On", tone: "green" };
}

/** Codes customers type at checkout in the online shop. */
export default function PromoCodesPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const list = useQuery({ queryKey: ["promo-codes", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/online-orders/promo-codes/", wsPath(slug))) });
  const [editing, setEditing] = useFormItem<Promo>(list.data);
  const refresh = () => void qc.invalidateQueries({ queryKey: ["promo-codes", slug] });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/online-orders/promo-codes/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Removed"); refresh(); }, onError: (e) => toast.error(e.message),
  });
  const manage = can("onlineorders.manage");
  if (editing) return <AsPage guide="online-shop"><PromoForm key={editing === "new" ? "new" : editing.id} item={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} /></AsPage>;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/sales/online-orders`} className="text-sm text-stone-500 hover:underline">&larr; Online orders</Link>
      <PageHeader title="Promo codes" guide="online-shop" description="Codes customers type when they order from your online shop. The discount shows on their order and on the cash sale."
        actions={<ActionMenu label="Actions" primary actions={[{ label: "Add a code", onClick: () => setEditing("new"), hidden: !manage }]} />} />
      <Card>
        {list.isLoading ? <Spinner /> : list.error ? <ErrorState error={list.error} /> : !list.data?.length ? <EmptyState title="No codes yet">The box for a code only shows in your shop when you have one that is on.</EmptyState> : (
          <Table head={["Code", "Gives", "For orders from", "Until", "Used", "Given away", "", ""]}>
            {list.data.map((p) => { const s = state(p); return (
              <tr key={p.id}>
                <Td className="font-mono font-medium">{p.code}{p.description && <span className="block font-sans text-xs font-normal text-stone-500">{p.description}</span>}</Td>
                <Td>{gives(p)}</Td><Td className="text-right font-mono">{Number(p.minimum_order) ? fmt(p.minimum_order) : "Any"}</Td>
                <Td className="whitespace-nowrap">{p.ends_on ? fmtDate(p.ends_on) : "No end"}</Td>
                <Td className="text-right font-mono">{p.used}{p.max_uses ? ` of ${p.max_uses}` : ""}</Td><Td className="text-right font-mono">{fmt(p.given)}</Td>
                <Td><Badge tone={s.tone}>{s.label}</Badge></Td>
                <Td>{manage && <span className="flex gap-3 text-xs"><button type="button" className="text-brand-700 hover:underline" onClick={() => setEditing(p)}>Edit</button>
                  {!p.used && <button type="button" className="text-red-600 hover:underline" onClick={() => void ask(`Remove ${p.code}?`).then((ok) => ok && remove.mutate(p.id))}>Remove</button>}</span>}</Td>
              </tr>
            ); })}
          </Table>
        )}
      </Card>
    </div>
  );
}

function PromoForm({ item, onClose, onDone }: { item: Promo | null; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({
    code: item?.code ?? "", description: item?.description ?? "", kind: item ? (Number(item.percent) ? "percent" : Number(item.amount) ? "amount" : "none") : "percent",
    value: item ? String(Number(item.percent) || Number(item.amount) || "") : "", free_delivery: item?.free_delivery ?? false, minimum_order: String(Number(item?.minimum_order ?? 0)),
    starts_on: item?.starts_on ?? "", ends_on: item?.ends_on ?? "", max_uses: item?.max_uses ? String(item.max_uses) : "", max_per_customer: item ? (item.max_per_customer ? String(item.max_per_customer) : "") : "1",
    is_active: item?.is_active ?? true,
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      const { kind, value, ...rest } = f;
      const body = { ...rest, percent: kind === "percent" ? value || "0" : "0", amount: kind === "amount" ? value || "0" : "0", minimum_order: f.minimum_order || "0",
        starts_on: f.starts_on || null, ends_on: f.ends_on || null, max_uses: f.max_uses ? Number(f.max_uses) : null, max_per_customer: f.max_per_customer ? Number(f.max_per_customer) : null } as never;
      return item
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/online-orders/promo-codes/{id}/", { params: { path: { workspace: slug, id: item.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/online-orders/promo-codes/", { ...wsPath(slug), body }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <Modal open title={item ? `Edit ${item.code}` : "Add a promo code"} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Code" hint="What the customer types" error={fieldError(save.error, "code")}><Input required maxLength={30} value={f.code} onChange={(e) => setF((x) => ({ ...x, code: e.target.value.toUpperCase().replace(/\s/g, "") }))} placeholder="KARIBU10" /></Field>
          <Field label="Takes off"><Select value={f.kind} onChange={set("kind")}><option value="percent">A percentage</option><option value="amount">An amount</option><option value="none">Nothing, only free delivery</option></Select></Field>
          {f.kind !== "none" && <Field label={f.kind === "percent" ? "Percent" : "Amount"} error={fieldError(save.error, "percent") ?? fieldError(save.error, "amount")}><Input type="number" required min="0.01" max={f.kind === "percent" ? 100 : undefined} step="any" value={f.value} onChange={set("value")} /></Field>}
          <Field label="For orders of at least" hint="0: any order"><Input type="number" min="0" step="0.01" value={f.minimum_order} onChange={set("minimum_order")} /></Field>
          <Field label="Starts" hint="Blank: now"><Input type="date" value={f.starts_on} onChange={set("starts_on")} /></Field>
          <Field label="Last day" hint="Blank: no end" error={fieldError(save.error, "ends_on")}><Input type="date" value={f.ends_on} onChange={set("ends_on")} /></Field>
          <Field label="Times it can be used in all" hint="Blank: no limit"><Input type="number" min="1" step="1" value={f.max_uses} onChange={set("max_uses")} /></Field>
          <Field label="Times for each phone number" hint="Blank: no limit"><Input type="number" min="1" step="1" value={f.max_per_customer} onChange={set("max_per_customer")} /></Field>
          <div className="sm:col-span-2"><Field label="Note for your team"><Input value={f.description} onChange={set("description")} placeholder="December radio advert" /></Field></div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.free_delivery} onChange={(e) => setF((x) => ({ ...x, free_delivery: e.target.checked }))} /> Delivery is free too</label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF((x) => ({ ...x, is_active: e.target.checked }))} /> On</label>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
