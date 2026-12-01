"use client";

import Link from "next/link";

import { Badge } from "@/components/ui";
import { fmt, fmtDate } from "@/lib/format";
import { BAR, type GoalRow, STATUS_TONE, figures } from "@/lib/goals";
import { useWorkspace } from "@/lib/workspace";

/** Two bars: how far along the goal is, and how much of its period has gone, so you see at a glance if it is keeping up. */
export function GoalBars({ g }: { g: GoalRow }) {
  const pct = Math.min(Number(g.percent), 100);
  const time = Math.min(Number(g.time_percent), 100);
  const running = g.status !== "achieved" && g.status !== "missed" && g.status !== "dropped" && g.status !== "not_started";
  return (
    <div className="space-y-1.5">
      <div className="flex items-center gap-2" title={`${Number(g.percent).toFixed(0)}% of the target`}>
        <span className="w-12 shrink-0 text-[11px] text-stone-500">Done</span>
        <div className="h-2 flex-1 rounded-full bg-stone-100"><div className={`h-2 rounded-full ${BAR[g.status]}`} style={{ width: `${pct}%` }} /></div>
        <span className="w-9 shrink-0 text-right text-[11px] font-medium text-stone-700">{Number(g.percent).toFixed(0)}%</span>
      </div>
      {running && (
        <div className="flex items-center gap-2" title={`${time.toFixed(0)}% of the period has gone`}>
          <span className="w-12 shrink-0 text-[11px] text-stone-500">Time</span>
          <div className="h-2 flex-1 rounded-full bg-stone-100"><div className="h-2 rounded-full bg-sky-400" style={{ width: `${time}%` }} /></div>
          <span className="w-9 shrink-0 text-right text-[11px] text-stone-500">{time.toFixed(0)}%</span>
        </div>
      )}
    </div>
  );
}

/** One goal as a card: title, whose, the period, and its Done and Time bars. */
export function GoalCard({ g, compact = false }: { g: GoalRow; compact?: boolean }) {
  const { slug } = useWorkspace();
  const whose = g.level === "company" ? "Company" : g.level === "department" ? g.department_name : g.owner_name;
  return (
    <Link href={`/w/${slug}/goals/${g.id}`} className="block rounded-lg border border-stone-200 bg-white p-3 hover:border-brand-300 hover:bg-stone-50 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <p className="break-words font-medium text-stone-900">{g.title}</p>
          <p className="mt-0.5 text-xs text-stone-500">
            {whose} · {g.period_label}{!compact && g.parent_title ? ` · helps reach ${g.parent_title}` : ""}
          </p>
        </div>
        <Badge tone={STATUS_TONE[g.status]}>{g.status_label}</Badge>
      </div>
      <div className="mt-3"><GoalBars g={g} /></div>
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs text-stone-600">
        <span>{figures(g, fmt)}</span>
        <span className="text-stone-500">{g.status === "not_started" ? `Starts ${fmtDate(g.start_date)}` : `Ends ${fmtDate(g.end_date)}`}</span>
      </p>
    </Link>
  );
}
