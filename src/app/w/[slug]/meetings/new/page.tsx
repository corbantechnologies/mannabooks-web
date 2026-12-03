"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Input, PageHeader, Textarea } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { mondayOf, type Meeting } from "@/lib/api/meetings";
import { useWorkspace } from "@/lib/workspace";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

/** Call a meeting: the week, the times on offer, who comes. */
export default function NewMeetingPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const [f, setF] = useState({ title: "", purpose: "", week_of: mondayOf(), duration_minutes: "60", location: "", respond_by: "" });
  const [points, setPoints] = useState<string[]>([""]);
  const [times, setTimes] = useState<{ day: number; time: string }[]>([{ day: 0, time: "10:00" }]);
  const [who, setWho] = useState<string[]>([]);
  const [find, setFind] = useState("");
  const people = useQuery({
    queryKey: ["task-colleagues", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/colleagues/", { params: { path: { workspace: slug } } })) as unknown as { id: string; full_name: string }[],
  });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const isoAt = (day: number, time: string) => {
    const [y, m, d] = f.week_of.split("-").map(Number);
    const [hh, mm] = time.split(":").map(Number);
    return new Date(y, m - 1, d + day, hh, mm).toISOString();
  };
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/tasks/meetings/", {
      params: { path: { workspace: slug } },
      body: { ...f, duration_minutes: Number(f.duration_minutes) || 60, respond_by: f.respond_by || null, week_of: mondayOf(new Date(`${f.week_of}T00:00`)),
              times: times.filter((t) => t.time).map((t) => isoAt(t.day, t.time)), invitee_ids: who, agenda_items: points.filter((x) => x.trim()) } as never,
    })) as unknown as Meeting,
    onSuccess: (m) => { toast.success(m.status === "scheduled" ? "Meeting set. Everyone has been told." : "Meeting sent. They'll tick the times they can make."); router.push(`/w/${slug}/meetings/${m.id}`); },
  });
  const list = (people.data ?? []).filter((p) => !find || p.full_name.toLowerCase().includes(find.toLowerCase()));
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/meetings`} className="text-sm text-stone-500 hover:underline">&larr; Meetings</Link>
      <PageHeader title="New meeting" guide="meetings" description="Offer one time to set it straight away, or several for them to choose from." />
      <form className="grid gap-4 lg:grid-cols-2" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Card className="space-y-3 p-4">
          <Field label="Title" error={fieldError(save.error, "title")}><Input required maxLength={200} value={f.title} onChange={set("title")} placeholder="e.g. Weekly sales review" /></Field>
          <Field label="Purpose" hint="What the meeting should decide or achieve."><Textarea rows={2} value={f.purpose} onChange={set("purpose")} placeholder="e.g. Agree the January targets for each branch" /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Week of" hint="Any day in the week"><Input type="date" required value={f.week_of} onChange={set("week_of")} /></Field>
            <Field label="Minutes"><Input type="number" min={5} max={600} value={f.duration_minutes} onChange={set("duration_minutes")} /></Field>
            <Field label="Answer by (optional)"><Input type="date" value={f.respond_by} onChange={set("respond_by")} /></Field>
          </div>
          <Field label="Where (optional)"><Input maxLength={200} value={f.location} onChange={set("location")} placeholder="Boardroom, or the video link" /></Field>
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-700">Agenda: the core points</p>
            <p className="text-xs text-stone-500">The people invited can add their own points before the meeting.</p>
            {points.map((x, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 text-right text-xs text-stone-500">{i + 1}.</span>
                <Input maxLength={300} value={x} placeholder={i === 0 ? "e.g. Last month's figures" : "Another point"}
                  onChange={(e) => setPoints((ps) => ps.map((p, j) => (j === i ? e.target.value : p)))}
                  onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); setPoints((ps) => [...ps.slice(0, i + 1), "", ...ps.slice(i + 1)]); } }} />
                {points.length > 1 && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => setPoints((ps) => ps.filter((_, j) => j !== i))}>Remove</button>}
              </div>
            ))}
            <Button type="button" variant="secondary" onClick={() => setPoints((ps) => [...ps, ""])}>Add a point</Button>
          </div>
          <div className="space-y-2">
            <p className="text-sm font-medium text-stone-700">Times on offer</p>
            {times.map((t, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <select aria-label="Day" className="rounded-md border border-stone-300 px-2 py-1.5 text-sm" value={t.day} onChange={(e) => setTimes((ts) => ts.map((x, j) => (j === i ? { ...x, day: Number(e.target.value) } : x)))}>
                  {DAYS.map((d, n) => <option key={d} value={n}>{d}</option>)}
                </select>
                <input aria-label="Time" type="time" className="rounded-md border border-stone-300 px-2 py-1.5 text-sm" value={t.time} onChange={(e) => setTimes((ts) => ts.map((x, j) => (j === i ? { ...x, time: e.target.value } : x)))} />
                {times.length > 1 && <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => setTimes((ts) => ts.filter((_, j) => j !== i))}>Remove</button>}
              </div>
            ))}
            {times.length < 12 && <Button type="button" variant="secondary" onClick={() => setTimes((ts) => [...ts, { day: Math.min(6, (ts[ts.length - 1]?.day ?? -1) + 1), time: ts[ts.length - 1]?.time ?? "10:00" }])}>Add a time</Button>}
          </div>
        </Card>
        <Card className="space-y-3 p-4">
          <p className="text-sm font-medium text-stone-700">Who comes ({who.length})</p>
          <Input placeholder="Find someone" value={find} onChange={(e) => setFind(e.target.value)} />
          <div className="max-h-96 space-y-1 overflow-y-auto">
            {list.map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={who.includes(p.id)} onChange={(e) => setWho((w) => (e.target.checked ? [...w, p.id] : w.filter((x) => x !== p.id)))} /> {p.full_name}
              </label>
            ))}
          </div>
          {fieldError(save.error, "invitee_ids") && <p className="text-xs text-red-600">{fieldError(save.error, "invitee_ids")}</p>}
        </Card>
        <div className="space-y-3 lg:col-span-2">
          <FormError error={save.error} />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => router.back()}>Cancel</Button>
            <Button type="submit" loading={save.isPending} disabled={!who.length || !f.title}>{times.length === 1 ? "Set the meeting" : "Send for answers"}</Button>
          </div>
        </div>
      </form>
    </div>
  );
}
