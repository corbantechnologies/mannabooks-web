"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Badge, Button, Card, ErrorState, FormError, Input, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtWhen, type Meeting } from "@/lib/api/meetings";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** One meeting: tick the times you can make; the organiser sees the answers and picks the time. */
export default function MeetingPage() {
  const { slug } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const q = useQuery({
    queryKey: ["meeting", slug, id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/meetings/{id}/", { params: { path: { workspace: slug, id } } })) as unknown as Meeting,
  });
  const [picked, setPicked] = useState<string[] | null>(null);
  const [point, setPoint] = useState("");
  const act = useMutation({
    mutationFn: async (body: { action: "answer" | "schedule" | "cancel" | "add_point" | "remove_point"; available_slot_ids?: string[]; slot_id?: string; reason?: string; text?: string; item_id?: string }) =>
      unwrap(await api.POST("/api/v1/w/{workspace}/tasks/meetings/{id}/action/", { params: { path: { workspace: slug, id } }, body: body as never })),
    onSuccess: (_r, v) => {
      toast.success({ answer: "Answer sent", schedule: "Time set. Everyone has been told.", cancel: "Meeting cancelled", add_point: "Added to the agenda", remove_point: "Taken off the agenda" }[v.action]);
      setPicked(null); if (v.action === "add_point") setPoint(""); void q.refetch();
    },
  });
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <ErrorState error={q.error} />;
  const m = q.data;
  const mine = picked ?? m.slots.filter((s) => s.mine).map((s) => s.id);
  const answered = m.slots.some((s) => s.mine !== null);
  const most = Math.max(0, ...m.slots.map((s) => s.yes.length));
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/meetings`} className="text-sm text-stone-500 hover:underline">&larr; Meetings</Link>
      <PageHeader title={m.title} guide="meetings"
        description={`Called by ${m.is_organiser ? "you" : m.organiser_name} · ${m.duration_minutes} minutes${m.location ? ` · ${m.location}` : ""}${m.respond_by && m.status === "open" ? ` · answers by ${fmtDate(m.respond_by)}` : ""}`}
        actions={m.is_organiser && m.status !== "cancelled" ? <Button variant="secondary" className="text-red-600" loading={act.isPending && act.variables?.action === "cancel"}
          onClick={() => void ask(`Cancel ${m.title}? Everyone invited is told.`, { confirmLabel: "Cancel the meeting", danger: true }).then((ok) => ok && act.mutate({ action: "cancel" }))}>Cancel meeting</Button> : undefined} />
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          {m.status === "scheduled" && m.chosen_at && <p className="mb-3 rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">Set for <strong>{fmtWhen(m.chosen_at)}</strong>.</p>}
          {m.status === "cancelled" && <p className="mb-3 rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700">This meeting was cancelled.</p>}
          <h2 className="mb-2 text-sm font-semibold">{m.status === "open" ? (m.is_organiser ? "Times offered: pick one when you’re ready" : "Tick every time you can make") : "Times offered"}</h2>
          <ul className="divide-y divide-stone-100">
            {m.slots.map((s) => (
              <li key={s.id} className="flex flex-wrap items-center gap-3 py-2 text-sm">
                {m.status === "open" && !m.is_organiser && (
                  <input type="checkbox" aria-label={fmtWhen(s.starts_at)} checked={mine.includes(s.id)} disabled={act.isPending}
                    onChange={(e) => setPicked(e.target.checked ? [...mine, s.id] : mine.filter((x) => x !== s.id))} />
                )}
                <span className="min-w-40 font-medium">{fmtWhen(s.starts_at)}</span>
                {m.chosen_slot === s.id && <Badge tone="green">Chosen</Badge>}
                <span className={s.yes.length === most && most > 0 ? "font-medium text-green-700" : "text-stone-600"}>{s.yes.length} can make it</span>
                {s.yes.length > 0 && <span className="text-xs text-stone-500">{s.yes.join(", ")}</span>}
                {s.no.length > 0 && <span className="text-xs text-stone-400">· can&apos;t: {s.no.join(", ")}</span>}
                {m.is_organiser && m.status !== "cancelled" && m.chosen_slot !== s.id && (
                  <Button variant="secondary" className="ml-auto py-1" loading={act.isPending && act.variables?.slot_id === s.id} onClick={() => act.mutate({ action: "schedule", slot_id: s.id })}>
                    {m.status === "scheduled" ? "Move to this" : "Pick this time"}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          {m.status === "open" && !m.is_organiser && (
            <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
              {act.isPending && <Loader2 className="h-4 w-4 animate-spin text-stone-500" aria-hidden />}
              <Button loading={act.isPending && act.variables?.action === "answer"} onClick={() => act.mutate({ action: "answer", available_slot_ids: mine })}>
                {mine.length === 0 ? "I can't make any" : answered ? "Update my answer" : "Send my answer"}
              </Button>
            </div>
          )}
          <FormError error={act.error} />
        </Card>
        <Card className="space-y-3 p-4">
          <div>
            <h2 className="text-sm font-semibold">Invited ({m.invitees.length})</h2>
            <p className="text-sm text-stone-700">{m.invitees.map((p) => p.full_name).join(", ")}</p>
            {m.status === "open" && m.waiting_on.length > 0 && <p className="mt-1 text-xs text-amber-700">Yet to answer: {m.waiting_on.join(", ")}</p>}
          </div>
          {m.purpose && <div><h2 className="text-sm font-semibold">Purpose</h2><p className="whitespace-pre-wrap text-sm text-stone-700">{m.purpose}</p></div>}
          <div>
            <h2 className="text-sm font-semibold">Agenda</h2>
            {m.agenda && !m.agenda_items.length && <p className="whitespace-pre-wrap text-sm text-stone-700">{m.agenda}</p>}
            {m.agenda_items.length === 0 && !m.agenda ? <p className="text-sm text-stone-500">No points yet.</p> : (
              <ol className="mt-1 list-decimal space-y-1 pl-5 text-sm text-stone-800">
                {m.agenda_items.map((x) => (
                  <li key={x.id}>
                    <span>{x.text}</span>
                    {!x.is_core && <span className="ml-1 text-xs text-stone-500">added by {x.added_by_name}</span>}
                    {x.can_remove && m.status !== "cancelled" && <button type="button" className="ml-2 text-xs text-stone-400 hover:text-red-600" disabled={act.isPending}
                      onClick={() => act.mutate({ action: "remove_point", item_id: x.id })}>Remove</button>}
                  </li>
                ))}
              </ol>
            )}
            {m.status !== "cancelled" && !(m.chosen_at && new Date(m.chosen_at) <= new Date()) && (
              <form className="mt-2 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (point.trim()) act.mutate({ action: "add_point", text: point }); }}>
                <Input maxLength={300} value={point} onChange={(e) => setPoint(e.target.value)} placeholder={m.is_organiser ? "Add a core point" : "Add a point to discuss"} />
                <Button type="submit" variant="secondary" disabled={!point.trim()} loading={act.isPending && act.variables?.action === "add_point"}>Add</Button>
              </form>
            )}
          </div>
          <p className="text-xs text-stone-500">Week of {fmtDate(m.week_of)}</p>
        </Card>
      </div>
    </div>
  );
}
