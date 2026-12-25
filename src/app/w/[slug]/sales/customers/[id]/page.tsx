"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";

import { DocumentsCard } from "@/components/documents-card";
import { useState } from "react";
import toast from "react-hot-toast";

import { CustomerForm } from "@/components/customer-form";
import { ShareLinkModal } from "@/components/share-link";
import { Meta } from "@/components/document-view";
import { SendInvoicesToInbox } from "@/components/send-invoices-to-inbox";
import { offersText } from "@/components/offers-fields";
import { BothSides } from "@/components/both-sides";
import { Card, EmptyState, ErrorState, Field, Input, Modal, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { ActionMenu } from "@/components/action-menu";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate, fmtNonZero } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const KIND: Record<string, readonly [string, string]> = { invoice: ["Invoice", "invoices"], debit_note: ["Debit note", "invoices"], payment: ["Payment", "payments"], credit_note: ["Credit note", "credit-notes"] };

export default function CustomerPage() {
  const { slug, can, context } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const [from, setFrom] = useState("");
  const [editing, setEditing] = useState(false);
  const [sharing, setSharing] = useState(false);
  const loyalty = useQuery({
    queryKey: ["loyalty-members", slug, "customer", id],
    enabled: can("loyalty.view"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/loyalty/members/", { params: { path: { workspace: slug }, query: { customer: id } } })),
  });
  const member = loyalty.data?.results[0];
  const router = useRouter();
  const portfolio = useQuery({
    queryKey: ["portfolio-of", slug, id], retry: false, enabled: can("portfolios.view") || can("customers.view"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/portfolios/for-customer/{customer_id}/", { params: { path: { workspace: slug, customer_id: id } } })),
  });
  const startPortfolio = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/portfolios/", { params: { path: { workspace: slug } }, body: { customer_id: id } as never })),
    onSuccess: (p) => router.push(`/w/${slug}/portfolios/${p.id}`), onError: (e) => toast.error(e.message),
  });
  const statement = useQuery({
    queryKey: ["customer-statement", slug, id, from],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/customers/{id}/statement/", { params: { path: { workspace: slug, id }, query: { from: from || undefined } } })),
  });
  if (statement.isLoading) return <Spinner />;
  if (statement.error) return <ErrorState error={statement.error} />;
  const { customer: c, rows, opening_balance, closing_balance } = statement.data!;

  return (
    <div className="w-full">
      <Link href={`/w/${slug}/sales/customers`} className="text-sm text-stone-500 hover:underline">&larr; Customers</Link>
      <PageHeader
        title={c.name}
        description={`${c.number}${c.city ? ` · ${c.city}` : ""}`}
        guide="customers"
        actions={
          <SendInvoicesToInbox customerId={c.id}>
            {(inbox) => <ActionMenu label="Actions" primary actions={[
              { label: "New invoice", href: `/w/${slug}/sales/invoices/new?customer=${c.id}`, hidden: !can("invoices.create") },
              { label: "New quotation", href: `/w/${slug}/sales/quotations/new?customer=${c.id}`, hidden: !can("quotations.create") && !can("quotations.manage") },
              { label: "Record a payment", href: `/w/${slug}/sales/payments/new?customer=${c.id}`, hidden: !can("payments.create") },
              { label: "Record payments in bulk", href: `/w/${slug}/sales/payments/bulk?customer=${c.id}`, hidden: !can("payments.create") },
              { label: "New cash sale", href: `/w/${slug}/sales/cash-sales/new?customer=${c.id}`, hidden: !can("receipts.create") },
              { label: "New delivery note", href: `/w/${slug}/sales/delivery-notes/new?customer=${c.id}`, hidden: !can("deliverynotes.manage") },
              inbox,
              { label: "Edit", onClick: () => setEditing(true), hidden: !can("customers.manage") },
              { label: "Share statement", onClick: () => setSharing(true), hidden: !can("customers.manage") },
              { label: "Client portfolio", href: portfolio.data ? `/w/${slug}/portfolios/${portfolio.data.id}` : undefined, hidden: !portfolio.data },
              { label: "Start a client portfolio", onClick: () => startPortfolio.mutate(), hidden: !!portfolio.data || portfolio.isLoading || !can("portfolios.manage") },
            ]} />}
          </SendInvoicesToInbox>
        }
      />
      <Card className="mb-6 grid gap-4 p-4 sm:grid-cols-4">
        <Meta label="Owes you">{fmt(c.balance)} {context.workspace.currency}</Meta>
        <Meta label="Phone">{c.phone || "-"}</Meta>
        <Meta label="KRA PIN">{c.kra_pin || "-"}</Meta>
        <Meta label="Pays within">{c.payment_terms_days ? `${c.payment_terms_days} days` : "On receipt"}</Meta>
        <Meta label="Offers and news">{offersText(c)}</Meta>
        {c.price_list_name && <Meta label="Price list">{c.price_list_name}</Meta>}
        {member && <Meta label="Loyalty"><Link className="hover:underline" href={`/w/${slug}/sales/loyalty/${member.id}`}>{member.points_balance} points{member.tier_name ? ` · ${member.tier_name}` : ""}</Link></Meta>}
      </Card>
      <BothSides side="customer" id={c.id} />
      <div className="mb-6"><DocumentsCard customerId={id} title="Documents: contracts and letters" /></div>
      <div className="mb-3 flex items-end justify-between">
        <h2 className="text-sm font-semibold">Statement</h2>
        <Field label="From"><Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
      </div>
      <Card>
        <Table head={["Date", "Document", "Charged", "Paid or credited", "Balance"]}>
          {from && <tr className="bg-stone-50"><Td colSpan={4}>Brought forward</Td><Td className="text-right font-mono">{fmt(opening_balance)}</Td></tr>}
          {rows.map((r) => (
            <tr key={`${r.kind}-${r.document_id}`}>
              <Td>{fmtDate(r.date)}</Td>
              <Td>{r.kind === "set_off" ? <>Set-off <span className="font-mono text-xs">{r.number}</span></> : <Link className="hover:underline" href={`/w/${slug}/sales/${KIND[r.kind][1]}/${r.document_id}`}>{KIND[r.kind][0]} <span className="font-mono text-xs">{r.number}</span></Link>}</Td>
              <Td className="text-right font-mono">{fmtNonZero(r.debit)}</Td>
              <Td className="text-right font-mono">{fmtNonZero(r.credit)}</Td>
              <Td className="text-right font-mono">{fmt(r.balance)}</Td>
            </tr>
          ))}
          {rows.length === 0 && <tr><Td colSpan={5}><EmptyState title="Nothing on the statement yet" /></Td></tr>}
          <tr className="bg-stone-50 font-semibold"><Td colSpan={4}>Balance</Td><Td className="text-right font-mono">{fmt(closing_balance)}</Td></tr>
        </Table>
      </Card>
      <ShareLinkModal open={sharing} onClose={() => setSharing(false)} customerId={c.id} label="Your statement" />
      <Modal size="lg" open={editing} title={`Edit ${c.name}`} onClose={() => setEditing(false)}>
        <CustomerForm customer={c} onSaved={() => { toast.success("Customer saved"); setEditing(false); }} onCancel={() => setEditing(false)} />
      </Modal>
    </div>
  );
}
