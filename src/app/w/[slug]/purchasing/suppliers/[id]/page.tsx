"use client";

import { useQuery } from "@tanstack/react-query";
import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Meta } from "@/components/document-view";
import { SupplierForm } from "@/components/supplier-form";
import { BothSides } from "@/components/both-sides";
import { DocumentsCard } from "@/components/documents-card";
import { Button, Card, EmptyState, ErrorState, Modal, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { PayTo } from "@/components/pay-to";
import { ActionMenu } from "@/components/action-menu";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate, fmtNonZero, downloadCsv } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export default function SupplierPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const [editing, setEditing] = useState(false);
  const st = useQuery({ queryKey: ["supplier-statement", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/suppliers/{id}/statement/", { params: { path: { workspace: slug, id } } })) });
  if (st.isLoading) return <Spinner />;
  if (st.error) return <ErrorState error={st.error} />;
  const { supplier: s, rows, closing_balance } = st.data!;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/purchasing/suppliers`} className="text-sm text-stone-500 hover:underline">&larr; Suppliers</Link>
      <PageHeader title={s.name} description={s.number} guide="suppliers"
        actions={
          <div className="flex flex-wrap gap-2">
            <ActionMenu actions={[
              { label: "Edit", onClick: () => setEditing(true), hidden: !can("suppliers.manage") },
              { label: "Download statement (CSV)", onClick: () => downloadCsv(`${s.name} statement.csv`, [
                ["Date", "Document", "Number", "Their ref.", "Billed", "Paid", "Balance"],
                ...rows.map((r) => [r.date, r.kind === "bill" ? "Bill" : r.kind === "set_off" ? "Set-off" : "Payment", r.number ?? "", r.reference ?? "",
                  Number(r.billed) ? Number(r.billed).toFixed(2) : "", Number(r.paid) ? Number(r.paid).toFixed(2) : "", Number(r.balance).toFixed(2)]),
                ["", "", "", "Balance owed", "", "", Number(closing_balance).toFixed(2)],
              ]) },
            ]} />
            <ActionMenu label="New" actions={[
              { label: "Bill", href: `/w/${slug}/purchasing/bills/new?supplier=${s.id}`, hidden: !can("bills.create") },
              { label: "Purchase order (LPO)", href: `/w/${slug}/purchasing/orders/new?supplier=${s.id}`, hidden: !can("purchaseorders.create") },
              { label: "Service order", href: `/w/${slug}/purchasing/service-orders/new?supplier=${s.id}`, hidden: !can("purchaseorders.create") },
              { label: "Expense paid", href: `/w/${slug}/banking/expenses/new?supplier=${s.id}`, hidden: !can("banking.spend") },
              { label: "Payment made", href: `/w/${slug}/purchasing/payments/new?supplier=${s.id}`, hidden: !can("supplierpayments.create") },
              { label: "Payments made, in bulk", href: `/w/${slug}/purchasing/payments/bulk?supplier=${s.id}`, hidden: !can("supplierpayments.create") },
            ]} />
            {can("paymentvouchers.create") && <Link href={`/w/${slug}/purchasing/vouchers/new?supplier=${s.id}`}><Button>Pay</Button></Link>}
          </div>
        } />
      <Card className="mb-6 grid gap-4 p-4 sm:grid-cols-4">
        <Meta label="You owe">{fmt(s.balance)}</Meta>
        <Meta label="Phone">{s.phone || "-"}</Meta>
        <Meta label="KRA PIN">{s.kra_pin || "-"}</Meta>
        <Meta label="Withholding tax">{s.withholding_tax_rate_name ?? "None"}</Meta>
      </Card>
      <BothSides side="supplier" id={s.id} />
      <div className="mb-6"><DocumentsCard supplierId={s.id} title="Documents: contracts and agreements" /></div>
      <h2 className="mb-2 text-sm font-semibold">Statement</h2>
      <Card>
        <Table head={["Date", "Document", "Their ref.", "Billed", "Paid", "Balance"]}>
          {rows.map((r) => (
            <tr key={`${r.kind}-${r.document_id}`}>
              <Td>{fmtDate(r.date)}</Td>
              <Td>{r.kind === "set_off" ? <>Set-off <span className="font-mono text-xs">{r.number}</span></> : <Link className="hover:underline" href={`/w/${slug}/purchasing/${r.kind === "bill" ? "bills" : "payments"}/${r.document_id}`}>{r.kind === "bill" ? "Bill" : "Payment"} <span className="font-mono text-xs">{r.number}</span></Link>}</Td>
              <Td className="text-stone-500">{r.reference}</Td>
              <Td className="text-right font-mono">{fmtNonZero(r.billed)}</Td>
              <Td className="text-right font-mono">{fmtNonZero(r.paid)}</Td>
              <Td className="text-right font-mono">{fmt(r.balance)}</Td>
            </tr>
          ))}
          {rows.length === 0 && <tr><Td colSpan={6}><EmptyState title="No bills or payments yet" /></Td></tr>}
          <tr className="bg-stone-50 font-semibold"><Td colSpan={5}>Balance owed</Td><Td className="text-right font-mono">{fmt(closing_balance)}</Td></tr>
        </Table>
      </Card>
      {/* the statement matters most here; the payment details fold away until needed (they're open on the voucher) */}
      {s.bank_details && (
        <details className="group mt-6">
          <summary className="flex cursor-pointer list-none items-center gap-1.5 text-sm font-semibold text-stone-900 [&::-webkit-details-marker]:hidden">
            <ChevronRight className="h-4 w-4 text-stone-500 transition-transform group-open:rotate-90" /> Pay to
            <span className="font-normal text-stone-500">· their bank and M-Pesa details</span>
          </summary>
          <div className="mt-2"><PayTo details={s.bank_details} /></div>
        </details>
      )}
      <Modal size="lg" open={editing} title={`Edit ${s.name}`} onClose={() => setEditing(false)}>
        <SupplierForm supplier={s} onSaved={() => { toast.success("Supplier saved"); setEditing(false); }} onCancel={() => setEditing(false)} />
      </Modal>
    </div>
  );
}
