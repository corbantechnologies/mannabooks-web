"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { LocateFixed } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Button, Card, Field, FormError, Input, Modal, Select, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { locate } from "@/lib/clock";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Site = components["schemas"]["AttendanceSite"];

export function useBranches() {
  const { slug } = useWorkspace();
  return useQuery({ queryKey: ["branches", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/branches/", wsPath(slug))) });
}

/** Places people work: a point and a radius, checked against the phone's location only as someone clocks in or out. */
export function AttendancePlaces({ checking }: { checking: boolean }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [open, setOpen] = useState<Site | "new" | null>(null);
  const q = useQuery({ queryKey: ["attendance-sites", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/sites/", wsPath(slug))) });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/attendance/sites/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Removed"); void qc.invalidateQueries({ queryKey: ["attendance-sites", slug] }); },
    onError: (e) => toast.error(e.message),
  });
  const rows = q.data ?? [];
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Places people work</h2>
        <Button variant="secondary" onClick={() => setOpen("new")}>Add a place</Button>
      </div>
      <p className="text-sm text-stone-600">
        For shops, sites and offices without Wi-Fi. The phone&apos;s location is checked once, as someone clocks in or out. Only the distance from the place is kept: no map, and nothing is followed during the day.
      </p>
      {rows.length > 0 && !checking && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Places aren&apos;t checked yet. Under Where people work above, choose to mark or refuse clock-ins from elsewhere.</p>}
      {rows.length === 0 ? <p className="text-sm text-stone-500">None yet: phones aren&apos;t asked where they are.</p> : (
        <Table head={["Place", "Branch", "Within", ""]}>
          {rows.map((o) => (
            <tr key={o.id}><Td className="font-medium">{o.label}</Td><Td>{o.branch_name ?? "-"}</Td><Td className="whitespace-nowrap">{o.radius_m} m</Td>
              <Td className="text-right"><ActionMenu actions={[
                { label: "Change", onClick: () => setOpen(o) },
                { label: "Remove", danger: true, onClick: () => { void ask(`Remove ${o.label}? Clock-ins already made there stay.`, { confirmLabel: "Remove" }).then((ok) => ok && remove.mutate(o.id)); } },
              ]} /></Td></tr>
          ))}
        </Table>
      )}
      {open && <PlaceForm site={open === "new" ? undefined : open} onClose={() => setOpen(null)} />}
    </Card>
  );
}

function PlaceForm({ site, onClose }: { site?: Site; onClose: () => void }) {
  const { slug } = useWorkspace();
  const branches = useBranches();
  const [f, setF] = useState({ label: site?.label ?? "", branch: site?.branch ?? "", at: site ? `${Number(site.latitude)}, ${Number(site.longitude)}` : "", radius_m: String(site?.radius_m ?? 150) });
  const [finding, setFinding] = useState(false);
  const here = async () => {
    setFinding(true);
    const p = await locate();
    setFinding(false);
    if (!p) { toast.error("This device didn't give its location. Allow it in the browser, or paste the point from a map."); return; }
    setF((x) => ({ ...x, at: `${p.latitude.toFixed(6)}, ${p.longitude.toFixed(6)}` }));
    if (p.accuracy > 100) toast(`This device is only sure to within ${p.accuracy} m. A phone outdoors gives a better point.`, { duration: 8000 });
  };
  const save = useMutation({
    mutationFn: async () => {
      const m = f.at.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
      if (!m) throw new Error("Write the point as two numbers, e.g. -1.286389, 36.817223.");
      const body = { label: f.label, branch: f.branch || null, latitude: Number(m[1]).toFixed(6), longitude: Number(m[2]).toFixed(6), radius_m: Number(f.radius_m) };
      return site
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/attendance/sites/{id}/", { params: { path: { workspace: slug, id: site.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/attendance/sites/", { ...wsPath(slug), body }));
    },
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  return (
    <Modal open title={site ? `Change ${site.label}` : "Add a place"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input required autoFocus maxLength={80} value={f.label} onChange={(e) => setF({ ...f, label: e.target.value })} placeholder="e.g. Main shop" /></Field>
          <Field label="Branch"><Select value={f.branch} onChange={(e) => setF({ ...f, branch: e.target.value })}><option value="">None</option>{(branches.data?.results ?? []).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</Select></Field>
          <Field label="Point on the map" hint="In Google Maps, press and hold the place, then copy the two numbers"><Input required value={f.at} onChange={(e) => setF({ ...f, at: e.target.value })} placeholder="-1.286389, 36.817223" /></Field>
          <Field label="Within (metres)" hint="150 suits most places: phones can be 20 to 50 m out"><Input required type="number" min={20} max={20000} value={f.radius_m} onChange={(e) => setF({ ...f, radius_m: e.target.value })} /></Field>
        </div>
        <Button type="button" variant="secondary" loading={finding} onClick={() => void here()}><LocateFixed className="h-4 w-4" /> I&apos;m there now: use this spot</Button>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
