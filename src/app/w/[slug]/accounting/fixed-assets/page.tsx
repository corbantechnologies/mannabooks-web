"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Light, LightCounts } from "@/components/asset-light";
import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { ASSET_STATUS, AVAILABILITY, downloadFile, useAssetLights, useAssetLocations } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { downloadCsv, fmt, fmtDate, todayIso } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

/** The asset register: what the business owns, in the books or tracked only, where it is and who has it. */
export default function FixedAssetsPage() {
  const { slug, can, context } = useWorkspace();
  const addon = ((context.addons_on ?? []) as string[]).includes("assets");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const params = useSearchParams();
  const [place, setPlace] = useState(params.get("place") ?? "");
  const [availability, setAvailability] = useState("");
  const [books, setBooks] = useState("");
  const [light, setLight] = useState(params.get("light") ?? "");
  const places = useAssetLocations(slug, addon);
  const lights = useAssetLights(slug, addon && can("assets.view"));
  const [listPage, setListPage] = usePage(["fixed-assets", slug, search, status, place, availability, books, light]);
  const list = useQuery({
    queryKey: ["fixed-assets", slug, search, status, place, availability, books, light, listPage], refetchInterval: addon ? 60_000 : false,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/", {
      params: { path: { workspace: slug }, query: { page: listPage, search: search || undefined, status: (status || undefined) as never, place: place || undefined, light: light || undefined,
        availability: (availability || undefined) as never, capitalised: books ? books === "books" : undefined, page_size: 200 } as never },
    })),
  });
  const candidates = useQuery({
    queryKey: ["asset-candidates", slug], enabled: can("fixedassets.manage"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/candidates/", { params: { path: { workspace: slug } } })),
  });
  const rows = list.data?.results ?? [];
  const sum = (k: "cost" | "accumulated_depreciation" | "book_value") => rows.filter((r) => r.status !== "disposed" && r.capitalised).reduce((a, r) => a + Number(r[k]), 0);
  const waiting = candidates.data?.length ?? 0;
  const base = `/w/${slug}/accounting/fixed-assets`;
  return (
    <div className="w-full">
      <PageHeader title="Asset register" guide="fixed-assets"
        description={addon ? "Everything the business owns: assets in the books, depreciated over their life, and items tracked only. Where each one is, who has it, and its repairs."
          : "The register of what the business owns and uses for years: vehicles, computers, furniture, machinery. Depreciation spreads their cost over their life."}
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Add an asset", href: `${base}/new`, hidden: !can("fixedassets.manage") },
          { label: `Add from bills and expenses${waiting ? ` (${waiting})` : ""}`, href: `${base}/from-bills`, hidden: !can("fixedassets.manage") },
          { label: "Depreciation", href: `${base}/depreciation` },
          { label: "KRA wear and tear", href: `${base}/tax` },
          { label: "Maintenance and repairs", href: `/w/${slug}/assets/maintenance`, hidden: !addon },
          { label: "Locations", href: `/w/${slug}/assets/locations`, hidden: !addon },
          { label: "Count the assets", href: `/w/${slug}/assets/counts`, hidden: !addon || !can("assets.view") },
          { label: "Print labels", href: `/w/${slug}/assets/labels${place ? `?place=${place}` : ""}`, hidden: !addon || !can("assets.view") },
          { label: "Who has what", href: `/w/${slug}/assets/handovers`, hidden: !addon || !can("assets.view") },
          { label: "Asset reports", href: `/w/${slug}/reports`, hidden: !addon || !can("assets.view") },
          { label: "Download the register (PDF)", onClick: () => void downloadFile(`/api/v1/w/${slug}/fixed-assets/register-pdf/?as_at=${todayIso()}`, `asset-register-${todayIso()}.pdf`).catch((e) => toast.error(e.message)) },
          { label: "Download the register (CSV)", onClick: () => downloadCsv("asset-register.csv", [["Number", "Name", "Category", "Serial", "Tag", "Where", "Held by", "Bought", "Quantity", "Cost", "Depreciation", "Book value", "Status", "Light", "Why", "In the books"],
            ...rows.map((r) => [r.number, r.name, r.category ?? "", r.serial_number ?? "", r.tag ?? "", r.place_name ?? r.location_name ?? "", r.custodian_name ?? "", r.purchase_date ?? "",
              String(r.quantity ?? 1), r.cost ?? "0", r.accumulated_depreciation, r.book_value, r.status ?? "", r.light?.label ?? "", r.light?.reason ?? "", r.capitalised ? "Yes" : "No"])]) },
          { label: "Settings", href: `${base}/settings`, hidden: !can("fixedassets.manage") },
        ]} />} />
      {waiting > 0 && (
        <Link href={`${base}/from-bills`} className="mb-4 block rounded-md border border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-900 hover:bg-amber-100">
          {waiting} bill or expense line{waiting === 1 ? " was" : "s were"} posted to a fixed asset account but {waiting === 1 ? "isn't" : "aren't"} in the register yet. Add {waiting === 1 ? "it" : "them"} &rarr;
        </Link>
      )}
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-full max-w-xs"><Input placeholder="Search number, name, serial or tag" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="w-44"><Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any status</option>{Object.entries(ASSET_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
        {addon && <>
          <div className="w-56"><Select aria-label="Location" value={place} onChange={(e) => setPlace(e.target.value)}><option value="">Every location</option>
            {(places.data ?? []).sort((a, b) => a.path.localeCompare(b.path)).map((p) => <option key={p.id} value={p.id}>{p.path}</option>)}</Select></div>
          <div className="w-44"><Select aria-label="Availability" value={availability} onChange={(e) => setAvailability(e.target.value)}><option value="">In use or not</option>
            {Object.entries(AVAILABILITY).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
          <div className="w-44"><Select aria-label="In the books" value={books} onChange={(e) => setBooks(e.target.value)}><option value="">Books and tracked</option>
            <option value="books">In the books</option><option value="tracked">Tracked only</option></Select></div>
        </>}
      </div>
      {addon && <div className="mb-4"><LightCounts lights={lights.data} chosen={light} onChoose={setLight} /></div>}
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title={search || status || place || availability || books || light ? "Nothing matches" : "No assets yet"}>Add the vehicles, computers, furniture, machinery and equipment the business owns.</EmptyState>
        ) : (
          <><Table head={["Number", "Asset", addon ? "Where" : "Bought", "Held by", "Cost", "Depreciation", "Book value", "Status"]}>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-stone-50">
                <Td className="font-mono text-xs"><Link className="hover:underline" href={`${base}/${r.id}`}>{r.number}</Link></Td>
                <Td><Link className="font-medium hover:underline" href={`${base}/${r.id}`}>{r.name}</Link>{(r.quantity ?? 1) > 1 && <span className="text-stone-500"> &times; {r.quantity}</span>}
                  <span className="block text-xs text-stone-500">{[r.serial_number, r.tag, r.capitalised ? "" : "Tracked only"].filter(Boolean).join(" · ")}</span></Td>
                <Td className="text-xs">{addon ? (r.place_name ?? r.location_name ?? "-") : fmtDate(r.purchase_date)}</Td>
                <Td className="text-xs">{r.custodian_name ?? "-"}</Td>
                <Td className="text-right font-mono">{fmt(r.cost)}</Td>
                <Td className="text-right font-mono text-stone-600">{r.capitalised ? fmt(r.accumulated_depreciation) : "-"}</Td>
                <Td className="text-right font-mono font-medium">{r.capitalised ? fmt(r.book_value) : "-"}</Td>
                <Td className="space-x-1">{r.light && r.light.key !== "gone" && <Light light={r.light} className="mb-1 min-w-36" />}{(!r.light || r.status !== "active") && <Badge tone={ASSET_STATUS[r.status ?? "active"].tone}>{ASSET_STATUS[r.status ?? "active"].label}</Badge>}
                  {r.availability && r.availability !== "in_use" && !r.light && r.status !== "disposed" && <Badge tone={AVAILABILITY[r.availability].tone}>{AVAILABILITY[r.availability].label}</Badge>}</Td>
              </tr>
            ))}
            <tr className="bg-stone-50 font-semibold"><Td colSpan={4}>Total in the books (excluding disposed)</Td><Td className="text-right font-mono">{fmt(sum("cost"))}</Td>
              <Td className="text-right font-mono">{fmt(sum("accumulated_depreciation"))}</Td><Td className="text-right font-mono">{fmt(sum("book_value"))}</Td><Td /></tr>
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={200} /></>
        )}
      </Card>
    </div>
  );
}
