"use client";

import { useQuery } from "@tanstack/react-query";

import { allPages } from "./all-pages";
import { ApiError, api, unwrap } from "./client";
import type { components } from "./schema";
import { saveBlob } from "@/lib/download";

type S = components["schemas"];
export type FixedAsset = S["FixedAsset"];
export type ReportRequest = S["ReportRequest"];
export type ReportSubmission = S["ReportSubmission"];

type Tone = "stone" | "green" | "amber" | "red" | "blue";
export const ASSET_STATUS: Record<string, { label: string; tone: Tone }> = {
  active: { label: "In use", tone: "green" }, fully_depreciated: { label: "Fully depreciated", tone: "blue" }, disposed: { label: "Sold or scrapped", tone: "stone" },
};
export const METHODS = [
  { value: "straight_line", label: "Straight line", hint: "The same amount every month over its life." },
  { value: "reducing_balance", label: "Reducing balance", hint: "A yearly percentage of what is left, so less each year (common for vehicles)." },
  { value: "none", label: "Not depreciated", hint: "For land." },
] as const;
export const REPORT_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Waiting", tone: "amber" }, in_progress: { label: "In progress", tone: "blue" }, submitted: { label: "Submitted", tone: "blue" }, late: { label: "Overdue", tone: "red" },
  accepted: { label: "Accepted", tone: "green" }, returned: { label: "Sent back", tone: "red" },
};
export const PRIORITY: Record<string, { label: string; tone: Tone }> = {
  high: { label: "High priority", tone: "red" }, normal: { label: "Normal", tone: "stone" }, low: { label: "Low priority", tone: "stone" },
};
/** "Due 14 Nov", or "Due 14 Nov by 15:00" for a task due by a time. */
export const dueText = (date: string, time?: string | null, fmt: (d: string) => string = (d) => d) => `due ${fmt(date)}${time ? ` by ${time.slice(0, 5)}` : ""}`;
export const REPORT_FREQUENCIES = [
  { value: "once", label: "Once" }, { value: "daily", label: "Every working day" }, { value: "weekly", label: "Every week" }, { value: "monthly", label: "Every month" },
] as const;

export const AVAILABILITY: Record<string, { label: string; tone: Tone }> = {
  in_use: { label: "In use", tone: "green" }, in_repair: { label: "Away for repair", tone: "amber" }, in_store: { label: "In store", tone: "blue" }, missing: { label: "Missing", tone: "red" },
};
export const CONDITIONS: [string, string][] = [["new", "New"], ["good", "Good"], ["fair", "Fair"], ["poor", "Poor"], ["broken", "Not working"]];
export const LOCATION_KINDS: [string, string][] = [["site", "Site or premises"], ["building", "Building"], ["floor", "Floor"], ["room", "Room or area"],
  ["store", "Store"], ["vehicle", "Vehicle"], ["other", "Other"]];
export const JOB_KINDS: [string, string][] = [["repair", "Repair"], ["service", "Service"], ["inspection", "Inspection"], ["upgrade", "Upgrade"]];
export const JOB_STATUS: Record<string, { label: string; tone: Tone }> = {
  reported: { label: "Reported", tone: "amber" }, sent: { label: "Away or in progress", tone: "blue" }, done: { label: "Done", tone: "green" }, cancelled: { label: "Cancelled", tone: "stone" },
};
export type AssetLight = S["AssetLight"];
export type AssetLightCount = S["AssetLightCount"];
export type AssetLocation = S["AssetLocation"];
export type AssetJob = S["AssetJob"];
export type MaintenancePlan = S["MaintenancePlan"];
export type AssetBrief = S["AssetBrief"];
export type AssetHandover = S["AssetHandover"];
export type AssetCount = S["AssetCount"];
export type AssetCountDetail = S["AssetCountDetail"];
export type AssetCountLine = S["AssetCountLine"];
export type MeterReading = S["MeterReading"];
export const HANDOVER_STATUS: Record<string, { label: string; tone: Tone }> = {
  pending: { label: "Waiting for them to confirm", tone: "amber" }, confirmed: { label: "Confirmed", tone: "green" }, paper: { label: "Signed on paper", tone: "green" },
  disputed: { label: "They say they don't have it", tone: "red" }, cancelled: { label: "Cancelled", tone: "stone" },
};
export type TaxClass = { key: string; label: string; rate: string; method: string };

/** Every asset still owned, for a picker. */
export function useAllAssets(slug: string) {
  return useQuery({
    queryKey: ["fixed-assets", slug, "picker"],
    queryFn: () => allPages(async (page) => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/", { params: { path: { workspace: slug }, query: { page, page_size: 200 } } }))),
  });
}

export function useAssetLocations(slug: string, enabled = true) {
  return useQuery({
    refetchInterval: 60_000, // lights change as faults come in
    queryKey: ["asset-locations", slug], enabled,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/locations/", { params: { path: { workspace: slug } } })),
  });
}

/** How many assets show each light. */
export function useAssetLights(slug: string, enabled = true) {
  return useQuery({
    queryKey: ["asset-lights", slug], enabled, refetchInterval: 60_000,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/lights/", { params: { path: { workspace: slug } } })),
  });
}

export function useAssetSettings(slug: string) {
  return useQuery({
    queryKey: ["asset-settings", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/settings/", { params: { path: { workspace: slug } } })),
  });
}

export function useAssetCategories(slug: string) {
  return useQuery({
    queryKey: ["asset-categories", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/fixed-assets/categories/", { params: { path: { workspace: slug } } })),
    staleTime: 5 * 60_000,
  });
}

/** POST a form with files (multipart) through the API gateway. */
export async function sendForm<T>(path: string, form: FormData): Promise<T> {
  const res = await fetch(`/api/backend${path}`, { method: "POST", body: form });
  const data = res.status === 204 ? undefined : await res.json().catch(() => undefined);
  if (!res.ok) throw new ApiError(res.status, data);
  return data as T;
}

/** Download a file the API serves (it checks who may see it). */
export async function downloadFile(path: string, filename: string): Promise<void> {
  const res = await fetch(`/api/backend${path}`);
  if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => undefined));
  await saveBlob(await res.blob(), filename || "download");
}

/** Download a file that can be large (sound, film) a few megabytes at a time, so a slow connection doesn't lose it halfway. */
export async function downloadInParts(path: string, filename: string): Promise<void> {
  const parts: Blob[] = [];
  let at = 0, total = 0;
  do {
    const res = await fetch(`/api/backend${path}`, { headers: { Range: `bytes=${at}-` } });
    if (!res.ok) throw new ApiError(res.status, await res.json().catch(() => undefined));
    const part = await res.blob();
    parts.push(part);
    if (res.status !== 206) break; // the whole file at once
    total = Number(res.headers.get("content-range")?.split("/")[1] ?? 0);
    at += part.size;
    if (!part.size) throw new Error("The download stopped. Try again.");
  } while (at < total);
  await saveBlob(new Blob(parts, { type: parts[0].type }), filename || "download");
}
