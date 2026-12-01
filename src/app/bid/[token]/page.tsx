"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Button, Card, ErrorState, Field, FormError, Input, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";

/** A supplier's private link to quote on a request for quotation. No sign-in. */
export default function BidPage() {
  const { token } = useParams<{ token: string }>();
  const info = useQuery({ queryKey: ["bid", token], retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/suppliers-public/bids/{token}/", { params: { path: { token } } })) });
  const [f, setF] = useState<{ unit_price: string; lead_time_days: string; valid_until: string; note: string } | null>(null);
  const send = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/suppliers-public/bids/{token}/", { params: { path: { token } }, body: {
      unit_price: f!.unit_price, lead_time_days: f!.lead_time_days || null, valid_until: f!.valid_until || null, note: f!.note } as never })),
    onSuccess: () => void info.refetch(),
  });
  if (info.isLoading) return <div className="p-8"><Spinner /></div>;
  if (info.error || !info.data) return <div className="mx-auto max-w-lg p-8"><ErrorState error={info.error} /></div>;
  const d = info.data;
  const mine = d.my_bid as { unit_price?: string; lead_time_days?: string; note?: string } | null;
  const form = f ?? { unit_price: mine?.unit_price ?? "", lead_time_days: mine?.lead_time_days ?? "", valid_until: "", note: mine?.note ?? "" };
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <p className="text-sm text-stone-500">{d.business} asks {d.supplier} for a price</p>
      <h1 className="text-2xl font-semibold">{d.number}: {d.title}</h1>
      <Card className="space-y-1 p-4 text-sm">
        <p><span className="text-stone-500">Quantity:</span> {Number(d.quantity)} {d.unit}</p>
        {d.needed_by && <p><span className="text-stone-500">Needed by:</span> {fmtDate(d.needed_by)}</p>}
        {d.closes_on && <p><span className="text-stone-500">Bids close:</span> {fmtDate(d.closes_on)}</p>}
        {d.description && <p className="whitespace-pre-line pt-2">{d.description}</p>}
      </Card>
      {!d.open ? <Card className="p-4 text-sm text-stone-600">This request is no longer taking bids.{mine ? ` Your bid was ${Number(mine.unit_price)} a unit.` : ""}</Card> : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); if (!f) setF(form); send.mutate(); }}>
          {send.isSuccess && <Card className="flex items-center gap-2 p-3 text-sm"><CheckCircle2 className="h-4 w-4 text-emerald-600" /> Your bid is in. You can change it until bids close.</Card>}
          <Card className="grid gap-3 p-4 sm:grid-cols-3">
            <Field label="Price a unit (before VAT)"><Input type="number" inputMode="decimal" min="0" step="any" required value={form.unit_price} onChange={(e) => setF({ ...form, unit_price: e.target.value })} /></Field>
            <Field label="Delivery in (days)"><Input type="number" inputMode="numeric" min="0" value={form.lead_time_days} onChange={(e) => setF({ ...form, lead_time_days: e.target.value })} /></Field>
            <Field label="Price valid until"><Input type="date" value={form.valid_until} onChange={(e) => setF({ ...form, valid_until: e.target.value })} /></Field>
            <div className="sm:col-span-3"><Field label="Note (optional)"><Textarea rows={2} value={form.note} onChange={(e) => setF({ ...form, note: e.target.value })} /></Field></div>
          </Card>
          <FormError error={send.error} />
          <Button type="submit" loading={send.isPending}>{mine ? "Update my bid" : "Send my bid"}</Button>
        </form>
      )}
      <p className="text-center text-xs text-stone-400">Powered by MannaBooks</p>
    </main>
  );
}
