"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import clsx from "clsx";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { serviceEditHref, serviceNewHref } from "@/components/portfolio-service-form";
import { GroupCostsNote, GroupForm, ServiceRows } from "@/components/portfolio-services";
import { Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import type { PortfolioDetail, PortfolioService } from "@/lib/portfolios";
import { useWorkspace } from "@/lib/workspace";

/** One group in a client's portfolio: its services, what they bring in and cost, and the group's own actions. */
export default function PortfolioGroupPage() {
  const { id, gid } = useParams<{ id: string; gid: string }>();
  const { slug } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const key = ["portfolio", slug, id];  // the same data as the portfolio page
  const q = useQuery({ queryKey: key, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/portfolios/{id}/", { params: { path: { workspace: slug, id } } })) });
  const saved = (d: PortfolioDetail) => qc.setQueryData(key, d);
  const [changing, setChanging] = useState(false);
  const [adding, setAdding] = useState(false);
  const base = `/w/${slug}/portfolios/${id}`;
  const back = `/w/${slug}/portfolios/${id}?tab=groups`;
  const copy = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/portfolios/groups/{id}/duplicate/", { params: { path: { workspace: slug, id: gid } }, body: {} })),
    onSuccess: (r) => {
      const old = q.data?.groups.find((g) => g.id === gid);
      const before = new Set(q.data?.groups.map((g) => g.id));
      saved(r);
      const made = r.groups.find((g) => !before.has(g.id) && g.parent_id === (old?.parent_id ?? null));
      toast.success("Copied with its services. Rename it and change what differs.");
      if (made) router.push(`/w/${slug}/portfolios/${id}/groups/${made.id}`);
    },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const d = q.data;
  const g = d.groups.find((x) => x.id === gid);
  if (!g) return (
    <div className="w-full">
      <Link href={back} className="text-sm text-stone-500 hover:underline">&larr; {d.customer_name}</Link>
      <EmptyState title="This group isn't there any more">It may have been deleted. Its services stay in the portfolio.</EmptyState>
    </div>
  );
  const rows = d.services.filter((s) => s.group_id === gid);
  const children = d.groups.filter((x) => x.parent_id === gid);
  const parent = d.groups.find((x) => x.id === g.parent_id);
  return (
    <div className="w-full">
      <Link href={back} className="text-sm text-stone-500 hover:underline">&larr; {d.customer_name}</Link>
      {parent && <Link href={`${base}/groups/${parent.id}`} className="ml-3 text-sm text-stone-500 hover:underline">&larr; {parent.name}</Link>}
      <PageHeader title={g.name} guide="client-portfolios"
        description={<>A group in {d.customer_name}&apos;s portfolio · {g.services} {g.services === 1 ? "service" : "services"}{g.notes ? ` · ${g.notes}` : ""}</>}
        actions={d.can_manage ? (
          <div className="flex flex-wrap gap-2">
            <Link href={serviceNewHref(slug, id, gid, `/w/${slug}/portfolios/${id}/groups/${gid}`)}><Button><Plus className="h-4 w-4" /> Add a service</Button></Link>
            <ActionMenu actions={[
              { label: "Reports for this group", href: `/w/${slug}/portfolios/reports?portfolio=${id}&group=${gid}` },
              { label: "New group inside this one", onClick: () => setAdding(true), hidden: g.depth >= 2 },
              { label: "The project's page", href: `/w/${slug}/projects/${g.project_id}`, hidden: !g.project_id },
              { label: "Name, place and project", onClick: () => setChanging(true) },
              { label: "Duplicate the group", onClick: () => copy.mutate() },
              { label: "Delete the group", danger: true, onClick: () => setChanging(true) },
            ]} />
          </div>
        ) : undefined} />

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Revenue a month" value={fmt(g.monthly_revenue)} />
        <Stat label="Cost a month" value={fmt(g.monthly_cost)} />
        <Stat label="Margin a month" value={`${fmt(g.monthly_margin)}${g.margin_percent != null ? ` (${Number(g.margin_percent).toFixed(0)}%)` : ""}`} bad={g.loses_money} />
        <Stat label="Revenue a year" value={fmt(Number(g.monthly_revenue) * 12)} />
      </div>

      {g.costs_from !== "services" || g.project_id ? (
        <p className="mb-4 rounded-md border border-stone-200 bg-stone-50 px-3 py-2 text-sm text-stone-700">
          {g.costs_from === "project" ? <>The cost is what <Link className="font-medium underline" href={`/w/${slug}/projects/${g.project_id}`}>{g.project_name}</Link> really cost in the books, averaged a month since {fmtDate(g.costs_since!)}. The services themselves say {fmt(g.monthly_cost_services)}.</>
            : g.costs_from === "parent" ? "A group above this one is linked to a project, so real costs are kept there. The cost here is what the services say."
              : <GroupCostsNote g={g} />}
        </p>
      ) : null}
      {children.length > 0 && (
        <Card className="mb-4">
          <Table head={["Groups inside", "Services", "A month", "Costs you a month", "Margin"]}>
            {children.map((c) => (
              <tr key={c.id} className="hover:bg-stone-50">
                <Td><Link className="font-medium text-brand-700 hover:underline" href={`${base}/groups/${c.id}`}>{c.name}</Link><GroupCostsNote g={c} /></Td>
                <Td>{c.services}</Td>
                <Td className="text-right font-mono">{fmt(c.monthly_revenue)}</Td>
                <Td className="text-right font-mono">{fmt(c.monthly_cost)}</Td>
                <Td className={clsx("text-right font-mono", c.loses_money && "text-red-700")}>{fmt(c.monthly_margin)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      <Card>
        {rows.length === 0 ? (
          <EmptyState title="No services in this group yet">
            {d.can_manage ? <p className="text-sm text-stone-500">Add one, or open a service on the portfolio and move it here.</p> : undefined}
          </EmptyState>
        ) : (
          <Table head={["Service", "They pay", "A month", "Costs you a month", "Margin", "Next dates", ""]}>
            <ServiceRows rows={rows} d={d} onEdit={(s: PortfolioService) => router.push(serviceEditHref(slug, id, s.id, `/w/${slug}/portfolios/${id}/groups/${gid}`))} onSaved={saved} />
          </Table>
        )}
      </Card>

      {adding && <GroupForm portfolioId={id} group={null} inside={gid} onClose={() => setAdding(false)} onSaved={saved} />}
      {changing && <GroupForm portfolioId={id} group={g} onClose={() => setChanging(false)} onSaved={saved} onDeleted={() => router.push(back)} />}
    </div>
  );
}

function Stat({ label, value, bad }: { label: string; value: string; bad?: boolean }) {
  return (
    <Card className="p-3">
      <p className="text-xs text-stone-500">{label}</p>
      <p className={clsx("break-words font-mono text-base tabular-nums", bad && "text-red-700")}>{value}</p>
    </Card>
  );
}
