"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { useSigning } from "@/components/online-signing";
import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

type Signer = { name: string; email: string; role: string };

/** Send a final document to people outside the business, to read and sign online. */
export default function SendForSigningPage() {
  const { slug } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const q = useSigning(slug, id);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/documents/${id}`} className="text-sm text-stone-500 hover:underline">&larr; The document</Link>
      <PageHeader title="Send to be signed online" guide="documents" description="Each person gets a private link by email. They read the document and sign it, with no account." />
      {q.isLoading ? <Spinner /> : q.error || !q.data ? <ErrorState error={q.error} />
        : q.data.pack?.status === "open" ? <Card className="p-4 text-sm text-stone-600">It is already out for signing. Withdraw that first, on the document&apos;s page.</Card>
        : <SendForm id={id} start={q.data.suggested} />}
    </div>
  );
}

function SendForm({ id, start }: { id: string; start: Signer[] }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const [signers, setSigners] = useState<Signer[]>(start);
  const [message, setMessage] = useState("");
  const send = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/documents/{id}/signing/", { params: { path: { workspace: slug, id } }, body: { signers, message } })),
    onSuccess: () => { toast.success("Sent"); void qc.invalidateQueries({ queryKey: ["document-signing", slug, id] }); router.push(`/w/${slug}/documents/${id}`); },
  });
  const set = (i: number, k: keyof Signer, v: string) => setSigners((s) => s.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
      <Card className="space-y-4 p-4 sm:p-5">
        <h2 className="font-semibold">Who signs</h2>
        {signers.map((s, i) => (
          <div key={i} className="grid gap-3 border-b border-stone-100 pb-4 sm:grid-cols-3">
            <Field label="Name"><Input required maxLength={150} value={s.name} onChange={(e) => set(i, "name", e.target.value)} /></Field>
            <Field label="Email" hint="Their own address: their code goes there"><Input required type="email" value={s.email} onChange={(e) => set(i, "email", e.target.value)} /></Field>
            <Field label="Signing as (optional)">
              <Input maxLength={120} placeholder="e.g. Director" value={s.role} onChange={(e) => set(i, "role", e.target.value)} />
              {signers.length > 1 && <button type="button" className="mt-1 text-xs text-red-600" onClick={() => setSigners((x) => x.filter((_, j) => j !== i))}>Remove this person</button>}
            </Field>
          </div>
        ))}
        {signers.length < 10 && <Button type="button" variant="secondary" onClick={() => setSigners((s) => [...s, { name: "", email: "", role: "" }])}>Add a person</Button>}
        <Field label="Message (optional)"><Textarea rows={3} maxLength={2000} value={message} onChange={(e) => setMessage(e.target.value)} /></Field>
        <p className="text-sm text-stone-600">Online signatures suit most agreements between businesses. Some papers, such as those about land, wills and anything that must be witnessed, need more: ask your lawyer first.</p>
        <FormError error={send.error} />
      </Card>
      <div className="flex justify-end"><Button type="submit" loading={send.isPending}>Send</Button></div>
    </form>
  );
}
