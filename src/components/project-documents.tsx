"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Card, EmptyState, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { DOC_KINDS, type ProjectDoc } from "@/lib/api/project-docs";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** The documents in a project, one kind at a time, with Take out. */
export function ProjectDocuments({ projectId }: { projectId: string }) {
  const { slug, can } = useWorkspace();
  const kinds = DOC_KINDS.filter(([, , perm]) => can(perm));
  const [kind, setKind] = useState(kinds[0]?.[0] ?? "invoice");
  const q = useQuery({
    queryKey: ["project-documents", slug, projectId, kind, "in"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/projects/{id}/documents/", {
      params: { path: { workspace: slug, id: projectId }, query: { kind, in: "project" } as never },
    })) as unknown as ProjectDoc[],
  });
  const out = useMutation({
    mutationFn: async (docId: string) => unwrap(await api.POST("/api/v1/w/{workspace}/projects/{id}/documents/", {
      params: { path: { workspace: slug, id: projectId } }, body: { kind, remove: [docId] } as never,
    })),
    onSuccess: () => { toast.success("Taken out of the project"); void q.refetch(); }, onError: (e) => toast.error(e.message),
  });
  const rows = q.data ?? [];
  return (
    <Card className="mt-4">
      <div className="flex flex-wrap items-center gap-1 border-b border-stone-200 px-3 py-2">
        <h2 className="mr-3 text-sm font-semibold">Documents in this project</h2>
        {kinds.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setKind(k)}
            className={`rounded-full px-3 py-1 text-xs ${kind === k ? "bg-brand-700 text-white" : "text-stone-600 hover:bg-stone-100"}`}>{label}</button>
        ))}
      </div>
      {q.isLoading ? <div className="p-4"><Spinner /></div> : rows.length === 0 ? (
        <EmptyState title="None in this project">{can("projects.manage") ? "Use Add existing documents to bring in past ones." : undefined}</EmptyState>
      ) : (
        <Table head={["Number", "Date", "Customer or supplier", "Total", ""]}>
          {rows.map((d) => (
            <tr key={d.id}>
              <Td><Link href={`/w/${slug}/${d.link}`} className="font-mono text-xs font-medium hover:underline">{d.number}</Link></Td>
              <Td className="whitespace-nowrap">{fmtDate(d.date)}</Td>
              <Td>{d.party || "-"}</Td>
              <Td className="tabular-nums">{fmt(d.total)}</Td>
              <Td>{can("projects.manage") && <button type="button" className="text-xs text-stone-500 hover:text-red-600 hover:underline" disabled={out.isPending}
                onClick={() => out.mutate(d.id)}>Take out</button>}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}
