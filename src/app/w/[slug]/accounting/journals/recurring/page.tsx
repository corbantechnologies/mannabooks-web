"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";

import { ActionMenu } from "@/components/action-menu";
import { Pager, usePage } from "@/components/pager";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { FREQUENCIES, RECURRING_STATUS } from "@/lib/api/sales";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export default function RecurringJournalsPage() {
  const { slug, can } = useWorkspace();
  const [page, setPage] = usePage(["recurring-journals", slug]);
  const list = useQuery({
    queryKey: ["recurring-journals", slug, page],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/journals/recurring/", { params: { path: { workspace: slug }, query: { page } } })),
  });
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/journals`} className="text-sm text-stone-500 hover:underline">&larr; Journal entries</Link>
      <PageHeader title="Journals that repeat" guide="journal-entries" description="The same entry every week, month, quarter or year: a recharge between departments, a standing accrual, or spreading a cost paid in advance."
        actions={<ActionMenu label="Actions" primary actions={[{ label: "Add one", href: `/w/${slug}/accounting/journals/recurring/new`, hidden: !can("journals.create") }]} />} />
      <Card>
        {list.isLoading ? <Spinner /> : list.error ? <ErrorState error={list.error} /> : !rows.length ? <EmptyState title="Nothing repeats yet">Add one here, or open a journal you already posted and choose Make it repeat.</EmptyState> : (
          <><Table head={["Name", "Every", "Next", "Amount", "Made", "Status"]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td><Link className="font-medium hover:underline" href={`/w/${slug}/accounting/journals/recurring/${r.id}`}>{r.name}</Link>{r.last_error && <span className="block text-xs text-red-700">{r.last_error}</span>}</Td>
                <Td>{FREQUENCIES[r.frequency ?? "monthly"]}</Td>
                <Td className="whitespace-nowrap">{r.status === "ended" ? "-" : fmtDate(r.next_run_date)}</Td>
                <Td className="text-right font-mono">{fmt(r.total)}</Td>
                <Td className="text-right font-mono">{r.entries_created}</Td>
                <Td><Badge tone={RECURRING_STATUS[r.status].tone}>{RECURRING_STATUS[r.status].label}</Badge></Td>
              </tr>
            ))}
          </Table><Pager page={page} setPage={setPage} count={list.data?.count} pageSize={50} /></>
        )}
      </Card>
    </div>
  );
}
