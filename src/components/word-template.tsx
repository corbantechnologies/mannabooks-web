"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRef } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { Doc, DocTemplate } from "@/lib/api/documents";
import { useCustomers } from "@/lib/api/sales";
import { useWorkspace } from "@/lib/workspace";

const DOCX = ".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** Send a Word file: a new template (no id), or a newer file for one. */
export function useWordUpload(slug: string, id: string | undefined, onDone: (t: DocTemplate) => void) {
  return useMutation({
    mutationFn: async (file: File) => {
      if (/\.docx?$/i.test(file.name) === false) throw new Error("Upload a Word file (.docx).");
      if (file.size > 10 * 1024 * 1024) throw new Error("Word files up to 10 MB. Make its pictures smaller and try again.");
      const form = new FormData();
      form.append("file", file);
      const res = await fetch(`/api/backend/api/v1/w/${slug}/documents/templates/${id ? `${id}/word` : "from-word"}/`, { method: "POST", body: form });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body?.message ?? "Could not read the Word file.");
      return body as DocTemplate;
    },
    onSuccess: onDone,
  });
}

/** A hidden file box and the function that opens it. */
export function useWordPicker(onPick: (f: File) => void) {
  const ref = useRef<HTMLInputElement>(null);
  const input = <input ref={ref} type="file" accept={DOCX} className="hidden" aria-label="Word file"
    onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onPick(f); }} />;
  return { input, open: () => ref.current?.click() };
}

const EXAMPLES: [string, string][] = [
  ["{{client name}}", "A blank to fill in. Use any words you like; the same words twice are filled in once."],
  ["{{items: description}}", "A column of a table. Put {{items: description}} and {{items: amount}} in one row of a Word table, and the row repeats for each entry."],
  ["{{signature 1}}", "Where the first signatory signs. Also {{signatory 1}}, {{signatory title 1}} and {{signed on 1}}. Leave them out and signatures go at the end."],
  ["{{business.name}}", "Filled in for you. Also {{today}}, {{document.number}}, {{business.address}}, {{business.kra_pin}}, {{customer.name}}, {{customer.kra_pin}}, {{employee.full_name}} and {{employee.job_title}}."],
];

export function BlanksHelp() {
  return (
    <dl className="space-y-2 text-xs text-stone-600">
      {EXAMPLES.map(([k, v]) => <div key={k} className="sm:flex sm:gap-3"><dt className="shrink-0 font-mono text-stone-900 sm:w-44">{k}</dt><dd className="min-w-0 break-words">{v}</dd></div>)}
    </dl>
  );
}

/** On the new template page: use a Word document the business already has. */
export function StartFromWord({ onDone }: { onDone: (t: DocTemplate) => void }) {
  const { slug } = useWorkspace();
  const up = useWordUpload(slug, undefined, onDone);
  const pick = useWordPicker((f) => up.mutate(f));
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <p className="text-sm font-medium">Use your own Word document</p>
          <p className="text-xs text-stone-500">Its logo, fonts and layout stay as they are. In Word, type each blank in double curly brackets, save it as a .docx, then upload it here.</p>
        </div>
        {pick.input}
        <Button type="button" loading={up.isPending} onClick={pick.open}>Upload a Word file</Button>
      </div>
      <FormError error={up.error} />
      <details className="text-sm"><summary className="cursor-pointer text-brand-700">How to mark the blanks</summary><div className="mt-2"><BlanksHelp /></div></details>
    </Card>
  );
}

/** What was found in a template's Word file. */
export function WordFileCard({ t, signers }: { t: DocTemplate; signers: number }) {
  const info = t.word_info;
  const places = info.signatures ?? 0;
  const blanks = info.fields?.length ?? 0;
  return (
    <Card className="space-y-2 p-4 text-sm">
      <p className="font-medium">The Word file</p>
      <p className="break-words text-stone-600">{t.word_name}: {blanks} {blanks === 1 ? "blank" : "blanks"}</p>
      {blanks === 0 && <p className="text-amber-800">No blanks were found, so every document will read the same. In Word, mark each one like {"{{client name}}"} and upload the file again.</p>}
      {(info.warnings ?? []).map((w) => <p key={w} className="text-amber-800">{w}</p>)}
      {(info.auto ?? []).length > 0 && <p className="text-xs text-stone-500">Filled in for you: {info.auto!.map((a) => a.label.toLowerCase()).join(", ")}.</p>}
      {places > signers && <p className="text-amber-800">The file has places for {places} {places === 1 ? "signature" : "signatures"}. Tick {places} {places === 1 ? "signatory" : "signatories"} below, or the extra places stay empty.</p>}
      {signers > places && <p className="text-xs text-stone-500">{places === 0 ? "Signatures" : "The other signatures"} go at the end of the document.</p>}
      <details><summary className="cursor-pointer text-brand-700">How to mark the blanks</summary><div className="mt-2"><BlanksHelp /></div></details>
    </Card>
  );
}

/** A draft whose Word file fills in a customer's or an employee's details: choose who. */
export function ChooseLinks({ d, unsaved, onDone }: { d: Doc; unsaved: { values: Record<string, unknown>; title: string }; onDone: () => void }) {
  const { slug } = useWorkspace();
  const customers = useCustomers(slug);
  const wantsEmployee = d.needs.includes("employee");
  const people = useQuery({
    queryKey: ["employees", slug, "for-documents"], enabled: wantsEmployee,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 200 } as never } })) as unknown as { results: { id: string; full_name: string }[] },
  });
  const link = useMutation({
    mutationFn: async (body: Record<string, string>) => unwrap(await api.PATCH("/api/v1/w/{workspace}/documents/{id}/", { params: { path: { workspace: slug, id: d.id } }, body: { ...unsaved, ...body } as never })),  // keeps what was typed but not saved yet
    onSuccess: () => { toast.success("Saved"); onDone(); },
  });
  return (
    <Card className="space-y-3 border-amber-300 p-4">
      <p className="text-sm font-medium">This template fills in details for you. Choose whose.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {d.needs.includes("customer") && <Field label="Customer"><Select value="" disabled={link.isPending} onChange={(e) => e.target.value && link.mutate({ customer_id: e.target.value })}>
          <option value="">Choose</option>{(customers.data?.results ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>}
        {wantsEmployee && (people.error ? <p className="text-sm text-stone-600">Ask someone in HR to start this from the employee&apos;s page.</p> :
          <Field label="Employee"><Select value="" disabled={link.isPending} onChange={(e) => e.target.value && link.mutate({ employee_id: e.target.value })}>
            <option value="">Choose</option>{(people.data?.results ?? []).map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}</Select></Field>)}
      </div>
      {d.needs.includes("customer") && <p className="text-xs text-stone-500">Not in the list? Start the document from <Link className="text-brand-700 hover:underline" href={`/w/${slug}/sales/customers`}>the customer&apos;s page</Link> instead.</p>}
      <FormError error={link.error} />
    </Card>
  );
}
