"use client";

import { Input } from "@/components/ui";

const digits = (v: string) => v.replace(/\D/g, "");

/** A length as minutes and seconds in two boxes, so nobody needs a dot or a colon, which some phone keypads leave out. `value` is in seconds; null when blank. */
export function MinutesInput({ label, hint, value, onChange, required }: { label: string; hint?: string; value: number | null; onChange: (seconds: number | null) => void; required?: boolean }) {
  const min = value === null ? "" : String(Math.floor(value / 60));
  const sec = value === null ? "" : String(value % 60);
  const put = (m: string, s: string) => onChange(m === "" && s === "" ? null : (Number(m) || 0) * 60 + Math.min(Number(s) || 0, 59));
  return (
    <fieldset className="min-w-0 space-y-1.5">
      <legend className="text-sm font-medium text-stone-700">{label}</legend>
      <div className="flex items-center gap-2 text-sm text-stone-600">
        <Input aria-label={`${label}: minutes`} inputMode="numeric" className="w-20" maxLength={4} required={required} value={min} onChange={(e) => put(digits(e.target.value), sec)} /> min
        <Input aria-label={`${label}: seconds`} inputMode="numeric" className="w-16" maxLength={2} value={sec} onChange={(e) => put(min, digits(e.target.value))} /> sec
      </div>
      {hint && <p className="text-xs text-stone-500">{hint}</p>}
    </fieldset>
  );
}
