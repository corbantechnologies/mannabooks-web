"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { blankLine, journalBody, type JournalLineInput, JournalLines, journalTotals, toInput } from "@/components/journal-form";
import { Button, Card, Field, FormError, Input, Select } from "@/components/ui";
import { api, fieldError, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { FREQUENCIES } from "@/lib/api/sales";
import { startDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

export type RecurringJournal = components["schemas"]["RecurringJournal"];

/** A journal that repeats: the same lines on a schedule, saved as drafts or posted. */
export function RecurringJournalForm({ existing, start, onDone }: {
  existing?: RecurringJournal; start?: { description: string; reference: string; lines: JournalLineInput[] }; onDone?: () => void;
}) {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const [f, setF] = useState({
    name: existing?.name ?? start?.description ?? "", description: existing?.description ?? (start ? `${start.description} {month}`.slice(0, 255) : ""),
    reference: existing?.reference ?? start?.reference ?? "", frequency: existing?.frequency ?? "monthly", start_date: existing?.start_date ?? startDate(),
    end_date: existing?.end_date ?? "", month_end: existing?.month_end ?? false, auto_post: existing?.auto_post ?? false, reverse_next_day: existing?.reverse_next_day ?? false,
  });
  const [lines, setLines] = useState<JournalLineInput[]>(existing?.lines?.map(toInput) ?? start?.lines ?? [blankLine(), blankLine()]);
  const { totalDebit, difference } = journalTotals(lines);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF((p) => ({ ...p, [k]: e.target.value }));
  const save = useMutation({
    mutationFn: async () => {
      const body = { ...f, month_end: f.month_end && f.frequency !== "weekly", end_date: f.end_date || null, lines: journalBody(lines) } as never;
      return existing
        ? unwrap(await api.PATCH("/api/v1/w/{workspace}/journals/recurring/{id}/", { params: { path: { workspace: slug, id: existing.id } }, body }))
        : unwrap(await api.POST("/api/v1/w/{workspace}/journals/recurring/", { ...wsPath(slug), body }));
    },
    onSuccess: (r) => {
      toast.success(existing ? "Saved" : r.entries_created ? `Saved, with ${r.entries_created} entr${r.entries_created === 1 ? "y" : "ies"} up to today` : "Saved");
      if (onDone) onDone();
      else router.push(`/w/${slug}/accounting/journals/recurring/${r.id}`);
    },
  });
  const tick = (k: "month_end" | "auto_post" | "reverse_next_day", label: string, hint: string, disabled = false) => (
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" disabled={disabled} checked={f[k]} onChange={(e) => setF((p) => ({ ...p, [k]: e.target.checked }))} />
      <span>{label}<span className="block text-xs text-stone-500">{hint}</span></span></label>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Name" hint="For your list" error={fieldError(save.error, "name")}><Input required value={f.name} onChange={set("name")} placeholder="Office rent recharge" /></Field>
        <div className="sm:col-span-2"><Field label="Description on each entry" hint="{month} becomes the month it is for, e.g. January 2027" error={fieldError(save.error, "description")}>
          <Input required value={f.description} onChange={set("description")} placeholder="Office rent recharge, {month}" /></Field></div>
        <Field label="Reference"><Input value={f.reference} onChange={set("reference")} /></Field>
        <Field label="Every"><Select value={f.frequency} onChange={set("frequency")}>{Object.entries(FREQUENCIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Field label="First entry on" hint="An earlier date also makes the entries missed since"><Input type="date" required value={f.start_date} onChange={set("start_date")} /></Field>
        <Field label="Last entry by" hint="Blank: until you stop it" error={fieldError(save.error, "end_date")}><Input type="date" value={f.end_date} onChange={set("end_date")} /></Field>
      </Card>
      <JournalLines lines={lines} setLines={setLines} warning="Debits must equal credits." />
      <Card className="grid gap-3 p-4 sm:grid-cols-3">
        {tick("month_end", "Date it on the month's last day", "Whatever day it starts on.", f.frequency === "weekly")}
        {tick("auto_post", "Post each one by itself", can("journals.post") ? "Otherwise each waits as a draft for someone to check." : "Your role can't post journals, so each waits as a draft.", !can("journals.post") && !f.auto_post)}
        {tick("reverse_next_day", "Reverse it the day after", "For an accrual. Only for entries that post by themselves.", !f.auto_post)}
      </Card>
      <FormError error={save.error} />
      <div className="flex justify-end gap-2">
        <Button type="button" variant="secondary" onClick={() => (onDone ? onDone() : router.back())}>Cancel</Button>
        <Button type="submit" loading={save.isPending} disabled={difference !== 0 || totalDebit === 0}>Save</Button>
      </div>
    </form>
  );
}
