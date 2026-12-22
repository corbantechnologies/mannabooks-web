"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { TRANSITIONS } from "@/components/scoring";
import { Button, Card, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { ScoringCue } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

/** A cue's spotting notes: new (in `projectId`) or changing one. Duration comes from the IN and OUT timecodes. */
export function CueForm({ projectId, cue, onDone, onCancel }: { projectId: string; cue?: ScoringCue; onDone: (id: string) => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({
    code: cue?.code ?? "", title: cue?.title ?? "", scene: cue?.scene ?? "", smpte_in: cue?.smpte_in ?? "", smpte_out: cue?.smpte_out ?? "",
    tempo: cue?.tempo ?? "", key_signature: cue?.key_signature ?? "", in_action: cue?.in_action ?? "", hit_points: cue?.hit_points ?? "",
    palette: cue?.palette ?? "", transition: cue?.transition ?? "", priority: String(cue?.priority ?? 0), isrc: cue?.isrc ?? "", notes: cue?.notes ?? "",
    status: cue?.status ?? "active",
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, priority: Number(f.priority) || 0 };
      return cue
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/cues/{id}/", { params: { path: { workspace: slug, id: cue.id } }, body: body as never }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/scoring/projects/{id}/cues/", { params: { path: { workspace: slug, id: projectId } }, body: body as never }));
    },
    onSuccess: (c) => { toast.success(cue ? "Saved" : `${c.code} added`); onDone(c.id); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">The cue</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Cue number" hint="e.g. 1M01: reel 1, music cue 1" error={fieldError(save.error, "code")}><Input required value={f.code} onChange={set("code")} className="uppercase" maxLength={20} /></Field>
          <Field label="Title"><Input value={f.title} onChange={set("title")} /></Field>
          <Field label="Scene"><Input value={f.scene} onChange={set("scene")} /></Field>
          <Field label="Work order" hint="0 first"><Input type="number" min={0} value={f.priority} onChange={set("priority")} /></Field>
          <Field label="IN" hint="HH:MM:SS:FF" error={fieldError(save.error, "smpte_in")}><Input value={f.smpte_in} onChange={set("smpte_in")} placeholder="01:02:42:00" /></Field>
          <Field label="OUT" hint="HH:MM:SS:FF" error={fieldError(save.error, "smpte_out")}><Input value={f.smpte_out} onChange={set("smpte_out")} placeholder="01:04:08:12" /></Field>
          <Field label="Tempo"><Input value={f.tempo} onChange={set("tempo")} placeholder="92 BPM" /></Field>
          <Field label="Key"><Input value={f.key_signature} onChange={set("key_signature")} placeholder="D minor" /></Field>
          <Field label="Out-point">
            <Select value={f.transition} onChange={set("transition")}>{TRANSITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          </Field>
          <Field label="ISRC"><Input value={f.isrc} onChange={set("isrc")} maxLength={20} className="uppercase" /></Field>
          {cue && (
            <Field label="Status">
              <Select value={f.status} onChange={set("status")}><option value="active">In progress</option><option value="done">Done</option><option value="omitted">Dropped</option></Select>
            </Field>
          )}
        </div>
      </Card>
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Spotting notes</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          <Field label="IN action" hint="What happens on screen as it comes in"><Textarea rows={3} value={f.in_action} onChange={set("in_action")} /></Field>
          <Field label="Hit points"><Textarea rows={3} value={f.hit_points} onChange={set("hit_points")} /></Field>
          <Field label="Palette" hint="Instruments and sounds"><Textarea rows={3} value={f.palette} onChange={set("palette")} /></Field>
          <Field label="Notes"><Textarea rows={3} value={f.notes} onChange={set("notes")} /></Field>
        </div>
      </Card>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={save.isPending}>{cue ? "Save" : "Add the cue"}</Button>
      </div>
    </form>
  );
}
