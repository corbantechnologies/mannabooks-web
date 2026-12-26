"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { PROJECT_STATUS } from "@/components/scoring";
import { ProgressBar } from "@/components/scoring-progress";
import { ScoreProjectForm } from "@/components/scoring-project-form";
import { AsPage, Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useFormFlag } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

export default function ScoringPage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const [creating, setCreating] = useFormFlag("new");
  const [status, setStatus] = useState("active");
  const [search, setSearch] = useState("");
  const q = useQuery({
    queryKey: ["scoring-projects", slug, status, search],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/", { params: { path: { workspace: slug }, query: { status: status || undefined, search: search || undefined } } })),
  });
  if (creating) {
    return (
      <AsPage description="A film or a set of songs, its contract and its payment milestones. It starts at the first stage." guide="scoring">
        <h1 className="mb-4 text-xl font-semibold">New scoring project</h1>
        <ScoreProjectForm onCancel={() => setCreating(false)} onDone={(id) => router.push(`/w/${slug}/scoring/${id}`)} />
      </AsPage>
    );
  }
  const actions = [
    ...(can("scoring.manage") ? [{ label: "New project", onClick: () => setCreating(true) }] : []),
    { label: "Scoring board", href: `/w/${slug}/scoring/board` },
    { label: "My scoring work", href: `/w/${slug}/scoring/my-work` },
    ...(can("scoring.manage") ? [{ label: "Stages and gates", href: `/w/${slug}/scoring/stages` }] : []),
    { label: "Instrument library", href: `/w/${slug}/scoring/library` },
    { label: "Templates", href: `/w/${slug}/scoring/templates` },
    ...(can("scoring.manage") ? [{ label: "Applications from clients", href: `/w/${slug}/scoring/applications` }, { label: "Scoring settings", href: `/w/${slug}/scoring/settings` }] : []),
    { label: "Ask for a change", href: `/w/${slug}/help?new=idea` },
  ];
  return (
    <div className="w-full space-y-4">
      <PageHeader title="Scoring" guide="scoring"
        description="Film, series and advert scores, and songs, from contract to final payment: the film's stages, every cue through its own stages, and who is in charge of each."
        actions={<ActionMenu label="Actions" actions={actions} />} />
      <div className="flex flex-wrap gap-2">
        <Input className="max-w-sm" placeholder="Search code, title, client, director" value={search} onChange={(e) => setSearch(e.target.value)} />
        <Select className="max-w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Every status</option>
          {Object.entries(PROJECT_STATUS).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
      </div>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : (q.data ?? []).length === 0 ? (
        <EmptyState title="No scoring projects yet">{can("scoring.manage") ? "Start one from Actions: it begins at contracting, with a 30/50/20 payment plan you can change." : "Projects you lead or have a stage in show here."}</EmptyState>
      ) : (
        <Card>
          <Table head={["Code", "Title", "Client", "Stage", "Done", "Cues or songs", "Lead", "Contract", "Due", "Status"]}>
            {(q.data ?? []).map((p) => (
              <tr key={p.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/scoring/${p.id}`)}>
                <Td className="whitespace-nowrap font-medium"><Link href={`/w/${slug}/scoring/${p.id}`} onClick={(e) => e.stopPropagation()}>{p.code}</Link></Td>
                <Td>{p.title}{p.kind === "song" && <span className="ml-2"><Badge>Songs</Badge></span>}</Td>
                <Td>{p.customer_name ?? "—"}</Td>
                <Td><span className="text-xs text-stone-500">{p.stage}.</span> {p.stage_name}</Td>
                <Td className="min-w-32"><span className="text-xs tabular-nums text-stone-600">{p.percent}%</span><ProgressBar percent={p.percent} label={`${p.code} progress`} /></Td>
                <Td className="whitespace-nowrap tabular-nums">{p.cues_done} of {p.cues_count} done</Td>
                <Td>{p.lead_name ?? "—"}</Td>
                <Td className="whitespace-nowrap text-right tabular-nums">{p.currency} {fmt(p.contract_value)}</Td>
                <Td className="whitespace-nowrap">{fmtDate(p.due_on)}</Td>
                <Td><Badge tone={p.status === "active" ? "blue" : p.status === "done" ? "green" : p.status === "on_hold" ? "amber" : "stone"}>{PROJECT_STATUS[p.status ?? ""] ?? p.status}</Badge></Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
