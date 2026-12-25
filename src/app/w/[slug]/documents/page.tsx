"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import toast from "react-hot-toast";
import clsx from "clsx";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { Badge, Button, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { DOC_STATUS, type Doc, type DocTemplate } from "@/lib/api/documents";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Documents made from the business's own templates: minutes, ledgers, contracts, letters. */
export default function DocumentsPage() {
  const { slug, can, context } = useWorkspace();
  const router = useRouter();
  const [box, setBox] = useState<"all" | "to_sign">("all");
  const [status, setStatus] = useState("");
  const [template, setTemplate] = useState("");
  const [search, setSearch] = useState("");
  const templates = useQuery({
    queryKey: ["doc-templates", slug, "usable"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/templates/", { params: { path: { workspace: slug }, query: { usable: true } as never } })) as unknown as DocTemplate[],
  });
  const q = useQuery({
    queryKey: ["documents", slug, box, status, template, search],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/", { params: { path: { workspace: slug }, query: {
      ...(box === "to_sign" ? { to_sign: true } : {}), ...(status ? { status } : {}), ...(template ? { template } : {}), ...(search ? { search } : {}), page_size: 100 } as never } })),
  });
  const rows = ((q.data as unknown as { results?: Doc[] })?.results ?? (q.data as unknown as Doc[]) ?? []) as Doc[];
  const on = ((context.addons_on ?? []) as string[]).includes("documents");
  if (!on) return <SwitchOn />;
  return (
    <div className="w-full">
      <PageHeader title="Documents" guide="documents"
        description="Your own templates, filled in as numbered documents: minutes, reports, contracts, letters. Signatories sign with their uploaded signature, then download it as a PDF or a Word file."
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "New document", href: `/w/${slug}/documents/new` },
          { label: "Library: files and folders", href: `/w/${slug}/documents/library` },
          { label: "Templates", href: `/w/${slug}/documents/templates` },
          { label: "Signatories", href: `/w/${slug}/documents/signatories` },
        ]} />} />
      <div className="mb-4 flex gap-1 border-b border-stone-200">
        {([["all", "Documents"], ["to_sign", "To sign"]] as const).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setBox(k)} className={clsx("border-b-2 px-3 py-2 text-sm", box === k ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-stone-500 hover:text-stone-800")}>{l}</button>
        ))}
      </div>
      {box === "all" && (
        <div className="mb-3 flex flex-wrap gap-2">
          <Input className="max-w-xs" placeholder="Search title or number" value={search} onChange={(e) => setSearch(e.target.value)} />
          <Select aria-label="Template" className="w-56" value={template} onChange={(e) => setTemplate(e.target.value)}>
            <option value="">Every template</option>{(templates.data ?? []).map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
          <Select aria-label="Status" className="w-48" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Any status</option>{Object.entries(DOC_STATUS).map(([k, [l]]) => <option key={k} value={k}>{l}</option>)}
          </Select>
        </div>
      )}
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title={box === "to_sign" ? "Nothing to sign" : "No documents yet"}>{box === "to_sign" ? undefined : can("documents.manage") || (templates.data ?? []).length ? "Choose New document from Actions." : "Ask an admin or your head of department to make a template first."}</EmptyState>
        ) : (
          <Table head={["Document", "Template", "For", "Status", "Updated"]}>
            {rows.map((d) => (
              <tr key={d.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/documents/${d.id}`)}>
                <Td className="font-medium">{d.title}<span className="block text-xs font-normal text-stone-500">{d.number || "Not numbered yet"}{d.version > 1 ? ` · version ${d.version}` : ""}</span></Td>
                <Td>{d.template_name}</Td>
                <Td>{d.linked_to || "-"}</Td>
                <Td><Badge tone={DOC_STATUS[d.status][1]}>{d.status_label}</Badge></Td>
                <Td className="whitespace-nowrap">{fmtDate(d.updated_at)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}

/** The add-on is off: say what it is, and let an admin switch it on here. */
function SwitchOn() {
  const { slug, can, context } = useWorkspace();
  const on = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/", { params: { path: { workspace: slug } },
      body: { addons: [...((context.workspace.addons ?? []) as string[]), "documents"] } as never })),
    onSuccess: () => { toast.success("Documents switched on"); window.location.reload(); },
  });
  return (
    <div className="w-full">
      <PageHeader title="Documents" guide="documents" description="An extra module, free until 31 January 2027." />
      <Card className="space-y-3 p-6">
        <p className="text-sm text-stone-700">Your own document templates (minutes, ledgers, contracts, letters) filled in as numbered documents, signed by your signatories and downloaded as PDF or Word, plus a document library with folders for the company, departments, projects and employees.</p>
        {can("workspace.manage") ? (
          <Button loading={on.isPending} onClick={() => on.mutate()}>Switch on Documents</Button>
        ) : <p className="text-sm text-stone-500">Ask an admin to switch it on in Organisation &gt; Modules.</p>}
      </Card>
    </div>
  );
}
