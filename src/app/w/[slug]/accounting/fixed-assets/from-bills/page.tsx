"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";

import { Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Bill and expense lines posted to a fixed asset account but not yet in the register: one click each adds them, nothing posted again. */
export default function FromBillsPage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const rows = useQuery({ queryKey: ["asset-candidates", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/candidates/", { params: { path: { workspace: slug } } })) });
  const add = useMutation({
    mutationFn: async (r: { kind: string; line_id: string }) => unwrap(await api.POST("/api/v1/w/{workspace}/fixed-assets/from-line/", { params: { path: { workspace: slug } }, body: { kind: r.kind as never, line_id: r.line_id } })),
    onSuccess: (a) => { toast.success(`${a.number} added. Check its life and details.`); void qc.invalidateQueries({ queryKey: ["asset-candidates", slug] }); router.push(`/w/${slug}/accounting/fixed-assets/${a.id}`); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title="Add from bills and expenses" guide="fixed-assets"
        description="Lines of posted bills and expenses charged to a fixed asset account (such as Motor vehicles) that aren't in the register yet. Adding one fills in its cost, date, supplier and category; the purchase is already in the books, so nothing is posted again." />
      <Card>
        {rows.isLoading ? <Spinner /> : rows.error ? <ErrorState error={rows.error} /> : !rows.data?.length ? (
          <EmptyState title="Everything is in the register">Bill and expense lines on fixed asset accounts show here until they are added.</EmptyState>
        ) : (
          <Table head={["Date", "From", "Document", "Line", "Account", "Amount", ""]}>
            {rows.data.map((r) => (
              <tr key={r.key}>
                <Td className="whitespace-nowrap text-xs">{fmtDate(r.date)}</Td>
                <Td>{r.supplier || "-"}</Td>
                <Td className="font-mono text-xs"><Link className="hover:underline" href={`/w/${slug}/${r.kind === "bill" ? "purchasing/bills" : "banking/expenses"}/${r.document_id}`}>{r.document || (r.kind === "bill" ? "Bill" : "Expense")}</Link></Td>
                <Td>{r.description}{Number(r.quantity) > 1 && <span className="text-stone-500"> &times; {Number(r.quantity)}</span>}
                  {r.below_threshold && <span className="block text-xs text-amber-700">Below the amount you capitalise from</span>}</Td>
                <Td className="text-xs">{r.account}</Td>
                <Td className="text-right font-mono">{fmt(r.amount)}</Td>
                <Td>{can("fixedassets.manage") && <Button variant="secondary" loading={add.isPending && add.variables?.line_id === r.line_id} onClick={() => add.mutate(r)}>Add to the register</Button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
