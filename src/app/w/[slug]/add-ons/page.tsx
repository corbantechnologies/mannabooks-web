"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Briefcase, Building2, Check, CheckCircle2, FileText, Gift, Globe, Music, Smartphone, Sparkles, Target, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Badge, Button, Card, Field, FormError, Input, Modal, PageHeader, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export type AddonRow = {
  key: string; label: string; description: string; includes?: string[]; state: string; until?: string | null; writable: boolean;
  price_monthly: string; price_yearly: string; free_until?: string | null; trial_days: number; offered: boolean; included?: boolean;
};
const ICONS: Record<string, typeof Users> = { people: Users, documents: FileText, portfolios: Briefcase, groups: Building2, loyalty: Gift, store: Globe, assets: Wrench, scoring: Music, performance: Target, assistant: Sparkles };

/** What each state means to the business, in a few words. */
function stateNote(a: AddonRow): { tone: "green" | "amber" | "red" | "stone"; text: string } {
  const until = a.until ? fmtDate(a.until) : "";
  switch (a.state) {
    case "included": return { tone: "green", text: "Included in your plan" };
    case "complimentary": return { tone: "green", text: until ? `Free for you until ${until}` : "Free for you" };
    case "paid": return { tone: "green", text: `Paid until ${until}` };
    case "free": return { tone: "green", text: until ? `Free for everyone until ${until}` : "Free" };
    case "trial": return { tone: "green", text: `Free trial until ${until}` };
    case "grace": return { tone: "amber", text: `Payment due: it keeps working until ${until}` };
    case "unpaid": return { tone: "red", text: "Not paid: records can be seen, not changed" };
    default: return { tone: "stone", text: "Off" };
  }
}

/** The add-ons a business switches on for itself: each a whole part of MannaBooks, with a free trial, then paid with the plan. */
export default function AddonsPage() {
  const { slug, context, can } = useWorkspace();
  const catalog = (context.addon_catalog ?? []) as unknown as AddonRow[];
  const on = (context.workspace.addons ?? []) as string[];
  const manage = can("workspace.manage");
  const [paying, setPaying] = useState<AddonRow | null>(null);
  const save = useMutation({
    mutationFn: async (next: string[]) => unwrap(await api.PATCH("/api/v1/w/{workspace}/", { params: { path: { workspace: slug } }, body: { addons: next } as never })),
    onSuccess: () => { toast.success("Saved"); window.location.reload(); },
  });
  return (
    <div className="w-full">
      <PageHeader title="Add-ons" guide="workspace-settings"
        description="Whole parts of MannaBooks you switch on when your business needs them. Each starts with a free trial; after that it is paid with your plan. Switching one off hides it; its records stay and come back when you switch it on again." />
      <div className="grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        {catalog.map((a) => {
          const active = a.state !== "off";
          const Icon = ICONS[a.key] ?? FileText;
          const note = stateNote(a);
          const payable = manage && on.includes(a.key) && ["grace", "unpaid", "trial", "paid", "free"].includes(a.state) && Number(a.price_monthly) > 0;
          return (
            <Card key={a.key} className={`flex flex-col p-5 ${a.state === "unpaid" ? "border-red-200" : active ? "border-emerald-300" : ""}`}>
              <div className="flex items-start gap-3">
                <span className="rounded-lg bg-brand-50 p-2 text-brand-700"><Icon className="h-6 w-6" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{a.label}</h2>
                    <Badge tone={note.tone}>{active ? (a.state === "unpaid" ? "Unpaid" : "On") : "Off"}</Badge>
                  </div>
                  <p className="mt-1 text-sm text-stone-600">{a.description}</p>
                </div>
              </div>
              {a.includes && a.includes.length > 0 && (
                <ul className="mt-4 grid gap-1.5 text-sm text-stone-700 sm:grid-cols-2">
                  {a.includes.map((x) => <li key={x} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{x}</li>)}
                </ul>
              )}
              <div className="mt-4 rounded-md bg-stone-50 px-3 py-2 text-sm">
                {Number(a.price_monthly) > 0 && !a.included
                  ? <p><span className="font-semibold tabular-nums">KES {fmt(a.price_monthly)}</span> a month{Number(a.price_yearly) > 0 && <> or KES {fmt(a.price_yearly)} a year</>}</p>
                  : !a.included && <p>No charge</p>}
                <p className={note.tone === "red" ? "text-red-700" : note.tone === "amber" ? "text-amber-800" : "text-stone-600"}>
                  {active ? note.text : a.included ? "Included in your plan: switch it on to use it" : a.free_until && new Date(`${a.free_until}T23:59:59`) >= new Date() ? `Free for everyone until ${fmtDate(a.free_until)}`
                    : a.trial_days ? `${a.trial_days} days free when you first switch it on` : ""}
                </p>
              </div>
              <div className="mt-auto flex flex-wrap items-center justify-end gap-2 pt-5">
                {!manage ? <p className="text-xs text-stone-500">{active ? "On for your business." : "Ask an admin to switch it on."}</p>
                  : (
                    <>
                      {payable && <Button variant={a.state === "grace" || a.state === "unpaid" ? "primary" : "secondary"} onClick={() => setPaying(a)}>Pay for {a.label}</Button>}
                      {(on.includes(a.key) || a.offered) && (
                        <Button variant={active ? "secondary" : "primary"} loading={save.isPending}
                          onClick={() => save.mutate(on.includes(a.key) ? on.filter((x) => x !== a.key) : [...on, a.key])}>{on.includes(a.key) ? "Switch off" : `Switch on ${a.label}`}</Button>
                      )}
                    </>
                  )}
              </div>
            </Card>
          );
        })}
      </div>
      <FormError error={save.error} />
      <p className="mt-4 text-xs text-stone-500">
        Add-ons you have are added to each plan payment for the same months, so they renew together. One switched on part-way through a paid period can be paid
        for to the end of that period, by the day. {manage && <Link className="text-brand-700 underline" href={`/w/${slug}/billing`}>Plan and billing</Link>}
      </p>
      {paying && <PayAddon addon={paying} onClose={() => setPaying(null)} />}
    </div>
  );
}

function PayAddon({ addon, onClose }: { addon: AddonRow; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [months, setMonths] = useState(1);
  const [phone, setPhone] = useState("");
  const [paymentId, setPaymentId] = useState<string | null>(null);
  const path = { params: { path: { workspace: slug } } };
  const quote = useQuery({
    queryKey: ["addon-quote", slug, addon.key, months], retry: false,
    queryFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/billing/addons/quote/", { ...path, body: { addons: [addon.key], months } })),
  });
  const pay = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/billing/addons/pay/", { ...path, body: { addons: [addon.key], months, phone } })),
    onSuccess: (p) => setPaymentId(p.id),
  });
  const status = useQuery({
    queryKey: ["billing-payment", slug, paymentId], enabled: Boolean(paymentId),
    refetchInterval: (q) => (q.state.data?.status === "pending" ? 4000 : false),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/billing/payments/{id}/", { params: { path: { workspace: slug, id: paymentId! } } })),
  });
  const q = quote.data;
  const done = status.data?.status === "completed";
  return (
    <Modal open title={`Pay for ${addon.label}`} onClose={() => { if (done) window.location.reload(); onClose(); }}>
      {done ? (
        <div className="space-y-3 py-2 text-sm">
          <p className="flex items-center gap-2 text-brand-700"><Check className="h-5 w-5" /> Paid. Thank you: {addon.label} is paid until {fmtDate(status.data!.covers_to)}.</p>
          <div className="flex justify-end"><Button onClick={() => window.location.reload()}>Done</Button></div>
        </div>
      ) : paymentId ? (
        <div className="space-y-3 py-2 text-sm">
          <p className="flex items-center gap-2"><Smartphone className="h-5 w-5 text-brand-600" /> {status.data?.status === "failed" ? "The payment didn't go through. Try again." : "Check your phone and enter your M-Pesa PIN."}</p>
          {status.data?.status === "failed" && <div className="flex justify-end"><Button onClick={() => setPaymentId(null)}>Try again</Button></div>}
        </div>
      ) : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); pay.mutate(); }}>
          {q && !q.aligned && (
            <Field label="Months"><Select value={months} onChange={(e) => setMonths(Number(e.target.value))}>{[1, 2, 3, 6, 12].map((n) => <option key={n} value={n}>{n} month{n === 1 ? "" : "s"}</option>)}</Select></Field>
          )}
          {quote.error ? <FormError error={quote.error} /> : q && (
            <dl className="grid grid-cols-[1fr_auto] gap-y-1 rounded-md bg-stone-50 p-3 text-sm">
              {(q.lines as { key: string; label: string; amount: string; from: string; to: string }[]).map((l) => (
                <div key={l.key} className="contents"><dt className="text-stone-500">{l.label}, {fmtDate(l.from)} to {fmtDate(l.to)}</dt><dd className="text-right font-mono">{fmt(l.amount)}</dd></div>
              ))}
              {Number(q.discount) > 0 && <><dt className="text-brand-700">Discount</dt><dd className="text-right font-mono text-brand-700">-{fmt(q.discount)}</dd></>}
              <dt className="font-semibold">To pay (KES, VAT included)</dt><dd className="text-right font-mono font-semibold">{fmt(q.amount)}</dd>
              {q.aligned && <dd className="col-span-2 text-xs text-stone-500">Up to the end of your plan&apos;s paid period, so both renew together.</dd>}
            </dl>
          )}
          <Field label="M-Pesa phone"><Input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712 345 678" /></Field>
          <FormError error={pay.error} />
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={pay.isPending} disabled={!q}><Smartphone className="h-4 w-4" /> Send M-Pesa prompt</Button></div>
        </form>
      )}
    </Modal>
  );
}
