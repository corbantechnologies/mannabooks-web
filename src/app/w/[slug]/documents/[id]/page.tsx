"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { Attachments } from "@/components/attachments";
import { OnlineSigning } from "@/components/online-signing";
import { DocumentLinks } from "@/components/document-links";
import { ChooseLinks } from "@/components/word-template";
import { api, unwrap } from "@/lib/api/client";
import { useProjects } from "@/lib/api/control";
import { DOC_STATUS, type Doc, type FieldSpec } from "@/lib/api/documents";
import { useSuppliers } from "@/lib/api/purchasing";
import { useCustomers } from "@/lib/api/sales";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { openFile } from "@/lib/download";

type Values = Record<string, unknown>;

/** One document: fill in a draft, send it for signing, sign, and download it as a PDF or Word file. */
export default function DocumentPage() {
  const { slug } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({ queryKey: ["document", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/{id}/", path)) as unknown as Doc });
  // changes here belong to the version they were made on: once the document is saved again, the saved one shows
  const [edit, setEdit] = useState<{ at: string; values: Values | null; title: string | null }>({ at: "", values: null, title: null });
  const [note, setNote] = useState("");
  const [linking, setLinking] = useState(false);
  const d = q.data;
  const fresh = edit.at === (d?.updated_at ?? "");
  const values = fresh ? edit.values : null;
  const title = fresh ? edit.title : null;
  const setValues = (x: Values) => setEdit({ at: d?.updated_at ?? "", values: x, title });
  const setTitle = (x: string) => setEdit({ at: d?.updated_at ?? "", values, title: x });
  const v = values ?? d?.values ?? {};
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/documents/{id}/", { ...path, body: { values: v, title: title ?? d?.title } as never })),
    onSuccess: () => { toast.success("Saved"); void q.refetch(); },
  });
  const act = useMutation({
    mutationFn: async (body: { action: string; note?: string }) => {
      if (body.action === "finish" && (values || title !== null)) await api.PATCH("/api/v1/w/{workspace}/documents/{id}/", { ...path, body: { values: v, title: title ?? d?.title } as never });
      return unwrap(await api.POST("/api/v1/w/{workspace}/documents/{id}/action/", { ...path, body: body as never })) as unknown as Doc;
    },
    onSuccess: (r, b) => {
      toast.success({ finish: r.status === "final" ? `Final: ${r.number}` : "Sent for signing", sign: "Signed", send_back: "Sent back", new_version: "New version started", cancel: "Cancelled" }[b.action] ?? "Done");
      setNote("");
      if (b.action === "new_version") router.push(`/w/${slug}/documents/${r.id}`); else void q.refetch();
    },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/documents/{id}/", path)),
    onSuccess: () => router.push(`/w/${slug}/documents`), onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !d) return <ErrorState error={q.error} />;
  const draft = d.status === "draft";
  const file = (as: string) => void openFile(`/api/backend/api/v1/w/${slug}/documents/${d.id}/file/?as=${as}`);
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/documents`} className="text-sm text-stone-500 hover:underline">&larr; Documents</Link>
      <PageHeader title={d.title} guide="documents"
        description={<>{d.template_name} · {d.number || "not numbered yet"}{d.version > 1 ? ` · version ${d.version}` : ""} · by {d.created_by_name}{d.linked_to ? ` · for ${d.linked_to}` : ""} <Badge tone={DOC_STATUS[d.status][1]}>{d.status_label}</Badge></>}
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Download PDF", onClick: () => file("pdf") },
          { label: "Download Word", onClick: () => file("word") },
          { label: "Link to a person or project", onClick: () => setLinking(true), hidden: !draft },
          { label: "Send to be signed online", href: `/w/${slug}/documents/${d.id}/signing`, hidden: d.status !== "final" },
          { label: "New version (change a final document)", onClick: () => act.mutate({ action: "new_version" }), hidden: d.status !== "final" },
          { label: "Cancel the document", danger: true, hidden: d.status === "cancelled" || draft,
            onClick: () => void ask("Cancel this document? It is kept, marked cancelled.").then((ok) => ok && act.mutate({ action: "cancel" })) },
          { label: "Delete the draft", danger: true, hidden: !draft, onClick: () => void ask("Delete this draft?").then((ok) => ok && remove.mutate()) },
        ]} />} />
      {d.can_sign && (
        <Card className="space-y-3 border-amber-300 p-4">
          <p className="text-sm font-medium">This is waiting for your signature.</p>
          <Field label="Note (needed to send it back)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" loading={act.isPending && act.variables?.action === "send_back"} onClick={() => act.mutate({ action: "send_back", note })}>Send back</Button>
            <Button loading={act.isPending && act.variables?.action === "sign"} onClick={() => act.mutate({ action: "sign" })}>Sign</Button>
          </div>
          <FormError error={act.error} />
        </Card>
      )}
      {d.needs.length > 0 && <ChooseLinks d={d} unsaved={{ values: v, title: title ?? d.title }} onDone={() => void q.refetch()} />}
      <Card className="space-y-4 p-4">
        {draft && <Field label="Title"><Input maxLength={200} value={title ?? d.title} onChange={(e) => setTitle(e.target.value)} /></Field>}
        {d.fields_spec.map((f) => <FieldBox key={f.key} f={f} value={v[f.key]} readOnly={!draft} onChange={(x) => setValues({ ...v, [f.key]: x })} />)}
      </Card>
      {d.signatures.length > 0 && (
        <Card className="p-4">
          <h2 className="mb-2 text-sm font-semibold">Signatures</h2>
          <ul className="space-y-1 text-sm">
            {d.signatures.map((s, i) => <li key={i}>{s.name}, {s.title}: {s.signed_at ? <span className="text-emerald-700">signed {fmtDate(s.signed_at)}</span> : <span className="text-stone-500">waiting</span>}</li>)}
          </ul>
        </Card>
      )}
      {d.status === "final" && <OnlineSigning id={d.id} />}
      {d.status === "final" && (d.paper_signers.length > 0 || d.is_word) && <p className="text-sm text-stone-600">{d.paper_signers.length > 0 ? `Print it for ${d.paper_signers.join(", ")} to sign, then` : "Signed on paper?"} {d.paper_signers.length > 0 ? "add" : "Add"} the signed copy here.</p>}
      {d.status !== "cancelled" && !draft && <Attachments docType="document" id={d.id} side="signed" canAdd />}
      {linking && <DocumentLinks d={d} unsaved={{ values: v, title: title ?? d.title }} onDone={() => void q.refetch()} onClose={() => setLinking(false)} />}
      {draft && (
        <div className="flex flex-wrap justify-end gap-2">
          <FormError error={save.error ?? act.error} />
          <Button variant="secondary" loading={save.isPending} onClick={() => save.mutate()}>Save draft</Button>
          <Button loading={act.isPending && act.variables?.action === "finish"} onClick={() => act.mutate({ action: "finish" })}>Finish{d.fields_spec ? "" : ""}</Button>
        </div>
      )}
    </div>
  );
}

function FieldBox({ f, value, readOnly, onChange }: { f: FieldSpec; value: unknown; readOnly: boolean; onChange: (v: unknown) => void }) {
  const { slug } = useWorkspace();
  const customers = useCustomers(slug);
  const suppliers = useSuppliers(slug);
  const projects = useProjects(slug);
  const people = useQuery({
    queryKey: ["task-colleagues", slug], enabled: f.type === "person",
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/colleagues/", { params: { path: { workspace: slug } } })) as unknown as { id: string; full_name: string }[],
  });
  const s = typeof value === "string" ? value : value == null ? "" : String(value);
  const label = `${f.label}${f.required ? "" : " (optional)"}`;
  if (f.type === "heading") return <h2 className="border-b border-stone-200 pb-1 pt-2 text-sm font-semibold">{f.label}</h2>;
  if (f.type === "table") {
    const rows = (Array.isArray(value) ? value : []) as string[][];
    const cols = f.columns ?? [];
    const set = (r: number, c: number, x: string) => onChange(rows.map((row, i) => (i === r ? cols.map((_, j) => (j === c ? x : row[j] ?? "")) : row)));
    return (
      <div>
        <p className="mb-1 text-sm font-medium text-stone-700">{label}</p>
        <div className="overflow-x-auto">
          <table className="min-w-full text-sm">
            <thead><tr>{cols.map((c) => <th key={c} className="border border-stone-200 bg-stone-50 px-2 py-1 text-left text-xs">{c}</th>)}{!readOnly && <th />}</tr></thead>
            <tbody>
              {rows.map((row, r) => (
                <tr key={r}>
                  {cols.map((_, c) => <td key={c} className="border border-stone-200 p-0">{readOnly ? <span className="block px-2 py-1">{row[c]}</span> :
                    <textarea rows={1} className="block w-full resize-y border-0 px-2 py-1 text-sm focus:ring-0" value={row[c] ?? ""} onChange={(e) => set(r, c, e.target.value)} />}</td>)}
                  {!readOnly && <td className="px-1"><button type="button" className="text-xs text-red-600" onClick={() => onChange(rows.filter((_, i) => i !== r))}>Remove</button></td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!readOnly && <Button type="button" variant="secondary" className="mt-2" onClick={() => onChange([...rows, cols.map(() => "")])}>Add a row</Button>}
      </div>
    );
  }
  if (readOnly) return <div className="text-sm"><p className="font-medium text-stone-700">{f.label}</p><p className="whitespace-pre-wrap text-stone-900">{typeof value === "boolean" ? (value ? "Yes" : "No") : (f.type === "date" && s ? fmtDate(s) : s) || "-"}</p></div>;
  const pick = (list: { id: string; name?: string; full_name?: string }[]) => (
    <Select value={s} onChange={(e) => onChange(e.target.value)}><option value="">Choose</option>{list.map((x) => { const n = x.name ?? x.full_name ?? ""; return <option key={x.id} value={n}>{n}</option>; })}</Select>
  );
  const box = f.type === "long_text" ? <Textarea rows={5} value={s} onChange={(e) => onChange(e.target.value)} />
    : f.type === "yes_no" ? <Select value={value === true ? "yes" : value === false ? "no" : ""} onChange={(e) => onChange(e.target.value === "yes" ? true : e.target.value === "no" ? false : "")}><option value="">Choose</option><option value="yes">Yes</option><option value="no">No</option></Select>
    : f.type === "choice" ? <Select value={s} onChange={(e) => onChange(e.target.value)}><option value="">Choose</option>{(f.options ?? []).map((o) => <option key={o}>{o}</option>)}</Select>
    : f.type === "customer" ? pick(customers.data?.results ?? [])
    : f.type === "supplier" ? pick(suppliers.data?.results ?? [])
    : f.type === "project" ? pick((projects.data?.results ?? []) as { id: string; name: string }[])
    : f.type === "person" ? pick(people.data ?? [])
    : <Input type={f.type === "date" ? "date" : f.type === "time" ? "time" : "text"} inputMode={f.type === "number" || f.type === "money" ? "decimal" : undefined} value={s} onChange={(e) => onChange(e.target.value)} />;
  return <Field label={label} hint={f.help || undefined}>{box}</Field>;
}
