"use client";

import type { Customer } from "@/lib/api/types";
import { fmtDate } from "@/lib/format";

import { Field, Input, Select } from "./ui";

export const OFFERS_HOW: [string, string][] = [["person", "In person"], ["phone", "By phone"], ["form", "On a form they signed"], ["message", "By message or email"],
  ["online", "On our website"], ["other", "Another way"]];
type Saved = Pick<Customer, "offers_ok" | "offers_since" | "offers_how" | "offers_stopped_on">;
export type Offers = { offers_ok: boolean; offers_how: string; offers_since: string };

export const offersFrom = (x?: Saved): Offers => ({ offers_ok: x?.offers_ok ?? false, offers_how: x?.offers_how ?? "", offers_since: x?.offers_since ?? "" });
/** What to send: a blank date means today, which the server fills in. */
export const offersBody = (o: Offers) => (o.offers_ok ? { offers_ok: true, offers_how: o.offers_how as never, offers_since: o.offers_since || null } : { offers_ok: false });

/** "Happy to receive offers", with how and when they agreed. */
export function OffersFields({ value, onChange, error }: { value: Offers; onChange: (v: Offers) => void; error?: (field: string) => string | undefined }) {
  return (
    <div className="space-y-3 rounded-md border border-stone-200 p-3">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-0.5" checked={value.offers_ok} onChange={(e) => onChange({ ...value, offers_ok: e.target.checked })} />
        <span>Happy to receive offers and news<span className="block text-xs text-stone-500">Tick it only if they said yes. Buying from you isn&apos;t a yes. Nothing is sent to them because of this tick.</span></span>
      </label>
      {value.offers_ok && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="How they agreed" error={error?.("offers_how")}>
            <Select required value={value.offers_how} onChange={(e) => onChange({ ...value, offers_how: e.target.value })}>
              <option value="">Choose</option>{OFFERS_HOW.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </Select>
          </Field>
          <Field label="When they agreed" hint="Blank: today" error={error?.("offers_since")}><Input type="date" value={value.offers_since} onChange={(e) => onChange({ ...value, offers_since: e.target.value })} /></Field>
        </div>
      )}
    </div>
  );
}

/** One line for a customer's or a lead's page. */
export function offersText(x: Saved): string {
  if (x.offers_ok) return `Yes, since ${fmtDate(x.offers_since ?? "")} (${(OFFERS_HOW.find(([k]) => k === x.offers_how)?.[1] ?? "").toLowerCase()})`;
  return x.offers_stopped_on ? `No, stopped on ${fmtDate(x.offers_stopped_on)}` : "Not asked, or said no";
}
