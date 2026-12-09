"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { BadgeCheck } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Input, Modal, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export type TaxDoc = "invoice" | "receipt" | "credit_note" | "other_income" | "bill" | "expense";
type Status = { certified: boolean; number: string; kind: string; kind_label: string; marked_by: string; marked_at: string | null; signed_by_etims: boolean };

const PERM: Record<TaxDoc, string> = { invoice: "invoices.create", receipt: "receipts.create", credit_note: "creditnotes.create", other_income: "banking.receive", bill: "bills.create", expense: "banking.spend" };

/** A list's Tax column: certified (with the eTIMS or ETR number on hover) or not yet. Nothing for drafts and void documents. */
export function TaxBadge({ number, status }: { number?: string | null; status?: string | null }) {
  if (status === "draft" || status === "void") return <span className="text-stone-300">-</span>;
  return number
    ? <span title={number} className="inline-flex items-center gap-1 whitespace-nowrap rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800"><BadgeCheck className="h-3.5 w-3.5" aria-hidden />Certified</span>
    : <span className="whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-800">Not certified</span>;
}

/**
 * Tax certified: a sale has its eTIMS or ETR receipt, or a purchase has the supplier's. Shows the number and who recorded it,
 * or a button to record it. Uncertified documents are what to follow up at tax time.
 */
export function TaxCertified({ docType, id, side }: { docType: TaxDoc; id: string; side: "sales" | "purchases" }) {
  const { slug, can } = useWorkspace();
  const [marking, setMarking] = useState(false);
  const [f, setF] = useState({ kind: "etims", number: "" });
  const q = useQuery({
    queryKey: ["tax-cert", slug, docType, id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tax-certified/", { params: { path: { workspace: slug }, query: { document_type: docType, object_id: id } as never } })) as unknown as Status,
  });
  const act = useMutation({
    mutationFn: async (body: { action: "mark" | "unmark"; kind?: string; number?: string; reason?: string }) =>
      unwrap(await api.POST("/api/v1/w/{workspace}/tax-certified/", { params: { path: { workspace: slug } }, body: { document_type: docType, object_id: id, ...body } as never })),
    onSuccess: (_r, v) => { toast.success(v.action === "mark" ? "Marked tax certified" : "Taken off"); setMarking(false); void q.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const s = q.data;
  if (!s) return null;
  const manage = can(PERM[docType]);
  return (
    <Card className={`flex flex-wrap items-center justify-between gap-3 p-3 ${s.certified ? "border-emerald-200 bg-emerald-50/50" : "border-amber-200 bg-amber-50/50"}`}>
      {s.certified ? (
        <p className="flex items-center gap-2 text-sm text-emerald-900">
          <BadgeCheck className="h-4 w-4" aria-hidden />
          <span><strong>Tax certified</strong>: {s.kind_label || "eTIMS"} {s.number}{s.marked_by ? ` · recorded by ${s.marked_by}` : ""}{s.marked_at ? `, ${fmtDate(s.marked_at)}` : ""}</span>
        </p>
      ) : (
        <p className="text-sm text-amber-900">
          <strong>Not tax certified yet.</strong> {side === "sales" ? "Generate its eTIMS invoice or ETR receipt and record the number, if it is income KRA expects one for." : "Ask the supplier for their eTIMS invoice or ETR receipt, then record the number to claim the VAT."}
        </p>
      )}
      {manage && !s.signed_by_etims && (s.certified ? (
        <Button variant="ghost" className="text-stone-500" loading={act.isPending}
          onClick={() => { const reason = window.prompt("Why isn't it certified after all?"); if (reason) act.mutate({ action: "unmark", reason }); }}>Take off</Button>
      ) : <Button variant="secondary" onClick={() => setMarking(true)}><BadgeCheck className="h-4 w-4" /> Mark tax certified</Button>)}
      {marking && (
        <Modal open title="Mark tax certified" onClose={() => setMarking(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: "mark", ...f }); }}>
            <Field label="What was generated"><Select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })}>
              <option value="etims">eTIMS invoice</option><option value="etr">ETR receipt</option></Select></Field>
            <Field label={f.kind === "etims" ? "eTIMS CU invoice number" : "ETR receipt number"} hint="As printed on it. Add a photo or the PDF under Files if you have it.">
              <Input required maxLength={80} value={f.number} onChange={(e) => setF({ ...f, number: e.target.value })} /></Field>
            <FormError error={act.error} />
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setMarking(false)}>Cancel</Button><Button type="submit" loading={act.isPending}>Save</Button></div>
          </form>
        </Modal>
      )}
    </Card>
  );
}
