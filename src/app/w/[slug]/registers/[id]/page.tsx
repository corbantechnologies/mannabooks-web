"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { AskAccess } from "@/components/register-ask";
import { RegisterSettings, StatusBadge } from "@/components/register-settings";
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Item = components["schemas"]["RegisterItem"];

const SHOW = [["active", "What we have and plan to buy"], ["planned", "To buy"], ["repair", "Being repaired"], ["ended", "Ended or disposed"], ["all", "Everything"]] as const;

/** One register: its items with status, who is responsible, who uses them, cost and renewal. */
export default function RegisterPage() {
  const { id } = useParams<{ id: string }>();
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const manage = can("registers.manage");
  const regs = useQuery({ queryKey: ["registers", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/registers/", wsPath(slug))) });
  const [show, setShow] = useState<(typeof SHOW)[number][0]>("active");
  const [q, setQ] = useState("");
  const [settings, setSettings] = useState(false);
  const [asking, setAsking] = useState<Item | null>(null);
  const items = useQuery({
    queryKey: ["register-items", slug, id, show],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/registers/items/", { params: { path: { workspace: slug }, query: { register: id, status: show as never } } })),
  });
  if (regs.isLoading) return <Spinner />;
  const reg = (regs.data ?? []).find((r) => r.id === id);
  if (regs.error || !reg) return <ErrorState error={regs.error ?? new Error("That register isn't here.")} />;
  const d = items.data;
  const rows = (d?.items ?? []).filter((i) => !q.trim() || `${i.name} ${i.supplier_name} ${i.owner_name}`.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/registers`} className="text-sm text-stone-500 hover:underline">&larr; Registers</Link>
      <PageHeader title={reg.name} guide="registers" description={reg.description || undefined}
        actions={manage ? <ActionMenu actions={[
          { label: "Add", onClick: () => router.push(`/w/${slug}/registers/items/new?register=${reg.id}`), hidden: !reg.is_active },
          { label: "Register settings", onClick: () => setSettings(true) },
        ]} /> : undefined} />
      {d && d.money_shown && (
        <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Card className="p-3"><p className="text-xs text-stone-500">A month</p><p className="font-mono text-lg">{fmt(d.total_monthly)}</p></Card>
          <Card className="p-3"><p className="text-xs text-stone-500">A year</p><p className="font-mono text-lg">{fmt(d.total_yearly)}</p></Card>
          <Card className="p-3"><p className="text-xs text-stone-500">Renewing in 30 days</p><p className={clsx("font-mono text-lg", d.renewing_soon > 0 && "text-amber-700")}>{d.renewing_soon}</p></Card>
          <Card className="p-3"><p className="text-xs text-stone-500">To buy · being repaired</p><p className="font-mono text-lg">{reg.planned ?? 0} · {reg.in_repair ?? 0}</p></Card>
        </div>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <Select aria-label="Show" className="w-64" value={show} onChange={(e) => setShow(e.target.value as typeof show)}>
          {SHOW.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </Select>
        <Input className="max-w-sm" placeholder="Find in this register" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <Card>
        {items.isLoading ? <div className="p-4"><Spinner /></div> : items.error ? <div className="p-4"><ErrorState error={items.error} /></div> : rows.length === 0 ? (
          <EmptyState title="Nothing here yet">{manage && reg.is_active ? "Add the first item from the menu." : undefined}</EmptyState>
        ) : (
          <Table head={["Name", "Status", "Responsible", "Used by", ...(reg.has_seats ? ["Seats"] : []), ...(d?.money_shown ? ["A month"] : []), "Renews", ""]}>
            {rows.map((i) => (
              <tr key={i.id} className={clsx("cursor-pointer hover:bg-stone-50", (i.status === "ended" || i.status === "disposed") && "opacity-60")} onClick={() => router.push(`/w/${slug}/registers/items/${i.id}`)}>
                <Td className="font-medium">{i.name}{i.supplier_name && <span className="block text-xs font-normal text-stone-500">{i.supplier_name}</span>}</Td>
                <Td><StatusBadge status={i.status} label={i.status_label} /></Td>
                <Td>{i.owner_name || <span className="text-stone-400">-</span>}</Td>
                <Td className="text-sm">{[...i.departments.map((x) => x.name), i.users.length ? `${i.users.length} ${i.users.length === 1 ? "person" : "people"}` : ""].filter(Boolean).join(", ") || "-"}</Td>
                {reg.has_seats && <Td className={clsx("text-right", i.seats !== null && i.seats_used >= i.seats && "text-amber-700")}>{i.seats !== null ? `${i.seats_used} of ${i.seats}` : i.seats_used || "-"}</Td>}
                {d?.money_shown && <Td className="text-right font-mono">{i.monthly_cost === null ? "" : fmt(i.monthly_cost)}</Td>}
                <Td className={clsx("whitespace-nowrap", i.renews_in_days !== null && i.renews_in_days < 0 ? "text-red-700" : i.renews_in_days !== null && i.renews_in_days <= 30 ? "text-amber-700" : "")}>
                  {i.renewal_date ? fmtDate(i.renewal_date) : "-"}{i.renews_in_days !== null && i.renews_in_days < 0 && <span className="block text-xs">overdue</span>}
                </Td>
                <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                  {i.i_use_it ? <Badge tone="green">You have it</Badge> : i.i_asked ? <Badge tone="amber">Asked</Badge>
                    : i.status === "active" && <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => setAsking(i)}>Ask for access</button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {settings && <RegisterSettings reg={reg} onClose={() => setSettings(false)} />}
      {asking && <AskAccess item={asking} onClose={() => setAsking(null)} />}
    </div>
  );
}
