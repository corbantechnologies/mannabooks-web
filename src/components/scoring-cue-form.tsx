"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { CircleAlert, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { APPROACH, TRANSITIONS } from "@/components/scoring";
import { cleanSections, type Layer, PaletteEditor, SectionsEditor, toLayers, toParts, toSections } from "@/components/scoring-palette";
import { changes, CueTimeline, hasTimes, holes, type Part } from "@/components/scoring-timeline";
import { TimecodeInput } from "@/components/timecode-input";
import { Button, Card, Field, FormError, Input, Select, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { ScoringCue } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

/** A cue's spotting notes, or a `song` in sections of bars: new (in `projectId`) or changing one. */
export function CueForm({ projectId, cue, song, rate, onDone, onCancel }: { projectId: string; cue?: ScoringCue; song?: boolean; rate?: string; onDone: (id: string) => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({
    code: cue?.code ?? "", title: cue?.title ?? "", scene: cue?.scene ?? "", smpte_in: cue?.smpte_in ?? "", smpte_out: cue?.smpte_out ?? "",
    bar_in: cue?.bar_in ?? "", bar_out: cue?.bar_out ?? "", time_signature: cue?.time_signature ?? "4/4",
    tempo: cue?.tempo ?? "", key_signature: cue?.key_signature ?? "", in_action: cue?.in_action ?? "", hit_points: cue?.hit_points ?? "",
    palette: cue?.palette ?? "", transition: cue?.transition ?? "", priority: String(cue?.priority ?? 0), isrc: cue?.isrc ?? "", notes: cue?.notes ?? "",
    status: cue?.status ?? "active", perspective: cue?.perspective ?? "", progression: cue?.progression ?? "", mix_note: cue?.mix_note ?? "",
  });
  const [approach, setApproach] = useState<string[]>(cue?.approach ?? []);
  const several = (cue?.approach ?? []).length > 1;  // from before a cue had one approach
  const [steps, setSteps] = useState<Part[]>(toParts(cue?.steps));
  const [openPart, setOpenPart] = useState<number | null>(null);
  const [layers, setLayers] = useState(() => toLayers(cue?.layers));
  const [sections, setSections] = useState(() => toSections(cue?.sections));
  const [sketch, setSketch] = useState(() => toSections(cue?.sketch));
  const [stems, setStems] = useState(cue?.stems ?? []);
  const [from, setFrom] = useState("");
  const kind = song ? "song" as const : "film" as const;
  const templates = useQuery({ queryKey: ["scoring-templates", slug, kind], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/templates/", { params: { path: { workspace: slug }, query: { kind } } })) });
  const started = sections.length + sketch.length + layers.length > 0;
  const start = (name: string) => {
    const t = (templates.data ?? []).find((x) => x.name === name);
    if (!t) { setFrom(""); return; }
    if (started && !window.confirm(`Start from ${t.name}? It replaces what's built on this page.`)) return;
    setFrom(name);
    setSections(toSections(t.sections)); setSketch(toSections(t.sketch)); setLayers(toLayers(t.layers)); setStems(t.stems ?? []);
    setF((p) => ({ ...p, tempo: p.tempo || t.tempo || "", key_signature: p.key_signature || t.key_signature || "", time_signature: t.time_signature || p.time_signature }));
  };
  const gaps = song ? [] : holes(f, steps, rate);
  const step = (i: number, k: "at" | "until" | "title" | "text", v: string) => setSteps(steps.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const own = (i: number, rows: Layer[] | null) => setSteps(steps.map((x, j) => (j === i ? { ...x, layers: rows } : x)));
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, priority: Number(f.priority) || 0, ...(approach.length > 1 ? {} : { approach }), stems, ...(song ? { sections: cleanSections(sections), sketch: cleanSections(sketch).map(({ title, from_bar, to_bar, note, lines }) => ({ title, from_bar, to_bar, note, lines })) } : { steps, layers }) };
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
        <h2 className="font-semibold">{song ? "The song" : "The cue"}</h2>
        {(templates.data ?? []).length > 0 && (
          <Field label="Start from a template" hint={song ? "Its sections, palettes and notes, to change as you like" : "Its palette and stems, to change as you like"}>
            <Select className="sm:max-w-sm" value={from} onChange={(e) => start(e.target.value)}><option value="">{cue ? "Keep it as it is" : "Start empty"}</option>{(templates.data ?? []).map((t) => <option key={t.id ?? t.name} value={t.name}>{t.name}{t.ready_made ? " (ready-made)" : ""}</option>)}</Select>
          </Field>
        )}
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label={song ? "Song number" : "Cue number"} hint={song ? "e.g. S01" : "e.g. 1M01: reel 1, music cue 1"} error={fieldError(save.error, "code")}><Input required value={f.code} onChange={set("code")} className="uppercase" maxLength={20} /></Field>
          <Field label="Title"><Input value={f.title} onChange={set("title")} /></Field>
          {!song && <Field label="Scene"><Input value={f.scene} onChange={set("scene")} /></Field>}
          <Field label="Work order" hint="0 first"><Input type="number" min={0} value={f.priority} onChange={set("priority")} /></Field>
          {!song && <>
          <Field label="IN" hint="Type the digits: the colons are added" error={fieldError(save.error, "smpte_in")}><TimecodeInput value={f.smpte_in} onChange={(v) => setF((p) => ({ ...p, smpte_in: v }))} placeholder="01:02:42:00" /></Field>
          <Field label="OUT" hint="HH:MM:SS:FF" error={fieldError(save.error, "smpte_out")}><TimecodeInput value={f.smpte_out} onChange={(v) => setF((p) => ({ ...p, smpte_out: v }))} placeholder="01:04:08:12" /></Field>
          <Field label="IN bar" hint="A bar, or bar.beat: 5 or 5.3" error={fieldError(save.error, "bar_in")}><Input value={f.bar_in} onChange={set("bar_in")} placeholder="1" maxLength={12} /></Field>
          <Field label="OUT bar" hint="Where it ends: 1 to 9 is 8 bars" error={fieldError(save.error, "bar_out")}><Input value={f.bar_out} onChange={set("bar_out")} placeholder="9" maxLength={12} /></Field>
          </>}
          <Field label="Time signature"><Input value={f.time_signature} onChange={set("time_signature")} placeholder="4/4" maxLength={7} /></Field>
          <Field label="Tempo"><Input value={f.tempo} onChange={set("tempo")} placeholder="92 BPM" /></Field>
          <Field label="Key"><Input value={f.key_signature} onChange={set("key_signature")} placeholder="D minor" /></Field>
          {!song && <Field label="Out-point">
            <Select value={f.transition} onChange={set("transition")}>{TRANSITIONS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select>
          </Field>}
          <Field label="ISRC"><Input value={f.isrc} onChange={set("isrc")} maxLength={20} className="uppercase" /></Field>
          {cue && (
            <Field label="Status">
              <Select value={f.status} onChange={set("status")}><option value="active">In progress</option><option value="done">Done</option><option value="omitted">Dropped</option></Select>
            </Field>
          )}
        </div>
        <p className="text-xs text-stone-500">{song ? "The length comes from the sections' bars and the tempo, so write one steady tempo such as 92 BPM." : "Give the in and out as timecodes, as bars, or both. With both timecodes, the length comes from them. With bars only, it comes from the bars and the tempo."}</p>
      </Card>
      {song ? (
        <>
        <section className="space-y-3">
          <div><h2 className="font-semibold">Piano sketch</h2><p className="text-sm text-stone-500">The song on piano, before any instruments: its parts, their bars and the notes. It has bars of its own, so it needn&apos;t match the acts below.</p></div>
          <SectionsEditor key={`k-${from}`} sketch value={sketch} onChange={setSketch} />
        </section>
        <section className="space-y-3">
          <div><h2 className="font-semibold">Acts</h2><p className="text-sm text-stone-500">The full song from its first bar to its last. Call them acts, or intro, verse and chorus. Give each its bars, its palette and its notes: click a layer and choose the instruments in it.</p></div>
          <SectionsEditor key={`s-${from}`} value={sections} onChange={setSections} />
        </section>
        </>
      ) : (
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Palette</h2>
        <p className="text-xs text-stone-500">What plays through the whole cue. Click a layer, choose the instruments in it, and say what each one does. Layer 0 is the bottom. Where a moment needs something else, such as dialogue, add a part below.</p>
        <PaletteEditor value={layers} onChange={setLayers} />
        <Field label="More about the palette" hint="Anything the layers don't say"><Textarea rows={2} value={f.palette} onChange={set("palette")} /></Field>
      </Card>
      )}
      {!song && (
      <Card className="space-y-3 p-5">
        <div><h2 className="font-semibold">How to build it</h2>
          <p className="text-xs text-stone-500">Divide the cue into parts by time. A part can keep the cue&apos;s palette, or have its own: take instruments out to make room for dialogue, or bring others in. Soft and hard spots are added on the cue&apos;s page{cue ? "" : " once it's saved"}.</p></div>
        {hasTimes(f, rate) && (layers.length > 0 || steps.length > 0) && <div className="rounded-md border border-stone-200"><CueTimeline cue={f} layers={layers} parts={steps} spots={cue?.spots} rate={rate} /></div>}
        {steps.map((x, i) => {
          const diff = x.layers ? changes(layers, x.layers) : null;
          return (
          <div key={i} className="space-y-3 rounded-md border border-stone-200 p-3">
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-[9rem_9rem_1fr_auto]">
              <TimecodeInput aria-label={`Part ${i + 1} from`} placeholder="01:00:30:00" value={x.at} onChange={(v) => step(i, "at", v)} />
              <TimecodeInput aria-label={`Part ${i + 1} to`} placeholder="01:01:05:00" value={x.until} onChange={(v) => step(i, "until", v)} />
              <Input aria-label={`Part ${i + 1}: what happens`} placeholder="What happens, e.g. Dialogue" value={x.title} onChange={(e) => step(i, "title", e.target.value)} />
              <Button type="button" variant="ghost" aria-label={`Remove part ${i + 1}`} onClick={() => { setSteps(steps.filter((_, j) => j !== i)); setOpenPart(null); }}><Trash2 size={14} /></Button>
            </div>
            <Textarea aria-label={`Part ${i + 1}: instruments and execution`} rows={2} placeholder="Instruments and execution" value={x.text} onChange={(e) => step(i, "text", e.target.value)} />
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              <label className="flex items-center gap-2"><input type="radio" name={`part-${i}`} checked={!x.layers} onChange={() => { own(i, null); setOpenPart(null); }} /> The cue&apos;s palette</label>
              <label className="flex items-center gap-2"><input type="radio" name={`part-${i}`} checked={Boolean(x.layers)} onChange={() => { own(i, layers.map((l) => ({ ...l }))); setOpenPart(i); }} /> Its own palette</label>
              {x.layers && <button type="button" aria-expanded={openPart === i} className="font-medium text-brand-700 hover:underline" onClick={() => setOpenPart(openPart === i ? null : i)}>{openPart === i ? "Close the palette" : "Change its palette"}</button>}
              {diff && <span className="text-xs text-stone-500">{[diff.out.length && `Out: ${diff.out.map((l) => l.name).join(", ")}`, diff.added.length && `In: ${diff.added.map((l) => l.name).join(", ")}`].filter(Boolean).join(" · ") || "The same as the cue's so far"}</span>}
            </div>
            {x.layers && openPart === i && <PaletteEditor value={x.layers} onChange={(rows) => own(i, rows)} />}
          </div>
          );
        })}
        {gaps.map((g) => (
          <p key={g.at} className="flex flex-wrap items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900"><CircleAlert size={14} /> Nothing is written from <span className="font-mono text-xs">{g.at}</span> to <span className="font-mono text-xs">{g.until}</span> ({g.length}).
            <button type="button" className="font-medium underline" onClick={() => setSteps([...steps, { at: g.at, until: g.until, title: "", text: "", layers: null }])}>Add a part there</button></p>
        ))}
        <Button type="button" variant="secondary" onClick={() => setSteps([...steps, { at: steps.at(-1)?.until || (steps.length ? "" : f.smpte_in), until: "", title: "", text: "", layers: null }])}><Plus size={14} /> Add a part</Button>
      </Card>
      )}
      {!song && (
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">Spotting notes</h2>
        <div role="radiogroup" aria-label="Scoring approach">
          <p className="mb-1.5 text-sm font-medium text-stone-700">Scoring approach</p>
          {several && approach.length > 1 && <p className="mb-2 text-xs text-amber-800">This cue has more than one from before. Choose the one that fits; a moment that differs can have its own on its spot.</p>}
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {Object.entries(APPROACH).map(([k, a]) => (
              <label key={k} className="flex items-start gap-2 text-sm"><input type="radio" name="approach" className="mt-0.5" checked={approach.length === 1 && approach[0] === k} onChange={() => setApproach([k])} />
                <span>{a.label}<span className="block text-xs text-stone-500">{a.hint}</span></span></label>
            ))}
            <label className="flex items-start gap-2 text-sm"><input type="radio" name="approach" className="mt-0.5" checked={approach.length === 0} onChange={() => setApproach([])} /> Not set</label>
          </div>
        </div>
        <div className="grid gap-3 lg:grid-cols-2">
          <Field label="IN action" hint="What happens on screen as it comes in"><Textarea rows={3} value={f.in_action} onChange={set("in_action")} /></Field>
          <Field label="Hit points"><Textarea rows={3} value={f.hit_points} onChange={set("hit_points")} /></Field>
          <Field label="Notes"><Textarea rows={3} value={f.notes} onChange={set("notes")} /></Field>
        </div>
      </Card>
      )}
      <Card className="space-y-3 p-5">
        <h2 className="font-semibold">{song ? "Song brief" : "Scene brief"}</h2>
        <div className="grid gap-3 lg:grid-cols-2">
          <Field label={song ? "Idea and feeling" : "Perspective and emotional arc"} hint={song ? "What the song is about, and how it grows" : "Whose scene it is, and how the feeling changes"}><Textarea rows={3} value={f.perspective} onChange={set("perspective")} /></Field>
          <Field label="Mix note"><Textarea rows={3} value={f.mix_note} onChange={set("mix_note")} /></Field>
          <Field label="Progression"><Input value={f.progression} onChange={set("progression")} maxLength={300} placeholder="Dm → B♭/D" /></Field>
          {song && <Field label="Notes"><Textarea rows={3} value={f.notes} onChange={set("notes")} /></Field>}
        </div>
      </Card>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button>
        <Button type="submit" loading={save.isPending}>{cue ? "Save" : song ? "Add the song" : "Add the cue"}</Button>
      </div>
    </form>
  );
}
