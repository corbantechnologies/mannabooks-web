"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Badge, Button, Card, ErrorState, Field, Input, Modal, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export default function SupplierApplicationPage() {
  const { id } = useParams<{ id: string }>();
  const { slug, can } = useWorkspace();
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({ queryKey: ["supplier-application", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/applications/{id}/", path)) });
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  const decide = useMutation({
    mutationFn: async (approve: boolean) => unwrap(await api.POST("/api/v1/w/{workspace}/sourcing/applications/{id}/decide/", { ...path, body: { approve, note } })),
    onSuccess: (a) => { toast.success(a.status === "approved" ? "Approved: added as a supplier" : "Not approved; they've been told"); setDeclining(false); void q.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const a = q.data;
  const open = a.status === "new" && can("suppliers.manage");
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/purchasing/supplier-applications`} className="text-sm text-stone-500 hover:underline">&larr; Supplier applications</Link>
      <PageHeader title={a.company} guide="sourcing" description={<>Applied {fmtDate(a.created_at)} · <Badge tone={a.status === "approved" ? "green" : a.status === "rejected" ? "stone" : "amber"}>{a.status_label}</Badge></>}
        actions={<ActionMenu actions={[
          { label: "Approve: add as a supplier", onClick: () => decide.mutate(true), hidden: !open },
          { label: "Don't approve", onClick: () => setDeclining(true), hidden: !open },
          { label: "Open the supplier", href: `/w/${slug}/purchasing/suppliers/${a.supplier_id}`, hidden: !a.supplier_id },
        ]} />} />
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-1 p-4 text-sm">
          <h2 className="mb-1 font-semibold">Contact</h2>
          <p>{a.contact_name}</p><p>{a.email}</p>{a.phone && <p>{a.phone}</p>}{a.kra_pin && <p>KRA PIN {a.kra_pin}</p>}
        </Card>
        <Card className="p-4 text-sm">
          <h2 className="mb-1 font-semibold">What they offer</h2>
          {a.products.length > 0 && <ul className="list-disc pl-5">{(a.products as { id: string; name: string }[]).map((p) => <li key={p.id}>{p.name}</li>)}</ul>}
          {a.other_products && <p className="mt-2 whitespace-pre-line text-stone-600">{a.other_products}</p>}
        </Card>
        {a.message && <Card className="p-4 text-sm lg:col-span-2"><h2 className="mb-1 font-semibold">Their message</h2><p className="whitespace-pre-line">{a.message}</p></Card>}
        {a.note && <Card className="p-4 text-sm lg:col-span-2"><h2 className="mb-1 font-semibold">Decision note</h2><p>{a.note}</p><p className="text-xs text-stone-500">{a.decided_by_name}</p></Card>}
      </div>
      <Modal open={declining} title="Don't approve" onClose={() => setDeclining(false)}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); decide.mutate(false); }}>
          <Field label="Why (sent to them)"><Input required value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setDeclining(false)}>Cancel</Button><Button type="submit" variant="danger" loading={decide.isPending}>Send</Button></div>
        </form>
      </Modal>
    </div>
  );
}
