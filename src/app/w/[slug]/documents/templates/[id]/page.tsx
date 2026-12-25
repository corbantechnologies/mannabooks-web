"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Button, Card, Field, FormError, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { StartFromWord, useWordPicker, useWordUpload, WordFileCard } from "@/components/word-template";
import { api, unwrap } from "@/lib/api/client";
import { CATEGORIES, FIELD_TYPES, STARTERS, type DocTemplate, type FieldSpec, type Signatory } from "@/lib/api/documents";
import { openFile } from "@/lib/download";
import { useWorkspace } from "@/lib/workspace";

type Draft = { name: string; category: string; description: string; prefix: string; body: string; fields: (Omit<FieldSpec, "key"> & { key?: string; opts?: string })[];
  department_ids: string[]; signatory_ids: string[]; paper_signers: string[]; is_active: boolean };
const EMPTY: Draft = { name: "", category: "other", description: "", prefix: "DOC", body: "", fields: [], department_ids: [], signatory_ids: [], paper_signers: [], is_active: true };

/** Build or change a template: its fields (tables too), fixed text with merge fields, who may use it and who signs it. */
export default function TemplateEditorPage() {
  const { slug } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const isNew = id === "new";
  const justRead = useSearchParams().get("uploaded") === "1";  // just made from a Word file: off until it is saved
  const t = useQuery({
    queryKey: ["doc-template", slug, id], enabled: !isNew,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/templates/{id}/", { params: { path: { workspace: slug, id } } })) as unknown as DocTemplate,
  });
  const signatories = useQuery({
    queryKey: ["signatories", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/signatories/", { params: { path: { workspace: slug } } })) as unknown as Signatory[],
  });
  const depts = useQuery({
    queryKey: ["departments", slug, "list"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", { params: { path: { workspace: slug }, query: { page_size: 200 } as never } })) as unknown as { results: { id: string; name: string }[] },
  });
  const [edited, setEdited] = useState<Draft | null>(null);  // the form as changed here; until then, the saved template (or blank)
  const fromSaved = (d?: DocTemplate): Draft => (d ? { name: d.name, category: d.category, description: d.description, prefix: d.prefix, body: d.body, is_active: d.is_active || justRead,
    department_ids: d.department_ids, signatory_ids: d.signatory_ids, paper_signers: d.paper_signers,
    fields: d.fields.map((x) => ({ ...x, opts: (x.type === "table" ? x.columns : x.options)?.join(", ") ?? "" })) } : EMPTY);
  const [paper, setPaper] = useState<string | null>(null);  // as typed, so a comma can be typed
  const f = edited ?? fromSaved(t.data);
  const setF = (next: Draft | ((p: Draft) => Draft)) => setEdited((cur) => (typeof next === "function" ? next(cur ?? fromSaved(t.data)) : next));
  const setField = (i: number, patch: Partial<Draft["fields"][number]>) => setF((p) => ({ ...p, fields: p.fields.map((x, j) => (j === i ? { ...x, ...patch } : x)) }));
  const move = (i: number, by: number) => setF((p) => { const a = [...p.fields]; const [x] = a.splice(i, 1); a.splice(Math.max(0, Math.min(a.length, i + by)), 0, x); return { ...p, fields: a }; });
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, fields: f.fields.map(({ opts, ...x }) => ({ ...x, ...(x.type === "table" ? { columns: (opts ?? "").split(",").map((s) => s.trim()).filter(Boolean) } : {}),
        ...(x.type === "choice" ? { options: (opts ?? "").split(",").map((s) => s.trim()).filter(Boolean) } : {}) })) };
      return (isNew ? unwrap(await api.POST("/api/v1/w/{workspace}/documents/templates/", { params: { path: { workspace: slug } }, body: body as never }))
        : unwrap(await api.PATCH("/api/v1/w/{workspace}/documents/templates/{id}/", { params: { path: { workspace: slug, id } }, body: body as never }))) as unknown as DocTemplate;
    },
    onSuccess: (r) => { toast.success("Template saved"); setEdited(null); if (justRead) void t.refetch(); if (isNew || justRead) router.replace(`/w/${slug}/documents/templates/${r.id}`); else void t.refetch(); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/documents/templates/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => router.push(`/w/${slug}/documents/templates`), onError: (e) => toast.error(e.message),
  });
  const word = Boolean(t.data?.is_word);
  const newer = useWordUpload(slug, id, () => { toast.success("Word file replaced. Check the fields."); setEdited(null); void t.refetch(); });
  const pick = useWordPicker((file) => { if (!edited) newer.mutate(file); else void ask("Your unsaved changes on this page will be lost. Upload the file?").then((ok) => ok && newer.mutate(file)); });
  const file = (as: string) => void openFile(`/api/backend/api/v1/w/${slug}/documents/templates/${id}/word/${as}`);
  if (!isNew && t.isLoading) return <Spinner />;
  const sigs = signatories.data ?? [];
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/documents/templates`} className="text-sm text-stone-500 hover:underline">&larr; Templates</Link>
      <PageHeader title={isNew ? "New template" : f.name || "Template"} guide="documents"
        actions={word ? <ActionMenu primary label="Actions" actions={[
          { label: "See a sample PDF", onClick: () => file("?as=sample") },
          { label: "Download the Word file", onClick: () => file("") },
          { label: "Upload a newer Word file", onClick: pick.open },
        ]} /> : undefined} />
      {word && pick.input}
      {justRead && <Card className="border-brand-200 bg-brand-50 p-4 text-sm">Your Word file is in. Check what kind each blank is and who signs, then <strong>Save template</strong> to start using it.</Card>}
      {newer.isPending && <p className="text-sm text-stone-500">Reading the Word file…</p>}
      <FormError error={newer.error} />
      {isNew && <StartFromWord onDone={(r) => router.replace(`/w/${slug}/documents/templates/${r.id}?uploaded=1`)} />}
      {isNew && (
        <Card className="p-4">
          <p className="mb-2 text-sm font-medium">Or build it here, starting from</p>
          <div className="flex flex-wrap gap-2">
            {STARTERS.map((s) => <Button key={s.name} type="button" variant="secondary" onClick={() => setF({ ...EMPTY, name: s.name, category: s.category, prefix: s.prefix, body: s.body, paper_signers: s.paper_signers ?? [],
              fields: s.fields.map((x) => ({ ...x, opts: (x.columns ?? x.options ?? []).join(", ") })) })}>{s.name}</Button>)}
          </div>
          <p className="mt-2 text-xs text-stone-500">Each is only a starting point: change every field to fit how your business writes it.</p>
        </Card>
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="space-y-3 p-4 lg:col-span-2">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Name"><Input maxLength={150} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
            <Field label="Kind"><Select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{CATEGORIES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
            <Field label="Number prefix" hint="MIN gives MIN-2026-0001"><Input maxLength={10} value={f.prefix} onChange={(e) => setF({ ...f, prefix: e.target.value.toUpperCase() })} /></Field>
          </div>
          <Field label="Description (optional)"><Input maxLength={255} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
          {!word && <Field label="Fixed text (optional)" hint="Printed above the fields. Use # for a heading, - for a bullet, **bold**, and merge fields: {{business.name}}, {{today}}, {{customer.name}}, {{employee.full_name}}, {{document.number}} or any field's name, e.g. {{start_date}}.">
            <Textarea rows={6} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} /></Field>}
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-700">Fields</p>
            {word && <p className="text-xs text-stone-500">These are the blanks in your Word file. To add or remove one, change the file and upload it again.</p>}
            {f.fields.map((x, i) => (
              <div key={i} className="grid items-end gap-2 rounded-md border border-stone-200 p-2 sm:grid-cols-12">
                <div className="sm:col-span-4"><Field label="Name"><Input maxLength={120} value={x.label} onChange={(e) => setField(i, { label: e.target.value })} /></Field></div>
                <div className="sm:col-span-3"><Field label="Kind"><Select value={x.type} disabled={word && x.type === "table"} onChange={(e) => setField(i, { type: e.target.value as FieldSpec["type"] })}>{FIELD_TYPES.filter(([k]) => !word || k === x.type || (x.type !== "table" && k !== "table" && k !== "heading")).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field></div>
                <div className="sm:col-span-3">{(x.type === "table" || x.type === "choice") && <Field label={x.type === "table" ? "Columns (commas)" : "Choices (commas)"}><Input value={x.opts ?? ""} disabled={word && x.type === "table"} onChange={(e) => setField(i, { opts: e.target.value })} /></Field>}</div>
                <div className="flex items-center gap-2 pb-2 sm:col-span-2">
                  {x.type !== "heading" && <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={x.required} onChange={(e) => setField(i, { required: e.target.checked })} /> Needed</label>}
                  <button type="button" aria-label="Up" className="text-xs text-stone-500" onClick={() => move(i, -1)}>↑</button>
                  <button type="button" aria-label="Down" className="text-xs text-stone-500" onClick={() => move(i, 1)}>↓</button>
                  {!word && <button type="button" className="text-xs text-red-600" onClick={() => setF((p) => ({ ...p, fields: p.fields.filter((_, j) => j !== i) }))}>Remove</button>}
                </div>
              </div>
            ))}
            {!word && <Button type="button" variant="secondary" onClick={() => setF((p) => ({ ...p, fields: [...p.fields, { label: "", type: "text", required: false, opts: "" }] }))}>Add a field</Button>}
          </div>
        </Card>
        <div className="space-y-4">
          {word && t.data && <WordFileCard t={t.data} signers={f.signatory_ids.length} />}
          <Card className="space-y-2 p-4">
            <p className="text-sm font-medium">Who signs it, in order</p>
            {sigs.length === 0 ? <p className="text-xs text-stone-500">No signatories yet. Add them under <Link className="text-brand-700 hover:underline" href={`/w/${slug}/documents/signatories`}>Signatories</Link>.</p> :
              sigs.filter((s) => s.is_active).map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={f.signatory_ids.includes(s.id)} onChange={(e) => setF({ ...f, signatory_ids: e.target.checked ? [...f.signatory_ids, s.id] : f.signatory_ids.filter((x) => x !== s.id) })} />
                  {s.full_name} <span className="text-xs text-stone-500">{s.title}</span>{f.signatory_ids.includes(s.id) && <span className="text-xs text-brand-700">#{f.signatory_ids.indexOf(s.id) + 1}</span>}
                </label>
              ))}
            <p className="text-xs text-stone-500">None ticked: a document is final as soon as it is finished.</p>
            {!word && <Field label="Others who sign on paper" hint="Separate with commas, e.g. The client, A witness. Each gets a line for their signature, name and date."><Input value={paper ?? f.paper_signers.join(", ")}
              onChange={(e) => { setPaper(e.target.value); setF({ ...f, paper_signers: e.target.value.split(",").map((x) => x.trim()).filter(Boolean) }); }} onBlur={() => setPaper(null)} /></Field>}
          </Card>
          <Card className="space-y-2 p-4">
            <p className="text-sm font-medium">Who may use it</p>
            <div className="max-h-56 space-y-1 overflow-y-auto">
              {(depts.data?.results ?? []).map((d) => (
                <label key={d.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.department_ids.includes(d.id)}
                  onChange={(e) => setF({ ...f, department_ids: e.target.checked ? [...f.department_ids, d.id] : f.department_ids.filter((x) => x !== d.id) })} /> {d.name}</label>
              ))}
            </div>
            <p className="text-xs text-stone-500">None ticked: everyone.</p>
          </Card>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.is_active} onChange={(e) => setF({ ...f, is_active: e.target.checked })} /> In use</label>
        </div>
      </div>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-end gap-2">
        {!isNew && <Button variant="ghost" className="text-red-600" onClick={() => void ask("Delete this template?").then((ok) => ok && remove.mutate())}>Delete</Button>}
        <Button loading={save.isPending} disabled={!f.name.trim()} onClick={() => save.mutate()}>Save template</Button>
      </div>
    </div>
  );
}
