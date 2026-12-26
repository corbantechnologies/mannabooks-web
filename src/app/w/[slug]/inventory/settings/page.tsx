"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { type StockSettings, useStockSettings } from "@/lib/api/stock";
import { useWorkspace } from "@/lib/workspace";

/** Batches, expiry dates and bins: off until the business wants them. */
export default function StockSettingsPage() {
  const { slug } = useWorkspace();
  const q = useStockSettings(slug);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/inventory`} className="text-sm text-stone-500 hover:underline">&larr; Stock</Link>
      <PageHeader title="Stock settings" guide="batches-and-bins" description="Batches, expiry dates and bins." />
      {q.isLoading ? <Spinner /> : q.error || !q.data ? <ErrorState error={q.error} /> : <Form start={q.data} />}
    </div>
  );
}

function Form({ start }: { start: StockSettings }) {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const [f, setF] = useState({ use_batches: start.use_batches ?? false, use_bins: start.use_bins ?? false, require_batch: start.require_batch ?? true, block_expired: start.block_expired ?? true, warn_days: String(start.warn_days ?? 30) });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/stock/settings/", { params: { path: { workspace: slug } }, body: { ...f, warn_days: Number(f.warn_days) || 0 } })),
    onSuccess: () => { toast.success("Saved"); void qc.invalidateQueries({ queryKey: ["stock-settings", slug] }); },
  });
  const tick = (k: "use_batches" | "use_bins" | "require_batch" | "block_expired", label: string, hint: string) => (
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} /><span>{label}<span className="block text-xs text-stone-500">{hint}</span></span></label>
  );
  const manage = can("inventory.manage");
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <fieldset disabled={!manage} className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-4">
          <h2 className="font-semibold">Batches and expiry dates</h2>
          {tick("use_batches", "Keep batches", "Then tick Keep in batches on each product that needs it. Stock you already have stays as it is, with no batch, until you give it one.")}
          {f.use_batches && <>
            {tick("require_batch", "A delivery needs its batch number", "Off: it can be left out and filled in later.")}
            {tick("block_expired", "Expired stock can't be sold or used in production", "It can still be moved, or written off in Adjustments.")}
            <div className="max-w-xs"><Field label="Warn this many days before a batch expires" hint="People who manage stock are told once for each batch. 0: never."><Input type="number" min={0} max={365} required value={f.warn_days} onChange={(e) => setF({ ...f, warn_days: e.target.value })} /></Field></div>
          </>}
        </Card>
        <Card className="space-y-3 p-4">
          <h2 className="font-semibold">Bins and shelves</h2>
          {tick("use_bins", "Keep stock in bins", "Then tick it on each warehouse that has them, and add the bins.")}
          <p className="text-sm text-stone-600">Batches and bins say which stock and where. They don&apos;t change what stock is worth: it stays at its average cost.</p>
        </Card>
      </fieldset>
      <FormError error={save.error} />
      {manage && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save settings</Button></div>}
    </form>
  );
}
