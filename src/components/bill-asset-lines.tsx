"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import toast from "react-hot-toast";

import { api, unwrap } from "@/lib/api/client";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** On a posted bill: lines charged to a fixed asset account that aren't in the asset register yet, each one click to add. */
export function BillAssetLines({ billId }: { billId: string }) {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const rows = useQuery({
    queryKey: ["asset-candidates", slug, billId], enabled: can("fixedassets.manage"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/candidates/", { params: { path: { workspace: slug }, query: { bill: billId } } })),
  });
  const add = useMutation({
    mutationFn: async (r: { kind: string; line_id: string }) => unwrap(await api.POST("/api/v1/w/{workspace}/fixed-assets/from-line/", { params: { path: { workspace: slug } }, body: { kind: r.kind as never, line_id: r.line_id } })),
    onSuccess: (a) => { toast.success(`${a.number} added to the asset register`); void qc.invalidateQueries({ queryKey: ["asset-candidates", slug] }); },
    onError: (e) => toast.error(e.message),
  });
  if (!rows.data?.length) return null;
  return (
    <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <p className="font-medium">Not in the asset register yet</p>
      <ul className="mt-1 space-y-1">
        {rows.data.map((r) => (
          <li key={r.key} className="flex flex-wrap items-center gap-2">
            <span>{r.description} ({fmt(r.amount)}, {r.account})</span>
            <button type="button" className="font-medium underline" disabled={add.isPending} onClick={() => add.mutate(r)}>Add to the register</button>
          </li>
        ))}
      </ul>
      <Link className="mt-1 inline-block text-xs underline" href={`/w/${slug}/accounting/fixed-assets`}>Open the asset register</Link>
    </div>
  );
}
