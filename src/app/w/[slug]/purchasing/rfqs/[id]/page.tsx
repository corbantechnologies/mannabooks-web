"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useSuppliers } from "@/lib/api/purchasing";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const TONE: Record<string, "stone" | "blue" | "amber" | "green" | "red"> = { draft: "stone", open: "blue", closed: "amber", awarded: "green", cancelled: "red" };

/** One request for quotation: who was invited, their bids side by side (cheapest first), and awarding the winner. */
export default function RfqPage() {
  const { id } = useParams<{ id: string }>();
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({ queryKey: ["rfq", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/rfqs/{id}/", path)) });
  const [modal, setModal] = useState<"invite" | "bid" | "describe" | null>(null);
  const act = useMutation({
    mutationFn: async (body: Record<string, unknown>) => unwrap(await api.POST("/api/v1/w/{workspace}/sourcing/rfqs/{id}/action/", { ...path, body: body as never })),
    onSuccess: (r, body) => {
      toast.success(body.action === "award" ? "Awarded: a draft purchase order is ready" : "Done");
      setModal(null);
      void q.refetch();
      if (body.action === "award" && r.purchase_order_id) router.push(`/w/${slug}/purchasing/orders/${r.purchase_order_id}`);
    },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const r = q.data;
  const manage = can("suppliers.manage");
  const live = r.status === "draft" || r.status === "open";
  const best = r.bids.length ? Math.min(...r.bids.map((b) => Number(b.unit_price))) : null;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/purchasing/rfqs`} className="text-sm text-stone-500 hover:underline">&larr; Requests for quotation</Link>
      <PageHeader title={`${r.number}: ${r.title}`} guide="sourcing"
        description={<>{Number(r.quantity)} {r.unit}{r.product_name ? ` of ${r.product_name}` : ""}{r.needed_by ? ` · needed by ${fmtDate(r.needed_by)}` : ""}{r.closes_on ? ` · bids close ${fmtDate(r.closes_on)}` : ""} · <Badge tone={TONE[r.status ?? "draft"]}>{r.status_label}</Badge></>}
        actions={manage ? <ActionMenu actions={[
          { label: r.status === "draft" ? "Send to suppliers" : "Invite more suppliers", onClick: () => setModal("invite"), hidden: !live },
          { label: "Type in a bid", onClick: () => setModal("bid"), hidden: r.status !== "open" },
          { label: "Specification", onClick: () => setModal("describe"), hidden: !live },
          { label: "Close bidding", onClick: () => act.mutate({ action: "close" }), hidden: r.status !== "open" },
          { label: "Reopen bidding", onClick: () => act.mutate({ action: "reopen" }), hidden: r.status !== "closed" },
          { label: "Open the purchase order", href: `/w/${slug}/purchasing/orders/${r.purchase_order_id}`, hidden: !r.purchase_order_id },
          { label: "Cancel the request", danger: true, hidden: r.status === "awarded" || r.status === "cancelled",
            onClick: () => void ask("Cancel this request for quotation?").then((ok) => ok && act.mutate({ action: "cancel" })) },
        ]} /> : undefined} />
      {r.description && <Card className="mb-4 p-4 text-sm"><h2 className="mb-1 font-semibold">Specification</h2><p className="whitespace-pre-line">{r.description}</p></Card>}
      <Card className="mb-4">
        <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">Bids</h2>
        {r.bids.length === 0 ? <EmptyState title="No bids yet">{r.status === "draft" ? "Send it to suppliers first." : "Suppliers bid from their link; you can also type in a quote you received."}</EmptyState> : (
          <Table head={["Supplier", "Price a unit", "Total", "Lead time", "Valid until", "Note", ""]}>
            {r.bids.map((b) => (
              <tr key={b.id} className={clsx(Number(b.unit_price) === best && "bg-emerald-50/60", r.awarded_bid_id === b.id && "bg-emerald-100/70")}>
                <Td className="font-medium">{b.supplier_name}{!b.approved && <span className="ml-2"><Badge tone="amber">Not approved</Badge></span>}
                  <span className="block text-xs font-normal text-stone-500">{b.from_link ? "Sent from their link" : "Typed in"}</span></Td>
                <Td className="text-right font-mono">{fmt(b.unit_price)}{Number(b.unit_price) === best && <span className="block text-xs text-emerald-700">Lowest</span>}</Td>
                <Td className="text-right font-mono">{fmt(b.total)}</Td>
                <Td>{b.lead_time_days != null ? `${b.lead_time_days} days` : "-"}</Td>
                <Td className="whitespace-nowrap">{b.valid_until ? fmtDate(b.valid_until) : "-"}</Td>
                <Td className="max-w-xs text-sm text-stone-600">{b.note || "-"}</Td>
                <Td className="text-right">{manage && (r.status === "open" || r.status === "closed") && (
                  <Button className="px-2 py-1" loading={act.isPending} onClick={() => void ask(`Award to ${b.supplier_name} at ${fmt(b.unit_price)} a unit? A draft purchase order is made and the others are told.`).then((ok) => ok && act.mutate({ action: "award", bid_id: b.id }))}>Award</Button>)}
                  {r.awarded_bid_id === b.id && <Badge tone="green">Awarded</Badge>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card>
        <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">Invited</h2>
        {r.invites.length === 0 ? <p className="p-4 text-sm text-stone-500">Nobody yet.</p> : (
          <Table head={["Supplier", "Sent", "Opened", "Their link"]}>
            {r.invites.map((i) => (
              <tr key={i.id}>
                <Td>{i.supplier_name}<span className="block text-xs text-stone-500">{i.supplier_email || "No email: share the link"}</span></Td>
                <Td className="whitespace-nowrap">{i.sent_at ? fmtDate(i.sent_at) : "-"}</Td>
                <Td className="whitespace-nowrap">{i.viewed_at ? fmtDate(i.viewed_at) : "Not yet"}</Td>
                <Td><button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => { void navigator.clipboard.writeText(`${window.location.origin}/bid/${i.token}`); toast.success("Link copied"); }}>Copy link</button></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {modal === "invite" && <InviteModal hasProduct={Boolean(r.product_id)} onSend={(ids) => act.mutate({ action: "invite", supplier_ids: ids })} busy={act.isPending} error={act.error} onClose={() => setModal(null)} />}
      {modal === "bid" && <BidModal onSave={(b) => act.mutate({ action: "bid", ...b })} busy={act.isPending} error={act.error} onClose={() => setModal(null)} />}
      {modal === "describe" && <DescribeModal rfq={r} onClose={() => { setModal(null); void q.refetch(); }} />}
    </div>
  );
}

function InviteModal({ hasProduct, onSend, busy, error, onClose }: { hasProduct: boolean; onSend: (ids: string[]) => void; busy: boolean; error: Error | null; onClose: () => void }) {
  const { slug } = useWorkspace();
  const suppliers = useSuppliers(slug);
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <Modal open title="Send to suppliers" onClose={onClose}>
      <div className="space-y-3">
        <p className="text-sm text-stone-600">{hasProduct ? "Pick suppliers, or send with none picked to invite every supplier approved for the product." : "Pick the suppliers to ask."} Each gets an email with a private link to bid.</p>
        <div className="max-h-72 space-y-1 overflow-y-auto rounded-md border border-stone-200 p-2">
          {(suppliers.data?.results ?? []).map((s) => (
            <label key={s.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={picked.includes(s.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, s.id] : picked.filter((x) => x !== s.id))} />
              {s.name}{!s.email && <span className="text-xs text-stone-400">(no email)</span>}
            </label>
          ))}
        </div>
        <FormError error={error} />
        <div className="flex justify-end gap-2"><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={busy} onClick={() => onSend(picked)}>Send</Button></div>
      </div>
    </Modal>
  );
}

function BidModal({ onSave, busy, error, onClose }: { onSave: (b: Record<string, unknown>) => void; busy: boolean; error: Error | null; onClose: () => void }) {
  const { slug } = useWorkspace();
  const suppliers = useSuppliers(slug);
  const [f, setF] = useState({ supplier_id: "", unit_price: "", lead_time_days: "", valid_until: "", note: "" });
  return (
    <Modal open title="Type in a bid" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSave({ ...f, lead_time_days: f.lead_time_days || null, valid_until: f.valid_until || null }); }}>
        <Field label="Supplier"><Select required value={f.supplier_id} onChange={(e) => setF({ ...f, supplier_id: e.target.value })}>
          <option value="">Choose</option>{(suppliers.data?.results ?? []).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</Select></Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Price a unit"><Input type="number" inputMode="decimal" min="0" step="any" required value={f.unit_price} onChange={(e) => setF({ ...f, unit_price: e.target.value })} /></Field>
          <Field label="Lead time (days)"><Input type="number" inputMode="numeric" min="0" value={f.lead_time_days} onChange={(e) => setF({ ...f, lead_time_days: e.target.value })} /></Field>
          <Field label="Valid until"><Input type="date" value={f.valid_until} onChange={(e) => setF({ ...f, valid_until: e.target.value })} /></Field>
        </div>
        <Field label="Note"><Input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} /></Field>
        <FormError error={error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Save the bid</Button></div>
      </form>
    </Modal>
  );
}

function DescribeModal({ rfq, onClose }: { rfq: { id: string; description?: string }; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [text, setText] = useState(rfq.description ?? "");
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/sourcing/rfqs/{id}/", { params: { path: { workspace: slug, id: rfq.id } }, body: { description: text } as never })),
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  return (
    <Modal open title="Specification" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="What exactly you need" hint="Quality, grade, packaging, delivery place and terms. Suppliers see this on their link.">
          <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
