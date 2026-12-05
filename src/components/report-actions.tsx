"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Field, FormError, Input, Modal, Select } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** Save a report with its filters (and, for a custom report, its design) under a name, for yourself or everyone. */
export function SaveReport({ reportKey, params, onClose, onSaved }: { reportKey: string; params: Record<string, unknown>; onClose: () => void; onSaved?: (id: string) => void }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState("");
  const [shared, setShared] = useState(false);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/report-center/saved/", { params: { path: { workspace: slug } }, body: { name, report_key: reportKey, params, shared } as never })) as unknown as { id: string },
    onSuccess: (r) => { toast.success("Saved under Reports > Saved"); onSaved?.(r.id); onClose(); },
  });
  return (
    <Modal open title="Save this report" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name"><Input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Nairobi branch sales" /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={shared} onChange={(e) => setShared(e.target.checked)} /> Everyone who may see this report can use it</label>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

/** Email a report on a schedule, for the period just ended. */
export function ScheduleReport({ reportKey, params, savedId, onClose }: { reportKey: string; params: Record<string, unknown>; savedId?: string; onClose: () => void }) {
  const { slug, context } = useWorkspace();
  const people = useQuery({
    queryKey: ["task-colleagues", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/colleagues/", { params: { path: { workspace: slug } } })) as unknown as { id: string; full_name: string }[],
  });
  const [f, setF] = useState({ frequency: "monthly", file_format: "pdf", extra_emails: "" });
  const [who, setWho] = useState<string[]>([context.membership_id]);
  const [outside, setOutside] = useState(false);
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/report-center/schedules/", { params: { path: { workspace: slug } }, body: {
      report_key: reportKey, params, saved_id: savedId ?? null, ...f, extra_emails: outside ? f.extra_emails : "", recipient_ids: who } as never })),
    onSuccess: () => { toast.success("Scheduled. Manage it under Reports > Scheduled"); onClose(); },
  });
  return (
    <Modal open title="Send this report by email" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="How often" hint="Each time, for the period just ended"><Select value={f.frequency} onChange={(e) => setF({ ...f, frequency: e.target.value })}>
            <option value="daily">Every day (yesterday)</option><option value="weekly">Every Monday (last week)</option><option value="monthly">On the 1st (last month)</option>
            <option value="quarterly">After each quarter</option><option value="yearly">After each year</option></Select></Field>
          <Field label="As"><Select value={f.file_format} onChange={(e) => setF({ ...f, file_format: e.target.value })}><option value="pdf">PDF</option><option value="xlsx">Excel</option></Select></Field>
        </div>
        <div>
          <p className="mb-1 text-sm font-medium text-stone-700">Send to</p>
          <div className="max-h-44 space-y-1 overflow-y-auto rounded-md border border-stone-200 p-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={who.includes(context.membership_id)} onChange={(e) => setWho((w) => (e.target.checked ? [...w, context.membership_id] : w.filter((x) => x !== context.membership_id)))} /> Me</label>
            {(people.data ?? []).map((p) => (
              <label key={p.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={who.includes(p.id)} onChange={(e) => setWho((w) => (e.target.checked ? [...w, p.id] : w.filter((x) => x !== p.id)))} /> {p.full_name}</label>
            ))}
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={outside} onChange={(e) => setOutside(e.target.checked)} /> Also send to people outside MannaBooks (an accountant, a board member)</label>
        {outside && <Field label="Their emails" hint="Separate several with commas"><Input value={f.extra_emails} onChange={(e) => setF({ ...f, extra_emails: e.target.value })} /></Field>}
        <p className="text-xs text-stone-500">It goes out with your view of the figures. Stop it any time under Reports.</p>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!who.length && !outside} loading={save.isPending}>Schedule</Button></div>
      </form>
    </Modal>
  );
}
