"use client";

import Link from "next/link";

import { TaskTemplateForm } from "@/components/task-template-form";
import { PageHeader } from "@/components/ui";
import { useWorkspace } from "@/lib/workspace";

export default function NewTemplatePage() {
  const { slug } = useWorkspace();
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/tasks/templates`} className="text-sm text-stone-500 hover:underline">&larr; Task templates</Link>
      <PageHeader title="New task template" guide="tasks" description="Write the list once. When you start it, every task goes out with its person and dates." />
      <TaskTemplateForm />
    </div>
  );
}
