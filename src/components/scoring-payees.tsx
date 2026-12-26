"use client";

import { ChevronDown, ChevronRight, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { Button, Field, Input, Select } from "@/components/ui";
import { useSuppliers } from "@/lib/api/purchasing";
import type { ScorePayee, ScoringStage } from "@/lib/api/types";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export type PayeeRow = { id: string | null; role: string; supplier_id: string; name: string; basis: "minute" | "cue"; rate: string; cap: string; after: string; needs_isrc: boolean };

const ROLES = ["Assistant composer", "Orchestrator", "Music editor", "Mix engineer", "Dolby Atmos engineer", "Session musician", "Co-producer"];

export const toPayees = (rows?: ScorePayee[]): PayeeRow[] => (rows ?? []).map((x) => ({ id: x.id ?? null, role: x.role ?? "", supplier_id: x.supplier_id ?? "", name: x.name ?? "", basis: x.basis ?? "minute",
  rate: x.rate ?? "", cap: x.cap ?? "", after: x.after ? String(x.after) : "", needs_isrc: x.needs_isrc ?? true }));
/** As the API takes them; a line nobody filled in is left out. */
export const cleanPayees = (rows: PayeeRow[]) => rows.filter((r) => r.id || r.role.trim() || r.name.trim() || r.supplier_id || r.rate).map((r) => ({
  ...r, supplier_id: r.supplier_id || null, rate: r.rate || null, cap: r.cap || null, after: r.after ? Number(r.after) : null }));

/** Everyone paid for finished cues: one folding record each. */
export function PayeesEditor({ value, onChange, currency, stages, one }: { value: PayeeRow[]; onChange: (rows: PayeeRow[]) => void; currency: string; stages: ScoringStage[]; one: string }) {
  const { slug } = useWorkspace();
  const suppliers = useSuppliers(slug);
  const list = suppliers.data?.results ?? [];
  const [open, setOpen] = useState<number | null>(null);
  const put = (n: number, patch: Partial<PayeeRow>) => onChange(value.map((x, j) => (j === n ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-2">
      {value.map((r, n) => {
        const studio = list.find((x) => x.id === r.supplier_id)?.name ?? "";
        const who = studio && r.name ? `${studio} (${r.name})` : studio || r.name;
        return (
          <div key={r.id ?? `new-${n}`} className="rounded-md border border-stone-200">
            <button type="button" aria-expanded={open === n} className="flex w-full flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2.5 text-left hover:bg-stone-50" onClick={() => setOpen(open === n ? null : n)}>
              {open === n ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              <span className="font-medium">{r.role || `Person ${n + 1}`}</span>
              <span className="text-sm text-stone-500">{[who, r.rate ? `${currency} ${fmt(r.rate)} a ${r.basis === "cue" ? one : "minute"}` : "no rate yet"].filter(Boolean).join(" · ")}</span>
            </button>
            {open === n && (
              <div className="space-y-3 border-t border-stone-100 p-3">
                <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <Field label="What they do"><Input list="payee-roles" value={r.role} maxLength={80} placeholder="Assistant composer" onChange={(e) => put(n, { role: e.target.value })} /></Field>
                  <Field label="Person's name" hint="Anyone: they needn't be a supplier"><Input value={r.name} maxLength={200} onChange={(e) => put(n, { name: e.target.value })} /></Field>
                  <Field label="Studio or supplier" hint="Blank if you pay the person directly">
                    <Select value={r.supplier_id} onChange={(e) => put(n, { supplier_id: e.target.value })}><option value="">None</option>{list.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</Select>
                  </Field>
                  <Field label="Paid"><Select value={r.basis} onChange={(e) => put(n, { basis: e.target.value as PayeeRow["basis"] })}><option value="minute">For each finished minute</option><option value="cue">For each finished {one}</option></Select></Field>
                  <Field label={`Rate a ${r.basis === "cue" ? one : "minute"} (${currency || "currency"})`}><Input inputMode="decimal" value={r.rate} onChange={(e) => put(n, { rate: e.target.value })} /></Field>
                  <Field label="Most paid in all" hint="Blank: no cap"><Input inputMode="decimal" value={r.cap} onChange={(e) => put(n, { cap: e.target.value })} /></Field>
                  <Field label={`Due once the ${one} is past`}><Select value={r.after} onChange={(e) => put(n, { after: e.target.value })}><option value="">Every stage</option>{stages.map((x) => <option key={x.id} value={x.number}>{x.position || x.number}. {x.name}</option>)}</Select></Field>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={r.needs_isrc} onChange={(e) => put(n, { needs_isrc: e.target.checked })} /> Waits for the {one}&apos;s ISRC</label>
                  <Button type="button" variant="ghost" className="text-red-600" onClick={() => { onChange(value.filter((_, j) => j !== n)); setOpen(null); }}><Trash2 size={14} /> Take off</Button>
                </div>
              </div>
            )}
          </div>
        );
      })}
      <datalist id="payee-roles">{ROLES.map((x) => <option key={x} value={x} />)}</datalist>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="button" variant="secondary" onClick={() => { onChange([...value, { id: null, role: "", supplier_id: "", name: "", basis: "minute", rate: "", cap: "", after: "", needs_isrc: true }]); setOpen(value.length); }}><Plus size={14} /> Add someone you pay</Button>
        <Link href={`/w/${slug}/purchasing/suppliers`} target="_blank" className="text-xs text-brand-700 underline">Suppliers</Link>
      </div>
    </div>
  );
}
