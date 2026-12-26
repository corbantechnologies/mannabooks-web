"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useState, useSyncExternalStore } from "react";
import toast from "react-hot-toast";

import { ComingUp } from "@/components/coming-up";
import { GoalsCard } from "@/components/goals-card";
import { MyDayCard } from "@/components/my-day";
import { ScoringBoardCard } from "@/components/scoring-board";
import { PeriodDashboard } from "@/components/period-dashboard";
import { SetupGuide } from "@/components/setup-guide";
import { YearCoverage } from "@/components/year-coverage";
import { WatchCard } from "@/components/watch-card";
import { TaskInsights } from "@/components/task-insights";
import { Badge, Button, Card, FormError, Modal, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useBankAccounts } from "@/lib/api/banking";
import { fmt } from "@/lib/format";
import { usePeriod } from "@/lib/period";
import { useWorkspace } from "@/lib/workspace";
import { useFormParam } from "@/lib/page-form";

/** Who can use each card: a card someone can't use is left out of their Overview and their choices. */
const CARD_PERM: Record<string, string | null> = {
  checklist: null, coming_up: null, watch: null, period: "reports.view", accounts: "banking.view", money: "banking.view", tasks: null, department_tasks: null, inbox: "inbox.view", role: null,
};

export default function OverviewPage() {
  const [formOpen] = useFormParam();
  const { slug, context, can } = useWorkspace();
  const ws = context.workspace;
  const [customising, setCustomising] = useState(false);
  const layout = useQuery({
    queryKey: ["dashboard-layout", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/dashboard/layout/", { params: { path: { workspace: slug } } })),
  });
  const allowed = (key: string) => {
    const perm = CARD_PERM[key];
    if (key === "money" && context.limited_department) return false;
    if (context.own_only && !OWN_CARDS.includes(key)) return false;  // Self-service: their own day, tasks and goals only
    if (PERFORMANCE_CARDS.includes(key) && !((context.addons_on ?? []) as string[]).includes("performance")) return false;  // the Performance add-on
    if (key === "watch") return ["reports.view", "bills.view", "banking.view"].some((c) => can(c));
    if (key === "scoring") return ((context.addons_on ?? []) as string[]).includes("scoring") && ["scoring.view", "scoring.work", "scoring.manage"].some((c) => can(c));
    return perm === null || perm === undefined || can(perm);
  };
  const cards = (layout.data?.cards ?? []).filter(allowed);
  const qc = useQueryClient();
  // hide one card from the Overview in one click; Customise brings it back
  const hide = useMutation({
    mutationFn: async (key: string) => unwrap(await api.PUT("/api/v1/w/{workspace}/dashboard/layout/", { params: { path: { workspace: slug } },
      body: { cards: (layout.data?.cards ?? []).filter((c) => c !== key) } as never })),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["dashboard-layout", slug] }); toast.success("Hidden. Bring it back with Customise."); },
    onError: (e) => toast.error(e.message),
  });

  const phone = useSyncExternalStore(onWidth, () => window.matchMedia(PHONE).matches, () => false);
  const titles = Object.fromEntries((layout.data?.available ?? []).map((c) => [c.key, c.label]));

  if (formOpen === "my-list") return <MyDayCard />;  // Edit my list, as a page
  return (
    <div className="w-full">
      <PageHeader title={ws.name} description={`You are signed in as ${context.role}.`} guide="getting-started"
        actions={<Button variant="secondary" onClick={() => setCustomising(true)}><SlidersHorizontal className="h-4 w-4" /> Customise</Button>} />

      <SetupGuide />
      <YearCoverage />

      {context.unclosed_years.length > 0 && can("fiscalyears.manage") && (
        <div className="mb-6 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {context.unclosed_years.join(", ")} {context.unclosed_years.length === 1 ? "has" : "have"} ended but {context.unclosed_years.length === 1 ? "is" : "are"} not closed yet.
          Everything still works; close the year once your accountant has finalised the books.{" "}
          <Link href={`/w/${slug}/accounting/years`} className="font-medium underline">Financial years</Link>
        </div>
      )}

      {layout.isLoading ? <Spinner /> : (
        <div className="space-y-3 md:space-y-8">
          {(phone ? [...cards].sort((a, b) => Number(MONEY_CARDS.includes(b)) - Number(MONEY_CARDS.includes(a))) : cards).map((key, i) => phone && i > 0 ? (
            <Folded key={key} title={titles[key] ?? key}><OverviewCard card={key} /></Folded>
          ) : (
            <div key={key} className="group relative">
              <button type="button" title="Hide this from my Overview" aria-label="Hide this from my Overview" disabled={hide.isPending}
                onClick={() => hide.mutate(key)}
                className="absolute -right-2 -top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full border border-stone-200 bg-white text-stone-500 shadow-sm hover:text-stone-900 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100">
                <X className="h-3.5 w-3.5" aria-hidden />
              </button>
              <OverviewCard card={key} />
            </div>
          ))}
          {cards.length === 0 && (
            <Card className="p-6 text-center text-sm text-stone-600">Your Overview is empty. Choose <b>Customise</b> to add what you want to see here.</Card>
          )}
        </div>
      )}

      {customising && layout.data && (
        <Customise current={layout.data.cards.filter(allowed)} available={layout.data.available.filter((c) => allowed(c.key))} onClose={() => setCustomising(false)} />
      )}
    </div>
  );
}

// On a phone the money comes first and is open; every other card is one line until it is tapped, and loads only then
const PHONE = "(max-width: 767px)";
const MONEY_CARDS = ["period", "accounts", "money"];
function onWidth(listener: () => void) {
  const m = window.matchMedia(PHONE);
  m.addEventListener("change", listener);
  return () => m.removeEventListener("change", listener);
}

function Folded({ title, children }: { title: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)}
        className="flex w-full items-center justify-between rounded-lg border border-stone-200 bg-white px-4 py-3 text-left text-sm font-medium text-stone-900 shadow-sm">
        {title}<ChevronDown className={`h-4 w-4 text-stone-500 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && <div className="mt-2">{children}</div>}
    </div>
  );
}

// what someone who sees only their own records (Self-service) has on the Overview
// My day and Goals are the Performance add-on
const PERFORMANCE_CARDS = ["checklist", "goals"];
const OWN_CARDS = ["checklist", "goals", "scoring", "tasks", "department_tasks", "role"];

function OverviewCard({ card }: { card: string }) {
  const { slug, context } = useWorkspace();
  switch (card) {
    case "checklist":
      return <MyDayCard />;
    case "coming_up":
      return <ComingUp compact />;
    case "watch":
      return <WatchCard />;
    case "period":
      return context.limited_department ? (
        <Link href={`/w/${slug}/accounting/reports/by-department`} className="block rounded-lg border border-stone-200 bg-white p-4 text-sm hover:border-brand-300">
          <span className="font-medium text-stone-900">{context.limited_department.name}: profit and loss</span>
          <span className="mt-1 block text-stone-600">You see {context.limited_department.name}&apos;s documents and reports. Open its profit and loss &rarr;</span>
        </Link>
      ) : <PeriodDashboard />;
    case "accounts":
      return <AccountsCard />;
    case "money":
      return <MoneyCard />;
    case "goals":
      return <GoalsCard />;
    case "scoring":
      return <ScoringBoardCard />;
    case "tasks":
      return <TaskInsights compact />;
    case "department_tasks":
      return <DepartmentTasksCard />;
    case "inbox":
      return <InboxCard />;
    case "role":
      return (
        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-stone-900">Your role</h2>
            <p className="mt-2 text-sm text-stone-700">{context.role}</p>
            {context.department && <p className="mt-1 text-sm text-stone-500">Department: {context.department}</p>}
          </Card>
          <Card className="p-5">
            <h2 className="text-sm font-semibold text-stone-900">You are in charge of</h2>
            {context.in_charge_of.length ? (
              <div className="mt-2 flex flex-wrap gap-1.5">{context.in_charge_of.map((m) => <Badge key={m} tone="green">{m}</Badge>)}</div>
            ) : <p className="mt-2 text-sm text-stone-500">No modules. Department heads are in charge of the modules their department runs.</p>}
          </Card>
        </div>
      );
    default:
      return null;
  }
}

/** Each bank, M-Pesa and cash account with what's in it now. */
function AccountsCard() {
  const { slug } = useWorkspace();
  const q = useBankAccounts(slug);
  const rows = (q.data?.results ?? []).filter((a) => a.is_active);
  const total = rows.reduce((s, a) => s + Number(a.balance), 0);
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-stone-900">Cash and bank</h2>
        <Link href={`/w/${slug}/banking`} className="text-xs font-medium text-brand-700 hover:underline">All accounts &rarr;</Link>
      </div>
      {q.isLoading ? <Spinner /> : (
        <>
          <p className="mt-2 font-mono text-2xl font-semibold text-stone-900">{fmt(total)}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {rows.map((a) => (
              <Link key={a.id} href={`/w/${slug}/banking/accounts/${a.id}`} className="flex items-center justify-between rounded-md border border-stone-100 px-3 py-2 text-sm hover:border-brand-300">
                <span className="truncate text-stone-700">{a.name}{a.below_minimum && <span className="ml-1.5 text-xs text-red-600">below minimum</span>}</span><span className={`font-mono ${Number(a.balance) < 0 || a.below_minimum ? "text-red-600" : "text-stone-900"}`}>{fmt(a.balance)}</span>
              </Link>
            ))}
          </div>
        </>
      )}
    </Card>
  );
}

/** Money in and out for the chosen year or month, with the biggest sources and uses. */
function MoneyCard() {
  const { slug } = useWorkspace();
  const { from, to, label } = usePeriod();
  const q = useQuery({
    queryKey: ["money-movements", slug, from, to, "", ""],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bank-accounts/movements/", { params: { path: { workspace: slug }, query: { from, to } } })),
  });
  const d = q.data;
  const sum = (k: "money_in" | "money_out") => (d?.accounts ?? []).reduce((s, a) => s + Number(a[k]), 0) - Number(d?.transfers ?? 0);
  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between">
        <h2 className="text-sm font-semibold text-stone-900">Money in and out · {label}</h2>
        <Link href={`/w/${slug}/banking/money`} className="text-xs font-medium text-brand-700 hover:underline">Every movement &rarr;</Link>
      </div>
      {q.isLoading || !d ? <Spinner /> : (
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          {([["Came in", sum("money_in"), d.came_from, "text-emerald-700"], ["Went out", sum("money_out"), d.went_to, "text-red-700"]] as const).map(([title, total, rows, tone]) => (
            <div key={title}>
              <p className="text-xs text-stone-500">{title}</p>
              <p className={`font-mono text-xl font-semibold ${tone}`}>{fmt(total)}</p>
              <ul className="mt-2 space-y-1 text-sm">
                {rows.slice(0, 4).map((g) => <li key={g.name} className="flex justify-between gap-2"><span className="truncate text-stone-600">{g.name}</span><span className="font-mono text-stone-900">{fmt(g.amount)}</span></li>)}
              </ul>
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}

/** Each department's open tasks: how many nobody has taken, how many are high priority or overdue. */
function DepartmentTasksCard() {
  const { slug } = useWorkspace();
  const q = useQuery({
    queryKey: ["department-tasks", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/dashboard/department-tasks/", { params: { path: { workspace: slug } } })),
  });
  const rows = q.data ?? [];
  if (q.isLoading) return <Card className="p-5"><Spinner /></Card>;
  if (!rows.length) return null;
  return (
    <Card>
      <div className="flex items-center justify-between border-b border-stone-200 px-4 py-2.5">
        <h2 className="text-sm font-semibold text-stone-900">Tasks by department</h2>
        <Link href={`/w/${slug}/tasks`} className="text-xs text-brand-700 hover:underline">Open tasks &rarr;</Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase tracking-wide text-stone-500"><tr><th className="px-4 py-2 text-left font-medium">Department</th><th className="px-3 py-2 text-right font-medium">Open</th><th className="px-3 py-2 text-right font-medium">Not taken</th><th className="px-3 py-2 text-right font-medium">High priority</th><th className="px-3 py-2 text-right font-medium">Overdue</th></tr></thead>
          <tbody className="divide-y divide-stone-100">
            {rows.map((r) => (
              <tr key={r.department_id}>
                <td className="px-4 py-2"><Link href={`/w/${slug}/departments/${r.department_id}`} className="hover:underline">{r.name}</Link></td>
                <td className="px-3 py-2 text-right font-mono">{r.open}</td>
                <td className={`px-3 py-2 text-right font-mono ${r.untaken ? "font-semibold text-amber-700" : "text-stone-400"}`}>{r.untaken}</td>
                <td className={`px-3 py-2 text-right font-mono ${r.high ? "text-red-700" : "text-stone-400"}`}>{r.high}</td>
                <td className={`px-3 py-2 text-right font-mono ${r.overdue ? "font-semibold text-red-700" : "text-stone-400"}`}>{r.overdue}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function InboxCard() {
  const { slug, context } = useWorkspace();
  return (
    <Link href={`/w/${slug}/inbox`} className="block">
      <Card className="flex items-center justify-between p-5 hover:border-brand-300">
        <div>
          <h2 className="text-sm font-semibold text-stone-900">Business inbox</h2>
          <p className="text-sm text-stone-600">Documents from other businesses waiting for you</p>
        </div>
        <span className="font-mono text-2xl font-semibold text-stone-900">{context.inbox_new}</span>
      </Card>
    </Link>
  );
}

function Customise({ current, available, onClose }: { current: string[]; available: { key: string; label: string }[]; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [cards, setCards] = useState(current);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PUT("/api/v1/w/{workspace}/dashboard/layout/", { params: { path: { workspace: slug } }, body: { cards } as never })),
    onSuccess: () => { toast.success("Overview saved"); void qc.invalidateQueries({ queryKey: ["dashboard-layout", slug] }); onClose(); },
  });
  const label = (k: string) => available.find((c) => c.key === k)?.label ?? k;
  const move = (i: number, by: number) => setCards((c) => { const n = [...c]; [n[i], n[i + by]] = [n[i + by], n[i]]; return n; });
  const off = available.filter((c) => !cards.includes(c.key));
  return (
    <Modal open title="Customise your Overview" onClose={onClose}>
      <div className="space-y-4 text-sm">
        <p className="text-stone-600">Choose what you see and in what order. It changes only your Overview, not anyone else&apos;s.</p>
        <ul className="divide-y divide-stone-100 rounded-md border border-stone-200">
          {cards.map((k, i) => (
            <li key={k} className="flex items-center gap-2 px-3 py-2">
              <span className="flex-1 text-stone-800">{label(k)}</span>
              <button type="button" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
              <button type="button" aria-label="Move down" disabled={i === cards.length - 1} onClick={() => move(i, 1)} className="rounded p-1 text-stone-500 hover:bg-stone-100 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
              <button type="button" onClick={() => setCards((c) => c.filter((x) => x !== k))} className="rounded px-2 py-1 text-xs text-red-600 hover:bg-red-50">Remove</button>
            </li>
          ))}
          {cards.length === 0 && <li className="px-3 py-2 text-stone-500">Nothing yet.</li>}
        </ul>
        {off.length > 0 && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-500">Add</p>
            <div className="flex flex-wrap gap-2">
              {off.map((c) => <button key={c.key} type="button" onClick={() => setCards((x) => [...x, c.key])} className="rounded-full border border-stone-200 px-3 py-1.5 text-stone-700 hover:border-brand-500 hover:text-brand-700">+ {c.label}</button>)}
            </div>
          </div>
        )}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button loading={save.isPending} onClick={() => save.mutate()}>Save</Button>
        </div>
      </div>
    </Modal>
  );
}
