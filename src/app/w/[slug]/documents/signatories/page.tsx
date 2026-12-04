"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Badge, Button, Card, EmptyState, Field, FormError, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { Signatory } from "@/lib/api/documents";
import { useWorkspace } from "@/lib/workspace";

/** Who signs documents, each with their uploaded signature. People upload their own; Documents: manage adds signatories. */
export default function SignatoriesPage() {
  const { slug, can, context } = useWorkspace();
  const manage = can("documents.manage");
  const q = useQuery({
    queryKey: ["signatories", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/signatories/", { params: { path: { workspace: slug } } })) as unknown as Signatory[],
  });
  const people = useQuery({
    queryKey: ["task-colleagues", slug], enabled: manage,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/colleagues/", { params: { path: { workspace: slug } } })) as unknown as { id: string; full_name: string }[],
  });
  const [f, setF] = useState({ membership_id: "", title: "" });
  const add = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/documents/signatories/", { params: { path: { workspace: slug } }, body: f as never })),
    onSuccess: () => { toast.success("Signatory added"); setF({ membership_id: "", title: "" }); void q.refetch(); },
  });
  const upload = useMutation({
    mutationFn: async ({ id, file }: { id: string; file: File }) => {
      const form = new FormData();
      form.append("signature", file);
      const res = await fetch(`/api/backend/api/v1/w/${slug}/documents/signatories/${id}/`, { method: "PATCH", body: form });
      if (!res.ok) throw new Error((await res.json().catch(() => ({})))?.message ?? "Could not upload the signature.");
      return res.json();
    },
    onSuccess: () => { toast.success("Signature saved"); void q.refetch(); }, onError: (e) => toast.error(e.message),
  });
  const myId = context.membership_id;
  const rows = q.data ?? [];
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/documents`} className="text-sm text-stone-500 hover:underline">&larr; Documents</Link>
      <PageHeader title="Signatories" guide="documents" description="The people who sign documents. When one signs, their name, title, the time and their signature go on the document. Upload a clear signature on white (PNG or JPG)." />
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : rows.length === 0 ? <EmptyState title="No signatories yet" /> : (
          <Table head={["Name", "Title", "Signature", ""]}>
            {rows.map((s) => (
              <tr key={s.id}>
                <Td className="font-medium">{s.full_name}{!s.is_active && <> <Badge>Off</Badge></>}</Td>
                <Td>{s.title}</Td>
                <Td>{s.has_signature ? <Badge tone="green">Uploaded</Badge> : <Badge tone="amber">Missing</Badge>}</Td>
                <Td>{(manage || s.membership_id === myId) && (
                  <label className="cursor-pointer text-sm text-brand-700 hover:underline">{s.has_signature ? "Replace" : "Upload"}
                    <input type="file" accept="image/png,image/jpeg" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) upload.mutate({ id: s.id, file }); }} /></label>
                )}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {manage && (
        <Card className="space-y-3 p-4">
          <p className="text-sm font-medium">Add a signatory</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Person"><Select value={f.membership_id} onChange={(e) => setF({ ...f, membership_id: e.target.value })}><option value="">Choose</option>
              <option value={myId}>Me</option>{(people.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}</Select></Field>
            <Field label="Title, as printed" hint="e.g. Managing Director"><Input maxLength={120} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} /></Field>
          </div>
          <FormError error={add.error} />
          <div className="flex justify-end"><Button disabled={!f.membership_id || !f.title.trim()} loading={add.isPending} onClick={() => add.mutate()}>Add</Button></div>
        </Card>
      )}
    </div>
  );
}
