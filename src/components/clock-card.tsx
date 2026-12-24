"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Coffee, LogIn, LogOut, MapPin, Wifi } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";

import { Badge, Button, Card, FormError } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { DAY_STATUS, hm, hours } from "@/lib/attendance";
import { rememberMe, stateAfter, useClock, useWaiting } from "@/lib/clock";
import { deviceTimezone, zoneCity } from "@/lib/timezones";
import { sessionsOf } from "@/components/attendance-sessions";
import { useWorkspace, wsPath } from "@/lib/workspace";

/** Clock in and out (and breaks) from your own phone or computer, with today's times. Shown only when Attendance is on and you are tracked. */
export function ClockCard({ showLink = false }: { showLink?: boolean }) {
  const { slug, context } = useWorkspace();
  const qc = useQueryClient();
  const [keptNow, setKeptNow] = useState(false);
  const q = useQuery({ queryKey: ["attendance-me", slug], refetchInterval: 60000, refetchOnWindowFocus: true, refetchOnReconnect: true, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/me/", wsPath(slug))) });
  const act = useClock(slug);
  const kept = useWaiting(slug, q.data?.employee_id);
  const business = context.workspace.name;
  useEffect(() => { if (q.data) rememberMe(slug, business, q.data); }, [q.data, slug, business]);
  const setZone = useMutation({
    mutationFn: async (timezone: string) => unwrap(await api.POST("/api/v1/w/{workspace}/attendance/my-timezone/", { ...wsPath(slug), body: { timezone } })),
    onSuccess: (r) => { toast.success(r.timezone ? `Your hours now follow ${zoneCity(r.timezone)} time` : "Back to the business's time"); void qc.invalidateQueries({ queryKey: ["attendance-me", slug] }); },
    onError: (e) => toast.error(e.message),
  });
  const me = q.data;
  if (!me?.enabled || !me.tracked) return null;
  const device = deviceTimezone();
  const zoneKept = (() => { try { return localStorage.getItem(`mb-zone-kept-${slug}`) === `${me.timezone}|${device}`; } catch { return false; } })();
  const offerZone = Boolean(me.can_set_timezone && device && device !== me.timezone && !setZone.isPending && !zoneKept && !keptNow);
  const day = me.today;
  const st = stateAfter(me.state, kept.rows);
  const status = day ? DAY_STATUS[day.status] : undefined;
  return (
    <Card className="p-4 sm:p-5">
      {offerZone && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
          <span>Your hours follow {zoneCity(me.timezone)} time, but this device is on {zoneCity(device)} time.</span>
          <span className="flex gap-2">
            <Button variant="secondary" className="px-2 py-1 text-xs" onClick={() => setZone.mutate(device)}>Use {zoneCity(device)} time</Button>
            <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => { try { localStorage.setItem(`mb-zone-kept-${slug}`, `${me.timezone}|${device}`); } catch { /* private window */ } setKeptNow(true); }}>Keep {zoneCity(me.timezone)}</Button>
          </span>
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-stone-500">{day?.shift_name ? `${day.shift_name} shift` : "Today"}{me.pattern === "fixed" && me.start_time ? `, ${me.start_time.slice(0, 5)} to ${me.end_time?.slice(0, 5)}` : `, flexible: ${Number(me.weekly_hours)} h a week`}</p>
          <p className="mt-1 text-xl font-semibold">
            {st === "out" ? "Not clocked in" : st === "done" ? "Clocked out" : st === "on_break" ? "On a break" : "Clocked in"}
            {day && me.state !== day.state ? <span className="ml-2 align-middle"><Badge tone="amber">Waiting for approval</Badge></span> : status && st !== "out" && kept.rows.length === 0 && <span className="ml-2 align-middle"><Badge tone={status[1]}>{status[0]}</Badge></span>}
          </p>
          <p className="mt-1 text-sm text-stone-600">
            {day ? sessionsOf(day.events).map((x) => `${hm(x.in)}–${x.out ? hm(x.out) : "now"}${x.outAuto ? " *" : ""}`).join(", ") : ""}
            {day && day.minutes > 0 ? ` · ${hours(day.minutes)} worked` : ""}{day && day.late_minutes > 0 ? ` · ${hours(day.late_minutes)} late` : ""}
          </p>
          <p className="mt-0.5 text-xs text-stone-500">This week: {hours(me.week_minutes)}{me.pattern === "flexible" ? ` of ${Number(me.weekly_hours)} h` : ""}</p>
        </div>
        <div className="flex flex-col items-end gap-2">
          {me.at_office != null && (
            <span className={`inline-flex items-center gap-1 text-xs ${me.at_office ? "text-emerald-700" : "text-amber-700"}`}>
              {me.at_office ? <Wifi className="h-3.5 w-3.5" /> : <MapPin className="h-3.5 w-3.5" />}{me.at_office ? "On the office network" : "Away from the office network"}
            </span>
          )}
          <div className="flex flex-wrap justify-end gap-2">
            {(st === "out" || st === "done") && <Button loading={act.isPending} onClick={() => act.mutate("in")}><LogIn className="h-4 w-4" /> {st === "done" ? "Clock in again" : "Clock in"}</Button>}
            {st === "in" && me.break_buttons && <Button variant="secondary" loading={act.isPending} onClick={() => act.mutate("break_start")}><Coffee className="h-4 w-4" /> Start break</Button>}
            {st === "on_break" && <Button variant="secondary" loading={act.isPending} onClick={() => act.mutate("break_end")}><Coffee className="h-4 w-4" /> End break</Button>}
            {(st === "in" || st === "on_break") && <Button variant="secondary" loading={act.isPending} onClick={() => act.mutate("out")}><LogOut className="h-4 w-4" /> Clock out</Button>}
          </div>
        </div>
      </div>
      {me.wants_location && <p className="mt-3 text-xs text-stone-500">Your location is checked once as you clock in or out, and only how far you are from the workplace is kept. Nothing is followed during the day.</p>}
      {kept.rows.length > 0 && (
        <ul className="mt-3 space-y-1.5 text-sm">
          {kept.rows.map((w) => (
            <li key={w.ref} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-amber-50 px-3 py-2 text-amber-900">
              <span className="min-w-0">{{ in: "Clock-in", out: "Clock-out", break_start: "Break start", break_end: "Break end" }[w.action]} at {hm(w.at)}: {w.problem ? `not recorded. ${w.problem}` : "on this device, sent once you're online"}</span>
              {w.problem && <Button variant="ghost" className="px-2 py-1 text-xs" onClick={() => kept.dismiss(w.ref)}>Dismiss</Button>}
            </li>
          ))}
        </ul>
      )}
      <FormError error={act.error} />
      {showLink && <Link href={`/w/${slug}/attendance`} className="mt-3 inline-block text-sm text-brand-700 hover:underline">My days and corrections &rarr;</Link>}
    </Card>
  );
}
