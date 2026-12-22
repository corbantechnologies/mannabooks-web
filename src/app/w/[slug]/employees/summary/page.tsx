"use client";

import { useQuery } from "@tanstack/react-query";
import { ArrowDown, ArrowUp } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Row = {
  id: string; full_name: string; staff_number: string; job_title: string; department: string | null; department_id: string | null; status: string;
  on_leave_today: boolean; days_worked: number | null; absent: number | null; late_days: number | null; late_minutes: number | null; hours: number | null;
  no_clock_out: number | null; reports_on_time_percent: number | null; reports_missed: number; tasks_on_time_percent: number | null; tasks_open: number;
  leave_left: string; goals: number; goals_behind: number; goals_percent: number | null; advance_owed: string | null;
};

type Col = { key: keyof Row; label: string; group: string; show: (r: Row) => React.ReactNode; hint?: string; better?: "high" | "low" };

const pct = (v: number | null) => (v === null ? <span className="text-stone-400">-</span> : <span className={v >= 80 ? "text-green-700" : v >= 60 ? "text-amber-700" : "text-red-600"}>{v}%</span>);
const num = (v: number | null, bad = false) => (v === null ? <span className="text-stone-400">-</span> : <span className={bad && v > 0 ? "text-red-600" : ""}>{v}</span>);

const COLS: Col[] = [
  { key: "days_worked", label: "Days", group: "Attendance", show: (r) => num(r.days_worked), hint: "Days worked in the month", better: "high" },
  { key: "hours", label: "Hours", group: "Attendance", show: (r) => num(r.hours), better: "high" },
  { key: "late_days", label: "Late", group: "Attendance", show: (r) => <>{num(r.late_days, true)}{r.late_minutes ? <span className="block text-xs text-stone-500">{r.late_minutes} min</span> : null}</>, hint: "Days late, and minutes in all", better: "low" },
  { key: "absent", label: "Absent", group: "Attendance", show: (r) => num(r.absent, true), better: "low" },
  { key: "no_clock_out", label: "No clock-out", group: "Attendance", show: (r) => num(r.no_clock_out, true), hint: "Days closed automatically", better: "low" },
  { key: "leave_left", label: "Leave left", group: "Leave", show: (r) => <>{Number(r.leave_left)} d{r.on_leave_today && <span className="block"><Badge tone="amber">On leave</Badge></span>}</>, hint: "Annual leave days left this year" },
  { key: "reports_on_time_percent", label: "On time", group: "Work reports", show: (r) => <>{pct(r.reports_on_time_percent)}{r.reports_missed ? <span className="block text-xs text-red-600">{r.reports_missed} missed</span> : null}</>, better: "high" },
  { key: "tasks_on_time_percent", label: "On time", group: "Tasks", show: (r) => pct(r.tasks_on_time_percent), better: "high" },
  { key: "tasks_open", label: "Open", group: "Tasks", show: (r) => num(r.tasks_open) },
  { key: "goals_percent", label: "Progress", group: "Goals", show: (r) => (r.goals ? <>{r.goals_percent === null ? "-" : `${r.goals_percent}%`}<span className="block text-xs text-stone-500">{r.goals} goal{r.goals === 1 ? "" : "s"}{r.goals_behind ? `, ${r.goals_behind} behind` : ""}</span></> : <span className="text-stone-400">-</span>), better: "high" },
  { key: "advance_owed", label: "Advance owed", group: "Pay", show: (r) => (r.advance_owed === null ? <span className="text-stone-400">-</span> : Number(r.advance_owed) ? fmt(r.advance_owed) : "0") },
];

function thisMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

/** Everyone you may see, side by side: attendance and clock-ins, leave, work reports, tasks, goals. Click a name for the full profile. */
export default function EmployeeSummaryPage() {
  const { slug, context } = useWorkspace();
  // goals are the Performance add-on
  const cols = ((context.addons_on ?? []) as string[]).includes("performance") ? COLS : COLS.filter((c) => c.group !== "Goals");
  const [month, setMonth] = useState(thisMonth());
  const [dept, setDept] = useState("");
  const [find, setFind] = useState("");
  const [sort, setSort] = useState<{ key: keyof Row; desc: boolean }>({ key: "full_name", desc: false });
  const q = useQuery({
    queryKey: ["employee-summary", slug, month],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/summary/", { params: { path: { workspace: slug }, query: { month: `${month}-01` } as never } })) as unknown as Row[],
  });
  const all = useMemo(() => q.data ?? [], [q.data]);
  const departments = useMemo(() => [...new Map(all.filter((r) => r.department_id).map((r) => [r.department_id!, r.department!])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [all]);
  const rows = useMemo(() => {
    const needle = find.trim().toLowerCase();
    const list = all.filter((r) => (!dept || r.department_id === dept) && (!needle || `${r.full_name} ${r.job_title} ${r.staff_number}`.toLowerCase().includes(needle)));
    const val = (r: Row) => { const v = r[sort.key]; return v === null || v === undefined ? null : typeof v === "string" && sort.key !== "full_name" && sort.key !== "department" ? Number(v) : v; };
    return [...list].sort((a, b) => {
      const x = val(a), y = val(b);
      if (x === null && y === null) return 0;
      if (x === null) return 1;
      if (y === null) return -1;
      const c = typeof x === "string" ? x.localeCompare(String(y)) : Number(x) - Number(y);
      return sort.desc ? -c : c;
    });
  }, [all, dept, find, sort]);
  const avg = (key: keyof Row) => {
    const v = rows.map((r) => r[key]).filter((x): x is number => typeof x === "number");
    return v.length ? Math.round(v.reduce((s, x) => s + x, 0) / v.length) : null;
  };
  const total = (key: keyof Row) => rows.reduce((s, r) => s + (Number(r[key]) || 0), 0);
  const head = (key: keyof Row, label: string, hint?: string) => (
    <button type="button" title={hint} className="inline-flex items-center gap-1 whitespace-nowrap font-medium hover:text-stone-900"
      onClick={() => setSort((s) => ({ key, desc: s.key === key ? !s.desc : key !== "full_name" && key !== "department" }))}>
      {label}{sort.key === key && (sort.desc ? <ArrowDown className="h-3 w-3" /> : <ArrowUp className="h-3 w-3" />)}
    </button>
  );
  const groups = cols.reduce<{ group: string; span: number }[]>((g, c) => (g.length && g[g.length - 1].group === c.group ? (g[g.length - 1].span++, g) : [...g, { group: c.group, span: 1 }]), []);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/employees`} className="text-sm text-stone-500 hover:underline">&larr; Employees</Link>
      <PageHeader title="Employee summary" guide="employees"
        description="Everyone you look after, side by side for a month: clock-ins and attendance, leave, work reports, tasks and goals. Click a column to sort; click a name for their full profile." />
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Input type="month" aria-label="Month" className="w-44" value={month} onChange={(e) => setMonth(e.target.value || thisMonth())} />
        {departments.length > 1 && (
          <div className="w-56"><Select aria-label="Department" value={dept} onChange={(e) => setDept(e.target.value)}>
            <option value="">Every department</option>{departments.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </Select></div>
        )}
        <div className="w-full max-w-sm"><Input placeholder="Find a person" value={find} onChange={(e) => setFind(e.target.value)} /></div>
      </div>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : all.length === 0 ? (
        <Card><EmptyState title="Nobody to show">You see the people who report to you, your departments, or everyone with Employees: view.</EmptyState></Card>
      ) : (
        <>
          <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            <Tile label="People" value={String(rows.length)} note={`${rows.filter((r) => r.on_leave_today).length} on leave today`} />
            <Tile label="Late days" value={String(total("late_days"))} note={`${total("absent")} absent days`} />
            <Tile label="Forgot to clock out" value={String(total("no_clock_out"))} note="days closed automatically" />
            <Tile label="Work reports on time" value={avg("reports_on_time_percent") === null ? "-" : `${avg("reports_on_time_percent")}%`} note={`${total("reports_missed")} missed in all`} />
            <Tile label="Tasks on time" value={avg("tasks_on_time_percent") === null ? "-" : `${avg("tasks_on_time_percent")}%`} note={`${total("tasks_open")} open`} />
          </div>
          <Card className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-stone-50 text-left text-xs text-stone-600">
                <tr>
                  <th rowSpan={2} className="sticky left-0 z-10 bg-stone-50 px-3 py-2">{head("full_name", "Person")}</th>
                  {groups.map((g) => <th key={g.group} colSpan={g.span} className="border-l border-stone-200 px-3 pt-2 text-center font-semibold uppercase tracking-wide text-stone-500">{g.group}</th>)}
                </tr>
                <tr>{cols.map((c, i) => <th key={c.key} className={`px-3 py-2 ${i === 0 || cols[i - 1].group !== c.group ? "border-l border-stone-200" : ""}`}>{head(c.key, c.label, c.hint)}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-stone-50">
                    <td className="sticky left-0 z-10 bg-white px-3 py-2">
                      <Link href={`/w/${slug}/employees/${r.id}`} className="font-medium text-stone-900 hover:underline">{r.full_name}</Link>
                      <span className="block text-xs text-stone-500">{[r.job_title, r.department].filter(Boolean).join(" · ")}</span>
                    </td>
                    {cols.map((c, i) => <td key={c.key} className={`whitespace-nowrap px-3 py-2 tabular-nums ${i === 0 || cols[i - 1].group !== c.group ? "border-l border-stone-100" : ""}`}>{c.show(r)}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
          <p className="mt-2 text-xs text-stone-500">Attendance is for the month chosen (up to today). Work reports and tasks are their record so far; leave is this year&apos;s annual leave; goals are those running now.</p>
        </>
      )}
    </div>
  );
}

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return <Card className="p-4"><p className="text-xs text-stone-500">{label}</p><p className="break-words text-xl tabular-nums sm:text-2xl">{value}</p>{note && <p className="text-xs text-stone-500">{note}</p>}</Card>;
}
