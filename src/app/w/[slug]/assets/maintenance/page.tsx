"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { LightCounts } from "@/components/asset-light";
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { planDue, planLate } from "@/components/asset-care";
import { JOB_KINDS, JOB_STATUS, useAssetLights } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const VIEWS: [string, string][] = [["open", "Open jobs"], ["away", "Away for repair now"], ["due", "Maintenance coming due"], ["all", "Every job"]];

/** Services, repairs, inspections and upgrades: what is away, with whom, since when and what it costs; and maintenance coming due. */
export default function MaintenancePage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const lights = useAssetLights(slug);
  const [view, setView] = useState("open");
  const [kind, setKind] = useState("");
  const [typed, setTyped] = useState("");
  const path = { params: { path: { workspace: slug } } };
  const jobs = useQuery({
    queryKey: ["asset-jobs", slug, view, kind, typed], enabled: view !== "due",
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/jobs/", { params: { path: { workspace: slug }, query: {
      away: view === "away" ? 1 : undefined, kind: (kind || undefined) as never, search: typed || undefined, page_size: 200 } as never } })),
  });
  const plans = useQuery({
    queryKey: ["asset-plans-due", slug], enabled: view === "due",
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/plans/", { params: { path: { workspace: slug }, query: { due: 1, page_size: 200 } as never } })),
  });
  const registers = useQuery({
    queryKey: ["asset-import-registers", slug], enabled: can("assets.manage"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/import-register/", path)) as unknown as { id: string; name: string; items: number }[],
  });
  const move = useMutation({
    mutationFn: async (id: string) => unwrap(await api.POST("/api/v1/w/{workspace}/fixed-assets/import-register/", { ...path, body: { register_id: id } })) as unknown as { imported: number },
    onSuccess: (r) => { toast.success(`${r.imported} items moved into the asset register`); void registers.refetch(); },
    onError: (e) => toast.error(e.message),
  });
  const rows = (jobs.data?.results ?? []).filter((j) => view !== "open" || j.status === "reported" || j.status === "sent");
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title="Maintenance and repairs" guide="fixed-assets"
        description="Repairs, services, inspections and upgrades for every asset: who has it, since when, the contractor, the supplier in charge and what it cost. Maintenance plans remind you before each is due."
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Report a repair or book a service", href: `/w/${slug}/assets/maintenance/new`, hidden: !can("assets.manage") },
          { label: "Checklists", href: `/w/${slug}/assets/checklists` },
          { label: "Locations", href: `/w/${slug}/assets/locations` },
          { label: "Running cost of each asset", href: `/w/${slug}/reports/asset_running_costs` },
          { label: "Repair or replace", href: `/w/${slug}/reports/asset_replace` },
          { label: "Days out of use", href: `/w/${slug}/reports/asset_downtime` },
        ]} />} />
      {(registers.data ?? []).map((r) => (
        <div key={r.id} className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-brand-100 bg-brand-50 px-4 py-2 text-sm text-brand-900">
          <span>Your <strong>{r.name}</strong> register has {r.items} item{r.items === 1 ? "" : "s"}. Move {r.items === 1 ? "it" : "them"} here to track locations, moves and repairs; the register is then switched off.</span>
          <button type="button" className="font-medium underline" disabled={move.isPending} onClick={() => move.mutate(r.id)}>Move them in</button>
        </div>
      ))}
      <div className="mb-4"><LightCounts lights={lights.data} onChoose={(k) => router.push(`/w/${slug}/accounting/fixed-assets?light=${k}`)} /></div>
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-56"><Select aria-label="Show" value={view} onChange={(e) => setView(e.target.value)}>{VIEWS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
        {view !== "due" && <>
          <div className="w-40"><Select aria-label="Kind" value={kind} onChange={(e) => setKind(e.target.value)}><option value="">Every kind</option>{JOB_KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></div>
          <div className="w-full sm:w-64"><Input placeholder="Search job, asset or tag" value={typed} onChange={(e) => setTyped(e.target.value)} /></div>
        </>}
      </div>
      <Card>
        {view === "due" ? (
          plans.isLoading ? <Spinner /> : plans.error ? <ErrorState error={plans.error} /> : !(plans.data?.results ?? []).length ? <EmptyState title="Nothing due soon" /> : (
            <Table head={["Due", "Asset", "Maintenance", "Contractor", "Usual cost", ""]}>
              {(plans.data?.results ?? []).map((p) => (
                <tr key={p.id}>
                  <Td className={`whitespace-nowrap text-xs ${planLate(p) ? "font-semibold text-red-700" : ""}`}>{planDue(p)}</Td>
                  <Td><Link className="font-medium hover:underline" href={`/w/${slug}/accounting/fixed-assets/${p.asset_id}`}>{p.asset_number} {p.asset_name}</Link></Td>
                  <Td>{p.name}</Td><Td className="text-xs">{p.contractor_name ?? "-"}</Td><Td className="text-right font-mono">{fmt(p.estimated_cost)}</Td>
                  <Td>{can("assets.manage") && <Link className="text-xs text-brand-700 hover:underline" href={`/w/${slug}/assets/maintenance/new?asset=${p.asset_id}&plan=${p.id}`}>Book it</Link>}</Td>
                </tr>
              ))}
            </Table>
          )
        ) : jobs.isLoading ? <Spinner /> : jobs.error ? <ErrorState error={jobs.error} /> : !rows.length ? <EmptyState title="No jobs here">Report a repair or book a service from Actions.</EmptyState> : (
          <Table head={["Job", "Asset", "What", "Who", "Away", "Cost", "Status"]}>
            {rows.map((j) => (
              <tr key={j.id} className="hover:bg-stone-50">
                <Td className="font-mono text-xs"><Link className="hover:underline" href={`/w/${slug}/assets/maintenance/${j.id}`}>{j.number}</Link></Td>
                <Td><Link className="hover:underline" href={`/w/${slug}/accounting/fixed-assets/${j.asset_id}`}>{j.asset_number} {j.asset_name}</Link>{j.asset_place && <span className="block text-xs text-stone-500">{j.asset_place}</span>}</Td>
                <Td>{j.title}<span className="block text-xs text-stone-500">{j.kind_label}{j.under_warranty ? ", under warranty" : ""}</span></Td>
                <Td className="text-xs">{[j.contractor_name, j.technician_name].filter(Boolean).join(", ") || "-"}</Td>
                <Td className={`whitespace-nowrap text-xs ${j.status === "sent" && j.expected_back && j.expected_back < todayIso() ? "font-semibold text-red-700" : ""}`}>
                  {j.days_away != null ? `${j.days_away} day${j.days_away === 1 ? "" : "s"}` : "-"}{j.status === "sent" && j.expected_back ? <span className="block text-stone-500">back {fmtDate(j.expected_back)}</span> : null}</Td>
                <Td className="text-right font-mono">{fmt(Number(j.total_cost) ? j.total_cost : j.estimated_cost)}</Td>
                <Td><Badge tone={JOB_STATUS[j.status ?? "reported"].tone}>{JOB_STATUS[j.status ?? "reported"].label}</Badge></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
