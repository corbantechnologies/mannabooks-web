"use client";

import { useQuery } from "@tanstack/react-query";

import { Field, Input, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** The currencies switched on in Currencies and exchange rates, the base one first. */
export function useActiveCurrencies() {
  const { slug, context } = useWorkspace();
  const q = useQuery({
    queryKey: ["currencies", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/currencies/", { params: { path: { workspace: slug } } })),
    staleTime: 300000,
  });
  const all = (q.data?.results ?? []).filter((c) => c.is_active !== false);
  const base = all.find((c) => c.is_base)?.code ?? context.workspace.currency ?? "KES";
  return { codes: all.map((c) => c.code), base, many: all.length > 1, list: all };
}

/** A currency picker (only when more than one currency is switched on) and, for a foreign one, the rate to use. */
export function CurrencyFields({ currency, rate, onCurrency, onRate, withRate = false, hint }: {
  currency: string; rate?: string; onCurrency: (v: string) => void; onRate?: (v: string) => void; withRate?: boolean; hint?: string;
}) {
  const { codes, base, many, list } = useActiveCurrencies();
  if (!many) return null;
  const code = currency || base;
  const latest = list.find((c) => c.code === code)?.latest_rate;
  return (
    <>
      <Field label="Currency" hint={hint}>
        <Select value={code} onChange={(e) => onCurrency(e.target.value === base ? "" : e.target.value)}>
          {codes.map((c) => <option key={c} value={c}>{c}{c === base ? " (base)" : ""}</option>)}
        </Select>
      </Field>
      {withRate && code !== base && onRate && (
        <Field label={`Rate: 1 ${code} in ${base}`} hint={latest ? `Blank: the rate recorded for the date (latest ${Number(latest)})` : "Blank: the rate recorded for the date"}>
          <Input type="number" inputMode="decimal" min="0" step="any" value={rate ?? ""} onChange={(e) => onRate(e.target.value)} />
        </Field>
      )}
    </>
  );
}
