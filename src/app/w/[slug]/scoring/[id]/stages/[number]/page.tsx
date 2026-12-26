"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";

import { FilmStages, pieces, ProjectTabs, stamp, useScoreProject, WorkCard } from "@/components/scoring";
import { Badge, Card, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

const STATE = { done: ["Done", "green"], current: ["Now", "blue"], next: ["To come", "stone"] } as const;

/** One of a project's stages as it happened: who had it, what they ticked, the files, who accepted it, and when. */
export default function StageStoryPage() {
  const { id, number } = useParams<{ id: string; number: string }>();
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const project = useScoreProject(id);
  const q = useQuery({ queryKey: ["scoring-stage-story", slug, id, number], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/stages/{number}/", { params: { path: { workspace: slug, id, number: Number(number) } } })) });
  if (q.isLoading || project.isLoading) return <Spinner />;
  if (!q.data || !project.data) return <ErrorState error={q.error ?? project.error} />;
  const d = q.data, p = project.data, w = pieces(p.kind);
  const base = `/w/${slug}/scoring/${id}`;
  const refresh = () => { for (const k of ["scoring-stage-story", "scoring-project", "scoring-cues", "scoring-activity"]) void qc.invalidateQueries({ queryKey: [k, slug, id] }); };
  const [label, tone] = STATE[d.state as keyof typeof STATE] ?? STATE.next;
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${d.position}. ${d.name}`} guide="scoring-gates-and-handoffs"
        description={<><Link className="underline" href={base}>{p.code} {p.title}</Link>{d.owner_label && ` · ${d.owner_label}`} · <Badge tone={tone}>{label}</Badge></>} />
      <ProjectTabs id={id} />
      <FilmStages film={p.board.film} base={base} one={w.One} here={d.number} />
      {d.objective && d.work.length === 0 && <p className="max-w-3xl text-sm text-stone-700">{d.objective}</p>}
      <div className="grid gap-4 *:min-w-0 xl:grid-cols-3">
        <div className="space-y-4 xl:col-span-2">
          {d.work.map((x) => (
            <Card key={x.id} className="p-5">
              {x.cue && <p className="mb-3 text-sm font-semibold"><Link className="text-brand-700 hover:underline" href={`${base}/cues/${x.cue}`}>{x.cue_code} {x.cue_title}</Link></p>}
              <WorkCard work={x} onChanged={refresh} />
            </Card>
          ))}
          {d.work.length === 0 && <Card className="p-5 text-sm text-stone-600">{d.state === "next" ? `Nothing has happened here yet. It starts once the stages before it are done.` : d.state === "current" ? `No ${w.one} has reached it yet.` : "Nothing was recorded here."}</Card>}
        </div>
        <Card className="self-start">
          <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">What happened</p>
          <ul className="divide-y divide-stone-100">
            {d.activity.map((a) => <li key={a.id} className="px-4 py-2 text-sm"><p>{a.text}</p><p className="text-xs text-stone-500">{stamp(a.by, a.created_at)}</p></li>)}
            {d.activity.length === 0 && <li className="px-4 py-3 text-sm text-stone-500">Nothing yet.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
