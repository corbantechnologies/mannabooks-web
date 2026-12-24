"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Trash2, Wifi } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { AttendancePlaces } from "@/components/attendance-places";
import { AsPage, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { WORKER_TYPES } from "@/lib/attendance";
import { TIMEZONES } from "@/lib/timezones";
import { useWorkspace, wsPath } from "@/lib/workspace";
import { useFormFlag } from "@/lib/page-form";

const t = (v?: string | null) => (v ? v.slice(0, 5) : "");

/** Settings > Attendance: every rule is HR's to set, so the business never has to ask MannaBooks. */
export default function AttendanceSettingsPage() {
  const [overrideOpen, setOverrideOpen] = useFormFlag("override");
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["attendance-settings", slug], enabled: can("attendance.manage"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/settings/", wsPath(slug))) });
  const [draft, setDraft] = useState<Record<string, unknown>>({});
  const save = useMutation({
    mutationFn: async (body: Record<string, unknown>) => unwrap(await api.PATCH("/api/v1/w/{workspace}/attendance/settings/", { ...wsPath(slug), body: body as never })),
    onSuccess: (d) => { qc.setQueryData(["attendance-settings", slug], d); void qc.invalidateQueries({ queryKey: ["attendance-me", slug] }); setDraft({}); toast.success("Saved"); },
  });
  if (!can("attendance.manage")) {
    return <div className="w-full"><Link href={`/w/${slug}/attendance`} className="text-sm text-stone-500 hover:underline">&larr; Attendance</Link>
      <p className="mt-4 rounded-md border border-stone-200 bg-white p-4 text-sm text-stone-600">Attendance settings are for HR, admins and owners.</p></div>;
  }
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const s = { ...q.data, ...draft } as typeof q.data;
  const set = (k: string, v: unknown) => setDraft((d) => ({ ...d, [k]: v }));
  const manage = can("attendance.manage");
  const types = (s.tracked_types as string[]) ?? [];
  if (overrideOpen) {
    return <AsPage guide="attendance"><OverrideForm onClose={() => setOverrideOpen(false)} /></AsPage>;
  }
  return (
    <div className="w-full space-y-5">
      <Link href={`/w/${slug}/attendance`} className="inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"><ArrowLeft className="h-4 w-4" /> Attendance</Link>
      <PageHeader title="Attendance settings" guide="attendance"
        description="The business's rules. A department or one person can have their own hours, grace and break below. Every change goes in the audit log." />

      <Card className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <p className="font-medium">{q.data.enabled ? "Attendance is on" : "Attendance is off"}</p>
          <p className="text-sm text-stone-600">{q.data.enabled ? "Staff whose time is tracked can clock in from their phone or computer." : "Set the rules, then switch it on. Attendance is part of the People add-on."}</p>
        </div>
        {manage && <Button variant={q.data.enabled ? "secondary" : "primary"} loading={save.isPending} onClick={() => save.mutate({ enabled: !q.data.enabled })}>{q.data.enabled ? "Switch off" : "Switch on"}</Button>}
      </Card>

      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); save.mutate(draft); }}>
        <fieldset disabled={!manage} className="space-y-5">
          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-sm font-semibold">Working hours</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Pattern" hint="Fixed: set start and end. Flexible: a number of hours a week, any time.">
                <Select value={s.pattern} onChange={(e) => set("pattern", e.target.value)}><option value="fixed">Fixed hours</option><option value="flexible">Flexible hours</option></Select>
              </Field>
              <Field label="Start"><Input type="time" value={t(s.start_time)} onChange={(e) => set("start_time", e.target.value)} /></Field>
              <Field label="End"><Input type="time" value={t(s.end_time)} onChange={(e) => set("end_time", e.target.value)} /></Field>
              <Field label="Hours a week" hint="Flexible hours, and the base for extra hours later"><Input type="number" min="1" step="0.5" value={String(s.weekly_hours)} onChange={(e) => set("weekly_hours", e.target.value)} /></Field>
              <Field label="Core hours from" hint="Flexible: everyone in (optional)"><Input type="time" value={t(s.core_start)} onChange={(e) => set("core_start", e.target.value || null)} /></Field>
              <Field label="Core hours to"><Input type="time" value={t(s.core_end)} onChange={(e) => set("core_end", e.target.value || null)} /></Field>
              <Field label="Grace before late (minutes)"><Input type="number" min="0" value={String(s.grace_minutes)} onChange={(e) => set("grace_minutes", Number(e.target.value))} /></Field>
            </div>
            <p className="text-xs text-stone-500">Working days follow the business&apos;s working week (Settings), or each person&apos;s own week on their employee record. Public holidays and approved leave are days off.</p>
          </Card>

          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-sm font-semibold">Breaks and forgotten clock-outs</h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Fixed unpaid break (minutes)" hint="Taken off a full day when the buttons aren't used"><Input type="number" min="0" value={String(s.break_minutes)} onChange={(e) => set("break_minutes", Number(e.target.value))} /></Field>
              <Field label="Break buttons"><Select value={s.break_buttons ? "yes" : "no"} onChange={(e) => set("break_buttons", e.target.value === "yes")}><option value="yes">Show Start and End break</option><option value="no">No buttons: fixed break only</option></Select></Field>
              <Field label="Close a forgotten clock-out after (hours)" hint="After the end time and their last activity in MannaBooks; marked No clock-out. 0: never"><Input type="number" min="0" max="24" value={String(s.auto_close_hours)} onChange={(e) => set("auto_close_hours", Number(e.target.value))} /></Field>
              <Field label="Longest day, flexible hours (hours)" hint="With no end time, a day still open is only treated as a forgotten clock-out this long after clocking in"><Input type="number" min="4" max="24" value={String(s.max_shift_hours ?? 14)} onChange={(e) => set("max_shift_hours", Number(e.target.value))} /></Field>
            </div>
          </Card>

          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-sm font-semibold">Who is tracked</h2>
            <div className="flex flex-wrap gap-2">
              {WORKER_TYPES.map(([k, label]) => {
                const on = types.includes(k);
                return (
                  <label key={k} className={`flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1 text-sm ${on ? "border-brand-600 bg-brand-50 text-brand-800" : "border-stone-200 text-stone-700"}`}>
                    <input type="checkbox" className="sr-only" checked={on} onChange={(e) => set("tracked_types", e.target.checked ? [...types, k] : types.filter((x) => x !== k))} />{label}
                  </label>
                );
              })}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Daily-waged: a full day is at least (hours)"><Input type="number" min="0" step="0.5" value={String(s.full_day_hours)} onChange={(e) => set("full_day_hours", e.target.value)} /></Field>
              <Field label="A half day is at least (hours)"><Input type="number" min="0" step="0.5" value={String(s.half_day_hours)} onChange={(e) => set("half_day_hours", e.target.value)} /></Field>
            </div>
          </Card>

          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-sm font-semibold">Where people work</h2>
            <label className="flex items-start gap-2 text-sm text-stone-700">
              <input type="checkbox" className="mt-0.5" checked={!!s.own_timezone} onChange={(e) => set("own_timezone", e.target.checked)} />
              <span>People may set their own time zone from their device (asked when it differs). Their hours, &quot;today&quot; and alerts follow their clock. Otherwise HR sets it below, for a department or a person.</span>
            </label>
            <Field label="When someone clocks in from outside the office networks and places below">
              <Select className="max-w-md" value={s.elsewhere} onChange={(e) => set("elsewhere", e.target.value)}><option value="off">Don&apos;t check: people work from anywhere</option><option value="flag">Allow it, marked Away from the office</option><option value="refuse">Refuse it</option></Select>
            </Field>
          </Card>

          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-sm font-semibold">Other ways to clock in</h2>
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <Field label="Supervisors clock their people" hint="With a reason, and marked as done by them"><Select value={s.supervisor_clocking ? "yes" : "no"} onChange={(e) => set("supervisor_clocking", e.target.value === "yes")}><option value="yes">Allowed</option><option value="no">Not allowed</option></Select></Field>
              <Field label="A phone with no connection" hint="Kept on the phone, sent when it's back online. Its time comes from the phone's clock"><Select value={s.offline} onChange={(e) => set("offline", e.target.value)}><option value="approve">Allowed, once the supervisor approves</option><option value="allow">Allowed, marked Offline</option><option value="off">Not allowed</option></Select></Field>
              <Field label="Offline: no older than (hours)"><Input type="number" min="1" max="168" value={String(s.offline_hours)} onChange={(e) => set("offline_hours", Number(e.target.value))} /></Field>
              <Field label="Kiosk PINs: digits" hint="For PINs set from now on"><Select value={String(s.pin_digits)} onChange={(e) => set("pin_digits", Number(e.target.value))}>{[4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Field>
              <Field label="Wrong PINs before a wait"><Input type="number" min="3" max="20" value={String(s.pin_tries)} onChange={(e) => set("pin_tries", Number(e.target.value))} /></Field>
              <Field label="The wait (minutes)"><Input type="number" min="1" max="1440" value={String(s.pin_wait_minutes)} onChange={(e) => set("pin_wait_minutes", Number(e.target.value))} /></Field>
            </div>
            <p className="text-xs text-stone-500">Kiosks, PINs and cards are under <Link className="text-brand-700 hover:underline" href={`/w/${slug}/attendance/kiosks`}>Kiosks, PINs and cards</Link>.</p>
          </Card>

          <Card className="space-y-3 p-4 sm:p-5">
            <h2 className="text-sm font-semibold">Extra hours</h2>
            <p className="text-sm text-stone-600">Attendance works out extra hours by the week. The supervisor or department head approves them with the month, and payroll adds them to the payslip at these rates. Check the rates against your contracts and the wages order.</p>
            <div className="grid gap-3 sm:grid-cols-4">
              <Field label="Extra after (hours a week)"><Input type="number" min="1" step="0.5" value={String(s.extra_after_hours)} onChange={(e) => set("extra_after_hours", e.target.value)} /></Field>
              <Field label="Rate on normal days (times)"><Input type="number" min="1" step="0.1" value={String(s.extra_rate)} onChange={(e) => set("extra_rate", e.target.value)} /></Field>
              <Field label="Rest days and holidays (times)"><Input type="number" min="1" step="0.1" value={String(s.rest_rate)} onChange={(e) => set("rest_rate", e.target.value)} /></Field>
              <Field label="Needs approval"><Select value={s.extra_needs_approval ? "yes" : "no"} onChange={(e) => set("extra_needs_approval", e.target.value === "yes")}><option value="yes">Yes, with the month</option><option value="no">No: count as worked</option></Select></Field>
            </div>
          </Card>

          <BreakRule value={s.alerts as unknown as AlertMap} buttons={Boolean(s.break_buttons)} onChange={(v) => set("alerts", v)} />
          <HoursVsPay value={s.alerts as unknown as AlertMap} onChange={(v) => set("alerts", v)} />
          <Alerts value={s.alerts as unknown as AlertMap} onChange={(v) => set("alerts", v)} />
        </fieldset>
        <FormError error={save.error} />
        {manage && (
          <div className="sticky bottom-0 z-10 flex justify-end gap-2 rounded-lg border border-stone-200 bg-white/95 px-4 py-3 backdrop-blur">
            <Button type="button" variant="secondary" disabled={!Object.keys(draft).length} onClick={() => setDraft({})}>Undo changes</Button>
            <Button type="submit" disabled={!Object.keys(draft).length} loading={save.isPending}>Save settings</Button>
          </div>
        )}
      </form>

      <Offices manage={manage} />
      <AttendancePlaces checking={q.data.elsewhere !== "off"} />
      <Overrides manage={manage} />
    </div>
  );
}

function Offices({ manage }: { manage: boolean }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [address, setAddress] = useState("");
  const [label, setLabel] = useState("");
  const q = useQuery({ queryKey: ["attendance-offices", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/offices/", wsPath(slug))) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ["attendance-offices", slug] }); void qc.invalidateQueries({ queryKey: ["attendance-me", slug] }); };
  const add = useMutation({
    mutationFn: async (here: boolean) => unwrap(await api.POST("/api/v1/w/{workspace}/attendance/offices/", { ...wsPath(slug), body: { address: here ? "" : address, label: label || (here ? "Office Wi-Fi" : "") } as never })),
    onSuccess: (o) => { toast.success(`${o.address} added`); setAddress(""); setLabel(""); refresh(); },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { await api.DELETE("/api/v1/w/{workspace}/attendance/offices/{id}/", { params: { path: { workspace: slug, id } } }); },
    onSuccess: refresh,
  });
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <h2 className="text-sm font-semibold">Office networks</h2>
      <p className="text-sm text-stone-600">
        Clocking in from one of these internet addresses counts as at the office. The easy way: open this page on the office Wi-Fi and click <b>Add this network</b>.
        Phones on mobile data have changing addresses, so staff need to be on the office Wi-Fi. If your provider changes the office&apos;s address, add the new one.
      </p>
      {(q.data ?? []).length === 0 ? <p className="text-sm text-stone-500">None yet.</p> : (
        <Table head={["Name", "Address", ""]}>
          {(q.data ?? []).map((o) => (
            <tr key={o.id}><Td>{o.label || "-"}</Td><Td className="font-mono">{o.address}</Td>
              <Td className="text-right">{manage && <button type="button" aria-label="Remove" className="text-stone-400 hover:text-red-600" onClick={() => remove.mutate(o.id)}><Trash2 className="h-4 w-4" /></button>}</Td></tr>
          ))}
        </Table>
      )}
      {manage && (
        <div className="flex flex-wrap items-end gap-2">
          <Button variant="secondary" loading={add.isPending && add.variables} onClick={() => add.mutate(true)}><Wifi className="h-4 w-4" /> Add this network</Button>
          <span className="text-sm text-stone-500">or</span>
          <Input className="w-40" placeholder="Name" value={label} onChange={(e) => setLabel(e.target.value)} />
          <Input className="w-48 font-mono" placeholder="41.90.1.2 or 41.90.1.0/24" value={address} onChange={(e) => setAddress(e.target.value)} />
          <Button variant="secondary" disabled={!address.trim()} loading={add.isPending && !add.variables} onClick={() => add.mutate(false)}>Add</Button>
        </div>
      )}
    </Card>
  );
}

function Overrides({ manage }: { manage: boolean }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [, setEditing] = useFormFlag("override");
  const q = useQuery({ queryKey: ["attendance-overrides", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/attendance/overrides/", wsPath(slug))) });
  const remove = useMutation({
    mutationFn: async (id: string) => { await api.DELETE("/api/v1/w/{workspace}/attendance/overrides/{id}/", { params: { path: { workspace: slug, id } } }); },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["attendance-overrides", slug] }),
  });
  const rows = q.data ?? [];
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Departments and people with their own hours</h2>
        {manage && <Button variant="secondary" onClick={() => setEditing(true)}>Add</Button>}
      </div>
      {rows.length === 0 ? <EmptyState title="Everyone follows the settings above" /> : (
        <Table head={["For", "Pattern", "Hours", "Grace", "Break", "Break rule", "Tracked", "Time zone", ""]}>
          {rows.map((o) => (
            <tr key={o.id}>
              <Td className="font-medium">{o.department_name || o.employee_name}<span className="block text-xs font-normal text-stone-500">{o.department_name ? "Department" : "Person"}</span></Td>
              <Td>{o.pattern === "flexible" ? "Flexible" : o.pattern === "fixed" ? "Fixed" : "As above"}</Td>
              <Td>{o.start_time ? `${t(o.start_time)} to ${t(o.end_time)}` : o.weekly_hours ? `${Number(o.weekly_hours)} h a week` : "As above"}</Td>
              <Td>{o.grace_minutes != null ? `${o.grace_minutes} min` : "As above"}</Td>
              <Td>{o.break_minutes != null ? `${o.break_minutes} min` : "As above"}</Td>
              <Td>{o.break_rule == null ? "As above" : o.break_rule ? "Applies" : "Doesn't apply"}</Td>
              <Td>{o.tracked == null ? "As their type" : o.tracked ? "Yes" : "No"}</Td>
              <Td className="whitespace-nowrap">{o.timezone ? o.timezone.replace(/_/g, " ") : "As above"}</Td>
              <Td className="text-right">{manage && <button type="button" aria-label="Remove" className="text-stone-400 hover:text-red-600" onClick={() => remove.mutate(o.id)}><Trash2 className="h-4 w-4" /></button>}</Td>
            </tr>
          ))}
        </Table>
      )}
    </Card>
  );
}

function OverrideForm({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [f, setF] = useState({ who: "department", id: "", pattern: "", start_time: "", end_time: "", weekly_hours: "", grace_minutes: "", break_minutes: "", tracked: "", break_rule: "", timezone: "" });
  const depts = useQuery({ queryKey: ["departments", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", wsPath(slug))) });
  const people = useQuery({
    queryKey: ["employees", slug, "picker"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 500 } as never } })),
  });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PUT("/api/v1/w/{workspace}/attendance/overrides/", {
      ...wsPath(slug),
      body: {
        department_id: f.who === "department" ? f.id : null, employee_id: f.who === "person" ? f.id : null, pattern: f.pattern as "",
        start_time: f.start_time || null, end_time: f.end_time || null, weekly_hours: f.weekly_hours || null,
        grace_minutes: f.grace_minutes === "" ? null : Number(f.grace_minutes), break_minutes: f.break_minutes === "" ? null : Number(f.break_minutes),
        tracked: f.tracked === "" ? null : f.tracked === "yes", break_rule: f.break_rule === "" ? null : f.break_rule === "yes",
        timezone: f.timezone,
      },
    })),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: ["attendance-overrides", slug] }); toast.success("Saved"); onClose(); },
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Modal open title="Own hours for a department or person" onClose={onClose} size="lg">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="For"><Select value={f.who} onChange={(e) => setF({ ...f, who: e.target.value, id: "" })}><option value="department">A department</option><option value="person">A person</option></Select></Field>
          <Field label={f.who === "department" ? "Department" : "Person"}>
            <Select required value={f.id} onChange={set("id")}>
              <option value="">Choose</option>
              {f.who === "department"
                ? (depts.data?.results ?? []).map((d) => <option key={d.id} value={d.id}>{d.name}</option>)
                : (people.data?.results ?? []).map((p) => <option key={p.id} value={p.id}>{p.full_name}</option>)}
            </Select>
          </Field>
          <Field label="Pattern"><Select value={f.pattern} onChange={set("pattern")}><option value="">As above</option><option value="fixed">Fixed hours</option><option value="flexible">Flexible hours</option></Select></Field>
          <Field label="Hours a week (flexible)"><Input type="number" min="1" step="0.5" value={f.weekly_hours} onChange={set("weekly_hours")} placeholder="As above" /></Field>
          <Field label="Start"><Input type="time" value={f.start_time} onChange={set("start_time")} /></Field>
          <Field label="End"><Input type="time" value={f.end_time} onChange={set("end_time")} /></Field>
          <Field label="Grace (minutes)"><Input type="number" min="0" value={f.grace_minutes} onChange={set("grace_minutes")} placeholder="As above" /></Field>
          <Field label="Break (minutes)"><Input type="number" min="0" value={f.break_minutes} onChange={set("break_minutes")} placeholder="As above" /></Field>
          <Field label="Break rule"><Select value={f.break_rule} onChange={set("break_rule")}><option value="">As above</option><option value="yes">Applies</option><option value="no">Doesn&apos;t apply</option></Select></Field>
          <Field label="Time zone" hint="Their hours, today and alerts follow this clock">
            <Select value={f.timezone} onChange={set("timezone")}><option value="">As above</option>{TIMEZONES.map((z) => <option key={z} value={z}>{z.replace(/_/g, " ")}</option>)}</Select>
          </Field>
          {f.who === "person" && <Field label="Track their time"><Select value={f.tracked} onChange={set("tracked")}><option value="">As their worker type</option><option value="yes">Yes</option><option value="no">No</option></Select></Field>}
        </div>
        <p className="text-xs text-stone-500">Leave a box blank to follow the level above: the department, then the business.</p>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

type AlertMap = Record<string, Record<string, string | number | boolean>>;

const ALERTS: { key: string; title: string; who: string; fields: [string, string, "minutes" | "weekday" | "time"][] }[] = [
  { key: "not_in", title: "Not clocked in", who: "The person, then their supervisor", fields: [["after_minutes", "Tell them after (minutes past start and grace)", "minutes"], ["supervisor_after_minutes", "Tell the supervisor after (minutes)", "minutes"]] },
  { key: "no_clock_out", title: "Still clocked in after the end time", who: "The person", fields: [["after_minutes", "After (minutes past the end time)", "minutes"]] },
  { key: "short_hours", title: "Flexible hours short for the week", who: "The person", fields: [["weekday", "On", "weekday"], ["at", "At", "time"]] },
  { key: "corrections", title: "A correction to decide", who: "The supervisor or department head", fields: [] },
  { key: "task_to_absent", title: "A task due today given to someone who isn't in", who: "Whoever gave the task", fields: [] },
];
const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/** Each alert: on or off, and when. They arrive by email and in the bell. */
function Alerts({ value, onChange }: { value: AlertMap; onChange: (v: AlertMap) => void }) {
  const put = (key: string, field: string, v: string | number | boolean) => onChange({ ...value, [key]: { ...value[key], [field]: v } });
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <h2 className="text-sm font-semibold">Alerts</h2>
      <p className="text-sm text-stone-600">Each arrives by email and in the bell, once. Alerts about a person go only to them and the people above them.</p>
      <ul className="divide-y divide-stone-100">
        {ALERTS.map((a) => {
          const v = value?.[a.key] ?? {};
          return (
            <li key={a.key} className="flex flex-wrap items-end gap-3 py-3">
              <label className="flex min-w-56 flex-1 items-start gap-2 text-sm">
                <input type="checkbox" className="mt-1" checked={Boolean(v.on)} onChange={(e) => put(a.key, "on", e.target.checked)} />
                <span><span className="font-medium">{a.title}</span><span className="block text-xs text-stone-500">Told: {a.who}</span></span>
              </label>
              {a.fields.map(([f, label, kind]) => (
                <Field key={f} label={label}>
                  {kind === "weekday" ? (
                    <Select value={String(v[f] ?? 4)} onChange={(e) => put(a.key, f, Number(e.target.value))}>{DAYS.map((d, i) => <option key={d} value={i}>{d}</option>)}</Select>
                  ) : kind === "time" ? (
                    <Input type="time" value={String(v[f] ?? "14:00")} onChange={(e) => put(a.key, f, e.target.value)} />
                  ) : (
                    <Input type="number" min="0" className="w-28" value={String(v[f] ?? 0)} onChange={(e) => put(a.key, f, Number(e.target.value))} />
                  )}
                </Field>
              ))}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function num(v: unknown, d: number) { const n = Number(v); return Number.isFinite(n) ? n : d; }

/** The break rule: the company's own. A reminder before a break is due, a missed one flagged, paid or unpaid. */
function BreakRule({ value, buttons, onChange }: { value: AlertMap; buttons: boolean; onChange: (v: AlertMap) => void }) {
  const r = value?.break_rule ?? {};
  const put = (field: string, v: string | number | boolean) => onChange({ ...value, break_rule: { ...r, [field]: v } });
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1" checked={Boolean(r.on)} onChange={(e) => put("on", e.target.checked)} />
        <span><span className="text-sm font-semibold">Break rule</span>
          <span className="block text-sm text-stone-600">A break after so many hours in one go. People are reminded before it&apos;s due; a missed one is flagged on their day and in Hours vs pay.
            Leave a department or person out under &ldquo;Departments and people with their own hours&rdquo;.</span></span>
      </label>
      {Boolean(r.on) && !buttons && <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Switch on the Start break and End break buttons above: without them there&apos;s no break to check.</p>}
      {Boolean(r.on) && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="A break after (hours in one go)"><Input type="number" min="1" max="16" step="0.5" value={String(num(r.after_hours, 6))} onChange={(e) => put("after_hours", Number(e.target.value))} /></Field>
          <Field label="The break is at least (minutes)"><Input type="number" min="5" max="240" value={String(num(r.min_break_minutes, 30))} onChange={(e) => put("min_break_minutes", Number(e.target.value))} /></Field>
          <Field label="Remind them before (minutes)" hint="0: no reminder"><Input type="number" min="0" max="120" value={String(num(r.remind_before_minutes, 15))} onChange={(e) => put("remind_before_minutes", Number(e.target.value))} /></Field>
          <Field label="The break is">
            <Select value={r.paid ? "paid" : "unpaid"} onChange={(e) => put("paid", e.target.value === "paid")}><option value="unpaid">Unpaid (taken off the hours)</option><option value="paid">Paid (counts as work)</option></Select>
          </Field>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={Boolean(r.tell_supervisor)} onChange={(e) => put("tell_supervisor", e.target.checked)} />
            <span>Tell their supervisor about a missed break<span className="block text-xs text-stone-500">The person is always told.</span></span></label>
          {!r.paid && (
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={Boolean(r.deduct_missed)} onChange={(e) => put("deduct_missed", e.target.checked)} />
              <span>Take a missed break off the hours anyway<span className="block text-xs text-stone-500">The break is unpaid whether it was taken or not.</span></span></label>
          )}
        </div>
      )}
    </Card>
  );
}

/** Hours against pay: an hour's worth, the weekly floor and the near-overtime line. */
function HoursVsPay({ value, onChange }: { value: AlertMap; onChange: (v: AlertMap) => void }) {
  const r = value?.hours_vs_pay ?? {};
  const put = (field: string, v: string | number | boolean) => onChange({ ...value, hours_vs_pay: { ...r, [field]: v } });
  return (
    <Card className="space-y-3 p-4 sm:p-5">
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1" checked={Boolean(r.on)} onChange={(e) => put("on", e.target.checked)} />
        <span><span className="text-sm font-semibold">Hours against pay</span>
          <span className="block text-sm text-stone-600">Each person&apos;s hours set against their salary (Attendance &gt; Hours vs pay), and every Monday a word about last week:
            under the floor, or near overtime so the work can be shared out. Nobody&apos;s pay changes: it shows, it doesn&apos;t deduct.</span></span>
      </label>
      {Boolean(r.on) && (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Field label="Hours in a month" hint="An hour is worth the salary over these"><Input type="number" min="1" max="400" value={String(num(r.monthly_hours, 160))} onChange={(e) => put("monthly_hours", Number(e.target.value))} /></Field>
          <Field label="Weekly floor (hours)" hint="0: no floor"><Input type="number" min="0" max="80" step="0.5" value={String(num(r.weekly_floor, 10))} onChange={(e) => put("weekly_floor", Number(e.target.value))} /></Field>
          <Field label="Near overtime from (hours a week)" hint="0: no warning"><Input type="number" min="0" max="100" step="0.5" value={String(num(r.near_extra_hours, 40))} onChange={(e) => put("near_extra_hours", Number(e.target.value))} /></Field>
          <label className="flex items-start gap-2 self-end text-sm"><input type="checkbox" className="mt-1" checked={Boolean(r.tell_supervisor)} onChange={(e) => put("tell_supervisor", e.target.checked)} />
            <span>Tell their supervisor too</span></label>
        </div>
      )}
    </Card>
  );
}
