"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { Button, Card, EmptyState, ErrorState, Field, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { useAssetCategories, useAssetLocations } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

// Sticker sheets sold in A4 packs, and a roll for a label printer. Sizes in mm.
type Size = { key: string; label: string; w: number; h: number; cols: number; rows: number; top: number; left: number; gapX: number; qr: number; font: number; roll?: boolean };
const SIZES: Size[] = [
  { key: "medium", label: "A4 sheet, 24 labels (70 × 37 mm)", w: 70, h: 37, cols: 3, rows: 8, top: 0.5, left: 0, gapX: 0, qr: 26, font: 9 },
  { key: "small", label: "A4 sheet, 65 labels (38 × 21 mm)", w: 38.1, h: 21.2, cols: 5, rows: 13, top: 10.7, left: 4.7, gapX: 2.5, qr: 15, font: 5.5 },
  { key: "large", label: "A4 sheet, 8 labels (99 × 68 mm)", w: 99.1, h: 67.7, cols: 2, rows: 4, top: 13, left: 4.6, gapX: 2.5, qr: 44, font: 13 },
  { key: "roll", label: "Label printer, one each (50 × 30 mm)", w: 50, h: 30, cols: 1, rows: 1, top: 0, left: 0, gapX: 0, qr: 22, font: 7, roll: true },
];

/** QR labels to stick on things. Scanning one with any phone opens the item. */
function Labels() {
  const { slug, context } = useWorkspace();
  const params = useSearchParams();
  const [ids, setIds] = useState(params.get("ids") ?? "");
  const [place, setPlace] = useState(params.get("place") ?? "");
  const [category, setCategory] = useState("");
  const [sizeKey, setSizeKey] = useState("medium");
  const [skip, setSkip] = useState("0");
  const places = useAssetLocations(slug);
  const categories = useAssetCategories(slug);
  const labels = useQuery({
    queryKey: ["asset-labels", slug, ids, place, category],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/labels/", { params: { path: { workspace: slug }, query: { ids: ids || undefined, place: place || undefined, category: category || undefined } } })),
  });
  const s = SIZES.find((x) => x.key === sizeKey)!;
  const rows = labels.data ?? [];
  const each = s.cols * s.rows;
  const used = s.roll ? 0 : Math.min(Math.max(Math.floor(Number(skip) || 0), 0), each - 1);
  const cells = [...Array<null>(used).fill(null), ...rows];
  const sheets = Array.from({ length: Math.ceil(cells.length / each) }, (_, i) => cells.slice(i * each, (i + 1) * each));
  const page = s.roll ? { w: s.w, h: s.h } : { w: 210, h: 297 };
  return (
    <div className="w-full">
      <style>{`@media print { @page { size: ${s.roll ? `${s.w}mm ${s.h}mm` : "A4"}; margin: 0 } html, body { background: #fff } body * { visibility: hidden } .label-sheets, .label-sheets * { visibility: visible } .label-sheets { position: absolute; left: 0; top: 0; margin: 0 !important; overflow: visible !important } .label-sheet { border: 0 !important; margin: 0 !important; break-after: page } .label-sheet:last-child { break-after: auto } }`}</style>
      <div className="print:hidden">
        <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
        <PageHeader title="Print asset labels" guide="fixed-assets" description="Each has a QR code. Scanning it with a phone opens the item, where anyone who works here can report a fault." />
        <Card className="mb-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          {ids ? <div className="text-sm"><p>{rows.length === 1 ? rows[0].name : `${rows.length} chosen items`}</p><button type="button" className="text-brand-700 underline" onClick={() => setIds("")}>Print for others too</button></div> : <>
            <Field label="Location"><Select value={place} onChange={(e) => setPlace(e.target.value)}><option value="">Everywhere</option>{[...(places.data ?? [])].sort((a, b) => a.path.localeCompare(b.path)).map((p) => <option key={p.id} value={p.id}>{p.path}</option>)}</Select></Field>
            <Field label="Category"><Select value={category} onChange={(e) => setCategory(e.target.value)}><option value="">Every category</option>{(categories.data ?? []).map((c) => <option key={c.category} value={c.category}>{c.label}</option>)}</Select></Field></>}
          <Field label="Labels"><Select value={sizeKey} onChange={(e) => setSizeKey(e.target.value)}>{SIZES.map((x) => <option key={x.key} value={x.key}>{x.label}</option>)}</Select></Field>
          {!s.roll && <Field label="Stickers already used" hint="Skips them on the first sheet."><Input type="number" min="0" max={each - 1} value={skip} onChange={(e) => setSkip(e.target.value)} /></Field>}
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <Button disabled={!rows.length} onClick={() => window.print()}>Print {rows.length} label{rows.length === 1 ? "" : "s"}</Button>
            <p className="text-sm text-stone-500">In the print window choose no margins and 100% scale. Print one sheet on plain paper first and hold it against the stickers.{rows.length === 500 ? " 500 at a time: choose a location to print the rest." : ""}</p>
          </div>
        </Card>
      </div>
      {labels.isLoading ? <Spinner /> : labels.error ? <ErrorState error={labels.error} /> : !rows.length ? <Card><EmptyState title="Nothing to print there" /></Card> : (
        <div className="label-sheets overflow-x-auto">
          {sheets.map((sheet, n) => (
            <div key={n} className="label-sheet mb-4 border border-stone-300 bg-white text-black" style={{ width: `${page.w}mm`, height: `${s.roll ? page.h : page.h - 0.5}mm`, boxSizing: "border-box", overflow: "hidden", paddingTop: `${s.top}mm`, paddingLeft: `${s.left}mm` }}>
              <div style={{ display: "grid", gridTemplateColumns: `repeat(${s.cols}, ${s.w}mm)`, gridAutoRows: `${s.h}mm`, columnGap: `${s.gapX}mm` }}>
                {sheet.map((l, i) => l === null ? <div key={i} /> : (
                  <div key={l.id} style={{ display: "flex", alignItems: "center", gap: "2mm", padding: "2mm", overflow: "hidden", fontSize: `${s.font}pt`, lineHeight: 1.2 }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- a data URI */}
                    <img src={l.qr} alt="" style={{ width: `${s.qr}mm`, height: `${s.qr}mm`, flexShrink: 0 }} />
                    <div style={{ minWidth: 0, overflow: "hidden", maxHeight: "100%" }}>
                      <p style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{l.number}</p>
                      <p style={{ overflowWrap: "anywhere", display: "-webkit-box", WebkitLineClamp: 3, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{l.name}</p>
                      {l.tag && <p>{l.tag}</p>}
                      <p style={{ color: "#555", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{context.workspace.name}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function LabelsPage() {
  return <Suspense><Labels /></Suspense>;
}
