"use client";

import { useState } from "react";

import { LiveBoard, useLiveBoard } from "@/components/scoring-board";
import { PageHeader, Select } from "@/components/ui";
import { useQuery } from "@tanstack/react-query";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

export default function ScoringBoardPage() {
  const { slug } = useWorkspace();
  const [project, setProject] = useState("");
  const board = useLiveBoard(project);
  const projects = useQuery({
    queryKey: ["scoring-projects", slug, "active", ""],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/", { params: { path: { workspace: slug }, query: { status: "active" } } })),
  });
  return (
    <div className="w-full space-y-4">
      <PageHeader title="Scoring board" guide="scoring-projects-and-cues" description="Where every cue is right now. It updates by itself; a column with the most cues waiting is marked." />
      <div className="flex flex-wrap items-center gap-3">
        <Select className="max-w-xs" aria-label="Project" value={project} onChange={(e) => setProject(e.target.value)}>
          <option value="">Every project in progress</option>
          {(projects.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.code} {p.title}</option>)}
        </Select>
        {board.data && <p className="text-sm text-stone-600">{board.data.done} of {board.data.cues} cues finished</p>}
      </div>
      <LiveBoard project={project} />
    </div>
  );
}
