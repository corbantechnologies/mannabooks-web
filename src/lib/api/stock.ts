import { useQuery } from "@tanstack/react-query";

import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";

export type StockSettings = components["schemas"]["StockSettings"];
export type StockLot = components["schemas"]["StockLot"];
/** The batch and bin typed on a row of stock. */
export type LotRow = { batch_number?: string; expires_on?: string; bin_id?: string };

export function useStockSettings(slug: string) {
  return useQuery({ queryKey: ["stock-settings", slug], staleTime: 300_000, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/stock/settings/", { params: { path: { workspace: slug } } })) });
}

/** The bins in use of one warehouse. */
export function useBins(slug: string, warehouse: string, on = true) {
  return useQuery({
    queryKey: ["stock-bins", slug, warehouse], enabled: on && !!warehouse,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/stock/bins/", { params: { path: { workspace: slug }, query: { warehouse, is_active: true, page_size: 200 } } })).results,
  });
}

/** What of a row's batch and bin goes to the API: only what was filled in. */
export const lotBody = (r: LotRow) => ({ ...(r.batch_number?.trim() ? { batch_number: r.batch_number.trim(), ...(r.expires_on ? { expires_on: r.expires_on } : {}) } : {}), ...(r.bin_id ? { bin_id: r.bin_id } : {}) });
