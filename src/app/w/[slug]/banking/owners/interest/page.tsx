"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Badge, Card, EmptyState, ErrorState, Field, Input, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, todayIso } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

const lastMonth = () => {
  const [y, m] = todayIso().split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
};

/** Interest on loans between the business and its owners: worked out for a month, checked, then added to the loans. */
export default function OwnerInterestPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const asked = useSearchParams().get("month");
  const [month, setMonth] = useState(asked && /^\d{4}-\d{2}$/.test(asked) ? asked : lastMonth());
  const key = ["owner-interest", slug, month];
  const q = useQuery({
    queryKey: key, enabled: Boolean(month),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/owners/interest/", { params: { path: { workspace: slug }, query: { month: `${month}-01` } } })),
  });
  const post = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/owners/interest/", { ...wsPath(slug), body: { month: `${month}-01` } })),
    onSuccess: (rows) => { toast.success("Added to the loans"); qc.setQueryData(key, rows); void qc.invalidateQueries({ queryKey: ["owners", slug] }); void qc.invalidateQueries({ queryKey: ["owner-statement", slug] }); },
    onError: (e) => toast.error(e.message),
  });
  const rows = q.data ?? [];
  const left = rows.filter((r) => !r.posted_number);
  const over = month < todayIso().slice(0, 7);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/banking/owners`} className="text-sm text-stone-500 hover:underline">&larr; Owners and directors</Link>
      <PageHeader title="Interest on owners' loans" guide="owners"
        description="Each day's loan balance at the yearly rate agreed with the person, for one month. Set the rates by editing the person. Nothing is paid here: the interest joins the loan."
        actions={can("owners.record") && <ActionMenu label="Actions" primary actions={[{ label: "Add this month's interest to the loans", hidden: !left.length || !over,
          onClick: () => void ask(`Post ${left.length} amount(s) of interest?`, { confirmLabel: "Post it" }).then((ok) => ok && post.mutate()) }]} />} />
      <div className="mb-4 w-full sm:w-56"><Field label="Month"><Input type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></Field></div>
      {!over && rows.length > 0 && <p className="mb-3 text-sm text-amber-700">This month isn&apos;t over, so these figures will change. It can be posted from the 1st.</p>}
      <Card>
        {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : !rows.length ? <EmptyState title="No interest this month">Edit a person and set the yearly rate on their loan. People with no rate, or no loan in the month, aren&apos;t listed.</EmptyState> : (
          <Table head={["Person", "What", "Rate", "Average balance", "Interest", "Tax kept back", "Added to the loan", ""]}>
            {rows.map((r) => (
              <tr key={`${r.owner_id}${r.kind}`}>
                <Td><Link className="font-medium hover:underline" href={`/w/${slug}/banking/owners/${r.owner_id}`}>{r.owner_name}</Link></Td>
                <Td>{r.kind === "interest_owed" ? "The business owes them" : "They owe the business"}</Td>
                <Td className="text-right font-mono">{Number(r.rate)}%</Td>
                <Td className="text-right font-mono">{fmt(r.average_balance)}</Td>
                <Td className="text-right font-mono">{fmt(r.interest)}</Td>
                <Td className="text-right font-mono">{Number(r.tax_withheld) ? fmt(r.tax_withheld) : "-"}</Td>
                <Td className="text-right font-mono">{fmt(r.posted_amount ?? r.net)}</Td>
                <Td>{r.posted_number ? <><Badge tone="green">Posted {r.posted_number}</Badge>{r.posted_amount !== r.net && <span className="mt-1 block text-xs text-amber-700">Now works out at {fmt(r.net)}. To correct it, void it on their statement and post again.</span>}</> : <Badge tone="amber">Not posted</Badge>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      <p className="mt-3 text-xs text-stone-500">Tax kept back goes to Withholding tax payable. Whether tax applies, and at what rate, depends on the person and the law: ask your tax adviser.</p>
    </div>
  );
}
