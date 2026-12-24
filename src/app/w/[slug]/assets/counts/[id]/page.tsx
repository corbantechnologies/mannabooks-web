"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { CodeScanner } from "@/components/code-scanner";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { type AssetCountDetail, type AssetCountLine, CONDITIONS, useAssetLocations } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { downloadCsv, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Show = "" | "left" | "found" | "not_found" | "misplaced" | "extra";
const showing: Record<Show, (l: AssetCountLine) => boolean> = {
  "": () => true, left: (l) => l.found === null, found: (l) => l.found === true, not_found: (l) => l.found === false, misplaced: (l) => l.misplaced, extra: (l) => !l.expected,
};
const state = (l: AssetCountLine) => (l.found === null ? { label: l.away ? "Away for repair" : "Not checked", tone: "stone" as const } : !l.found ? { label: "Not there", tone: "red" as const }
  : l.misplaced ? { label: `Found in ${l.found_place_name}`, tone: "amber" as const } : { label: "Found", tone: "green" as const });

export default function AssetCountPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const path = { params: { path: { workspace: slug, id } } };
  const key = ["asset-count", slug, id];
  const count = useQuery({ queryKey: key, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/counts/{id}/", path)), refetchInterval: (q) => (q.state.data?.status === "open" ? 20_000 : false) });
  const places = useAssetLocations(slug);
  const [room, setRoom] = useState("");
  const [code, setCode] = useState("");
  const [show, setShow] = useState<Show>("");
  const [search, setSearch] = useState("");
  const [last, setLast] = useState<{ ok: boolean; text: string } | null>(null);
  const [noting, setNoting] = useState<AssetCountLine | null>(null);
  const [finishing, setFinishing] = useState(false);
  const mark = useMutation({
    mutationFn: async (body: Record<string, unknown>) => unwrap(await api.POST("/api/v1/w/{workspace}/assets/counts/{id}/mark/", { ...path, body: { place_id: room || null, ...body } as never })),
    onSuccess: (line, body) => {
      if (body.code) setLast({ ok: true, text: `${line.asset_name} (${line.asset_number}): ${state(line).label.toLowerCase()}${line.expected ? "" : ", not on the list for here"}` });
      qc.setQueryData<AssetCountDetail>(key, (old) => old && { ...old, lines: old.lines.some((l) => l.id === line.id) ? old.lines.map((l) => (l.id === line.id ? line : l)) : [...old.lines, line] });
      void qc.invalidateQueries({ queryKey: key }); setNoting(null);
    },
    onError: (e, body) => (body.code ? setLast({ ok: false, text: e.message }) : toast.error(e.message)),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/assets/counts/{id}/", path)),
    onSuccess: () => { toast.success("Count deleted"); void qc.invalidateQueries({ queryKey: ["asset-counts", slug] }); router.replace(`/w/${slug}/assets/counts`); }, onError: (e) => toast.error(e.message),
  });
  if (count.isLoading) return <Spinner />;
  if (count.error) return <ErrorState error={count.error} />;
  const c = count.data!;
  const open = c.status === "open";
  const manage = can("assets.manage") && open;
  const q = search.trim().toLowerCase();
  const rows = c.lines.filter(showing[show]).filter((l) => !q || [l.asset_name, l.asset_number, l.asset_tag, l.asset_serial, l.expected_place_name, l.custodian_name].some((v) => v?.toLowerCase().includes(q)));
  const enter = (value: string) => { if (value.trim()) mark.mutate({ code: value.trim(), found: true }); };
  const tiles: [Show, string, number, string][] = [["", "On the list", c.lines.length, ""], ["found", "Found", c.tally.found, "text-emerald-700"], ["left", open ? "Still to check" : "Never checked", c.tally.left, ""],
    ["not_found", "Not there", c.tally.not_found, "text-red-700"], ["misplaced", "In the wrong place", c.tally.misplaced, "text-amber-700"], ["extra", "Not expected here", c.tally.extra, "text-amber-700"]];
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/assets/counts`} className="text-sm text-stone-500 hover:underline">&larr; Asset counts</Link>
      <PageHeader title={c.name} guide="fixed-assets" description={`${c.place_name || "Everywhere"}. Started ${fmtDate(c.started_on)}${c.by ? ` by ${c.by}` : ""}${c.closed_on ? `, finished ${fmtDate(c.closed_on)}` : ""}.${c.notes ? ` ${c.notes}` : ""}`}
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Finish the count", onClick: () => setFinishing(true), hidden: !manage },
          { label: "Download (CSV)", onClick: () => downloadCsv(`asset-count-${c.started_on}.csv`, [["Number", "Name", "Tag", "Serial", "Should be in", "Held by", "Result", "Found in", "Condition", "Note", "Checked by"],
            ...c.lines.map((l) => [l.asset_number, l.asset_name, l.asset_tag, l.asset_serial, l.expected_place_name ?? "", l.custodian_name ?? "", state(l).label, l.found_place_name ?? "", l.condition ?? "", l.note, l.seen_by_name ?? ""])]) },
          { label: "Delete this count", danger: true, hidden: !manage, onClick: () => void ask("Delete this count and everything marked in it?").then((ok) => ok && remove.mutate()) },
        ]} />} />
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {tiles.map(([k, label, n, tone]) => (
          <button key={label} type="button" aria-pressed={show === k} onClick={() => setShow(k)} className={`rounded-lg border bg-white p-3 text-left ${show === k ? "border-brand-600 ring-1 ring-brand-600" : "border-stone-200 hover:border-stone-400"}`}>
            <span className="block text-xs text-stone-500">{label}</span><span className={`text-xl font-semibold tabular-nums ${n ? tone : ""}`}>{n}</span></button>
        ))}
      </div>
      {manage && (
        <Card className="mb-4 space-y-3 p-4">
          <div className="grid items-end gap-3 sm:grid-cols-2">
            <Field label="Room you are in" hint="Things found here that belong elsewhere are listed as in the wrong place."><Select value={room} onChange={(e) => setRoom(e.target.value)}><option value="">Don&apos;t check the room</option>{[...(places.data ?? [])].sort((a, b) => a.path.localeCompare(b.path)).map((p) => <option key={p.id} value={p.id}>{p.path}</option>)}</Select></Field>
            <Field label="Scan or type a label" hint="A USB or Bluetooth scanner types here and presses Enter for you."><Input autoFocus value={code} placeholder="FA-0012, a tag or a serial number" onChange={(e) => setCode(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); enter(code); setCode(""); } }} /></Field>
          </div>
          <CodeScanner onCode={enter} />
          {last && <p role="status" className={`rounded-md px-3 py-2 text-sm ${last.ok ? "bg-emerald-50 text-emerald-900" : "bg-red-50 text-red-800"}`}>{last.text}</p>}
        </Card>
      )}
      <div className="mb-3 max-w-xs"><Input placeholder="Search this list" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      <Card>
        {!rows.length ? <EmptyState title="Nothing here" /> : (
          <Table head={["Item", "Result", "Should be in", "Held by"]}>
            {rows.map((l) => (
              <tr key={l.id}>
                <Td className="min-w-40"><Link className="font-medium hover:underline" href={`/w/${slug}/accounting/fixed-assets/${l.asset_id}`}>{l.asset_name}</Link><span className="block text-xs text-stone-500">{[l.asset_number, l.asset_tag, l.asset_serial].filter(Boolean).join(" · ")}</span></Td>
                <Td><Badge tone={state(l).tone}>{state(l).label}</Badge>{(l.condition || l.note) && <span className="mt-1 block text-xs text-stone-500">{[CONDITIONS.find(([k]) => k === l.condition)?.[1], l.note].filter(Boolean).join(". ")}</span>}
                  {manage && <div className="mt-1 whitespace-nowrap text-xs [&>button]:mr-3 [&>button]:py-1">
                  {l.found !== true && <button type="button" className="text-brand-700 underline" onClick={() => mark.mutate({ asset_id: l.asset_id, found: true })}>Found</button>}
                  {l.found !== false && l.expected && <button type="button" className="text-red-600 underline" onClick={() => mark.mutate({ asset_id: l.asset_id, found: false })}>Not there</button>}
                  {l.found !== null && <button type="button" className="text-stone-500 underline" onClick={() => mark.mutate({ asset_id: l.asset_id, found: null })}>Clear</button>}
                  {l.found === true && <button type="button" className="text-stone-500 underline" onClick={() => setNoting(l)}>Note</button>}
                  </div>}</Td>
                <Td className="text-xs">{l.expected ? l.expected_place_name || "Not set" : "Not expected here"}</Td>
                <Td className="text-xs">{l.custodian_name || "-"}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {noting && <NoteDialog line={noting} busy={mark.isPending} onSave={(b) => mark.mutate({ asset_id: noting.asset_id, found: true, place_id: noting.found_place_id, ...b })} onClose={() => setNoting(null)} />}
      {finishing && <Finish count={c} onClose={() => setFinishing(false)} />}
    </div>
  );
}

function NoteDialog({ line, busy, onSave, onClose }: { line: AssetCountLine; busy: boolean; onSave: (b: { condition: string; note: string }) => void; onClose: () => void }) {
  const [f, setF] = useState({ condition: (line.condition ?? "") as string, note: line.note ?? "" });
  return (
    <Modal open title={line.asset_name} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onSave(f); }}>
        <Field label="Condition" hint="Kept on the item when the count is finished."><Select value={f.condition} onChange={(e) => setF((p) => ({ ...p, condition: e.target.value }))}><option value="">As before</option>{CONDITIONS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="Note"><Input maxLength={255} value={f.note} onChange={(e) => setF((p) => ({ ...p, note: e.target.value }))} /></Field>
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={busy}>Save</Button></div>
      </form>
    </Modal>
  );
}

function Finish({ count: c, onClose }: { count: AssetCountDetail; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [f, setF] = useState({ move_found: true, mark_missing: false });
  const missing = c.tally.not_found + c.tally.left;
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/assets/counts/{id}/finish/", { params: { path: { workspace: slug, id: c.id } }, body: f as never })),
    onSuccess: (d) => { toast.success("Count finished"); qc.setQueryData(["asset-count", slug, c.id], d); for (const k of ["asset-counts", "fixed-assets", "fixed-asset"]) void qc.invalidateQueries({ queryKey: [k, slug] }); onClose(); },
  });
  return (
    <Modal open title="Finish the count" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <p className="text-sm text-stone-600">{c.tally.found} found, {c.tally.not_found} not there{c.tally.left ? `, ${c.tally.left} never checked` : ""}. A finished count can&apos;t be changed.</p>
        {c.tally.misplaced > 0 && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.move_found} onChange={(e) => setF((p) => ({ ...p, move_found: e.target.checked }))} /><span>Move the {c.tally.misplaced} found elsewhere to where they were found</span></label>}
        {missing > 0 && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.mark_missing} onChange={(e) => setF((p) => ({ ...p, mark_missing: e.target.checked }))} />
          <span>Mark the {missing} not found or never checked as missing <span className="block text-xs text-stone-500">Items away for repair are left alone. Nothing is written off in the books: sell or scrap an item for that.</span></span></label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Go on counting</Button><Button type="submit" loading={save.isPending}>Finish</Button></div>
      </form>
    </Modal>
  );
}
