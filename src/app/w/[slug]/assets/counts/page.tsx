"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { useAssetCategories, useAssetLocations } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Physical counts: go round, scan or tick what is there, and see what is missing or in the wrong place. */
export default function AssetCountsPage() {
  const { slug, can } = useWorkspace();
  const [starting, setStarting] = useState(false);
  const counts = useQuery({ queryKey: ["asset-counts", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/counts/", { params: { path: { workspace: slug } } })) });
  const manage = can("assets.manage");
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title="Asset counts" guide="fixed-assets" description="Check the register against what is really there. Go round with a phone or scanner; what is missing or in the wrong room is listed for you."
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Start a count", onClick: () => setStarting(true), hidden: !manage },
          { label: "Print labels", href: `/w/${slug}/assets/labels` },
        ]} />} />
      <Card>
        {counts.isLoading ? <Spinner /> : counts.error ? <ErrorState error={counts.error} /> : !counts.data!.length ? <EmptyState title="No counts yet">Start one for the whole business, a building or a single room.</EmptyState> : (
          <Table head={["Started", "Count", "Where", "Found", "Not found", "Wrong place", "Status"]}>
            {counts.data!.map((c) => (
              <tr key={c.id} className="hover:bg-stone-50">
                <Td className="whitespace-nowrap">{fmtDate(c.started_on)}</Td>
                <Td><Link className="font-medium hover:underline" href={`/w/${slug}/assets/counts/${c.id}`}>{c.name}</Link></Td>
                <Td>{c.place_name || "Everywhere"}</Td>
                <Td className="text-right font-mono">{c.tally.found} of {c.tally.expected + c.tally.extra}</Td>
                <Td className={`text-right font-mono ${c.tally.not_found ? "text-red-700" : ""}`}>{c.tally.not_found + (c.status === "open" ? 0 : c.tally.left)}</Td>
                <Td className={`text-right font-mono ${c.tally.misplaced ? "text-amber-700" : ""}`}>{c.tally.misplaced}</Td>
                <Td><Badge tone={c.status === "open" ? "amber" : "green"}>{c.status === "open" ? "Counting" : "Finished"}</Badge></Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
      {starting && <StartCount onClose={() => setStarting(false)} />}
    </div>
  );
}

function StartCount({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const router = useRouter();
  const places = useAssetLocations(slug);
  const categories = useAssetCategories(slug);
  const [f, setF] = useState({ name: `Count ${new Date().toLocaleDateString("en-KE", { month: "long", year: "numeric" })}`, place_id: "", category: "", notes: "" });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/assets/counts/", { params: { path: { workspace: slug } }, body: { ...f, place_id: f.place_id || null } as never })),
    onSuccess: (c) => router.push(`/w/${slug}/assets/counts/${c.id}`),
  });
  return (
    <Modal open title="Start a count" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name"><Input required maxLength={120} value={f.name} onChange={(e) => setF((p) => ({ ...p, name: e.target.value }))} /></Field>
        <Field label="Where" hint="With every room inside it."><Select value={f.place_id} onChange={(e) => setF((p) => ({ ...p, place_id: e.target.value }))}><option value="">Everywhere</option>{[...(places.data ?? [])].filter((p) => p.is_active).sort((a, b) => a.path.localeCompare(b.path)).map((p) => <option key={p.id} value={p.id}>{p.path}</option>)}</Select></Field>
        <Field label="Category"><Select value={f.category} onChange={(e) => setF((p) => ({ ...p, category: e.target.value }))}><option value="">Everything</option>{(categories.data ?? []).map((c) => <option key={c.category} value={c.category}>{c.label}</option>)}</Select></Field>
        <Field label="Notes (optional)"><Input value={f.notes} onChange={(e) => setF((p) => ({ ...p, notes: e.target.value }))} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Start</Button></div>
      </form>
    </Modal>
  );
}
