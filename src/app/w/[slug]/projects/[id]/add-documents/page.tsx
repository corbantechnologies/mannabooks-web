"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Badge, Button, Card, EmptyState, FormError, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { DOC_KINDS, type ProjectDoc } from "@/lib/api/project-docs";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Bring documents that already exist into a project: pick a kind, find them, tick, add. Only the label changes. */
export default function AddProjectDocumentsPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const kinds = DOC_KINDS.filter(([, , perm]) => can(perm));
  const [kind, setKind] = useState(kinds[0]?.[0] ?? "invoice");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const q = useQuery({
    queryKey: ["project-documents", slug, id, kind, "choose", search, from, to],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/projects/{id}/documents/", {
      params: { path: { workspace: slug, id }, query: { kind, search: search || undefined, from: from || undefined, to: to || undefined } as never },
    })) as unknown as ProjectDoc[],
  });
  const add = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/projects/{id}/documents/", {
      params: { path: { workspace: slug, id } }, body: { kind, add: picked } as never,
    })) as unknown as { added: number },
    onSuccess: (r) => { toast.success(`${r.added} added to the project`); setPicked([]); void q.refetch(); },
  });
  const rows = q.data ?? [];
  const allPicked = rows.length > 0 && rows.every((r) => picked.includes(r.id));
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/projects/${id}`} className="text-sm text-stone-500 hover:underline">&larr; Back to the project</Link>
      <PageHeader title="Add existing documents" guide="projects"
        description="Bring past invoices, quotations, bills, expenses and others into this project. Only the label changes: the project's income, costs and profit then include them. No amount moves, and you can take them out again." />
      <div className="mb-3 flex flex-wrap items-end gap-3">
        <div className="w-48"><Select aria-label="Kind" value={kind} onChange={(e) => { setKind(e.target.value); setPicked([]); }}>{kinds.map(([k, label]) => <option key={k} value={k}>{label}</option>)}</Select></div>
        <div className="w-full max-w-sm"><Input placeholder="Number, customer or supplier" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <label className="text-xs text-stone-500">From<Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="text-xs text-stone-500">To<Input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : rows.length === 0 ? <EmptyState title="Nothing to add">Every one that matches is in this project already, or none match.</EmptyState> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs text-stone-600">
                <tr>
                  <th className="px-3 py-2"><input type="checkbox" aria-label="Tick all" checked={allPicked} onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])} /></th>
                  <th className="px-3 py-2">Number</th><th className="px-3 py-2">Date</th><th className="px-3 py-2">Customer or supplier</th><th className="px-3 py-2">Total</th><th className="px-3 py-2">Now in</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((d) => (
                  <tr key={d.id} className="cursor-pointer hover:bg-stone-50" onClick={() => setPicked((p) => (p.includes(d.id) ? p.filter((x) => x !== d.id) : [...p, d.id]))}>
                    <td className="px-3 py-2"><input type="checkbox" aria-label={d.number} checked={picked.includes(d.id)} readOnly /></td>
                    <td className="px-3 py-2 font-mono text-xs">{d.number}</td>
                    <td className="whitespace-nowrap px-3 py-2">{fmtDate(d.date)}</td>
                    <td className="px-3 py-2">{d.party || "-"}</td>
                    <td className="px-3 py-2 tabular-nums">{fmt(d.total)}</td>
                    <td className="px-3 py-2">{d.project_name ? <Badge tone="amber">{d.project_name}</Badge> : <span className="text-stone-400">No project</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {rows.some((r) => picked.includes(r.id) && r.project_name) && <p className="mt-2 text-xs text-amber-700">Some you ticked are in another project: adding them here moves them.</p>}
      <FormError error={add.error} />
      <div className="mt-3 flex justify-end gap-2">
        <Button variant="secondary" onClick={() => router.push(`/w/${slug}/projects/${id}`)}>Done</Button>
        <Button loading={add.isPending} disabled={!picked.length} onClick={() => add.mutate()}>Add {picked.length || ""} to the project</Button>
      </div>
    </div>
  );
}
