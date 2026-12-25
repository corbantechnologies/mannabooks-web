"use client";

import Link from "next/link";

import { Badge, Card } from "@/components/ui";
import type { ScoringCue } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

type Right = { name: string; role?: string; share?: string | number };
const list = (rows: Right[]) => rows.map((r) => `${r.name}${r.role ? ` (${r.role})` : ""} ${Number(r.share ?? 0)}%`).join(", ");

/** Who wrote and publishes a cue, seen at every stage, so nobody first hears about it on the cue sheet. */
export function RightsCard({ cue, project, one, canEdit }: { cue: ScoringCue; project: { id: string; writers?: Right[]; publishers?: Right[] }; one: string; canEdit: boolean }) {
  const { slug, can } = useWorkspace();
  const own = Boolean(cue.writers?.length || cue.publishers?.length);
  const writers = cue.writers?.length ? cue.writers : project.writers ?? [];
  const publishers = cue.publishers?.length ? cue.publishers : project.publishers ?? [];
  const sheet = `/w/${slug}/scoring/${project.id}/cue-sheet`;
  return (
    <Card className="space-y-2 p-5 text-sm">
      <div className="flex items-center justify-between gap-2"><p className="text-xs font-semibold uppercase text-stone-500">Writers and publishers</p>{!writers.length && <Badge tone="amber">Not added yet</Badge>}</div>
      <div><p className="text-xs text-stone-500">Writers and co-writers</p><p className="break-words">{list(writers) || "—"}</p></div>
      <div><p className="text-xs text-stone-500">Publishers</p><p className="break-words">{list(publishers) || "—"}</p></div>
      {writers.length > 0 && <p className="text-xs text-stone-500">{own ? `This ${one}'s own.` : "The same as the rest of the project."}</p>}
      <div className="flex flex-wrap gap-x-4 gap-y-1">
        {can("scoring.manage") && <Link className="text-brand-700 underline" href={`${sheet}?form=rights`}>{project.writers?.length ? "Change" : "Add"} for every {one}</Link>}
        {canEdit && <Link className="text-brand-700 underline" href={`${sheet}?form=${cue.id}`}>Only for this {one}</Link>}
      </div>
    </Card>
  );
}
