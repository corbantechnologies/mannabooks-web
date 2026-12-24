"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ReadingDialog, useMyAssets } from "@/components/asset-care";
import { Meta } from "@/components/document-view";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { AVAILABILITY, CONDITIONS } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** Where a label's QR code leads: what it is, and what you can do about it. */
export default function ScannedAssetPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const [reading, setReading] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);
  const q = useQuery({ queryKey: ["asset-lookup", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/lookup/", { params: { path: { workspace: slug }, query: { id } } })) });
  const mine = useMyAssets(slug);
  const counts = useQuery({
    queryKey: ["asset-counts", slug], enabled: can("assets.manage"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/counts/", { params: { path: { workspace: slug } } })),
  });
  const mark = useMutation({
    mutationFn: async (count: string) => { unwrap(await api.POST("/api/v1/w/{workspace}/assets/counts/{id}/mark/", { params: { path: { workspace: slug, id: count } }, body: { asset_id: id, found: true } as never })); return count; },
    onSuccess: (count) => { toast.success("Marked as seen"); setSeen((p) => [...p, count]); }, onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (q.error) return <ErrorState error={q.error} />;
  const a = q.data?.[0];
  if (!a) return <Card><EmptyState title="You can't open this item">It was sold or removed, or it isn&apos;t one you can see. Ask whoever looks after the equipment.</EmptyState></Card>;
  const holds = mine.data?.items.some((i) => i.id === a.id);
  const open = (counts.data ?? []).filter((c) => c.status === "open");
  return (
    <div className="w-full">
      <PageHeader title={a.name} description={[a.number, a.tag].filter(Boolean).join(" · ")} guide="fixed-assets" />
      <Card className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-4">
        <Meta label="Where">{a.place_name ?? "Not set"}</Meta>
        <Meta label="Held by">{holds ? "You" : a.custodian_name ?? "Nobody in particular"}</Meta>
        <Meta label="Condition">{CONDITIONS.find(([k]) => k === a.condition)?.[1] ?? "-"}</Meta>
        <Meta label="Now"><Badge tone={AVAILABILITY[a.availability]?.tone}>{AVAILABILITY[a.availability]?.label}</Badge></Meta>
        {a.serial_number && <Meta label="Serial number">{a.serial_number}</Meta>}
        {a.meter_unit && <Meta label="Meter">{a.meter_reading != null ? `${Number(a.meter_reading).toLocaleString("en-KE")} ${a.meter_unit}` : "No reading yet"}</Meta>}
        {a.open_jobs.length > 0 && <Meta label="Reported already">{a.open_jobs.join(", ")}</Meta>}
      </Card>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        {mine.data?.can_report && <Link href={`/w/${slug}/assets/report?asset=${a.id}`}><Button className="w-full sm:w-auto">Report a fault</Button></Link>}
        {a.meter_unit && (holds || can("assets.manage")) && <Button variant="secondary" onClick={() => setReading(true)}>Enter {a.meter_unit}</Button>}
        {can("fixedassets.view") && <Link href={`/w/${slug}/accounting/fixed-assets/${a.id}`}><Button variant="secondary" className="w-full sm:w-auto">Open its record</Button></Link>}
        {open.map((c) => <Button key={c.id} variant="secondary" disabled={seen.includes(c.id)} loading={mark.isPending} onClick={() => mark.mutate(c.id)}>{seen.includes(c.id) ? `Seen in ${c.name}` : `Seen: ${c.name}`}</Button>)}
      </div>
      {reading && <ReadingDialog asset={a} manage={can("assets.manage")} onDone={() => { setReading(false); void q.refetch(); }} onClose={() => setReading(false)} />}
    </div>
  );
}
