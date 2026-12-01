"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Plus } from "lucide-react";
import Link from "next/link";
import { useState } from "react";

import { GoalBars, GoalCard } from "@/components/goal-card";
import { GoalReviews } from "@/components/goal-review";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { fmt, fmtDate } from "@/lib/format";
import { STATUS_TONE, figures } from "@/lib/goals";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

type Tab = "all" | "company" | "department" | "person" | "mine" | "reviews";

/** Goals: the company's, each department's and each person's, with how far along they are against the time gone. */
export default function GoalsPage() {
  const { slug, can } = useWorkspace();
  const [tab, setTab] = useState<Tab>("all");
  const [when, setWhen] = useState<"now" | "ended" | "all">("now");
  const [view, setView] = useState<"cards" | "list">(() => {
    try { return typeof window !== "undefined" && localStorage.getItem("goals-view") === "list" ? "list" : "cards"; } catch { return "cards"; }
  });
  const pickView = (v: "cards" | "list") => { setView(v); try { localStorage.setItem("goals-view", v); } catch { /* no storage */ } };
  const q = useQuery({
    queryKey: ["goals", slug, when, tab === "all" || tab === "mine" ? "" : tab, tab === "mine"], enabled: tab !== "reviews",
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/goals/", {
      params: { path: { workspace: slug }, query: { when, level: tab === "all" || tab === "mine" || tab === "reviews" ? undefined : tab, mine: tab === "mine" || undefined } },
    })),
  });
  const rows = q.data ?? [];
  const tabs: [Tab, string][] = [["all", "All"], ["company", "Company"], ["department", "Departments"], ["person", "People"], ["mine", "Mine"], ["reviews", "Reviews"]];
  const groups: [string, string][] = [["company", "Company goals"], ["department", "Department goals"], ["person", "Personal goals"]];
  const counts = { on_track: 0, at_risk: 0, behind: 0 } as Record<string, number>;
  for (const g of rows) if (g.status in counts) counts[g.status] += 1;
  return (
    <div className="w-full">
      <PageHeader title="Goals" guide="goals"
        description="Where the company, each department and each person mean to be by the end of a month, quarter or year. Money goals measure themselves from the books."
        actions={<Link href={`/w/${slug}/goals/new`}><Button><Plus className="h-4 w-4" /> New goal</Button></Link>} />
      <div className="mb-4 flex flex-wrap items-end gap-3 border-b border-stone-200">
        <div className="-mb-px flex gap-1 overflow-x-auto">
          {tabs.map(([k, label]) => (
            <button key={k} type="button" onClick={() => setTab(k)}
              className={clsx("shrink-0 whitespace-nowrap border-b-2 px-3 py-2 text-sm", tab === k ? "border-brand-700 font-medium text-brand-800" : "border-transparent text-stone-500 hover:text-stone-800")}>{label}</button>
          ))}
        </div>
        {tab !== "reviews" && <div className="ml-auto flex items-center gap-2 pb-2">
          <div className="flex rounded-md border border-stone-300 p-0.5 text-sm" role="group" aria-label="View">
            {(["cards", "list"] as const).map((v) => (
              <button key={v} type="button" onClick={() => pickView(v)} aria-pressed={view === v}
                className={clsx("rounded px-2.5 py-1", view === v ? "bg-brand-700 text-white" : "text-stone-600 hover:bg-stone-100")}>{v === "cards" ? "Cards" : "List"}</button>
            ))}
          </div>
          <Select aria-label="When" className="w-44" value={when} onChange={(e) => setWhen(e.target.value as typeof when)}>
            <option value="now">Running now and next</option><option value="ended">Ended</option><option value="all">All</option>
          </Select>
        </div>}
      </div>
      {tab === "reviews" ? <GoalReviews slug={slug} canManage={can("goals.manage")} /> : <>
      {when === "now" && rows.length > 0 && (
        <p className="mb-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-stone-600">
          <span><span className="font-semibold text-emerald-700">{counts.on_track}</span> on track</span>
          <span><span className="font-semibold text-amber-700">{counts.at_risk}</span> at risk</span>
          <span><span className="font-semibold text-red-700">{counts.behind}</span> behind</span>
          <span className="text-stone-500">Done is how far along each goal is; Time is how much of its period has gone. Done behind Time means it needs a push.</span>
        </p>
      )}
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : rows.length === 0 ? (
        <Card><EmptyState title={when === "ended" ? "No ended goals" : "No goals yet"}>
          Set a goal for the company, a department or yourself, and MannaBooks tracks it as the period goes.
        </EmptyState></Card>
      ) : (
        <div className="space-y-6">
          {groups.map(([level, label]) => {
            const mine = rows.filter((g) => g.level === level);
            if (!mine.length) return null;
            return (
              <section key={level}>
                <h2 className="mb-2 text-sm font-semibold text-stone-700">{label} ({mine.length})</h2>
                {view === "cards" ? (
                  <div className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">{mine.map((g) => <GoalCard key={g.id} g={g} />)}</div>
                ) : (
                  <Card>
                    <Table head={["Goal", "Whose", "Period", "Progress", "Where it is", "Status"]}>
                      {mine.map((g) => (
                        <tr key={g.id} className="hover:bg-stone-50">
                          <Td><Link className="font-medium text-brand-700 hover:underline" href={`/w/${slug}/goals/${g.id}`}>{g.title}</Link></Td>
                          <Td className="text-sm">{g.level === "company" ? "Company" : g.level === "department" ? g.department_name : g.owner_name}</Td>
                          <Td className="whitespace-nowrap text-sm">{g.period_label}<span className="block text-xs text-stone-500">{g.status === "not_started" ? `Starts ${fmtDate(g.start_date)}` : `Ends ${fmtDate(g.end_date)}`}</span></Td>
                          <Td className="min-w-56"><GoalBars g={g} /></Td>
                          <Td className="text-sm">{figures(g, fmt)}</Td>
                          <Td><Badge tone={STATUS_TONE[g.status]}>{g.status_label}</Badge></Td>
                        </tr>
                      ))}
                    </Table>
                  </Card>
                )}
              </section>
            );
          })}
        </div>
      )}
      </>}
    </div>
  );
}
