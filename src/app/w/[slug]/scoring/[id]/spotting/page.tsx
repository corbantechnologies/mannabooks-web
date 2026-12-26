"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { APPROACH, pieces, Point, ProjectTabs, seconds, useScoreProject } from "@/components/scoring";
import { NotesSheet } from "@/components/scoring-notes";
import { PaletteGrid, sectionColumns, toLayers, toParts } from "@/components/scoring-palette";
import { CueTimeline, hasTimes } from "@/components/scoring-timeline";
import { ApproachTags, SpotLine, StepList } from "@/components/scoring-session";
import { Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** The spotting session on one page: every cue with its approach, key, tempo and spots, or as full scene briefs. */
export default function SpottingPage() {
  const { id } = useParams<{ id: string }>();
  const { slug } = useWorkspace();
  const [chosen, setView] = useState<"log" | "briefs">("log");
  const p = useScoreProject(id);
  const q = useQuery({ queryKey: ["scoring-cues", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/cues/", { params: { path: { workspace: slug, id } } })) });
  if (p.isLoading || q.isLoading) return <Spinner />;
  if (!p.data || !q.data) return <ErrorState error={p.error ?? q.error} />;
  const d = p.data;
  const w = pieces(d.kind);
  const view = w.song ? "briefs" : chosen;
  const cues = q.data.filter((c) => c.status !== "omitted");
  const href = (cue: string) => `/w/${slug}/scoring/${id}/cues/${cue}`;
  return (
    <div className="w-full space-y-4">
      <PageHeader title={w.song ? `${d.code} song sheets` : `${d.code} spotting log`} guide={w.song ? "scoring-songs-and-palettes" : "scoring-spotting-session"}
        description={w.song ? `${d.title} · ${seconds(d.minutes.spotted)} written${d.minutes.contracted ? ` of ${seconds(d.minutes.contracted)}` : ""}` : `${d.title} · ${d.frame_rate} fps · 2-pop ${d.two_pop} · first frame ${d.first_frame} · ${seconds(d.minutes.spotted)} spotted${d.minutes.contracted ? ` of ${seconds(d.minutes.contracted)}` : ""}`}
        actions={<div className="print:hidden"><ActionMenu label="Actions" actions={[{ label: `Add a ${w.one}`, href: `/w/${slug}/scoring/${id}?form=cue` }, { label: "Print or save as PDF", onClick: () => window.print() }]} /></div>} />
      <ProjectTabs id={id} />
      {!w.song && <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex gap-1">
          <Button variant={view === "log" ? "secondary" : "ghost"} onClick={() => setView("log")}>Log</Button>
          <Button variant={view === "briefs" ? "secondary" : "ghost"} onClick={() => setView("briefs")}>Scene briefs</Button>
        </div>
        <p className="text-xs text-stone-500">{Object.values(APPROACH).map((a) => `${a.short}: ${a.label.toLowerCase()}`).join(" · ")}</p>
      </div>}
      {cues.length === 0 ? <EmptyState title={`No ${w.many} yet`}>{w.song ? "Add each song and build it section by section. Its sheet shows here, ready to print." : "Add each cue as you watch the film. Its soft and hard spots go on the cue's page and show here."}</EmptyState> : view === "log" ? (
        <Card>
          <Table head={["Cue", "Title and scene", "IN – OUT", "Length", "Approach", "Key and tempo", "Soft spots", "Hard spots"]}>
            {cues.map((c) => (
              <tr key={c.id} className="align-top">
                <Td className="whitespace-nowrap align-top font-medium"><Link className="text-brand-700 hover:underline" href={href(c.id)}>{c.code}</Link></Td>
                <Td className="min-w-40 align-top">{c.title || "—"}{c.scene && <span className="block text-xs text-stone-500">{c.scene}</span>}</Td>
                <Td className="whitespace-nowrap align-top font-mono text-xs"><Point time={c.smpte_in} bar={c.bar_in} /><br /><Point time={c.smpte_out} bar={c.bar_out} /></Td>
                <Td className="text-right align-top tabular-nums">{c.duration}</Td>
                <Td className="align-top"><ApproachTags approach={c.approach} /></Td>
                <Td className="min-w-32 align-top text-sm">{[c.key_signature, c.tempo].filter(Boolean).join(" · ") || "—"}</Td>
                {["soft", "hard"].map((k) => (
                  <Td key={k} className="min-w-56 space-y-1.5 align-top">{(c.spots ?? []).filter((x) => x.kind === k).map((x) => <SpotLine key={x.id} spot={x} />)}</Td>
                ))}
              </tr>
            ))}
          </Table>
        </Card>
      ) : (
        <div className={w.song ? "space-y-4" : "grid grid-cols-1 gap-4 *:min-w-0 xl:grid-cols-2"}>
          {cues.map((c) => (
            <Card key={c.id} className="break-inside-avoid">
              <div className="space-y-2 border-b border-stone-200 px-4 py-3">
                <p className="font-semibold"><Link className="hover:underline" href={href(c.id)}>{c.code} {c.title}</Link> <ApproachTags approach={c.approach} /></p>
                <p className="font-mono text-xs text-stone-500">{w.song ? [c.bars, c.time_signature].filter(Boolean).join(" · ") : [c.smpte_in, c.smpte_out].filter(Boolean).join(" – ")}{!w.song && (c.bar_in || c.bar_out) ? `${c.smpte_in || c.smpte_out ? " · " : ""}bar ${c.bar_in || "?"} to ${c.bar_out || "?"}` : ""} · {c.duration}</p>
                {([[w.song ? "Idea and feeling" : "Perspective and emotional arc", c.perspective], ["Key, tempo and progression", [c.key_signature, c.tempo, c.progression].filter(Boolean).join(" · ")], ["Palette", c.palette], ["Mix note", c.mix_note], ["Notes", w.song ? c.notes : ""]] as const).map(([k, v]) => v ? (
                  <div key={k} className="text-sm"><p className="text-xs text-stone-500">{k}</p><p className="whitespace-pre-line">{v}</p></div>
                ) : null)}
              </div>
              {w.song ? <>{(c.sketch ?? []).length > 0 && <div className="border-b border-stone-200"><p className="px-4 pt-3 text-xs font-semibold uppercase text-stone-500">Piano sketch</p><NotesSheet sections={c.sketch} notes /></div>}<PaletteGrid columns={sectionColumns(c.sections)} /><NotesSheet sections={c.sections} /></> : hasTimes(c, d.frame_rate) && ((c.layers ?? []).length > 0 || (c.steps ?? []).some((x) => x.layers)) ? <div className="border-b border-stone-200"><CueTimeline cue={c} layers={toLayers(c.layers)} parts={toParts(c.steps)} spots={c.spots} rate={d.frame_rate} /></div> : (c.layers ?? []).length > 0 ? <div className="border-b border-stone-200"><PaletteGrid columns={[{ title: "", layers: toLayers(c.layers) }]} /></div> : null}
              {w.song ? null : (c.steps ?? []).length > 0 ? <StepList steps={c.steps ?? []} base={toLayers(c.layers)} /> : <p className="px-4 py-3 text-sm text-stone-400">No steps written yet. <Link className="underline print:hidden" href={`${href(c.id)}?form=edit`}>Write the brief</Link></p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
