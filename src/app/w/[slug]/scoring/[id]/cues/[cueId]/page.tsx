"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { TRANSITIONS, WORK_STATUS, WorkCard } from "@/components/scoring";
import { CueForm } from "@/components/scoring-cue-form";
import { AsPage, Badge, Button, Card, ErrorState, Field, Input, Modal, PageHeader, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate, todayIso } from "@/lib/format";
import { useFormFlag } from "@/lib/page-form";
import clsx from "clsx";
import { useWorkspace } from "@/lib/workspace";

export default function CuePage() {
  const { id, cueId } = useParams<{ id: string; cueId: string }>();
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const [editing, setEditing] = useFormFlag("edit");
  const [revising, setRevising] = useState(false);
  const [rev, setRev] = useState({ notes: "", requested_by: "", received_on: todayIso() });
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
  const addRevision = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/scoring/cues/{id}/revisions/", { ...path, body: rev as never })),
    onSuccess: (r) => { toast.success(`Now v${String(r.version).padStart(2, "0")}`); setRevising(false); setRev({ notes: "", requested_by: "", received_on: todayIso() }); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/cues/{id}/", path)),
    onSuccess: () => { toast.success("Cue deleted"); refresh(); router.replace(`/w/${slug}/scoring/${id}`); },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const c = q.data;
  if (editing) {
    return (
      <AsPage guide="scoring">
        <h1 className="mb-4 text-xl font-semibold">Change {c.code}</h1>
        <CueForm projectId={id} cue={c} onCancel={() => setEditing(false)} onDone={() => { refresh(); setEditing(false); }} />
      </AsPage>
    );
  }
  const work = c.work ?? [];
  const current = work.find((w) => w.stage.number === c.stage && w.status !== "accepted");
  const maxRev = project.data?.max_revisions ?? 2;
  const extra = c.revision - 1 - maxRev;
  const actions = [
    { label: "Change details", onClick: () => setEditing(true) },
    { label: "Log a client revision", onClick: () => setRevising(true) },
    ...(can("scoring.manage") ? [{ label: "Delete cue", danger: true, onClick: () => { if (window.confirm(`Delete ${c.code}? Only a cue with nothing handed off can be deleted; drop it otherwise.`)) remove.mutate(); } }] : []),
  ];
  const facts: [string, string][] = [
    ["IN", c.smpte_in || "—"], ["OUT", c.smpte_out || "—"], ["Length", c.duration], ["Tempo", c.tempo || "—"], ["Key", c.key_signature || "—"],
    ["Out-point", TRANSITIONS.find(([v]) => v === c.transition)?.[1] ?? "Not set"], ["Version", `v${String(c.revision).padStart(2, "0")}`], ["ISRC", c.isrc || "—"],
  ];
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${c.code}${c.title ? ` ${c.title}` : ""}`} guide="scoring"
        description={<><Link className="underline" href={`/w/${slug}/scoring/${id}`}>{project.data ? `${project.data.code} ${project.data.title}` : "Back to the project"}</Link>{c.scene ? ` · ${c.scene}` : ""}</>}
        actions={<ActionMenu label="Actions" actions={actions} />} />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {facts.map(([k, v]) => (
          <Card key={k} className="p-3"><p className="text-xs text-stone-500">{k}</p><p className="break-words font-mono text-sm">{v}</p></Card>
        ))}
      </div>
      <div className="grid gap-4 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {current ? (
            <Card className="p-5"><p className="mb-3 text-xs font-semibold uppercase text-stone-500">Now</p><WorkCard work={current} onChanged={refresh} /></Card>
          ) : c.status === "done" ? (
            <Card className="p-5"><p className="font-semibold text-green-700">This cue has passed every stage.</p></Card>
          ) : null}
          <Card>
            <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Every stage</p>
            <ul className="divide-y divide-stone-100">
              {work.map((w) => (
                <li key={w.id}>
                  <button type="button" className="flex w-full flex-wrap items-center justify-between gap-2 px-4 py-2 text-left text-sm hover:bg-stone-50" onClick={() => setOpenStage(openStage === w.id ? null : w.id)}>
                    <span className={clsx(w.id === current?.id && "font-semibold")}>{w.stage.number}. {w.stage.name} <span className="text-xs text-stone-500">{w.assignee_name ?? ""}</span></span>
                    <Badge tone={WORK_STATUS[w.status]?.tone ?? "stone"}>{WORK_STATUS[w.status]?.label ?? w.status}</Badge>
                  </button>
                  {openStage === w.id && w.id !== current?.id && <div className="px-4 pb-4"><WorkCard work={w} onChanged={refresh} compact /></div>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
        <div className="space-y-4">
          <Card className="space-y-3 p-5 text-sm">
            <p className="text-xs font-semibold uppercase text-stone-500">Spotting notes</p>
            {[["IN action", c.in_action], ["Hit points", c.hit_points], ["Palette", c.palette], ["Notes", c.notes]].map(([k, v]) => v ? (
              <div key={k}><p className="text-xs text-stone-500">{k}</p><p className="whitespace-pre-line">{v}</p></div>
            ) : null)}
            {!c.in_action && !c.hit_points && !c.palette && !c.notes && <p className="text-stone-500">None yet. Add them under Change details.</p>}
          </Card>
          <Card className="space-y-2 p-5 text-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold uppercase text-stone-500">Client revisions</p>
              <Button variant="ghost" className="px-2 py-1" onClick={() => setRevising(true)}>Log one</Button>
            </div>
            <p className={clsx("text-xs", extra > 0 ? "text-amber-700" : "text-stone-500")}>{maxRev} included per cue{extra > 0 ? `: ${extra} beyond that so far` : ""}.</p>
            {(c.revisions ?? []).map((r) => (
              <div key={r.id} className="rounded-md bg-stone-50 p-2">
                <p className="text-xs text-stone-500">v{String(r.version).padStart(2, "0")} · {fmtDate(r.received_on)}{r.requested_by ? ` · ${r.requested_by}` : ""}</p>
                <p className="whitespace-pre-line">{r.notes}</p>
              </div>
            ))}
          </Card>
        </div>
      </div>
      <Modal open={revising} title={`Client revision for ${c.code}`} onClose={() => setRevising(false)}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); addRevision.mutate(); }}>
          <Field label="What they asked to change"><Textarea required rows={4} value={rev.notes} onChange={(e) => setRev({ ...rev, notes: e.target.value })} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Asked by"><Input value={rev.requested_by} onChange={(e) => setRev({ ...rev, requested_by: e.target.value })} placeholder="Director, producer…" /></Field>
            <Field label="Received"><Input type="date" value={rev.received_on} onChange={(e) => setRev({ ...rev, received_on: e.target.value })} /></Field>
          </div>
          <p className="text-xs text-stone-500">The cue&apos;s version goes up by one.</p>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setRevising(false)}>Cancel</Button>
            <Button type="submit" loading={addRevision.isPending}>Log it</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
