"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

import { Badge, Card } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { DOC_STATUS, type Doc, type DocTemplate } from "@/lib/api/documents";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** On a customer's, supplier's, employee's or project's page: their documents (contracts, letters) and a quick way to start one. Only with the Documents add-on. */
export function DocumentsCard({ customerId, supplierId, employeeId, projectId, title = "Documents" }: { customerId?: string; supplierId?: string; employeeId?: string; projectId?: string; title?: string }) {
  const { slug, context } = useWorkspace();
  const router = useRouter();
  const on = ((context.addons_on ?? []) as string[]).includes("documents");
  const [kind, id, categories] = customerId ? ["customer", customerId, ["client", "other"]] : supplierId ? ["supplier", supplierId, ["hr", "client", "operations", "other"]]
    : projectId ? ["project", projectId, null] : ["employee", employeeId, ["hr", "other"]];
  const docs = useQuery({
    queryKey: ["documents", slug, "for", kind, id], enabled: on,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/", { params: { path: { workspace: slug }, query: { [kind as string]: id, page_size: 20 } as never } })),
  });
  const templates = useQuery({
    queryKey: ["doc-templates", slug, "usable"], enabled: on,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/templates/", { params: { path: { workspace: slug }, query: { usable: true } as never } })) as unknown as DocTemplate[],
  });
  const start = useMutation({
    mutationFn: async (t: DocTemplate) => unwrap(await api.POST("/api/v1/w/{workspace}/documents/", { params: { path: { workspace: slug } }, body: {
      template_id: t.id, title: t.name, values: {}, [`${kind}_id`]: id } as never })) as unknown as Doc,
    onSuccess: (d) => router.push(`/w/${slug}/documents/${d.id}`), onError: (e) => toast.error(e.message),
  });
  if (!on) return null;
  const rows = ((docs.data as unknown as { results?: Doc[] })?.results ?? []) as Doc[];
  const usable = (templates.data ?? []).filter((t) => !categories || categories.includes(t.category));
  return (
    <Card className="p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {usable.length > 0 && (
          <select aria-label="Start a document" className="rounded-md border border-stone-300 px-2 py-1 text-sm" value="" disabled={start.isPending}
            onChange={(e) => { const t = usable.find((x) => x.id === e.target.value); if (t) start.mutate(t); }}>
            <option value="">Start a document…</option>{usable.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </select>
        )}
      </div>
      {rows.length === 0 ? <p className="text-sm text-stone-500">None yet.</p> : (
        <ul className="divide-y divide-stone-100 text-sm">
          {rows.map((d) => (
            <li key={d.id} className="flex flex-wrap items-center gap-2 py-2">
              <Link href={`/w/${slug}/documents/${d.id}`} className="font-medium text-brand-700 hover:underline">{d.title}</Link>
              <span className="text-xs text-stone-500">{d.number || "draft"} · {d.template_name}</span>
              <span className="ml-auto flex items-center gap-2"><Badge tone={DOC_STATUS[d.status][1]}>{d.status_label}</Badge><span className="text-xs text-stone-500">{fmtDate(d.updated_at)}</span></span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
