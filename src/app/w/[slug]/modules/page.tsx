"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Banknote, Briefcase, Building2, Check, CheckCircle2, ClipboardCheck, Clock, Factory, FileText, FolderKanban, Gift, Globe, Handshake, Landmark, MonitorSmartphone, Music, Package, Smartphone, Sparkles, Target, Truck, Wrench } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Badge, Button, Card, Field, FormError, Input, Modal, PageHeader, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

export type AddonRow = {
  key: string; label: string; description: string; includes?: string[]; state: string; until?: string | null; writable: boolean;
  price_monthly: string; price_yearly: string; free_until?: string | null; trial_days: number; offered: boolean; included?: boolean;
};
const ICONS: Record<string, typeof Clock> = { people: Clock, documents: FileText, portfolios: Briefcase, groups: Building2, loyalty: Gift, store: Globe, assets: Wrench, scoring: Music, performance: Target, assistant: Sparkles };

const PLAN_ICONS: Record<string, typeof Clock> = {
  sales: FileText, pos: MonitorSmartphone, purchasing: Truck, inventory: Package, manufacturing: Factory, banking: Landmark, people: Banknote, projects: FolderKanban,
  crm: Handshake, control: ClipboardCheck,
};
type PlanModule = { key: string; label: string; description: string };
type Group = { label: string; modules: string[]; addons: string[] };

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

function Switch({ on, label, disabled, onChange }: { on: boolean; label: string; disabled: boolean; onChange: () => void }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={onChange}
      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:opacity-60 ${on ? "bg-brand-600" : "bg-stone-300"}`}>
      <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${on ? "translate-x-[1.375rem]" : "translate-x-0.5"}`} />
    </button>
  );
}

function ModuleCard({ icon: Icon, label, description, on, tone, status, price, includes, control, children }: {
  icon: typeof Clock; label: string; description: string; on: boolean; tone: "green" | "amber" | "red" | "stone"; status: React.ReactNode; price?: React.ReactNode;
  includes?: string[]; control: React.ReactNode; children?: React.ReactNode;
}) {
  return (
    <Card className={`flex flex-col p-4 ${tone === "red" ? "border-red-200" : on ? "border-emerald-300" : ""}`}>
      <div className="flex items-start gap-3">
        <span className={`rounded-lg p-2 ${on ? "bg-brand-50 text-brand-700" : "bg-stone-100 text-stone-500"}`}><Icon className="h-5 w-5" aria-hidden /></span>
        <h3 className="min-w-0 flex-1 pt-1.5 font-semibold text-stone-900">{label}</h3>
        <div className="pt-1.5">{control}</div>
      </div>
      <p className="mt-2 text-sm text-stone-600">{description}</p>
      {includes && includes.length > 0 && (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer text-brand-700">What you get</summary>
          <ul className="mt-2 space-y-1.5 text-stone-700">
            {includes.map((x) => <li key={x} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{x}</li>)}
          </ul>
        </details>
      )}
      <div className="mt-auto pt-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-stone-100 pt-3 text-sm">
          {price && <span className="font-medium text-stone-900">{price}</span>}
          <span className={tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-800" : "text-stone-600"}>{status}</span>
        </div>
        {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
      </div>
    </Card>
  );
}

/** Every part of MannaBooks in one list, each with one switch: most come with the plan, some have a price of their own. */
export default function ModulesPage() {
  const { slug, context, can } = useWorkspace();
  const ws = context.workspace;
  const groups = (context.module_page ?? []) as unknown as Group[];
  const modules = (context.module_catalog ?? []) as unknown as PlanModule[];
  const extras = (context.addon_catalog ?? []) as unknown as AddonRow[];
  const goals = (context.goal_catalog ?? []) as unknown as { key: string; label: string; modules: string[] }[];
  const planKeys = groups.flatMap((g) => g.modules);
  const saved = (ws.modules ?? []) as string[];  // empty: every module is on
  const on = planKeys.filter((k) => !saved.length || saved.includes(k));
  const extrasOn = (ws.addons ?? []) as string[];
  const inPlan = context.subscription.modules as string[];
  const manage = can("workspace.manage");
  const [paying, setPaying] = useState<AddonRow | null>(null);
  const [goal, setGoal] = useState(ws.business_goal ?? "");
  const save = useMutation({
    mutationFn: async (body: { modules?: string[]; addons?: string[]; business_goal?: string }) =>
      unwrap(await api.PATCH("/api/v1/w/{workspace}/", { params: { path: { workspace: slug } }, body: body as never })),
    onError: (e) => toast.error(e.message),
  });
  // All of them on is stored as "all on", so modules added later switch on by themselves.
  const stored = (next: string[]) => next.length === planKeys.length ? [] : next;
  const toggleModule = (m: PlanModule) => {
    const next = on.includes(m.key) ? on.filter((k) => k !== m.key) : planKeys.filter((k) => k === m.key || on.includes(k));
    if (!next.length) { toast.error("Keep at least one module on."); return; }
    save.mutate({ modules: stored(next) }, { onSuccess: () => toast.success(`${m.label} is ${on.includes(m.key) ? "off" : "on"}`) });
  };
  const toggleExtra = (a: AddonRow) => {
    const was = extrasOn.includes(a.key);
    save.mutate({ addons: was ? extrasOn.filter((k) => k !== a.key) : [...extrasOn, a.key] }, { onSuccess: () => toast.success(`${a.label} is ${was ? "off" : "on"}`) });
  };
  const applyGoal = async () => {
    const g = goals.find((x) => x.key === goal);
    const next = planKeys.filter((k) => g?.modules.includes(k));
    if (!g || !next.length) return;
    const off = modules.filter((m) => on.includes(m.key) && !next.includes(m.key) && planKeys.includes(m.key)).map((m) => m.label);
    if (off.length && !(await ask(`This hides ${off.join(", ")}. The records stay, and you can switch any of them back on.`, { title: g.label, confirmLabel: "Switch modules" }))) return;
    save.mutate({ business_goal: goal, modules: stored(next) }, { onSuccess: () => toast.success("Modules set") });
  };
  const today = new Date();
  return (
    <div className="w-full space-y-6">
      <PageHeader title="Modules" guide="workspace-settings"
        description="Every part of MannaBooks in one place. Most come with your plan; some cost extra and start with a free period. Switching one off hides it: its records stay, and come back when you switch it on again." />
      {manage && (
        <Card className="p-4">
          <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); void applyGoal(); }}>
            <div className="w-full sm:w-96">
              <Field label="What the business mainly does"><Select value={goal} onChange={(e) => setGoal(e.target.value)}>
                <option value="">Not chosen</option>{goals.map((g) => <option key={g.key} value={g.key}>{g.label}</option>)}
              </Select></Field>
            </div>
            <Button type="submit" variant="secondary" disabled={!goal || save.isPending}>Set modules for this</Button>
            <p className="w-full text-xs text-stone-500">Switches on the plan modules that kind of business needs and hides the rest. It never switches on anything that costs extra.</p>
          </form>
        </Card>
      )}
      {groups.map((g) => (
        <section key={g.label} aria-label={g.label}>
          <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-stone-500">{g.label}</h2>
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {g.modules.map((key) => {
              const m = modules.find((x) => x.key === key);
              if (!m) return null;
              const active = on.includes(key), has = inPlan.includes(key);
              return (
                <ModuleCard key={key} icon={PLAN_ICONS[key] ?? FileText} label={m.label} description={m.description} on={active} tone={has ? "green" : "stone"}
                  status={has ? "In your plan" : <>Not in your plan: records can be seen, not changed. {manage && <Link className="text-brand-700 underline" href={`/w/${slug}/billing`}>See plans</Link>}</>}
                  control={manage ? <Switch on={active} label={m.label} disabled={save.isPending} onChange={() => toggleModule(m)} /> : <Badge tone={active ? "green" : "stone"}>{active ? "On" : "Off"}</Badge>} />
              );
            })}
            {g.addons.map((key) => {
              const a = extras.find((x) => x.key === key);
              if (!a) return null;
              const active = a.state !== "off", note = stateNote(a), mine = extrasOn.includes(key), priced = Number(a.price_monthly) > 0 && !a.included;
              const freeNow = a.free_until && new Date(`${a.free_until}T23:59:59`) >= today;
              const payable = manage && mine && ["grace", "unpaid", "trial", "paid", "free"].includes(a.state) && Number(a.price_monthly) > 0;
              return (
                <ModuleCard key={`x-${key}`} icon={ICONS[key] ?? FileText} label={a.label} description={a.description} on={active} includes={a.includes} tone={note.tone}
                  price={priced && <>Extra, KES {fmt(a.price_monthly)} a month{Number(a.price_yearly) > 0 && <span className="font-normal text-stone-500"> or {fmt(a.price_yearly)} a year</span>}</>}
                  status={active ? (a.included ? "In your plan" : note.text) : a.included ? "In your plan" : freeNow ? `Free for everyone until ${fmtDate(a.free_until!)}`
                    : a.trial_days && priced ? `${a.trial_days} days free when you first switch it on` : priced ? "" : "No charge"}
                  control={manage && (mine || a.offered) ? <Switch on={mine} label={a.label} disabled={save.isPending} onChange={() => toggleExtra(a)} /> : <Badge tone={active ? "green" : "stone"}>{active ? "On" : "Off"}</Badge>}>
                  {(payable || (key === "groups" && manage)) && (
                    <>
                      {payable && <Button variant={a.state === "grace" || a.state === "unpaid" ? "primary" : "secondary"} onClick={() => setPaying(a)}>Pay for {a.label}</Button>}
                      {key === "groups" && manage && <Link href={`/w/${slug}/company-group`}><Button variant="secondary">{ws.group_id ? "Open the group" : "Start a group"}</Button></Link>}
                    </>
                  )}
                </ModuleCard>
              );
            })}
          </div>
        </section>
      ))}
      <p className="text-xs text-stone-500">
        Accounting, reports, customers, products, suppliers, employees, the asset register and settings are always on. {!manage && "Ask an admin to switch a module on or off. "}
        Extra modules you have on are added to each plan payment for the same months, so they renew together. One switched on part-way through a paid period can be
        paid for to the end of that period, by the day. {manage && <Link className="text-brand-700 underline" href={`/w/${slug}/billing`}>Plan and billing</Link>}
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
