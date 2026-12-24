"use client";

import { useQuery } from "@tanstack/react-query";
import { Tag } from "lucide-react";

import { Badge } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace, wsPath } from "@/lib/workspace";

export type TaskGroup = components["schemas"]["TaskGroup"];

/** The business's own task groups, switched-off ones last. */
export function useTaskGroups(): TaskGroup[] {
  const { slug } = useWorkspace();
  return useQuery({ queryKey: ["task-groups", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/groups/", wsPath(slug))) }).data ?? NONE;
}
const NONE: TaskGroup[] = [];

/** The groups a task is in, as small labels. */
export function GroupTags({ groups }: { groups: { id: string; name: string }[] }) {
  if (!groups.length) return null;
  return <span className="mt-1 flex flex-wrap gap-1">{groups.map((g) => <Badge key={g.id}><Tag className="mr-1 inline h-3 w-3" aria-hidden />{g.name}</Badge>)}</span>;
}

/** Tick the groups a task belongs to. Nothing shows until the business has a group. */
export function GroupPicks({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  const groups = useTaskGroups().filter((g) => g.is_active || value.includes(g.id));
  if (!groups.length) return null;
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium text-stone-700">Task groups (optional)</legend>
      <div className="flex max-h-40 flex-wrap gap-x-4 gap-y-1.5 overflow-y-auto">
        {groups.map((g) => (
          <label key={g.id} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={value.includes(g.id)} onChange={(e) => onChange(e.target.checked ? [...value, g.id] : value.filter((x) => x !== g.id))} />{g.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
