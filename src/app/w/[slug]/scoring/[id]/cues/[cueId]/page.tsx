"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { APPROACH, TRANSITIONS, WORK_STATUS, WorkCard } from "@/components/scoring";
import { CueForm } from "@/components/scoring-cue-form";
import { NotesSheet } from "@/components/scoring-notes";
import { PaletteGrid, sectionColumns, toLayers, toParts } from "@/components/scoring-palette";
import { RightsCard } from "@/components/scoring-rights-card";
import { CueTimeline, hasTimes } from "@/components/scoring-timeline";
import { RevisionCard, RevisionForm, SpotsCard, StepList } from "@/components/scoring-session";
import { SaveTemplate, StemsCard } from "@/components/scoring-stems";
import { AsPage, Badge, Button, Card, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useFormParam } from "@/lib/page-form";
import clsx from "clsx";
import { useWorkspace } from "@/lib/workspace";

export default function CuePage() {
  const { id, cueId } = useParams<{ id: string; cueId: string }>();
  const { slug, can, context } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const [form, setForm] = useFormParam();
  const [keeping, setKeeping] = useState(false);
  const [openStage, setOpenStage] = useState<string | null>(null);
  const path = { params: { path: { workspace: slug, id: cueId } } };
  const q = useQuery({ queryKey: ["scoring-cue", slug, cueId], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/cues/{id}/", path)) });
  const project = useQuery({ queryKey: ["scoring-project", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/", { params: { path: { workspace: slug, id } } })) });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["scoring-cue", slug, cueId] });
    void qc.invalidateQueries({ queryKey: ["scoring-project", slug, id] });
    void qc.invalidateQueries({ queryKey: ["scoring-cues", slug, id] });
    void qc.invalidateQueries({ queryKey: ["scoring-activity", slug, id] });
  };
  const remove = useMutation({
    mutationFn: async (code: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/cues/{id}/", { params: { ...path.params, query: { confirm: code } } })),
    onSuccess: () => { toast.success("Cue deleted"); refresh(); router.replace(`/w/${slug}/scoring/${id}`); },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const c = q.data;
  const song = project.data?.kind === "song";
  if (form === "revision") {
    return (
      <AsPage guide="scoring-projects-and-cues">
        <h1 className="mb-4 text-xl font-semibold">Client changes to {c.code}</h1>
        <RevisionForm cue={c} included={project.data?.max_revisions ?? 2} mayAllow={can("scoring.manage") || project.data?.lead_id === context.membership_id} onCancel={() => setForm(null)} onDone={() => { refresh(); setForm(null); }} />
      </AsPage>
    );
  }
  if (form === "edit" && project.isLoading) return <Spinner />;
  if (form === "edit") {
    return (
      <AsPage guide="scoring">
        <h1 className="mb-4 text-xl font-semibold">Change {c.code}</h1>
        <CueForm projectId={id} cue={c} song={song} rate={project.data?.frame_rate} onCancel={() => setForm(null)} onDone={() => { refresh(); setForm(null); }} />
      </AsPage>
    );
  }
  const work = c.work ?? [];
  const current = work.find((w) => w.stage.number === c.stage && w.status !== "accepted");
  const mayEdit = can("scoring.manage") || project.data?.lead_id === context.membership_id || Boolean(current && current.assignee_id === context.membership_id);
  const built = (c.sections ?? []).length + (c.sketch ?? []).length + (c.layers ?? []).length > 0;
  const maxRev = project.data?.max_revisions ?? 2;
  const extra = c.revision - 1 - maxRev;
  const actions = [
    { label: "Change details", onClick: () => setForm("edit") },
    { label: "Log a client revision", onClick: () => setForm("revision") },
    ...(mayEdit && built ? [{ label: "Save as a template", onClick: () => setKeeping(true) }] : []),
    ...(can("scoring.manage") ? [{ label: song ? "Delete song" : "Delete cue", danger: true, onClick: () => { void ask(`Delete ${c.code}, with its files and history? This can't be undone. To keep them, drop the cue instead (Change details > Status).`, { typeToConfirm: c.code, confirmLabel: song ? "Delete the song" : "Delete the cue" }).then((ok) => ok && remove.mutate(c.code)); } }] : []),
  ];
  const facts: [string, string][] = [
    ...(song ? [] : [["IN", c.smpte_in || "—"], ["OUT", c.smpte_out || "—"]] as [string, string][]),
    ...(song ? [["Bars", c.bars || "—"], ["Time signature", c.time_signature || "4/4"]] as [string, string][] : c.bar_in || c.bar_out ? [["Bars", `${c.bar_in || "?"} to ${c.bar_out || "?"}${c.bars ? ` (${c.bars})` : ""}`], ["Time signature", c.time_signature || "4/4"]] as [string, string][] : []), ["Length", c.duration], ["Tempo", c.tempo || "—"], ["Key", c.key_signature || "—"],
    ...(song ? [] : [["Approach", (c.approach ?? []).map((a) => APPROACH[a]?.label ?? a).join(", ") || "Not set"], ["Out-point", TRANSITIONS.find(([v]) => v === c.transition)?.[1] ?? "Not set"]] as [string, string][]), ["Version", `v${String(c.revision).padStart(2, "0")}`], ["ISRC", c.isrc || "—"],
  ];
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${c.code}${c.title ? ` ${c.title}` : ""}`} guide="scoring"
        description={<><Link className="underline" href={`/w/${slug}/scoring/${id}`}>{project.data ? `${project.data.code} ${project.data.title}` : "Back to the project"}</Link>{c.scene ? ` · ${c.scene}` : ""}</>}
        actions={<ActionMenu label="Actions" actions={actions} />} />
      <Card className="p-4">
        <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-4 xl:grid-cols-[repeat(auto-fit,minmax(8rem,1fr))]">
          {facts.map(([k, v]) => <div key={k} className="min-w-0"><dt className="text-xs text-stone-500">{k}</dt><dd className="break-words font-mono text-sm">{v}</dd></div>)}
        </dl>
      </Card>
      {c.gaps.length > 0 && c.status === "active" && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p className="min-w-0"><strong>Not fully built:</strong> {c.gaps.join("; ")}.</p>
          {mayEdit && <Button variant="secondary" onClick={() => setForm("edit")}>Fill it in</Button>}
        </div>
      )}
      {current ? (
        <Card className="p-5"><p className="mb-3 text-xs font-semibold uppercase text-stone-500">Now</p><WorkCard work={current} onChanged={refresh} /></Card>
      ) : c.status === "done" ? (
        <Card className="p-5"><p className="font-semibold text-green-700">This {song ? "song" : "cue"} has passed every stage.</p></Card>
      ) : null}
      {song && (c.sketch ?? []).length > 0 && (
        <Card><p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Piano sketch</p><NotesSheet sections={c.sketch} notes /></Card>
      )}
      {song && (
        <Card>
          <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Acts and palette</p>
          {(c.sections ?? []).length > 0 ? <PaletteGrid columns={sectionColumns(c.sections)} /> : <p className="px-4 py-3 text-sm text-stone-500">No acts yet. Add them under Change details.</p>}
          {(c.sections ?? []).some((x) => (x.lines ?? []).length > 0) && <div className="border-t border-stone-200"><NotesSheet sections={c.sections} /></div>}
        </Card>
      )}
      {keeping && <SaveTemplate cue={c} one={song ? "song" : "cue"} onClose={() => setKeeping(false)} />}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <div className="min-w-0 space-y-4 xl:col-span-2">
          {!song && hasTimes(c, project.data?.frame_rate) && ((c.layers ?? []).length > 0 || (c.steps ?? []).length > 0 || (c.spots ?? []).length > 0) && (
            <Card>
              <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Timeline</p>
              <CueTimeline cue={c} layers={toLayers(c.layers)} parts={toParts(c.steps)} spots={c.spots} rate={project.data?.frame_rate} />
            </Card>
          )}
          {(c.layers ?? []).length > 0 && (
            <Card>
              <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Palette</p>
              <PaletteGrid columns={[{ title: "", layers: toLayers(c.layers) }]} />
              {c.palette && <p className="whitespace-pre-line border-t border-stone-200 px-4 py-3 text-sm text-stone-700">{c.palette}</p>}
            </Card>
          )}
          <StemsCard cue={c} canEdit={mayEdit && c.status !== "omitted"} onChanged={refresh} />
          {(c.steps ?? []).length > 0 && (
            <Card>
              <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">How to build it</p>
              <StepList steps={c.steps ?? []} base={toLayers(c.layers)} />
            </Card>
          )}
          <Card>
            <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Every stage</p>
            <ul className="divide-y divide-stone-100">
              {work.map((w) => (
                <li key={w.id}>
                  <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-left text-sm hover:bg-stone-50" onClick={() => setOpenStage(openStage === w.id ? null : w.id)}>
                    <span className={clsx(w.id === current?.id && "font-semibold")}>{w.stage.position > 0 && `${w.stage.position}. `}{w.stage.name} <span className="text-xs text-stone-500">{w.assignee_name ?? ""}</span></span>
                    <Badge tone={WORK_STATUS[w.status]?.tone ?? "stone"}>{WORK_STATUS[w.status]?.label ?? w.status}</Badge>
                  </button>
                  {openStage === w.id && w.id !== current?.id && <div className="px-4 pb-4"><WorkCard work={w} onChanged={refresh} compact /></div>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="min-w-0 space-y-4">
          {!song && <SpotsCard cue={c} canEdit={mayEdit} onChanged={refresh} />}
          <Card className="space-y-3 p-5 text-sm">
            <p className="text-xs font-semibold uppercase text-stone-500">{song ? "Song brief" : "Spotting notes"}</p>
            {[[song ? "Idea and feeling" : "Perspective and emotional arc", c.perspective], ["Progression", c.progression], ["IN action", c.in_action], ["Hit points", c.hit_points], ["Palette", (c.layers ?? []).length ? "" : c.palette], ["Mix note", c.mix_note], ["Notes", c.notes]].map(([k, v]) => v ? (
              <div key={k}><p className="text-xs text-stone-500">{k}</p><p className="whitespace-pre-line">{v}</p></div>
            ) : null)}
            {!c.perspective && !c.progression && !c.mix_note && !c.in_action && !c.hit_points && !c.palette && !c.notes && <p className="text-stone-500">None yet. Add them under Change details.</p>}
          </Card>
          {project.data && <RightsCard cue={c} project={project.data} one={song ? "song" : "cue"} canEdit={mayEdit} />}
          <Card className="space-y-2 p-5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase text-stone-500">Client revisions</p>
              <Button variant="ghost" className="px-2 py-1" onClick={() => setForm("revision")}>Log one</Button>
            </div>
            <p className={clsx("text-xs", extra > 0 ? "text-amber-700" : "text-stone-500")}>{maxRev} included per {song ? "song" : "cue"}{extra > 0 ? `: ${extra} beyond that so far` : ""}.</p>
            {[...(c.revisions ?? [])].reverse().map((r) => <RevisionCard key={r.id} revision={r} onChanged={refresh} />)}
          </Card>
        </div>
      </div>
    </div>
  );
}
