"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { AsPage, Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useOwners } from "@/lib/api/owners";
import type { components } from "@/lib/api/schema";
import { downloadCsv, fmt, fmtDate, todayIso } from "@/lib/format";
import { useFormFlag } from "@/lib/page-form";
import { useWorkspace, wsPath } from "@/lib/workspace";

type ShareClass = components["schemas"]["ShareClass"];
const whole = (n: number) => n.toLocaleString("en-KE");

/** The register of members: who holds how many shares, on any date, and every issue, transfer and cancellation. */
export default function ShareRegisterPage() {
  const { slug, can, context } = useWorkspace();
  const qc = useQueryClient();
  const [asAt, setAsAt] = useState(todayIso());
  const [moving, setMoving] = useFormFlag("movement");
  const [editing, setEditing] = useState<ShareClass | "new" | null>(null);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["share-register", slug] }); void qc.invalidateQueries({ queryKey: ["share-movements", slug] }); };
  const register = useQuery({
    queryKey: ["share-register", slug, asAt],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/owners/shares/", { params: { path: { workspace: slug }, query: { as_at: asAt || undefined } } })),
    placeholderData: (prev) => prev,
  });
  const moves = useQuery({
    queryKey: ["share-movements", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/owners/shares/movements/", wsPath(slug))),
  });
  const bringIn = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/owners/shares/bring-in/", wsPath(slug))),
    onSuccess: () => { toast.success("Added to the register"); refresh(); }, onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/owners/shares/movements/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Removed"); refresh(); }, onError: (e) => toast.error(e.message),
  });
  if (register.isLoading) return <Spinner />;
  if (register.error) return <ErrorState error={register.error} />;
  const classes = register.data!.classes;
  const manage = can("owners.record");
  if (moving) return <AsPage guide="owners" description="The register keeps who holds what. It posts nothing: money paid for new shares is recorded on the person's account."><MovementForm classes={classes.map((c) => c.share_class)} onClose={() => setMoving(false)} onDone={() => { setMoving(false); refresh(); }} /></AsPage>;
  const download = () => downloadCsv(`share-register-${asAt}.csv`, [
    [context.workspace.name, `Share register at ${asAt}`], [], ["Class", "Holder", "Shares", "% of class", "Face value", "Certificates", "Holder since"],
    ...classes.flatMap((c) => c.holders.map((h) => [c.share_class.name, h.name, h.shares, h.percent, h.nominal, h.certificates.join(" "), h.since])),
  ]);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/banking/owners`} className="text-sm text-stone-500 hover:underline">&larr; Owners and directors</Link>
      <PageHeader title="Share register" guide="owners" description="Who holds how many shares, and each time shares were issued, transferred or cancelled. Shares issued under Record money come in by themselves when you give their number."
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "Record an issue, transfer or cancellation", onClick: () => setMoving(true), hidden: !manage || !classes.length },
          { label: "Add a class of shares", onClick: () => setEditing("new"), hidden: !manage },
          { label: "Download as CSV", onClick: download, hidden: !classes.length },
        ]} />} />
      {register.data!.waiting > 0 && manage && (
        <div className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-brand-100 bg-brand-50 px-4 py-2 text-sm text-brand-900">
          <span>{register.data!.waiting} earlier share issue(s) are in the books but not in the register.</span>
          <button type="button" className="font-medium underline" disabled={bringIn.isPending} onClick={() => bringIn.mutate()}>Bring them in</button>
        </div>
      )}
      <div className="mb-4 w-full sm:w-56"><Field label="Holders on"><Input type="date" value={asAt} onChange={(e) => setAsAt(e.target.value)} /></Field></div>
      {!classes.length ? <Card><EmptyState title="No shares yet">Add a class, usually Ordinary shares with the face value in your articles, then record who holds them.</EmptyState></Card> : classes.map((c) => (
        <Card key={c.share_class.id} className="mb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-3">
            <div><h2 className="text-sm font-semibold">{c.share_class.name}{!c.share_class.is_active && <span className="ml-2"><Badge>Not in use</Badge></span>}</h2>
              <p className="text-xs text-stone-500">{whole(c.issued)} issued{c.share_class.authorised ? ` of ${whole(c.share_class.authorised)} authorised` : ""} · face value {Number(c.share_class.nominal_value)} each{c.share_class.has_votes ? "" : " · no votes"}</p></div>
            {manage && <button type="button" className="text-sm text-brand-700 hover:underline" onClick={() => setEditing(c.share_class)}>Edit</button>}
          </div>
          {!c.holders.length ? <p className="p-4 text-sm text-stone-500">Nobody holds any on this date.</p> : (
            <Table head={["Holder", "Shares", "%", "Face value", "Certificates", "Since"]}>
              {c.holders.map((h) => (
                <tr key={h.owner_id}>
                  <Td><Link className="font-medium hover:underline" href={`/w/${slug}/banking/owners/${h.owner_id}`}>{h.name}</Link></Td>
                  <Td className="text-right font-mono">{whole(h.shares)}</Td><Td className="text-right font-mono">{h.percent}</Td><Td className="text-right font-mono">{fmt(h.nominal)}</Td>
                  <Td className="text-xs">{h.certificates.join(", ") || "-"}</Td><Td className="whitespace-nowrap">{fmtDate(h.since)}</Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      ))}
      {(moves.data ?? []).length > 0 && (
        <Card>
          <h2 className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Every movement</h2>
          <Table head={["Date", "What", "Class", "From", "To", "Shares", "Paid", ""]}>
            {(moves.data ?? []).map((m) => (
              <tr key={m.id}>
                <Td className="whitespace-nowrap">{fmtDate(m.moved_on)}</Td><Td>{m.kind_label}{(m.certificate || m.notes) && <span className="block text-xs text-stone-500">{[m.certificate && `certificate ${m.certificate}`, m.notes].filter(Boolean).join(" · ")}</span>}</Td>
                <Td>{m.share_class_name}</Td><Td>{m.from_owner_name ?? "-"}</Td><Td>{m.to_owner_name ?? "-"}</Td><Td className="text-right font-mono">{whole(m.shares)}</Td>
                <Td className="text-right font-mono">{Number(m.price) ? fmt(m.price) : "-"}</Td>
                <Td>{m.transaction_number ? <span className="text-xs text-stone-500">{m.transaction_number}</span> : manage && <button type="button" className="text-xs text-red-600 hover:underline"
                  onClick={() => void ask("Remove this movement? Use it only for a mistake; the audit log keeps a note.").then((ok) => ok && remove.mutate(m.id))}>Remove</button>}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {editing && <ClassDialog item={editing === "new" ? null : editing} onClose={() => setEditing(null)} onDone={() => { setEditing(null); refresh(); }} />}
    </div>
  );
}

function ClassDialog({ item, onClose, onDone }: { item: ShareClass | null; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ name: item?.name ?? "Ordinary shares", nominal_value: item?.nominal_value ?? "", authorised: item?.authorised ? String(item.authorised) : "", has_votes: item?.has_votes ?? true, is_active: item?.is_active ?? true });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, nominal_value: f.nominal_value || "0", authorised: f.authorised ? Number(f.authorised) : null };
      return item
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/owners/shares/classes/{id}/", { params: { path: { workspace: slug, id: item.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/owners/shares/classes/", { ...wsPath(slug), body: body as never }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <Modal open title={item ? `Edit ${item.name}` : "Add a class of shares"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name"><Input required value={f.name} onChange={(e) => setF((x) => ({ ...x, name: e.target.value }))} /></Field>
        <Field label="Face value of one share"><Input type="number" min="0" step="any" required value={f.nominal_value} onChange={(e) => setF((x) => ({ ...x, nominal_value: e.target.value }))} /></Field>
        <Field label="Authorised" hint="The most you may issue. Blank: no limit."><Input type="number" min="1" step="1" value={f.authorised} onChange={(e) => setF((x) => ({ ...x, authorised: e.target.value }))} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.has_votes} onChange={(e) => setF((x) => ({ ...x, has_votes: e.target.checked }))} /> Holders can vote</label>
        {item && <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF((x) => ({ ...x, is_active: e.target.checked }))} /> In use</label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

function MovementForm({ classes, onClose, onDone }: { classes: ShareClass[]; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const owners = useOwners(slug);
  const people = owners.data?.results ?? [];
  const active = classes.filter((c) => c.is_active);
  const [f, setF] = useState({ kind: "transfer", share_class_id: active[0]?.id ?? "", moved_on: todayIso(), from_owner_id: "", to_owner_id: "", shares: "", price: "", certificate: "", notes: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/owners/shares/movements/", { ...wsPath(slug), body: {
      ...f, from_owner_id: f.kind === "allotment" ? null : f.from_owner_id || null, to_owner_id: f.kind === "cancelled" ? null : f.to_owner_id || null, shares: Number(f.shares), price: f.price || "0",
    } as never })),
    onSuccess: () => { toast.success("Recorded"); onDone(); },
  });
  const options = people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>);
  return (
    <Modal open title="Record shares issued, transferred or cancelled" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="What happened" hint={f.kind === "allotment" ? "For shares whose money isn't recorded here. Otherwise use Record money, which does both." : undefined}><Select value={f.kind} onChange={set("kind")}>
            <option value="transfer">Transferred to someone else</option><option value="allotment">Issued</option><option value="cancelled">Bought back or cancelled</option></Select></Field>
          <Field label="Class"><Select required value={f.share_class_id} onChange={set("share_class_id")}>{active.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
          <Field label="Date"><Input type="date" required value={f.moved_on} onChange={set("moved_on")} /></Field>
          <Field label="Number of shares"><Input type="number" min="1" step="1" required value={f.shares} onChange={set("shares")} /></Field>
          {f.kind !== "allotment" && <Field label="From"><Select required value={f.from_owner_id} onChange={set("from_owner_id")}><option value="">Choose</option>{options}</Select></Field>}
          {f.kind !== "cancelled" && <Field label="To" hint="Add new people under Owners and directors first."><Select required value={f.to_owner_id} onChange={set("to_owner_id")}><option value="">Choose</option>{options}</Select></Field>}
          <Field label="Paid for them in all" hint="For the record only."><Input type="number" min="0" step="0.01" value={f.price} onChange={set("price")} /></Field>
          {f.kind !== "cancelled" && <Field label="New certificate no."><Input value={f.certificate} onChange={set("certificate")} /></Field>}
          <div className="sm:col-span-2"><Field label="Notes"><Input value={f.notes} onChange={set("notes")} placeholder="Board resolution of 3 November" /></Field></div>
        </div>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Record it</Button></div>
      </form>
    </Modal>
  );
}
