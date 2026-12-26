"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, ErrorState, FormError, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtQty } from "@/lib/api/manufacturing";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Version = components["schemas"]["RecipeVersion"];

/** The recipe as it was each time it changed; any of them can be brought back. */
export default function RecipeVersionsPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const path = { params: { path: { workspace: slug, id } } };
  const bom = useQuery({ queryKey: ["bom", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bills-of-materials/{id}/", path)) });
  const list = useQuery({ queryKey: ["bom-versions", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bills-of-materials/{id}/versions/", path)) });
  const back = useMutation({
    mutationFn: async (v: Version) => unwrap(await api.PATCH("/api/v1/w/{workspace}/bills-of-materials/{id}/", { ...path, body: {
      output_quantity: v.output_quantity, version_note: `Back to version ${v.number}`, lines: v.lines.map((l) => ({ component_id: l.component_id, quantity: l.quantity, unit: l.unit, waste_percent: l.waste_percent })),
      costs: v.costs } as never })),
    onSuccess: (b) => {
      toast.success(`Brought back as version ${b.version}`);
      for (const k of ["boms", "bom", "bom-versions"]) void qc.invalidateQueries({ queryKey: [k, slug] });
      router.push(`/w/${slug}/manufacturing/recipes/${id}`);
    },
  });
  if (bom.isLoading || list.isLoading) return <Spinner />;
  if (bom.error || list.error) return <ErrorState error={bom.error ?? list.error} />;
  const b = bom.data!;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/manufacturing/recipes/${id}`} className="text-sm text-stone-500 hover:underline">&larr; {b.product_name}</Link>
      <PageHeader title="Recipe versions" guide="manufacturing" description="A new version is kept each time what goes into it changes. Each production order says which one it used." />
      <FormError error={back.error} />
      {list.data!.length === 0 ? <Card><EmptyState title="No earlier versions">They are kept from the next time this recipe changes.</EmptyState></Card> : (
        <div className="grid gap-4 lg:grid-cols-2">
          {list.data!.map((v) => (
            <Card key={v.number} className="min-w-0">
              <div className="flex flex-wrap items-start justify-between gap-2 p-4 pb-2">
                <div>
                  <h2 className="font-semibold">Version {v.number} {v.number === b.version && <Badge tone="green">In use</Badge>}</h2>
                  <p className="text-sm text-stone-600">{fmtDate(v.created_at)}{v.changed_by_name ? ` by ${v.changed_by_name}` : ""}. Makes {fmtQty(v.output_quantity)}{v.unit_cost ? `, ${fmt(v.unit_cost)} each then` : ""}.</p>
                  {v.note && <p className="mt-1 text-sm">{v.note}</p>}
                </div>
                {v.number !== b.version && can("manufacturing.manage") && <Button variant="secondary" loading={back.isPending && back.variables?.number === v.number}
                  onClick={() => void ask(`Use version ${v.number} again? It becomes the newest version. Orders already planned don't change.`).then((ok) => ok && back.mutate(v))}>Use this again</Button>}
              </div>
              <Table head={["Ingredient", "Quantity", "Waste"]}>
                {v.lines.map((l, i) => <tr key={i}><Td>{l.component_name}</Td><Td className="whitespace-nowrap text-right font-mono">{fmtQty(l.quantity)} {l.unit}</Td><Td className="text-right font-mono">{Number(l.waste_percent) ? `${Number(l.waste_percent)}%` : ""}</Td></tr>)}
                {v.costs.map((c, i) => <tr key={`c${i}`}><Td>{c.name}</Td><Td className="whitespace-nowrap text-right font-mono">{fmt(c.rate)} per {c.basis}{c.basis === "hour" ? `, ${fmtQty(c.hours)} hours` : ""}</Td><Td> </Td></tr>)}
              </Table>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
