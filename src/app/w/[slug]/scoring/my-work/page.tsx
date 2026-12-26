"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";

import { WorkCard } from "@/components/scoring";
import { Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

export default function MyScoringWorkPage() {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["scoring-my-work", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/my-work/", { params: { path: { workspace: slug } } })),
  });
  const rows = q.data ?? [];
  const toAccept = rows.filter((w) => w.status === "handed_off");
  const mine = rows.filter((w) => w.status !== "handed_off");
  const refresh = () => void qc.invalidateQueries({ queryKey: ["scoring-my-work", slug] });
  const card = (w: (typeof rows)[number]) => (
    <Card key={w.id} className="p-4">
      <Link href={`/w/${slug}/scoring/${w.project}${w.cue ? `/cues/${w.cue}` : ""}`} className="mb-2 block text-xs font-semibold text-stone-500 hover:underline">
        {w.project_code} {w.project_title}{w.cue_code ? ` · ${w.cue_code}${w.cue_title ? ` ${w.cue_title}` : ""}` : " · the whole film"}
      </Link>
      <WorkCard work={w} onChanged={refresh} compact />
    </Card>
  );
  return (
    <div className="w-full space-y-4">
      <PageHeader title="My scoring work" guide="scoring" description="Stages with you, and handoffs waiting for you to accept or to verify a file in." />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : rows.length === 0 ? (
        <EmptyState title="Nothing waiting for you">When a stage is given to you or a handoff needs you to accept it or verify a file, it shows here and in the bell.</EmptyState>
      ) : (
        <>
          {toAccept.length > 0 && <section className="space-y-2"><h2 className="font-semibold">Waiting for you to accept or verify ({toAccept.length})</h2><div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">{toAccept.map(card)}</div></section>}
          {mine.length > 0 && <section className="space-y-2"><h2 className="font-semibold">With you ({mine.length})</h2><div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">{mine.map(card)}</div></section>}
        </>
      )}
    </div>
  );
}
