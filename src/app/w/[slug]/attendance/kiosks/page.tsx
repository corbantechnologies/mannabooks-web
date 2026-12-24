"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Copy } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { useBranches } from "@/components/attendance-places";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmtDate } from "@/lib/format";
import { hm } from "@/lib/attendance";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Kiosk = components["schemas"]["AttendanceKiosk"];
type Pass = components["schemas"]["AttendancePass"];

/** Shared tablets at the door, and everyone's kiosk PIN and card. For HR. */
export default function KiosksPage() {
  const { slug, can } = useWorkspace();
  const manage = can("attendance.manage");
  const qc = useQueryClient();
  const [form, setForm] = useState<Kiosk | "new" | null>(null);
  const [link, setLink] = useState<Kiosk | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [who, setWho] = useState("");
  const [cardFor, setCardFor] = useState<Pass | null>(null);
  const [sheet, setSheet] = useState<Pass[] | null>(null);
  const kiosks = useQuery({ queryKey: ["attendance-kiosks", slug], enabled: manage, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/kiosks/", wsPath(slug))) });
  const passes = useQuery({ queryKey: ["attendance-passes", slug], enabled: manage, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/passes/", wsPath(slug))) });
  const renew = useMutation({
    mutationFn: async (id: string) => unwrap(await api.POST("/api/v1/w/{workspace}/attendance/kiosks/{id}/link/", { params: { path: { workspace: slug, id } } })),
    onSuccess: setLink, onError: (e) => toast.error(e.message),
  });
  const change = useMutation({
    mutationFn: async (v: { id: string; is_active: boolean }) => unwrap(await api.PATCH("/api/v1/w/{workspace}/attendance/kiosks/{id}/", { params: { path: { workspace: slug, id: v.id } }, body: { is_active: v.is_active } })),
    onSuccess: () => toast.success("Saved"), onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/attendance/kiosks/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Removed"); void qc.invalidateQueries({ queryKey: ["attendance-kiosks", slug] }); }, onError: (e) => toast.error(e.message),
  });
  const newPins = useMutation({
    mutationFn: async (employee_ids: string[]) => unwrap(await api.POST("/api/v1/w/{workspace}/attendance/passes/", { ...wsPath(slug), body: { employee_ids } })),
    onSuccess: (rows) => { setPicked([]); setSheet(rows); window.scrollTo(0, 0); }, onError: (e) => toast.error(e.message),
  });
  const takeCard = useMutation({
    mutationFn: async (id: string) => unwrap(await api.PUT("/api/v1/w/{workspace}/attendance/passes/{employee_id}/card/", { params: { path: { workspace: slug, employee_id: id } }, body: { card: "" } })),
    onSuccess: () => toast.success("Card taken away"), onError: (e) => toast.error(e.message),
  });
  const back = <Link href={`/w/${slug}/attendance`} className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800 print:hidden"><ArrowLeft className="h-4 w-4" /> Attendance</Link>;
  if (!manage) return <div className="w-full">{back}<p className="mt-4 rounded-md border border-stone-200 bg-white p-4 text-sm text-stone-600">Kiosks are for HR, admins and owners.</p></div>;
  if (kiosks.isLoading || passes.isLoading) return <Spinner />;
  if (kiosks.error || passes.error) return <ErrorState error={kiosks.error ?? passes.error} />;
  const all = passes.data ?? [];
  const rows = all.filter((p) => !who.trim() || `${p.name} ${p.staff_number} ${p.department}`.toLowerCase().includes(who.trim().toLowerCase()));
  const without = all.filter((p) => !p.has_pin);
  const give = (ids: string[]) => {
    const again = all.filter((p) => ids.includes(p.employee_id) && p.has_pin).length;
    if (!again) return newPins.mutate(ids);
    void ask(`${again === 1 ? "One person already has a PIN. Theirs" : `${again} people already have a PIN. Theirs`} will stop working and a new one takes its place.`, { title: "New PINs", confirmLabel: "Give new PINs" }).then((ok) => ok && newPins.mutate(ids));
  };
  if (sheet) return <PinSheet rows={sheet} onClose={() => setSheet(null)} />;
  return (
    <div className="w-full space-y-5">
      {back}
      <PageHeader title="Kiosks, PINs and cards" guide="attendance-kiosk" description="A shared tablet at the door, for people who don't clock in on their own phone. They type their staff number and PIN, or tap a card."
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "Add a kiosk", onClick: () => setForm("new") },
          { label: `PINs for everyone without one (${without.length})`, hidden: !without.length, onClick: () => give(without.map((p) => p.employee_id)) },
          { label: `New PINs for the ${picked.length} ticked`, hidden: !picked.length, onClick: () => give(picked) },
          { label: "Attendance settings", href: `/w/${slug}/attendance/settings` },
        ]} />} />
      <Card>
        {(kiosks.data ?? []).length === 0 ? <EmptyState title="No kiosks yet">Add one, then open its private link on the tablet.</EmptyState> : (
          <Table head={["Kiosk", "Branch", "Clock in with", "Last seen", ""]}>
            {(kiosks.data ?? []).map((k) => (
              <tr key={k.id}>
                <Td className="font-medium">{k.label} {!k.is_active && <Badge>Switched off</Badge>}</Td>
                <Td>{k.branch_name ?? "-"}</Td>
                <Td>{[k.allow_pin && "PIN", k.allow_card && (k.card_quick ? "Card, one tap" : "Card, then a button")].filter(Boolean).join(" or ")}</Td>
                <Td className="whitespace-nowrap">{k.last_seen_at ? `${fmtDate(k.last_seen_at)} ${hm(k.last_seen_at)}` : "Not opened yet"}</Td>
                <Td className="text-right"><ActionMenu actions={[
                  { label: "Change", onClick: () => setForm(k) },
                  { label: "New link", onClick: () => { void ask(`Make a new link for ${k.label}? The one on the tablet now stops working at once.`, { confirmLabel: "Make a new link" }).then((ok) => ok && renew.mutate(k.id)); } },
                  { label: k.is_active ? "Switch off" : "Switch on", onClick: () => change.mutate({ id: k.id, is_active: !k.is_active }) },
                  { label: "Remove", danger: true, onClick: () => { void ask(`Remove ${k.label}? Its link stops working. Clock-ins made on it stay.`, { confirmLabel: "Remove" }).then((ok) => ok && remove.mutate(k.id)); } },
                ]} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 px-4 py-3">
          <p className="text-sm font-semibold">People <span className="font-normal text-stone-500">({all.length - without.length} of {all.length} have a PIN)</span></p>
          <Input aria-label="Find a person" className="w-full sm:w-64" placeholder="Name, number or department" value={who} onChange={(e) => setWho(e.target.value)} />
        </div>
        {rows.length === 0 ? <EmptyState title="Nobody to show">People whose time is tracked show here.</EmptyState> : (
          <Table head={[<input key="all" type="checkbox" aria-label="Tick everyone shown" checked={rows.every((r) => picked.includes(r.employee_id))} onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.employee_id) : [])} />, "Person", "Staff number", "PIN", "Card", ""]}>
            {rows.map((p) => (
              <tr key={p.employee_id}>
                <Td><input type="checkbox" aria-label={`Tick ${p.name}`} checked={picked.includes(p.employee_id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.employee_id] : picked.filter((x) => x !== p.employee_id))} /></Td>
                <Td><span className="font-medium">{p.name}</span><span className="block text-xs text-stone-500">{[p.department, p.has_login ? "" : "no login"].filter(Boolean).join(" · ")}</span></Td>
                <Td className="whitespace-nowrap font-mono">{p.staff_number}</Td>
                <Td>{p.waiting ? <Badge tone="red">Locked for now</Badge> : p.has_pin ? <Badge tone="green">Set</Badge> : <span className="text-stone-400">None</span>}</Td>
                <Td>{p.has_card ? <Badge tone="green">Has one</Badge> : <span className="text-stone-400">None</span>}</Td>
                <Td className="text-right"><ActionMenu actions={[
                  { label: p.has_pin ? "New PIN" : "Give a PIN", onClick: () => give([p.employee_id]) },
                  { label: p.has_card ? "Change the card" : "Give a card", onClick: () => setCardFor(p) },
                  { label: "Take the card away", danger: true, hidden: !p.has_card, onClick: () => takeCard.mutate(p.employee_id) },
                ]} /></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {form && <KioskForm kiosk={form === "new" ? undefined : form} onClose={() => setForm(null)} onMade={(k) => { setForm(null); setLink(k); }} />}
      {link && <LinkBox kiosk={link} onClose={() => setLink(null)} />}
      {cardFor && <CardForm person={cardFor} onClose={() => setCardFor(null)} />}
    </div>
  );
}

function KioskForm({ kiosk, onClose, onMade }: { kiosk?: Kiosk; onClose: () => void; onMade: (k: Kiosk) => void }) {
  const { slug } = useWorkspace();
  const branches = useBranches();
  const [f, setF] = useState({ label: kiosk?.label ?? "", branch: kiosk?.branch ?? "", allow_pin: kiosk?.allow_pin ?? true, allow_card: kiosk?.allow_card ?? false, card_quick: kiosk?.card_quick ?? true });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, branch: f.branch || null };
      return kiosk
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/attendance/kiosks/{id}/", { params: { path: { workspace: slug, id: kiosk.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/attendance/kiosks/", { ...wsPath(slug), body }));
    },
    onSuccess: (k) => { if (kiosk) { toast.success("Saved"); onClose(); } else onMade(k); },
  });
  return (
    <Modal open title={kiosk ? `Change ${kiosk.label}` : "Add a kiosk"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name" hint="Shown on the tablet"><Input required autoFocus maxLength={80} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. Front door" /></Field>
          <Field label="Branch"><Select value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })}><option value="">None</option>{(branches.data?.results ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
        </div>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.allow_pin} onChange={(e) => setF({ ...f, allow_pin: e.target.checked })} /> Staff number and PIN</label>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.allow_card} onChange={(e) => setF({ ...f, allow_card: e.target.checked })} />
          <span>A card<span className="block text-xs text-stone-500">Needs a USB or Bluetooth card reader of the kind that types the card&apos;s number, joined to the tablet.</span></span></label>
        {f.allow_card && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.card_quick} onChange={(e) => setF({ ...f, card_quick: e.target.checked })} />
          <span>One tap is enough<span className="block text-xs text-stone-500">In when they&apos;re out, out when they&apos;re in. Untick to ask each time, for example so they can choose a break.</span></span></label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>{kiosk ? "Save" : "Add"}</Button></div>
      </form>
    </Modal>
  );
}

function LinkBox({ kiosk, onClose }: { kiosk: Kiosk; onClose: () => void }) {
  const url = `${window.location.origin}/kiosk/${kiosk.token}`;
  return (
    <Modal open title={`Link for ${kiosk.label}`} onClose={onClose}>
      <div className="space-y-3 text-sm">
        <p className="text-stone-600">Open this on the tablet and leave it there. It&apos;s shown only now: if it&apos;s lost, make a new one. Anyone with it can open the kiosk page, but still needs a PIN or a card to clock in.</p>
        <p className="select-all break-all rounded-md bg-stone-100 p-3 font-mono text-xs">{url}</p>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={() => { navigator.clipboard.writeText(url).then(() => toast.success("Copied"), () => toast.error("Select the link and copy it")); }}><Copy className="h-4 w-4" /> Copy</Button>
          <a href={url} target="_blank" rel="noreferrer"><Button type="button">Open it here</Button></a>
        </div>
      </div>
    </Modal>
  );
}

function CardForm({ person, onClose }: { person: Pass; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [card, setCard] = useState("");
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PUT("/api/v1/w/{workspace}/attendance/passes/{employee_id}/card/", { params: { path: { workspace: slug, employee_id: person.employee_id } }, body: { card } })),
    onSuccess: () => { toast.success(`Card given to ${person.name}`); onClose(); },
    onError: () => setCard(""),
  });
  return (
    <Modal open title={`A card for ${person.name}`} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (card.trim()) save.mutate(); }}>
        <Field label="Tap the card on the reader now" hint="With the reader joined to this device, its number appears here. Or type the number printed on the card, if your reader sends the same one."><Input required autoFocus autoComplete="off" maxLength={120} value={card} onChange={(e) => setCard(e.target.value)} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

/** New PINs, shown once: to print, cut up and hand out. */
function PinSheet({ rows, onClose }: { rows: Pass[]; onClose: () => void }) {
  return (
    <div className="w-full space-y-4">
      <PageHeader title="New PINs" description="Shown only now. Print or copy them, and give each person theirs. Anyone with a login can change their own on Attendance."
        actions={<span className="print:hidden"><ActionMenu label="Actions" primary actions={[{ label: "Print", onClick: () => window.print() }, { label: "Done", onClick: onClose }]} /></span>} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 print:grid-cols-3">
        {rows.map((p) => (
          <Card key={p.employee_id} className="break-inside-avoid p-4">
            <p className="font-medium">{p.name}</p>
            <p className="mt-1 text-sm text-stone-600">Staff number <span className="font-mono">{p.staff_number}</span></p>
            <p className="mt-1 text-sm text-stone-600">PIN <span className="font-mono text-lg font-semibold text-stone-900">{p.pin}</span></p>
          </Card>
        ))}
      </div>
      <Button variant="secondary" className="print:hidden" onClick={onClose}>Done</Button>
    </div>
  );
}
