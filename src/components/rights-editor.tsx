"use client";

import { Plus, Trash2 } from "lucide-react";

import { Button, Field, Input } from "@/components/ui";

export type Right = { name: string; role: string; ipi: string; society: string; share: string };
type Loose = { name: string; role?: string; ipi?: string; society?: string; share: string };

export const rightsOf = (rows?: Loose[] | null): Right[] => (rows ?? []).map((r) => ({ name: r.name, role: r.role ?? "", ipi: r.ipi ?? "", society: r.society ?? "", share: String(Number(r.share)) }));
export const rightsBody = (rows: Right[]) => rows.filter((r) => r.name.trim()).map((r) => ({ ...r, share: r.share || "0" }));

/** Writers or publishers with their shares, as a cue sheet lists them. */
export function RightsEditor({ title, rows, onChange, role }: { title: string; rows: Right[]; onChange: (r: Right[]) => void; role?: string }) {
  const total = rows.reduce((n, r) => n + (Number(r.share) || 0), 0);
  const set = (i: number, k: keyof Right, v: string) => onChange(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">{title} {rows.length > 0 && <span className={total > 100 ? "text-red-600" : "font-normal text-stone-500"}>({total}%)</span>}</legend>
      {rows.map((r, i) => (
        <div key={i} className="grid gap-2 rounded-md border border-stone-200 p-3 sm:grid-cols-2 xl:grid-cols-[2fr_1fr_1fr_1fr_6rem_auto] xl:items-end">
          <Field label="Name"><Input value={r.name} maxLength={160} onChange={(e) => set(i, "name", e.target.value)} /></Field>
          {role !== undefined && <Field label="Role"><Input value={r.role} maxLength={40} placeholder="Composer" onChange={(e) => set(i, "role", e.target.value)} /></Field>}
          <Field label="Society"><Input value={r.society} maxLength={40} placeholder="MCSK" onChange={(e) => set(i, "society", e.target.value)} /></Field>
          <Field label="IPI number"><Input value={r.ipi} maxLength={20} onChange={(e) => set(i, "ipi", e.target.value)} /></Field>
          <Field label="Share %"><Input inputMode="decimal" value={r.share} onChange={(e) => set(i, "share", e.target.value)} /></Field>
          <Button type="button" variant="ghost" aria-label={`Remove ${r.name || "this one"}`} onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 size={14} /></Button>
        </div>
      ))}
      <Button type="button" variant="secondary" onClick={() => onChange([...rows, { name: "", role: role ?? "", ipi: "", society: "", share: rows.length ? "" : "100" }])}><Plus size={14} /> Add</Button>
    </fieldset>
  );
}
