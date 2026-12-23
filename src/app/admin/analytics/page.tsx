"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";

import { MonthChart } from "@/components/charts";
import { Badge, Card, EmptyState, ErrorState, Field, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { SUB_STATUS } from "@/lib/api/platform";
import { fmt } from "@/lib/format";

const COLOR = "#0f766e";
const monthName = (iso: string) => new Date(`${iso.slice(0, 7)}-01T00:00:00`).toLocaleDateString("en-GB", { month: "short", year: "numeric" });
const statusName = (s: string) => SUB_STATUS[s]?.[0] ?? s;

/** A row with a bar behind its number, for comparing counts. */
function BarRow({ label, value, max, note }: { label: string; value: number; max: number; note?: string }) {
  return (
    <li className="grid grid-cols-[minmax(0,8rem)_minmax(0,1fr)_auto] sm:grid-cols-[minmax(7rem,14rem)_minmax(0,1fr)_auto] items-center gap-3 text-sm">
      <span className="truncate" title={label}>{label}</span>
      <span className="h-3 rounded-sm bg-stone-100"><span className="block h-3 rounded-sm" style={{ width: `${max ? Math.max((value / max) * 100, value ? 1 : 0) : 0}%`, background: COLOR }} /></span>
      <span className="text-right tabular-nums">{value.toLocaleString("en-KE")}{note && <span className="ml-2 text-xs text-stone-500">{note}</span>}</span>
    </li>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return <Card className="p-4"><p className="text-sm text-stone-500">{label}</p><p className="break-words text-2xl font-semibold">{value}</p>{note && <p className="text-xs text-stone-500">{note}</p>}</Card>;
}

/** How MannaBooks itself is doing: sign-ups, who uses it, what they use, and who pays. */
export default function AnalyticsPage() {
  const [months, setMonths] = useState(12);
  const [days, setDays] = useState(30);
  const q = useQuery({
    queryKey: ["platform-analytics", months, days], placeholderData: (prev) => prev,
    queryFn: async () => unwrap(await api.GET("/api/v1/platform/analytics/", { params: { query: { months, days } } })),
  });
  const d = q.data;
  const rows = (d?.months ?? []).map((m) => ({ ...m, label: monthName(m.month), collected: Number(m.collected) }));
  const most = Math.max(...(d?.features ?? []).map((f) => f.businesses), 0);
  const start = d?.funnel[0]?.businesses ?? 0;
  return (
    <div className="w-full">
      <PageHeader title="Analytics" description="Who signs up, who keeps using MannaBooks, what they use and who pays. Counts only: no business's figures are shown." />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-full sm:w-44"><Field label="Months shown"><Select value={months} onChange={(e) => setMonths(Number(e.target.value))}>{[6, 12, 24].map((n) => <option key={n} value={n}>Last {n} months</option>)}</Select></Field></div>
        <div className="w-full sm:w-44"><Field label="Features used in"><Select value={days} onChange={(e) => setDays(Number(e.target.value))}>{[7, 30, 90].map((n) => <option key={n} value={n}>Last {n} days</option>)}</Select></Field></div>
      </div>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : d && (
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Tile label="Businesses" value={d.businesses.toLocaleString("en-KE")} />
            <Tile label="Used it this week" value={d.active_7.toLocaleString("en-KE")} note={`${d.active_30} in the last 30 days`} />
            <Tile label="Paying" value={d.paying.toLocaleString("en-KE")} note={`${d.paying_percent}% of businesses`} />
            <Tile label="Monthly income from plans" value={`KES ${fmt(d.mrr)}`} />
          </div>
          <div className="grid gap-4 xl:grid-cols-3">
            {([["New businesses", "signed_up", true], ["Businesses that recorded something", "businesses_active", true], ["Money collected (KES)", "collected", false]] as const).map(([title, key, whole]) => (
              <Card key={key} className="p-4"><h2 className="mb-2 text-sm font-semibold">{title}</h2><MonthChart rows={rows as never} whole={whole} width={300} height={180} series={[{ key, label: title, color: COLOR, kind: "bar" }]} /></Card>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <Card className="p-4"><h2 className="mb-3 text-sm font-semibold">From signing up to paying</h2>
              <ul className="space-y-2">{d.funnel.map((f) => <BarRow key={f.label} label={f.label} value={f.businesses} max={start} note={start ? `${Math.round((f.businesses / start) * 100)}%` : ""} />)}</ul></Card>
            <Card className="p-4"><h2 className="mb-3 text-sm font-semibold">What they used in the last {d.days} days</h2>
              {!d.features.length ? <p className="text-sm text-stone-500">Nothing recorded.</p> : <ul className="space-y-2">{d.features.map((f) => <BarRow key={f.label} label={f.label} value={f.businesses} max={most} note={`${f.records.toLocaleString("en-KE")} records`} />)}</ul>}</Card>
          </div>
          <Card><h2 className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Each month&apos;s new businesses, and where they are now</h2>
            <Table head={["Joined", "Signed up", "Still using it", "Now paying", "Businesses active that month", "Collected (KES)"]}>
              {[...rows].reverse().map((m) => (
                <tr key={m.month}><Td className="whitespace-nowrap">{m.label}</Td><Td className="text-right tabular-nums">{m.signed_up}</Td><Td className="text-right tabular-nums">{m.still_active}</Td><Td className="text-right tabular-nums">{m.now_paying}</Td>
                  <Td className="text-right tabular-nums">{m.businesses_active}</Td><Td className="text-right font-mono">{fmt(m.collected)}</Td></tr>
              ))}
            </Table></Card>
          <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
            <Card><h2 className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Plans</h2>
              <Table head={["Plan", "Status", "Businesses"]}>{d.plans.map((p) => <tr key={`${p.plan}${p.status}`}><Td>{p.plan}</Td><Td><Badge tone={SUB_STATUS[p.status]?.[1] ?? "stone"}>{statusName(p.status)}</Badge></Td><Td className="text-right tabular-nums">{p.businesses}</Td></tr>)}</Table></Card>
            <Card><h2 className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Add-ons</h2>
              <Table head={["Add-on", "Switched on", "How they have it"]}>{d.addons.map((a) => <tr key={a.key}><Td>{a.label}</Td><Td className="text-right tabular-nums">{a.on}</Td><Td className="text-xs text-stone-600">{a.how.map((h) => `${h.businesses} ${h.status.replace(/_/g, " ")}`).join(", ") || "-"}</Td></tr>)}</Table></Card>
          </div>
          <Card><h2 className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Paying, but nothing recorded in 30 days</h2>
            {!d.quiet_payers.length ? <EmptyState title="None">Every paying business used MannaBooks this month.</EmptyState> : (
              <Table head={["Business", "Plan"]}>{d.quiet_payers.map((b) => <tr key={b.slug}><Td><Link className="font-medium hover:underline" href={`/admin/businesses/${b.slug}`}>{b.name}</Link></Td><Td>{b.plan}</Td></tr>)}</Table>)}</Card>
        </div>
      )}
    </div>
  );
}
