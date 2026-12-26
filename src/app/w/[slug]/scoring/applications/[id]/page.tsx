"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { Attachments } from "@/components/attachments";
import { ask } from "@/components/confirm";
import { PeopleOptions, seconds } from "@/components/scoring";
import { Badge, Button, Card, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringApplication } from "@/lib/api/types";
import { fmt, fmtDate, todayIso } from "@/lib/format";
import { APPLICATION_TONE, ASKS } from "@/lib/music";
import { useWorkspace } from "@/lib/workspace";

const SAID: Record<string, string> = { contacted: "Marked in touch", nda_sent: "NDA marked sent", nda_signed: "NDA marked signed", ask_video: "The client has been emailed", decline: "Declined: the client has been emailed", reopen: "Open again", quote: "Draft quotation made", start_project: "Project started" };

export default function MusicApplicationPage() {
  const { id } = useParams<{ id: string }>();
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<"" | "nda" | "decline" | "project">("");
  const [f, setF] = useState({ date: todayIso(), reason: "", code: "", lead_id: "" });
  const path = { params: { path: { workspace: slug, id } } };
  const q = useQuery({ queryKey: ["music-application", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/applications/{id}/", path)) });
  const act = useMutation({
    mutationFn: async (body: { action: string; date?: string; reason?: string; code?: string; lead_id?: string | null }) => unwrap(await api.POST("/api/v1/w/{workspace}/scoring/applications/{id}/", { ...path, body: body as never })),
    onSuccess: (a, body) => {
      toast.success(SAID[body.action] ?? "Saved"); setDialog("");
      qc.setQueryData(["music-application", slug, id], a);
      void qc.invalidateQueries({ queryKey: ["music-applications", slug] });
      if (body.action === "start_project" && a.project) { void qc.invalidateQueries({ queryKey: ["scoring-projects", slug] }); router.push(`/w/${slug}/scoring/${a.project}`); }
      if (body.action === "quote" && a.quotation) router.push(`/w/${slug}/sales/quotations/${a.quotation}`);
    },
    onError: (e) => { if (!dialog) toast.error(e.message); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/applications/{id}/", path)),
    onSuccess: () => { toast.success("Application deleted"); void qc.invalidateQueries({ queryKey: ["music-applications", slug] }); router.replace(`/w/${slug}/scoring/applications`); },
    onError: (e) => toast.error(e.message),
  });
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <ErrorState error={q.error} />;
  const a = q.data;
  const open = !["accepted", "declined"].includes(a.status);
  const show = (d: typeof dialog) => { act.reset(); setDialog(d); };
  const facts: [string, React.ReactNode][] = [
    ["What", a.kind === "song" ? "A song" : "A score"], ["Length of music", a.seconds ? seconds(a.seconds) : "Not said"], ["Needed by", a.due_on ? fmtDate(a.due_on) : "Not said"],
    ["Budget", a.budget ? `${a.currency} ${fmt(a.budget)}` : "Not said"], ["Dolby Atmos", a.atmos ? "Yes" : "No"],
  ];
  return (
    <div className="w-full space-y-4">
      <PageHeader title={`${a.number} ${a.title}`} guide="scoring-client-applications" description={<>{a.name} · received {fmtDate(a.created_at)} · <Badge tone={APPLICATION_TONE[a.status] ?? "stone"}>{a.status_label}</Badge></>}
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "We're in touch", onClick: () => act.mutate({ action: "contacted" }), hidden: a.status !== "new" },
          { label: "NDA sent", onClick: () => act.mutate({ action: "nda_sent" }), hidden: !["new", "contacted"].includes(a.status) },
          { label: "NDA signed", onClick: () => show("nda"), hidden: !open || a.status === "nda_signed" },
          { label: a.video_asked_at ? "Ask for the video again" : "Ask for the video", hidden: a.kind === "song" || a.status === "declined",
            onClick: () => void ask(`Email ${a.email} to ask for the video? They paste a link to it on their private page.`, { confirmLabel: "Send the email" }).then((ok) => ok && act.mutate({ action: "ask_video" })) },
          { label: "Make a draft quotation", onClick: () => act.mutate({ action: "quote" }), hidden: !can("quotations.manage") || Boolean(a.quotation) || a.status === "declined" },
          { label: "Start the project", onClick: () => show("project"), hidden: !open },
          { label: "Copy the client's private link", onClick: () => void navigator.clipboard.writeText(a.private_link).then(() => toast.success("Link copied")) },
          { label: "Open again", onClick: () => act.mutate({ action: "reopen" }), hidden: a.status !== "declined" },
          { label: "Decline", danger: true, onClick: () => show("decline"), hidden: !open },
          { label: "Delete", danger: true, hidden: Boolean(a.project), onClick: () => void ask(`Delete ${a.number}, with ${a.name}'s details and files? This can't be undone.`, { confirmLabel: "Delete it", danger: true }).then((ok) => ok && remove.mutate()) },
        ]} />} />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">{facts.map(([k, v]) => <Card key={k} className="p-3"><p className="text-xs text-stone-500">{k}</p><p className="break-words font-medium">{v}</p></Card>)}</div>

      <div className="grid gap-4 *:min-w-0 lg:grid-cols-2">
        <Card className="space-y-2 p-5 text-sm">
          <h2 className="font-semibold">Client</h2>
          <p>{a.name}</p><p><a className="text-brand-700 underline" href={`mailto:${a.email}`}>{a.email}</a></p><p><a className="text-brand-700 underline" href={`tel:${a.phone}`}>{a.phone}</a></p>
          {Object.entries(a.details).map(([k, v]) => <p key={k} className="break-words"><span className="text-stone-500">{ASKS[k] ?? k}:</span> {v}</p>)}
          {a.customer && <p><Link className="text-brand-700 underline" href={`/w/${slug}/sales/customers/${a.customer}`}>Customer: {a.customer_name}</Link></p>}
        </Card>
        <Card className="space-y-2 p-5 text-sm">
          <h2 className="font-semibold">Where it stands</h2>
          <p>NDA: {a.nda_signed_on ? `signed ${fmtDate(a.nda_signed_on)}` : a.status === "nda_sent" ? "sent, not signed yet" : "not signed yet"}</p>
          {a.kind !== "song" && <p className="break-words">Video: {a.video_url ? <a className="text-brand-700 underline" href={a.video_url} target="_blank" rel="noopener noreferrer nofollow">{a.video_url}</a> : a.video_asked_at ? `asked for ${fmtDate(a.video_asked_at)}, not here yet` : "not asked for yet"}</p>}
          <p>Quotation: {a.quotation ? <Link className="text-brand-700 underline" href={`/w/${slug}/sales/quotations/${a.quotation}`}>{a.quotation_number}</Link> : "none yet"}</p>
          <p>Project: {a.project ? <Link className="text-brand-700 underline" href={`/w/${slug}/scoring/${a.project}`}>{a.project_code}</Link> : "not started"}</p>
          {a.decline_reason && <p>Declined: {a.decline_reason}</p>}
        </Card>
        <Card className="space-y-3 p-5 text-sm">
          <h2 className="font-semibold">What they asked for</h2>
          {a.about && <p className="whitespace-pre-line break-words">{a.about}</p>}
          {a.studio_chooses ? <p>They leave the instruments to you.</p> : (
            <ul className="divide-y divide-stone-100">{a.instruments.map((i) => <li key={i.instrument} className="flex justify-between gap-3 py-1.5"><span>{i.name} <span className="text-xs text-stone-500">{i.group}</span></span><span className="tabular-nums text-stone-600">{Number(i.extra_cost) > 0 ? `+ ${fmt(i.extra_cost)}` : "Included"}</span></li>)}</ul>
          )}
        </Card>
        {a.estimate && (
          <Card className="space-y-2 p-5 text-sm">
            <h2 className="font-semibold">Price to start from</h2>
            <p className="text-xs text-stone-500">Only you see this. The draft quotation starts from it.</p>
            {a.estimate.lines.map((l) => <p key={l.label} className="flex justify-between gap-3"><span className="min-w-0 break-words">{l.label}</span><span className="tabular-nums">{fmt(l.amount)}</span></p>)}
            {a.estimate.lines.length > 0 && <p className="flex justify-between gap-3 border-t border-stone-200 pt-2 font-semibold"><span>Total</span><span className="tabular-nums">{a.currency} {fmt(a.estimate.total)}</span></p>}
            {a.estimate.missing.length > 0 && <p className="text-xs text-amber-700">Left out: {a.estimate.missing.join(" and ")}.</p>}
          </Card>
        )}
        <Notes key={a.id} application={a} />
        <Attachments docType="score_application" id={a.id} side="scoring" canAdd />
      </div>

      <Modal open={dialog === "nda"} title="NDA signed" onClose={() => setDialog("")}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: "nda_signed", date: f.date }); }}>
          <Field label="Signed on"><Input type="date" required value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} /></Field>
          <p className="text-xs text-stone-500">Attach the signed copy under Files on this page.</p>
          <Foot pending={act.isPending} error={act.error} onCancel={() => setDialog("")} label="Mark it signed" />
        </form>
      </Modal>
      <Modal open={dialog === "decline"} title="Decline" onClose={() => setDialog("")}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: "decline", reason: f.reason }); }}>
          <Field label="Why" hint={`Emailed to ${a.email}`}><Textarea rows={3} required maxLength={500} value={f.reason} onChange={(e) => setF({ ...f, reason: e.target.value })} /></Field>
          <Foot pending={act.isPending} error={act.error} onCancel={() => setDialog("")} label="Decline and email them" />
        </form>
      </Modal>
      <Modal open={dialog === "project"} title="Start the project" onClose={() => setDialog("")}>
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: "start_project", code: f.code, lead_id: f.lead_id || null }); }}>
          <Field label="Your code for it"><Input required maxLength={30} value={f.code} placeholder="F-07" onChange={(e) => setF({ ...f, code: e.target.value })} /></Field>
          <Field label="Lead"><Select value={f.lead_id} onChange={(e) => setF({ ...f, lead_id: e.target.value })}><option value="">Not set</option><PeopleOptions lead keep={f.lead_id} /></Select></Field>
          <p className="text-xs text-stone-500">The title, client, length, due date and what they asked for are filled in{a.quotation ? ", and the contract value comes from the quotation" : ""}.</p>
          <Foot pending={act.isPending} error={act.error} onCancel={() => setDialog("")} label="Start it" />
        </form>
      </Modal>
    </div>
  );
}

function Foot({ pending, error, onCancel, label }: { pending: boolean; error: Error | null; onCancel: () => void; label: string }) {
  return <><FormError error={error} /><div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onCancel}>Cancel</Button><Button type="submit" loading={pending}>{label}</Button></div></>;
}

function Notes({ application: a }: { application: ScoringApplication }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [notes, setNotes] = useState(a.notes ?? "");
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/applications/{id}/", { params: { path: { workspace: slug, id: a.id } }, body: { notes } as never })),
    onSuccess: (x) => { toast.success("Saved"); qc.setQueryData(["music-application", slug, a.id], x); },
    onError: (e) => toast.error(e.message),
  });
  return (
    <Card className="space-y-2 p-5">
      <Field label="Your notes" hint="The client doesn't see them"><Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
      <Button variant="secondary" loading={save.isPending} disabled={notes === (a.notes ?? "")} onClick={() => save.mutate()}>Save notes</Button>
    </Card>
  );
}
