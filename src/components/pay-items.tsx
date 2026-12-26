"use client";

import { Plus, Trash2 } from "lucide-react";

import { BENEFITS, type PayItem } from "@/lib/api/people";

import { Button, Input, Select } from "./ui";

/** Items ready to save: blank rows left out, "1,000" read as 1000, a % item sent as a percent. */
export function cleanPayItems(items: PayItem[]): PayItem[] {
  const num = (v: unknown) => String(v ?? "").replace(/[,\s]/g, "");
  return items.filter((i) => i.name.trim()).map((i) => (i.percent != null
    ? { ...i, name: i.name.trim(), percent: num(i.percent), amount: "0", taxable: i.taxable ?? true }
    : { ...i, name: i.name.trim(), amount: num(i.amount) || "0", taxable: i.taxable ?? true }));
}

/** Allowances (earnings) and deductions, e.g. house allowance, overtime, SACCO, salary advance. */
export function PayItemsEditor({ items, onChange, hint }: { items: PayItem[]; onChange: (items: PayItem[]) => void; hint?: string }) {
  const update = (i: number, patch: Partial<PayItem>) => onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)));
  return (
    <div className="space-y-2">
      <p className="text-sm font-medium">Allowances and deductions {hint && <span className="font-normal text-stone-500">{hint}</span>}</p>
      {items.map((item, i) => (
        <div key={i} className="grid grid-cols-[1fr_auto] items-center gap-2 border-b border-stone-100 pb-2 sm:grid-cols-[1fr_9.5rem_7rem_auto_auto] sm:border-0 sm:pb-0">
          <Input placeholder="Name" value={item.name} readOnly={!!item.advance} title={item.advance ? "Takes back a salary advance. Change the amount, or remove it to take it back next time." : undefined} onChange={(e) => update(i, { name: e.target.value })} />
          <Select value={item.kind} disabled={!!item.advance} onChange={(e) => update(i, { kind: e.target.value as PayItem["kind"] })}><option value="earning">Allowance</option><option value="deduction">Deduction</option><option value="benefit">Benefit, not cash</option></Select>
          <div className="flex items-center gap-1">
            <Input inputMode="decimal" className="text-right" placeholder={item.percent != null ? "%" : "Amount"} title={item.percent != null ? "A share of the basic salary each month" : undefined}
              value={String(item.percent != null ? item.percent : item.amount)}
              onChange={(e) => update(i, item.percent != null ? { percent: e.target.value } : { amount: e.target.value })} />
            {!item.advance && (
              <button type="button" className={`rounded px-1 text-xs ${item.percent != null ? "bg-brand-700 text-white" : "text-stone-500 hover:bg-stone-100"}`}
                title="Switch between a fixed amount and a % of the basic salary (e.g. a 10% bonus)"
                onClick={() => update(i, item.percent != null ? { percent: null } : { percent: "", amount: "0" })}>%</button>
            )}
          </div>
          {item.kind === "earning" ? (
            <label className="flex items-center gap-1 text-xs text-stone-600"><input type="checkbox" checked={item.taxable ?? true} onChange={(e) => update(i, { taxable: e.target.checked })} /> Taxed</label>
          ) : item.kind === "benefit" ? (
            <Select aria-label="Kind of benefit" title="Its value is taxed but not paid out" value={item.benefit ?? "other"} onChange={(e) => update(i, { benefit: e.target.value as PayItem["benefit"] })}>
              {BENEFITS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </Select>
          ) : <span />}
          <button type="button" aria-label="Remove" className="text-stone-400 hover:text-red-600" onClick={() => onChange(items.filter((_, n) => n !== i))}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <Button type="button" variant="ghost" className="px-2 py-1" onClick={() => onChange([...items, { name: "", kind: "earning", amount: "", taxable: true }])}><Plus className="h-4 w-4" /> Add</Button>
    </div>
  );
}
