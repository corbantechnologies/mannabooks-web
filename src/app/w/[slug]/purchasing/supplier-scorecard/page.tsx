"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Row = {
  supplier_id: string; supplier_name: string; orders: number; ordered_value: string; on_time_percent: number | null; fill_percent: number | null;
  bids: number; bids_won: number; response_percent: number | null; documents_expired: number; documents_expiring: number; score: number | null;
};

const pct = (v: number | null) => (v === null ? "-" : `${v}%`);
const tone = (v: number | null) => (v === null ? "stone" : v >= 80 ? "green" : v >= 60 ? "amber" : "red") as "stone" | "green" | "amber" | "red";

/** How each supplier has done, worked out from orders, deliveries, bids and papers. Nothing to fill in. */
export default function SupplierScorecardPage() {
  const { slug } = useWorkspace();
  const [days, setDays] = useState("365");
  const q = useQuery({
    queryKey: ["supplier-scorecard", slug, days],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/sourcing/scorecard/", { params: { path: { workspace: slug }, query: { days } as never } })) as unknown as Row[],
  });
  const rows = q.data ?? [];
  return (
    <div className="w-full">
      <PageHeader title="Supplier scorecard" guide="sourcing"
        description="Delivered on time (by the order's expected date), delivered in full, requests for quotation answered and papers in date. The score weighs them 40, 30, 20 and 10."
        actions={<ActionMenu label="Actions" actions={[
          { label: "Supplier documents", href: `/w/${slug}/purchasing/supplier-documents` },
          { label: "Approved suppliers", href: `/w/${slug}/purchasing/approved-suppliers` },
        ]} />} />
      <div className="mb-3 w-56">
        <Select aria-label="Period" value={days} onChange={(e) => setDays(e.target.value)}>
          <option value="90">Last 3 months</option><option value="180">Last 6 months</option><option value="365">Last 12 months</option><option value="730">Last 2 years</option>
        </Select>
      </div>
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title="Nothing to score yet">Suppliers show here once you send them purchase orders or requests for quotation.</EmptyState>
        ) : (
          <Table head={["Supplier", "Score", "Orders", "On time", "In full", "Bids (won)", "Answered", "Papers"]}>
            {rows.map((r) => (
              <tr key={r.supplier_id}>
                <Td className="font-medium">{r.supplier_name}</Td>
                <Td><Badge tone={tone(r.score)}>{r.score === null ? "-" : r.score}</Badge></Td>
                <Td className="whitespace-nowrap">{r.orders}<span className="block text-xs text-stone-500">{fmt(r.ordered_value)}</span></Td>
                <Td>{pct(r.on_time_percent)}</Td>
                <Td>{pct(r.fill_percent)}</Td>
                <Td>{r.bids} ({r.bids_won})</Td>
                <Td>{pct(r.response_percent)}</Td>
                <Td className="text-sm">{r.documents_expired ? <span className="text-red-600">{r.documents_expired} expired</span> : r.documents_expiring ? <span className="text-amber-700">{r.documents_expiring} running out</span> : "In date"}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
