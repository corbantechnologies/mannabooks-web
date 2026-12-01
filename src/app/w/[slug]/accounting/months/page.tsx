"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Badge, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { useWorkspace } from "@/lib/workspace";

/** The months of the financial year chosen at the top: open or closed, each opening its own page with figures, reports and actions. */
export default function MonthsPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const { year } = usePeriod();
  const q = useQuery({
    queryKey: ["periods", slug, year?.id ?? ""],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/periods/", { params: { path: { workspace: slug }, query: { ...(year ? { fiscal_year: year.id } : {}) } as never } })),
  });
  const rows = [...(q.data ?? [])].sort((a, b) => b.start_date.localeCompare(a.start_date));
  return (
    <div className="w-full">
      <PageHeader title="Months" guide="financial-years"
        description={`Each month of ${year?.name ?? "your financial years"}: open one for its figures, what's left before closing, its reports, and to record money in, money out, transfers, invoices and bills dated in it.`} />
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No months yet">Set up a financial year under Financial years.</EmptyState>
        ) : (
          <Table head={["Month", "Year", "Dates", "Status"]}>
            {rows.map((pr) => (
              <tr key={pr.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/accounting/months/${pr.id}`)}>
                <Td><Link href={`/w/${slug}/accounting/months/${pr.id}`} className="font-medium text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>{pr.name}</Link></Td>
                <Td className="text-sm">{pr.fiscal_year_name}</Td>
                <Td className="whitespace-nowrap text-sm text-stone-600">{fmtDate(pr.start_date)} to {fmtDate(pr.end_date)}</Td>
                <Td><Badge tone={pr.status === "open" ? "green" : "stone"}>{pr.status === "open" ? "Open" : "Closed"}</Badge>
                  {pr.status === "closed" && pr.closed_by_name && <span className="ml-2 text-xs text-stone-500">by {pr.closed_by_name}</span>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
