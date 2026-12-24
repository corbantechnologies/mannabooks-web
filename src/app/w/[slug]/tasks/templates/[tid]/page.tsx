"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";

import { TaskTemplateForm } from "@/components/task-template-form";
import { ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

export default function TemplatePage() {
  const { slug } = useWorkspace();
  const { tid } = useParams<{ tid: string }>();
  const q = useQuery({ queryKey: ["task-template", slug, tid], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/templates/{id}/", { params: { path: { workspace: slug, id: tid } } })) });
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/tasks/templates`} className="text-sm text-stone-500 hover:underline">&larr; Task templates</Link>
      <PageHeader title={q.data ? `Change ${q.data.name}` : "Task template"} guide="tasks" description="Tasks already given from it don't change." />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : <TaskTemplateForm key={tid} template={q.data!} />}
    </div>
  );
}
