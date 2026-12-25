"use client";

import { useQuery } from "@tanstack/react-query";

import { StageRows } from "@/components/project-stages";
import { Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** The contract stages a person does or signs off, for those who don't open projects themselves. */
export default function MyStagesPage() {
  const { slug } = useWorkspace();
  const q = useQuery({ queryKey: ["my-stages", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/project-stages/", { params: { path: { workspace: slug } } })) });
  return (
    <div className="w-full space-y-4">
      <PageHeader title="My stages" guide="projects" description="The parts of a contract you do or sign off. Send yours for sign-off when it is done." />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : !q.data?.length ? <Card><EmptyState title="Nothing waits on you" /></Card> : q.data.map((p) => (
        <Card key={p.project_id}><h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">{p.code} {p.name}</h2><StageRows rows={p.stages} /></Card>
      ))}
    </div>
  );
}
