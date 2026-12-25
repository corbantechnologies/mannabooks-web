"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, ErrorState, FormError, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ProjectSettings } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

const RULES = [
  ["stages_in_order", "Stages go in order", "A stage can't be sent for sign-off until the ones before it are signed off."],
  ["bill_after_sign_off", "Invoice a stage only once it is signed off", "What new stages start with. A deposit can still be set to be invoiced up front."],
  ["client_signs", "The client signs each stage too", "What new stages start with. Signing off then asks who signed for the client, and when."],
  ["own_sign_off", "People may sign off their own work", "Off: someone else must sign off what you sent. If nobody else in the business can, you still may."],
] as const;

export default function ProjectSettingsPage() {
  const { slug } = useWorkspace();
  const q = useQuery({ queryKey: ["project-settings", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/projects/settings/", { params: { path: { workspace: slug } } })) });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <ErrorState error={q.error} />;
  return <SettingsForm initial={q.data} />;
}

function SettingsForm({ initial }: { initial: ProjectSettings }) {
  const { slug, can } = useWorkspace();
  const [f, setF] = useState(initial);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/projects/settings/", { params: { path: { workspace: slug } }, body: f })),
    onSuccess: () => toast.success("Saved"),
  });
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/projects`} className="text-sm text-stone-500 hover:underline">&larr; Projects</Link>
      <PageHeader title="Project settings" guide="projects" description="How contract stages are signed off and invoiced." />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card className="p-5">
          <fieldset disabled={!can("projects.manage")} className="grid min-w-0 gap-4 lg:grid-cols-2">
            {RULES.map(([k, label, hint]) => (
              <label key={k} className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f[k] ?? false} onChange={(e) => setF({ ...f, [k]: e.target.checked })} />
                <span><span className="font-medium">{label}</span><span className="block text-xs text-stone-500">{hint}</span></span></label>
            ))}
          </fieldset>
        </Card>
        <FormError error={save.error} />
        {can("projects.manage") && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save settings</Button></div>}
      </form>
    </div>
  );
}
