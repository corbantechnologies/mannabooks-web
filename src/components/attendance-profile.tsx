"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { PeriodPicker, periodLabel, rangeOf, type Period } from "@/components/attendance-period";
import { Sessions } from "@/components/attendance-sessions";
import { Badge, Card, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { DAY_STATUS, hours } from "@/lib/attendance";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** On the employee profile: their last two weeks of attendance, for the people who may see them. Hidden when not tracked. */
export function AttendanceProfile({ employeeId }: { employeeId: string }) {
  const { slug } = useWorkspace();
  const [per, setPer] = useState<{ period: Period; from: string; to: string }>({ period: "two_weeks", from: "", to: "" });
  const range = rangeOf(per.period, per.from, per.to);
  const q = useQuery({
    queryKey: ["attendance-days", slug, employeeId, range.from, range.to], retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/people/{employee_id}/days/", { params: { path: { workspace: slug, employee_id: employeeId }, query: { from: range.from, to: range.to } as never } })),
  });
  const days = (q.data ?? []).filter((d) => d.status !== "not_tracked");
  if (!days.length && per.period === "two_weeks") return null;
  const worked = days.filter((d) => ["in", "on_break", "gone_home", "no_clock_out", "present", "half_day"].includes(d.status)).length;
  const late = days.filter((d) => d.late_minutes > 0).length;
  const absent = days.filter((d) => d.status === "absent").length;
  return (
    <section>
      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h2 className="text-sm font-semibold">Attendance: {periodLabel(per.period).toLowerCase()}</h2>
        <PeriodPicker period={per.period} from={per.from} to={per.to} onChange={setPer} />
      </div>
      <p className="mb-2 text-sm text-stone-600">{worked} days worked · late on {late} · absent {absent} · {hours(days.reduce((a, d) => a + d.minutes, 0))} in all</p>
      <Card>
        <Table head={["Day", "Status", "In and out", "Worked"]}>
          {days.map((d) => (
            <tr key={d.day}>
              <Td className="whitespace-nowrap">{fmtDate(d.day)}</Td>
              <Td><Badge tone={DAY_STATUS[d.status]?.[1] ?? "stone"}>{DAY_STATUS[d.status]?.[0] ?? d.status}</Badge>{d.late_minutes > 0 && <span className="ml-1 text-xs text-amber-700">{hours(d.late_minutes)} late</span>}</Td>
              <Td className="text-right"><Sessions events={d.events} /></Td>
              <Td className="text-right font-mono">{d.minutes ? hours(d.minutes) : "-"}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </section>
  );
}
