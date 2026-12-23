"use client";

import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { AsPage, Button, Field, FormError, Input, Modal, Select, Textarea } from "@/components/ui";
import { REPORT_FREQUENCIES, type ReportRequest } from "@/lib/api/assets";
import { api, fieldError, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Another due date for one round of a work report: for everyone whose report isn't in, or for one person. */
export function MoveDue({ requestId, round, current, people, only, later = false, onClose }: {
  requestId: string; round: string; current: string; people: { id: string; name: string }[]; /** just this person */ only?: string;
  /** offer to move the later rounds too */ later?: boolean; onClose: () => void;
}) {
  const { slug } = useWorkspace();
  const [due, setDue] = useState(current);
  const [who, setWho] = useState(only ?? "");
  const [following, setFollowing] = useState(false);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/report-requests/{id}/due-date/", {
      params: { path: { workspace: slug, id: requestId } }, body: { round_date: round, due_date: due, employee_id: who || null, following: following && !who },
    })),
    onSuccess: () => { toast.success(`Now due ${fmtDate(due)}`); onClose(); },
  });
  return (
    <Modal open title="Change due date" onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="New due date" hint={`Now ${fmtDate(current)}. They get an email with the new date.`} error={fieldError(save.error, "due_date")}>
          <Input type="date" required value={due} onChange={(e) => setDue(e.target.value)} /></Field>
        {only ? <p className="text-sm text-stone-600">Only for {people[0]?.name}. To move it for everyone, open the request.</p> : people.length > 1 && (
          <Field label="For"><Select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Everyone whose report isn&apos;t in ({people.length})</option>{people.map((p) => <option key={p.id} value={p.id}>Only {p.name}</option>)}</Select></Field>
        )}
        {later && !who && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={following} onChange={(e) => setFollowing(e.target.checked)} />
          <span>Move the later ones too<span className="block text-xs text-stone-500">They follow from the new date. Leave it off to change only this one.</span></span></label>}
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending} disabled={!due || (due === current && !following)}>Save</Button></div>
      </form>
    </Modal>
  );
}

/** What is asked for, how often, and when the next one is due. */
export function RequestDetails({ req, onClose }: { req: ReportRequest; onClose: () => void }) {
  const { slug } = useWorkspace();
  const task = req.kind === "task";
  const [f, setF] = useState({ title: req.title, instructions: req.instructions ?? "", frequency: req.frequency ?? "once", next_due_date: req.next_due_date ?? "", due_time: (req.due_time ?? "").slice(0, 5),
    remind_days_before: String(req.remind_days_before ?? 1), priority: req.priority ?? "normal" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/report-requests/{id}/", {
      params: { path: { workspace: slug, id: req.id } },
      body: { title: f.title, instructions: f.instructions, frequency: f.frequency, due_time: f.due_time || null, remind_days_before: Number(f.remind_days_before), priority: f.priority,
        ...(f.frequency !== "once" && f.next_due_date && f.next_due_date !== req.next_due_date ? { next_due_date: f.next_due_date } : {}) } as never,
    })),
    onSuccess: () => { toast.success("Saved"); onClose(); },
  });
  return (
    <AsPage guide="work-reports" description="Rounds already asked for keep their dates. To change one of those, use Change due date beside it.">
      <Modal open title="Change details and schedule" onClose={onClose}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <Field label={task ? "Task" : "Report"} error={fieldError(save.error, "title")}><Input required value={f.title} onChange={set("title")} /></Field>
          <Field label={task ? "Details" : "What to include"}><Textarea rows={4} value={f.instructions} onChange={set("instructions")} /></Field>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="How often"><Select value={f.frequency} onChange={set("frequency")}>{REPORT_FREQUENCIES.map((x) => <option key={x.value} value={x.value}>{x.label}</option>)}</Select></Field>
            {f.frequency !== "once" && <Field label="Next one due" hint="Later ones follow from this date." error={fieldError(save.error, "next_due_date")}><Input type="date" value={f.next_due_date} onChange={set("next_due_date")} /></Field>}
            <Field label="By (time)" hint="Blank: by the end of the day." error={fieldError(save.error, "due_time")}><Input type="time" value={f.due_time} onChange={set("due_time")} /></Field>
            <Field label="Remind (days before)"><Input type="number" min="0" max="14" value={f.remind_days_before} onChange={set("remind_days_before")} /></Field>
            {task && <Field label="Priority"><Select value={f.priority} onChange={set("priority")}><option value="normal">Normal</option><option value="high">High</option><option value="low">Low</option></Select></Field>}
          </div>
          <FormError error={save.error} />
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </form>
      </Modal>
    </AsPage>
  );
}
