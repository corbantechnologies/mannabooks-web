"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { ProjectTabs, parseSeconds, seconds, useScoreProject } from "@/components/scoring";
import { AsPage, Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Spinner, Table, Td, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringCue, ScoringSoundtrack, ScoringTrack } from "@/lib/api/types";
import { fmtDate, todayIso } from "@/lib/format";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

/** The album made from the film's cues: its tracks, how each is edited, and where it's registered. */
export default function SoundtrackPage() {
  const { id } = useParams<{ id: string }>();
  const { slug, can, context } = useWorkspace();
  const qc = useQueryClient();
  const [form, setForm] = useFormParam();
  const p = useScoreProject(id);
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({ queryKey: ["scoring-soundtrack", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/soundtrack/", path)) });
  const cues = useQuery({ queryKey: ["scoring-cues", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/cues/", path)) });
  const refresh = () => void qc.invalidateQueries({ queryKey: ["scoring-soundtrack", slug, id] });
  const remove = useMutation({
    mutationFn: async (track: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/tracks/{id}/", { params: { path: { workspace: slug, id: track } } })),
    onSuccess: () => { toast.success("Track removed"); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  if (p.isLoading || q.isLoading) return <Spinner />;
  if (!p.data || !q.data) return <ErrorState error={p.error ?? q.error} />;
  const a = q.data;
  const edit = can("scoring.manage") || p.data.lead_id === context.membership_id;
  const done = () => { refresh(); setForm(null); };
  const track = a.tracks.find((t) => t.id === form);
  if (edit && form === "album") {
    return <AsPage guide="scoring-instalments-and-soundtrack"><h1 className="mb-4 text-xl font-semibold">{a.exists ? "Change the soundtrack" : "Start the soundtrack"}</h1><AlbumForm projectId={id} album={a} onCancel={() => setForm(null)} onDone={done} /></AsPage>;
  }
  if (edit && (form === "track" || track)) {
    return <AsPage guide="scoring-instalments-and-soundtrack"><h1 className="mb-4 text-xl font-semibold">{track ? `Track ${track.number}` : "New track"}</h1>
      <TrackForm key={track?.id ?? "new"} projectId={id} album={a} track={track} cues={(cues.data ?? []) as ScoringCue[]} onCancel={() => setForm(null)} onDone={done} /></AsPage>;
  }
  const late = a.pitch_by && a.pitch_by < todayIso();
  const pitched = a.tracks.filter((t) => t.pitch);
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${p.data.code} soundtrack`} guide="scoring-instalments-and-soundtrack" description="The album made from the film's cues: what each track is built from, its album edit, and its codes and registrations."
        actions={a.exists && <ActionMenu label="Actions" actions={[
          { label: "Add a track", onClick: () => setForm("track"), hidden: !edit }, { label: "Change album details", onClick: () => setForm("album"), hidden: !edit },
          { label: "Print or save as PDF", onClick: () => window.print() },
        ]} />} />
      <ProjectTabs id={id} />
      {!a.exists ? (
        <div className="space-y-3"><EmptyState title="No soundtrack yet">Start one with a track for each cue, then join, split and rename them for the album.</EmptyState>
          {edit && <div className="flex justify-center"><Button onClick={() => setForm("album")}>Start the soundtrack</Button></div>}</div>
      ) : (
        <>
          <Card className="grid gap-4 p-5 text-sm sm:grid-cols-2 xl:grid-cols-4">
            {([["Album", a.title], ["Artist", a.artist], ["Owner of the masters", a.owner], ["Distributor", a.distributor], ["Release", a.release_on ? fmtDate(a.release_on) : ""],
              ["Pitch to playlists by", a.pitch_by ? `${fmtDate(a.pitch_by)}${late && pitched.length ? " (passed)" : ""}` : ""], ["Tracks", String(a.tracks.length)], ["Running time", seconds(a.tracks.reduce((n, t) => n + (t.seconds ?? 0), 0))]] as const).map(([k, v]) => (
              <div key={k} className="min-w-0"><p className="text-xs text-stone-500">{k}</p><p className="break-words font-medium">{v || "—"}</p></div>
            ))}
            {a.master_notes && <div className="sm:col-span-2 xl:col-span-4"><p className="text-xs text-stone-500">Masters and artwork</p><p className="whitespace-pre-line">{a.master_notes}</p></div>}
          </Card>
          {a.tracks.length === 0 ? <EmptyState title="No tracks yet">Add the first one from Actions.</EmptyState> : (
            <Card>
              <Table head={["No.", "Track", "Made from", "Length", "Album edit", "ISRC", ...(a.registries ?? []), ""]}>
                {a.tracks.map((t) => (
                  <tr key={t.id}>
                    <Td className="align-top tabular-nums">{t.number}</Td>
                    <Td className="min-w-40 align-top font-medium">{t.title}{t.pitch && <span className="ml-2"><Badge tone="blue">Pitch</Badge></span>}</Td>
                    <Td className="align-top">{t.cues.map((c) => c.code).join(" + ") || "—"}</Td>
                    <Td className="text-right align-top tabular-nums">{seconds(t.seconds)}</Td>
                    <Td className="min-w-64 whitespace-pre-line align-top text-sm">{t.instructions || "—"}</Td>
                    <Td className="whitespace-nowrap align-top font-mono text-xs">{t.isrc || "—"}</Td>
                    {(a.registries ?? []).map((x) => <Td key={x} className="align-top">{t.registered?.[x] ? <Badge tone="green">{t.registered[x]}</Badge> : "—"}</Td>)}
                    <Td className="align-top">{edit && <ActionMenu actions={[{ label: "Change", onClick: () => setForm(t.id) }, { label: "Remove", danger: true, onClick: () => void ask(`Remove track ${t.number}, ${t.title}? Its cues stay in the film.`).then((ok) => ok && remove.mutate(t.id)) }]} />}</Td>
                  </tr>
                ))}
              </Table>
            </Card>
          )}
        </>
      )}
    </div>
  );
}

function AlbumForm({ projectId, album, onDone, onCancel }: { projectId: string; album: ScoringSoundtrack; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ title: album.title, artist: album.artist ?? "", owner: album.owner ?? "", distributor: album.distributor ?? "", release_on: album.release_on ?? "", pitch_days: String(album.pitch_days ?? 21),
    registries: (album.registries ?? []).join(", "), master_notes: album.master_notes ?? "" });
  const [fromCues, setFromCues] = useState(true);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PUT("/api/v1/w/{workspace}/scoring/projects/{id}/soundtrack/", { params: { path: { workspace: slug, id: projectId } },
      body: { ...f, release_on: f.release_on || null, pitch_days: Number(f.pitch_days) || 0, registries: f.registries.split(",").map((x) => x.trim()).filter(Boolean), from_cues: !album.exists && fromCues } as never })),
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Album title"><Input required value={f.title} onChange={set("title")} /></Field>
          <Field label="Artist"><Input value={f.artist} onChange={set("artist")} /></Field>
          <Field label="Owner of the masters"><Input value={f.owner} onChange={set("owner")} /></Field>
          <Field label="Distributor"><Input value={f.distributor} onChange={set("distributor")} /></Field>
          <Field label="Release date"><Input type="date" value={f.release_on} onChange={set("release_on")} /></Field>
          <Field label="Pitch this many days before"><Input type="number" min={0} value={f.pitch_days} onChange={set("pitch_days")} /></Field>
          <Field label="Where tracks are registered" hint="Separate with commas"><Input value={f.registries} onChange={set("registries")} /></Field>
        </div>
        <Field label="Masters and artwork" hint="Loudness, formats, cover size"><Textarea rows={3} value={f.master_notes} onChange={set("master_notes")} /></Field>
        {!album.exists && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={fromCues} onChange={(e) => setFromCues(e.target.checked)} /> Start with a track for each cue</label>}
      </Card>
      <FormError error={save.error} />
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
    </form>
  );
}

function TrackForm({ projectId, album, track, cues, onDone, onCancel }: { projectId: string; album: ScoringSoundtrack; track?: ScoringTrack; cues: ScoringCue[]; onDone: () => void; onCancel: () => void }) {
  const { slug } = useWorkspace();
  const [f, setF] = useState({ number: String(track?.number ?? Math.max(0, ...album.tracks.map((t) => t.number ?? 0)) + 1), title: track?.title ?? "", length: track?.seconds ? seconds(track.seconds) : "", isrc: track?.isrc ?? "", instructions: track?.instructions ?? "" });
  const [from, setFrom] = useState<string[]>((track?.cues ?? []).map((c) => c.id));
  const [pitch, setPitch] = useState(track?.pitch ?? false);
  const [reg, setReg] = useState<Record<string, string>>({ ...(track?.registered ?? {}) });
  const length = f.length.trim() ? parseSeconds(f.length) : 0;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const save = useMutation({
    mutationFn: async () => {
      const body = { number: Number(f.number), title: f.title, seconds: length, isrc: f.isrc, instructions: f.instructions, cue_ids: from, pitch, registered: reg } as never;
      return track ? unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/tracks/{id}/", { params: { path: { workspace: slug, id: track.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/scoring/projects/{id}/soundtrack/", { params: { path: { workspace: slug, id: projectId } }, body }));
    },
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (length !== null) save.mutate(); }}>
      <Card className="space-y-3 p-5">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Number"><Input type="number" min={1} required value={f.number} onChange={set("number")} /></Field>
          <Field label="Title"><Input required value={f.title} onChange={set("title")} /></Field>
          <Field label="Album length" hint="Blank: its cues added up" error={length === null ? "Write it as 3:10" : undefined}><Input value={f.length} placeholder="3:10" onChange={set("length")} /></Field>
          <div className="min-w-0 space-y-1">
            <Field label="ISRC"><Input value={f.isrc} maxLength={20} className="uppercase" onChange={set("isrc")} /></Field>
            {!f.isrc && album.next_isrc && <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => setF({ ...f, isrc: album.next_isrc })}>Use the next one, {album.next_isrc}</button>}
          </div>
          {(album.registries ?? []).map((x) => <Field key={x} label={x} hint="The date or a reference"><Input value={reg[x] ?? ""} maxLength={60} onChange={(e) => setReg({ ...reg, [x]: e.target.value })} /></Field>)}
        </div>
        <div>
          <p className="mb-1.5 text-sm font-medium text-stone-700">Made from</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">{cues.filter((c) => c.status !== "omitted").map((c) => (
            <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={from.includes(c.id)} onChange={(e) => setFrom(e.target.checked ? [...from, c.id] : from.filter((x) => x !== c.id))} /> {c.code} {c.title}</label>
          ))}</div>
        </div>
        <Field label="Album edit" hint="How the cues are joined, extended or ended"><Textarea rows={4} value={f.instructions} onChange={set("instructions")} /></Field>
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={pitch} onChange={(e) => setPitch(e.target.checked)} /> Pitch this track to playlists</label>
      </Card>
      <FormError error={save.error} />
      <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
    </form>
  );
}
