"use client";

import { Input, Select } from "@/components/ui";
import { type LotRow, useBins, useStockSettings } from "@/lib/api/stock";
import { useStockProducts, useWarehouses } from "@/lib/api/purchasing";

/** Which of batch and bin this business uses here. `warehouse` empty: the default warehouse. */
export function useLots(slug: string, warehouse: string) {
  const rules = useStockSettings(slug);
  const places = useWarehouses(slug);
  const products = useStockProducts(slug);
  const all = places.data?.results ?? [];
  const place = all.find((w) => w.id === warehouse) ?? (warehouse ? undefined : all.find((w) => w.is_default) ?? all[0]);
  const bins = Boolean(rules.data?.use_bins && place?.use_bins);
  const binList = useBins(slug, place?.id ?? "", bins);
  const batched = new Set(rules.data?.use_batches ? (products.data?.results ?? []).filter((p) => p.track_batches).map((p) => p.id) : []);
  return { batched, bins, binList: binList.data ?? [], any: batched.size > 0 || bins, needed: rules.data?.require_batch ?? true };
}

/** Batch number, expiry date and bin of one row. `expiry`: ask for the date (stock coming in). */
export function LotInputs({ lots, product, row, onChange, expiry, required }: {
  lots: ReturnType<typeof useLots>; product: string; row: LotRow; onChange: (patch: LotRow) => void; expiry?: boolean; required?: boolean;
}) {
  const batch = lots.batched.has(product);
  if (!product || (!batch && !lots.bins)) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      {batch && <Input className="w-36 py-1.5" aria-label="Batch number" placeholder="Batch number" maxLength={60} required={required && lots.needed} value={row.batch_number ?? ""} onChange={(e) => onChange({ batch_number: e.target.value })} />}
      {batch && expiry && <label className="flex items-center gap-1.5 text-xs text-stone-600">Expires <Input type="date" className="w-40 py-1.5" value={row.expires_on ?? ""} onChange={(e) => onChange({ expires_on: e.target.value })} /></label>}
      {lots.bins && <Select className="w-36 py-1.5" aria-label="Bin" value={row.bin_id ?? ""} onChange={(e) => onChange({ bin_id: e.target.value })}><option value="">No bin</option>{lots.binList.map((b) => <option key={b.id} value={b.id}>{b.code}</option>)}</Select>}
    </div>
  );
}
