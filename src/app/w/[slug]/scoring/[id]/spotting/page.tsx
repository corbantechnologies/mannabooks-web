"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { APPROACH, Point, ProjectTabs, seconds, useScoreProject } from "@/components/scoring";
import { ApproachTags, SpotLine, StepList } from "@/components/scoring-session";
import { Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** The spotting session on one page: every cue with its approach, key, tempo and spots, or as full scene briefs. */
export default function SpottingPage() {
  const { id } = useParams<{ id: string }>();
  const { slug } = useWorkspace();
  const [view, setView] = useState<"log" | "briefs">("log");
  const p = useScoreProject(id);
  const q = useQuery({ queryKey: ["scoring-cues", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/cues/", { params: { path: { workspace: slug, id } } })) });
  if (p.isLoading || q.isLoading) return <Spinner />;
  if (!p.data || !q.data) return <ErrorState error={p.error ?? q.error} />;
  const d = p.data;
  const cues = q.data.filter((c) => c.status !== "omitted");
  const href = (cue: string) => `/w/${slug}/scoring/${id}/cues/${cue}`;
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${d.code} spotting log`} guide="scoring-spotting-session"
        description={`${d.title} · ${d.frame_rate} fps · 2-pop ${d.two_pop} · first frame ${d.first_frame} · ${seconds(d.minutes.spotted)} spotted${d.minutes.contracted ? ` of ${seconds(d.minutes.contracted)}` : ""}`}
        actions={<div className="print:hidden"><ActionMenu label="Actions" actions={[{ label: "Add a cue", href: `/w/${slug}/scoring/${id}?form=cue` }, { label: "Print or save as PDF", onClick: () => window.print() }]} /></div>} />
      <ProjectTabs id={id} />
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div className="flex gap-1">
          <Button variant={view === "log" ? "secondary" : "ghost"} onClick={() => setView("log")}>Log</Button>
          <Button variant={view === "briefs" ? "secondary" : "ghost"} onClick={() => setView("briefs")}>Scene briefs</Button>
        </div>
        <p className="text-xs text-stone-500">{Object.values(APPROACH).map((a) => `${a.short}: ${a.label.toLowerCase()}`).join(" · ")}</p>
      </div>
      {cues.length === 0 ? <EmptyState title="No cues yet">Add each cue as you watch the film. Its soft and hard spots go on the cue&apos;s page and show here.</EmptyState> : view === "log" ? (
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
        <div className="grid gap-4 xl:grid-cols-2">
          {cues.map((c) => (
            <Card key={c.id} className="break-inside-avoid">
              <div className="space-y-2 border-b border-stone-200 px-4 py-3">
                <p className="font-semibold"><Link className="hover:underline" href={href(c.id)}>{c.code} {c.title}</Link> <ApproachTags approach={c.approach} /></p>
                <p className="font-mono text-xs text-stone-500">{[c.smpte_in, c.smpte_out].filter(Boolean).join(" – ")}{c.bar_in || c.bar_out ? `${c.smpte_in || c.smpte_out ? " · " : ""}bar ${c.bar_in || "?"} to ${c.bar_out || "?"}` : ""} · {c.duration}</p>
                {([["Perspective and emotional arc", c.perspective], ["Key, tempo and progression", [c.key_signature, c.tempo, c.progression].filter(Boolean).join(" · ")], ["Palette", c.palette], ["Mix note", c.mix_note]] as const).map(([k, v]) => v ? (
                  <div key={k} className="text-sm"><p className="text-xs text-stone-500">{k}</p><p className="whitespace-pre-line">{v}</p></div>
                ) : null)}
              </div>
              {(c.steps ?? []).length > 0 ? <StepList steps={c.steps ?? []} /> : <p className="px-4 py-3 text-sm text-stone-400">No steps written yet. <Link className="underline print:hidden" href={`${href(c.id)}?form=edit`}>Write the brief</Link></p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
