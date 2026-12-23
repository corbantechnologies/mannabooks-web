"use client";

import { useRouter } from "next/navigation";

import { ActionMenu } from "@/components/action-menu";
import { OwnerEditor, OwnerMoneyModal } from "@/components/owner-money";
import { AsPage, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { useOwners } from "@/lib/api/owners";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { useFormFlag } from "@/lib/page-form";

/** Owners, partners, directors and shareholders: what each has put in, lent, borrowed and drawn. */
export default function OwnersPage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const owners = useOwners(slug);
  const [adding, setAdding] = useFormFlag("new");
  const [recording, setRecording] = useFormFlag("money");
  const rows = owners.data?.results ?? [];
  const total = (key: "capital" | "shares" | "owed_to" | "owed_by") => rows.reduce((s, r) => s + Number(r.balances[key]), 0);
  const money = (v: string | number) => (Number(v) ? fmt(v) : <span className="text-stone-400">-</span>);
  if (recording) {
    return <AsPage guide="owners"><OwnerMoneyModal onClose={() => setRecording(false)} /></AsPage>;
  }
  if (adding) {
    return <AsPage guide="owners"><OwnerEditor owner="new" onClose={() => setAdding(false)} /></AsPage>;
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Owners and directors" guide="owners"
        description="Money between the business and the people who own or run it: capital, shares, loans either way and drawings. Each person has their own account."
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "Record money", onClick: () => setRecording(true), hidden: !can("owners.record") || !rows.length },
          { label: "Add a person", onClick: () => setAdding(true), hidden: !can("owners.record") },
          { label: "Share register", href: `/w/${slug}/banking/owners/shares` },
          { label: "Interest on loans", href: `/w/${slug}/banking/owners/interest` },
        ]} />} />
      {owners.isLoading ? <Spinner /> : owners.error ? <ErrorState error={owners.error} /> : rows.length === 0 ? (
        <Card><EmptyState title="No owners or directors yet">Add the people who own or run the business, then record what they put in, lend or take out.</EmptyState></Card>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4"><p className="text-sm text-stone-500">Capital put in</p><p className="break-words text-xl font-semibold tabular-nums sm:text-2xl">{fmt(total("capital"))}</p></Card>
            <Card className="p-4"><p className="text-sm text-stone-500">Paid for shares</p><p className="break-words text-xl font-semibold tabular-nums sm:text-2xl">{fmt(total("shares"))}</p></Card>
            <Card className="p-4"><p className="text-sm text-stone-500">The business owes them</p><p className="break-words text-xl font-semibold tabular-nums sm:text-2xl">{fmt(total("owed_to"))}</p></Card>
            <Card className="p-4"><p className="text-sm text-stone-500">They owe the business</p><p className="break-words text-xl font-semibold tabular-nums sm:text-2xl">{fmt(total("owed_by"))}</p></Card>
          </div>
          <Card>
            <Table head={["Name", "Capital", "Shares", "Owed to them", "Owed by them", "Drawings this year", "Last money"]}>
              {rows.map((o) => (
                <tr key={o.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/banking/owners/${o.id}`)}>
                  <Td className="font-medium">{o.name}<span className="block text-xs font-normal text-stone-500">{o.role_label}{o.is_active ? "" : " · no longer involved"}</span></Td>
                  <Td className="text-right font-mono">{money(o.balances.capital)}</Td>
                  <Td className="text-right font-mono">{money(o.balances.shares)}</Td>
                  <Td className="text-right font-mono">{money(o.balances.owed_to)}</Td>
                  <Td className="text-right font-mono">{money(o.balances.owed_by)}</Td>
                  <Td className="text-right font-mono">{money(o.drawings_this_year)}</Td>
                  <Td>{o.last_date ? fmtDate(o.last_date) : "-"}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        </>
      )}
    </div>
  );
}
