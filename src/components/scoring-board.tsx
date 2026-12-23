"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import Link from "next/link";

import { WORK_STATUS, seconds } from "@/components/scoring";
import { Badge, Card, ErrorState, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** The live board: it refreshes itself every half minute. */
export function useLiveBoard(project?: string) {
  const { slug } = useWorkspace();
  return useQuery({
    queryKey: ["scoring-board", slug, project ?? ""],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/board/", { params: { path: { workspace: slug }, query: { project: project || undefined } } })),
    refetchInterval: 30_000,
  });
}

/** Every cue in progress, in the column its stage belongs to. */
export function LiveBoard({ project }: { project?: string }) {
  const { slug } = useWorkspace();
  const q = useLiveBoard(project);
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <ErrorState error={q.error} />;
  return (
    <div className="flex gap-3 overflow-x-auto pb-2">
      {q.data.columns.map((c) => (
        <section key={c.name} className={clsx("min-w-52 flex-1 rounded-lg p-2", c.bottleneck ? "bg-amber-50 ring-1 ring-amber-300" : "bg-stone-100")}>
          <div className="px-1 pb-2">
            <p className="text-sm font-semibold text-stone-800">{c.name} <span className="font-normal text-stone-500">({c.cues.length})</span></p>
            <p className="text-xs text-stone-500">{c.stages.join(" · ")}</p>
            <p className="text-xs text-stone-500">{seconds(c.seconds)} of music{c.oldest_days > 0 ? ` · longest wait ${c.oldest_days} day${c.oldest_days === 1 ? "" : "s"}` : ""}</p>
            {c.bottleneck && <div className="mt-1"><Badge tone="amber">Most cues waiting</Badge></div>}
          </div>
          <div className="space-y-2">
            {c.cues.map((x) => (
              <Link key={x.id} href={`/w/${slug}/scoring/${x.project}/cues/${x.id}`} className="block rounded-md border border-stone-200 bg-white p-2 text-sm hover:border-stone-400">
                <p className="font-medium">{!project && <span className="text-stone-500">{x.project_code} </span>}{x.code} <span className="font-normal text-stone-500">{x.title}</span></p>
                <p className="text-xs text-stone-600">{x.stage}. {x.stage_name}</p>
                <p className="text-xs text-stone-500">{x.assignee_name || "nobody yet"} · v{String(x.version).padStart(2, "0")} · {x.days === 0 ? "today" : `${x.days} day${x.days === 1 ? "" : "s"}`}</p>
                {x.status && x.status !== "open" && <div className="mt-1"><Badge tone={WORK_STATUS[x.status]?.tone ?? "stone"}>{WORK_STATUS[x.status]?.label ?? x.status}</Badge></div>}
              </Link>
            ))}
            {c.cues.length === 0 && <p className="px-1 py-3 text-xs text-stone-400">Nothing here</p>}
          </div>
        </section>
      ))}
    </div>
  );
}

/** Overview: how many cues are in each column now. */
export function ScoringBoardCard() {
  const { slug } = useWorkspace();
  const q = useLiveBoard();
  const d = q.data;
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-stone-700">Scoring</h2>
        <Link href={`/w/${slug}/scoring/board`} className="text-sm text-brand-700 hover:underline">Scoring board &rarr;</Link>
      </div>
      {!d ? null : d.projects === 0 ? <Card className="p-4 text-sm text-stone-600">No scoring projects in progress.</Card> : (
        <Card className="p-4">
          <p className="mb-3 text-sm text-stone-600">{d.done} of {d.cues} cues finished across {d.projects} project{d.projects === 1 ? "" : "s"}</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
            {d.columns.map((c) => (
              <Link key={c.name} href={`/w/${slug}/scoring/board`} className={clsx("rounded-md p-3 text-sm", c.bottleneck ? "bg-amber-50 text-amber-900" : "bg-stone-50 text-stone-700")}>
                <span className="block text-xl font-semibold tabular-nums">{c.cues.length}</span>{c.name}
              </Link>
            ))}
          </div>
        </Card>
      )}
    </section>
  );
}
