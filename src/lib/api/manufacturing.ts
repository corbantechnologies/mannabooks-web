"use client";

import { useQuery } from "@tanstack/react-query";

import { allPages } from "./all-pages";
import { api, unwrap } from "./client";
import type { components } from "./schema";

export type Requirement = components["schemas"]["Requirement"];
export type ManufacturingSettings = components["schemas"]["ManufacturingSettings"];

export const COST_BASIS = [["batch", "Per batch"], ["unit", "Per unit made"], ["hour", "Per hour"]] as const;
export const COST_KINDS = [["labour", "Labour"], ["overhead", "Overhead"]] as const;

/** Every active recipe, for a picker. */
export function useRecipes(slug: string) {
  return useQuery({
    queryKey: ["boms", slug, "every-active"],
    queryFn: () => allPages(async (page) => unwrap(await api.GET("/api/v1/w/{workspace}/bills-of-materials/", {
      params: { path: { workspace: slug }, query: { is_active: true, page, page_size: 200 } } }))),
  });
}

export function useManufacturingSettings(slug: string) {
  return useQuery({
    queryKey: ["manufacturing-settings", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bills-of-materials/settings/", { params: { path: { workspace: slug } } })),
  });
}

/** 0.0003 stays 0.0003, and 12.500000 is 12.5. */
export function fmtQty(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? new Intl.NumberFormat("en-KE", { maximumFractionDigits: 6 }).format(n) : "0";
}

/** The same without separators, for a box to type in. */
export function plainQty(value: string | number | null | undefined): string {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toFixed(6).replace(/\.?0+$/, "") : "";
}
