"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { Button, Card, EmptyState, Field, FormError, Input, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { Doc, DocTemplate } from "@/lib/api/documents";
import { useWorkspace } from "@/lib/workspace";

/** Pick a template and a title: the draft opens to fill in. */
export default function NewDocumentPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const [picked, setPicked] = useState(params.get("template") ?? "");
  const [title, setTitle] = useState("");
  const templates = useQuery({
    queryKey: ["doc-templates", slug, "usable"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/templates/", { params: { path: { workspace: slug }, query: { usable: true } as never } })) as unknown as DocTemplate[],
  });
  const make = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/documents/", { params: { path: { workspace: slug } }, body: { template_id: picked, title, values: {} } as never })) as unknown as Doc,
    onSuccess: (d) => router.push(`/w/${slug}/documents/${d.id}`),
  });
  const list = templates.data ?? [];
  const groups = [...new Set(list.map((t) => t.category_label))];
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/documents`} className="text-sm text-stone-500 hover:underline">&larr; Documents</Link>
      <PageHeader title="New document" guide="documents" description="Choose the template, give the document a title, then fill it in." />
      {templates.isLoading ? <Spinner /> : list.length === 0 ? (
        <Card><EmptyState title="No templates you can use">Admins, finance, HR and heads of department make templates under Documents &gt; Templates.</EmptyState></Card>
      ) : (
        <div className="space-y-4">
          {groups.map((g) => (
            <section key={g}>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">{g}</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {list.filter((t) => t.category_label === g).map((t) => (
                  <button key={t.id} type="button" onClick={() => { setPicked(t.id); if (!title) setTitle(t.name); }}
                    className={`rounded-lg border p-4 text-left ${picked === t.id ? "border-brand-600 bg-brand-50" : "border-stone-200 bg-white hover:border-stone-300"}`}>
                    <p className="font-medium">{t.name}</p>
                    <p className="text-xs text-stone-500">{t.description || `${t.fields.length} fields`}{t.signatory_names.length ? ` · signed by ${t.signatory_names.length}` : ""}</p>
                  </button>
                ))}
              </div>
            </section>
          ))}
          <Card className="space-y-3 p-4">
            <Field label="Title" hint="e.g. Board meeting, 4 December 2026"><Input maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} /></Field>
            <FormError error={make.error} />
            <div className="flex justify-end"><Button disabled={!picked || !title.trim()} loading={make.isPending} onClick={() => make.mutate()}>Start the document</Button></div>
          </Card>
        </div>
      )}
    </div>
  );
}
