"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Input, Modal } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringCueDetail, ScoringStemRow } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

/** Every instrument in the music, and the stem it's exported in. The stage that prints stems asks for each to be ticked as unmuted. */
export function StemsCard({ cue, canEdit, onChanged }: { cue: ScoringCueDetail; canEdit: boolean; onChanged: () => void }) {
  const { slug } = useWorkspace();
  const [rows, setRows] = useState<ScoringStemRow[] | null>(null);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/cues/{id}/", { params: { path: { workspace: slug, id: cue.id } },
      body: { stems: (rows ?? []).map(({ instrument, stem, export: out }) => ({ instrument, stem, export: out })) } as never })),
    onSuccess: () => { toast.success("Saved"); setRows(null); onChanged(); },
  });
  const sheet = cue.stem_sheet;
  if (sheet.length === 0) return null;
  const stems = [...new Set(sheet.filter((r) => r.export !== false).map((r) => r.stem ?? ""))];
  const kept = sheet.filter((r) => r.export === false);
  const put = (i: number, patch: Partial<ScoringStemRow>) => setRows((rows ?? []).map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 px-4 py-2">
        <p className="py-1 text-sm font-semibold">Export stems <span className="font-normal text-stone-500">({stems.length})</span></p>
        {canEdit && !rows && <Button variant="ghost" className="px-2 py-1" onClick={() => setRows(sheet.map((r) => ({ ...r })))}>Change</Button>}
      </div>
      {rows ? (
        <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <p className="text-xs text-stone-500">Untick an instrument only if it stays out of the export on purpose. The usual stem comes from its group in the instrument library.</p>
          <datalist id="stem-names">{[...new Set(rows.map((r) => r.stem ?? ""))].filter(Boolean).map((x) => <option key={x} value={x} />)}</datalist>
          <ul className="divide-y divide-stone-100">
            {rows.map((r, i) => (
              <li key={r.instrument} className="grid items-center gap-2 py-2 sm:grid-cols-[1fr_14rem]">
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={r.export !== false} onChange={(e) => put(i, { export: e.target.checked })} /> <span className="min-w-0">{r.name} <span className="text-stone-500">{r.group}</span></span></label>
                <Input aria-label={`Stem of ${r.name}`} list="stem-names" maxLength={60} disabled={r.export === false} value={r.stem} onChange={(e) => put(i, { stem: e.target.value })} />
              </li>
            ))}
          </ul>
          <FormError error={save.error} />
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setRows(null)}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </form>
      ) : (
        <dl className="divide-y divide-stone-100 text-sm">
          {stems.map((s) => <div key={s} className="grid gap-x-4 px-4 py-2 sm:grid-cols-[12rem_1fr]"><dt className="font-medium">{s}</dt><dd className="text-stone-700">{sheet.filter((r) => r.export !== false && r.stem === s).map((r) => r.name).join(", ")}</dd></div>)}
          {kept.length > 0 && <div className="grid gap-x-4 px-4 py-2 sm:grid-cols-[12rem_1fr]"><dt className="font-medium text-amber-800">Not exported</dt><dd className="text-stone-700">{kept.map((r) => r.name).join(", ")}</dd></div>}
        </dl>
      )}
    </Card>
  );
}

/** Keep how a song or cue is built, to start the next one from. */
export function SaveTemplate({ cue, one, onClose }: { cue: ScoringCueDetail; one: string; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [name, setName] = useState(cue.title || cue.code);
  const [replace, setReplace] = useState(false);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/scoring/templates/", { params: { path: { workspace: slug } }, body: { cue_id: cue.id, name, replace } })),
    onSuccess: () => { toast.success(`Kept: choose it when you add a ${one}`); void qc.invalidateQueries({ queryKey: ["scoring-templates", slug] }); onClose(); },
  });
  return (
    <Modal open title="Save as a template" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name" hint={one === "song" ? "Keeps the sections, palettes, notes, stems, tempo and key" : "Keeps the palette, stems, tempo and key"}><Input required maxLength={120} value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={replace} onChange={(e) => setReplace(e.target.checked)} /> Replace it if there&apos;s one with this name</label>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}
