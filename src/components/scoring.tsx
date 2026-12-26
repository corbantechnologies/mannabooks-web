"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AudioLines, Check, CircleAlert, CircleDashed, Eye, FileText, Lock, ScanSearch, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Attachments } from "@/components/attachments";
import { Badge, Button, Field, Modal, Select, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringWork } from "@/lib/api/types";
import clsx from "clsx";
import { useWorkspace } from "@/lib/workspace";

export const WORK_STATUS: Record<string, { label: string; tone: "stone" | "green" | "amber" | "red" | "blue" }> = {
  open: { label: "Being worked on", tone: "blue" },
  handed_off: { label: "Waiting for acceptance", tone: "amber" },
  sent_back: { label: "Sent back", tone: "red" },
  accepted: { label: "Accepted", tone: "green" },
};

export const PROJECT_STATUS: Record<string, string> = { active: "In progress", on_hold: "On hold", done: "Delivered", cancelled: "Cancelled" };

export const TRANSITIONS: [string, string][] = [["", "Not set"], ["hard_cut", "Hard cut (no tail)"], ["bleed_over", "Bleeds over"], ["natural_decay", "Natural decay"]];

export function seconds(n: number | null | undefined): string {
  const v = Math.round(Number(n ?? 0)); // 0.12 minutes is 7.2 seconds: shown as 0:07
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
}

/** "4:44" (or "284", in seconds) to seconds; null when it isn't a length. */
export function parseSeconds(v: string): number | null {
  const t = v.trim();
  const m = /^(\d+):([0-5]?\d)$/.exec(t);
  if (m) return Number(m[1]) * 60 + Number(m[2]);
  return /^\d+$/.test(t) ? Number(t) : null;
}

export const APPROACH: Record<string, { label: string; short: string; tone: "stone" | "green" | "amber" | "red" | "blue"; hint: string }> = {
  direct: { label: "Direct scoring", short: "DIR", tone: "blue", hint: "The music backs up what's on screen" },
  counter: { label: "Counter-scoring", short: "CNT", tone: "amber", hint: "The music goes against the picture" },
  diegetic: { label: "Diegetic", short: "DIE", tone: "green", hint: "Starts as a sound in the scene and turns into score" },
};

/** The pages of one project. */
export function ProjectTabs({ id }: { id: string }) {
  const { slug } = useWorkspace();
  const pathname = usePathname();
  const base = `/w/${slug}/scoring/${id}`;
  const project = useScoreProject(id);
  const tabs = [["", "Project"], ["/bible", "Score bible"], ["/spotting", project.data?.kind === "song" ? "Song sheets" : "Spotting log"], ["/ledger", "Instalments and rights"], ["/cue-sheet", "Cue sheet"], ["/soundtrack", "Soundtrack"]];
  return (
    <nav className="flex flex-wrap gap-1 border-b border-stone-200 print:hidden" aria-label="Project pages">
      {tabs.map(([to, label]) => {
        const on = pathname === `${base}${to}`;
        return <Link key={to} href={`${base}${to}`} aria-current={on ? "page" : undefined}
          className={clsx("-mb-px border-b-2 px-3 py-2 text-sm", on ? "border-brand-600 font-semibold text-stone-900" : "border-transparent text-stone-600 hover:text-stone-900")}>{label}</Link>;
      })}
    </nav>
  );
}

/** The project a page belongs to. */
export function useScoreProject(id: string) {
  const { slug } = useWorkspace();
  return useQuery({ queryKey: ["scoring-project", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/projects/{id}/", { params: { path: { workspace: slug, id } } })) });
}

/** The people on the team, and which are in the department scoring's people come from. */
export function useScoringPeople() {
  const { slug } = useWorkspace();
  return useQuery({
    queryKey: ["scoring-people", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/people/", { params: { path: { workspace: slug } } })),
    staleTime: 60_000,
  });
}

/** Options for choosing a lead, or who a stage or change is given to: only the department's people, as Scoring settings say. `keep` is whoever is chosen now; `everyone` is for jobs people outside the department do, such as verifying a contract. */
export function PeopleOptions({ lead, keep, everyone }: { lead?: boolean; keep?: string | null; everyone?: boolean }) {
  const q = useScoringPeople();
  const all = everyone || (!lead && !q.data?.for_work);
  // the one chosen now is there from the start: a box whose choice only arrives later shows its first option instead
  const found = (q.data?.people ?? []).filter((m) => all || m.in_department || m.id === keep);
  const list = keep && !found.some((m) => m.id === keep) ? [...found, { id: keep, name: q.data ? "Someone no longer on the team" : "Loading…" }] : found;
  return <>{list.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}</>;
}

/** What a project's pieces are called: a film has cues, a song project has songs. */
export const pieces = (kind?: string) => (kind === "song"
  ? { song: true, one: "song", many: "songs", One: "Song", Many: "Songs", whole: "the project", Whole: "The project" }
  : { song: false, one: "cue", many: "cues", One: "Cue", Many: "Cues", whole: "the film", Whole: "The film" });

type GateItem = { key: string; label: string; description?: string; verify?: boolean; verifier_name?: string | null; can_verify?: boolean; kind: "check" | "document" | "approval" | "rights" | "stems" | "built" | "sketched" };
type Tick = { done?: boolean; by?: string; at?: string; items?: Record<string, { by?: string; at?: string }>; verified?: { by?: string; at?: string } };

const KIND_ICON = { check: CircleDashed, document: FileText, approval: ShieldCheck, rights: Users, stems: AudioLines, built: ScanSearch, sketched: ScanSearch } as const;
/** "Name, 24 Dec, 14:05" */
export const stamp = (by?: string | null, at?: string | null) => [by, at ? new Date(at).toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : ""].filter(Boolean).join(", ");

/** The instruments in the music under the stem each is exported in, to tick once it's unmuted. */
function StemTicks({ rows, ticks, disabled, onTick }: { rows: ScoringWork["stem_sheet"]; ticks: Record<string, { by?: string; at?: string }>; disabled: boolean; onTick: (ids: string[], done: boolean) => void }) {
  const out = rows.filter((r) => r.export !== false);
  const left = out.filter((r) => !ticks[r.instrument]);
  const kept = rows.filter((r) => r.export === false);
  return (
    <div className="mt-2 space-y-2 rounded-md border border-stone-200 p-3">
      <p className={clsx("text-xs font-medium", left.length ? "text-amber-800" : "text-green-700")}>{left.length ? `${out.length - left.length} of ${out.length} unmuted` : `All ${out.length} unmuted`}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {[...new Set(out.map((r) => r.stem ?? ""))].map((stem) => {
          const here = out.filter((r) => r.stem === stem);
          const all = here.every((r) => ticks[r.instrument]);
          return (
            <fieldset key={stem} className="min-w-0">
              <legend className="flex w-full items-baseline justify-between gap-2 text-sm font-semibold">{stem}
                {!disabled && here.length > 1 && <button type="button" className="text-xs font-medium text-brand-700 hover:underline" onClick={() => onTick(here.map((r) => r.instrument), !all)}>{all ? "Untick all" : "Tick all"}</button>}
              </legend>
              {here.map((r) => (
                <label key={r.instrument} className="flex items-start gap-2 py-0.5 text-sm">
                  <input type="checkbox" className="mt-0.5" checked={Boolean(ticks[r.instrument])} disabled={disabled} onChange={(e) => onTick([r.instrument], e.target.checked)} />
                  <span className="min-w-0">{r.name}{ticks[r.instrument] && <span className="ml-2 text-xs text-stone-500">{stamp(ticks[r.instrument].by, ticks[r.instrument].at)}</span>}</span>
                </label>
              ))}
            </fieldset>
          );
        })}
      </div>
      {kept.length > 0 && <p className="text-xs text-stone-500">Not exported: {kept.map((r) => r.name).join(", ")}</p>}
    </div>
  );
}

/**
 * One stage's work on a film or a cue: who has it, the gate checklist, and the handoff. The person working ticks the items
 * and hands off; the acceptor ticks approvals and accepts or sends it back. Documents need a file attached here.
 */
export function WorkCard({ work, onChanged, compact }: { work: ScoringWork; onChanged: () => void; compact?: boolean }) {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const [dialog, setDialog] = useState<"" | "hand_off" | "send_back">("");
  const [note, setNote] = useState("");
  const act = useMutation({
    mutationFn: async (body: { action: string; key?: string; done?: boolean; note?: string; assignee_id?: string | null; instruments?: string[] }) =>
      unwrap(await api.POST("/api/v1/w/{workspace}/scoring/work/{id}/", { params: { path: { workspace: slug, id: work.id } }, body: body as never })),
    onSuccess: (_r, body) => {
      if (body.action !== "tick" && body.action !== "verify") toast.success({ hand_off: "Handed off", accept: "Accepted: it has moved on", send_back: "Sent back", recall: "Taken back", assign: "Given to them" }[body.action] ?? "Done");
      setDialog(""); setNote("");
      void qc.invalidateQueries({ queryKey: ["scoring-my-work", slug] });
      onChanged();
    },
    onError: (e) => toast.error(e.message),
  });
  const st = WORK_STATUS[work.status] ?? WORK_STATUS.open;
  const checks = (work.checks ?? {}) as Record<string, Tick>;
  const items = (work.stage.checklist ?? []) as GateItem[];
  const locked = Boolean(work.blocked);
  const done = work.status === "accepted";
  const canTick = (kind: string) => !done && !locked && (kind === "approval" ? work.can_approve : work.can_work && work.status !== "handed_off");
  const hasDocs = items.some((i) => i.kind === "document" || i.kind === "stems");
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-semibold">{work.stage.position > 0 && `${work.stage.position}. `}{work.stage.name}</p>
          <p className="text-xs text-stone-500">{work.stage.owner_label}{work.assignee_name ? ` · with ${work.assignee_name}` : " · not given to anyone yet"}</p>
        </div>
        <Badge tone={st.tone}>{st.label}</Badge>
      </div>
      {!compact && work.stage.objective && <p className="text-sm text-stone-600">{work.stage.objective}</p>}
      {work.stage.handoff_note && !done && <p className="whitespace-pre-line rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-950"><strong>Always needed here:</strong> {work.stage.handoff_note}</p>}
      {locked && <p className="flex items-center gap-2 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800"><Lock size={14} /> {work.blocked}</p>}
      {work.note && work.status !== "accepted" && (
        <p className={clsx("rounded-md px-3 py-2 text-sm", work.status === "sent_back" ? "bg-red-50 text-red-800" : "bg-stone-50 text-stone-700")}>
          {work.status === "sent_back" ? "Sent back: " : "Handoff note: "}{work.note}
        </p>
      )}
      {items.length > 0 ? (
        <ul className="space-y-1.5">
          {items.map((i) => {
            const c = checks[i.key];
            const Icon = c?.done ? Check : KIND_ICON[i.kind] ?? CircleDashed;
            const seen = i.verify && !done && (c?.verified || i.can_verify || i.verifier_name) && (
              <div className="ml-6 mt-1 text-sm">
                {c?.verified ? <span className="inline-flex flex-wrap items-center gap-1.5 text-xs text-green-700"><Eye size={12} /> File verified by {stamp(c.verified.by, c.verified.at)}{i.can_verify && <button type="button" className="underline" onClick={() => act.mutate({ action: "verify", key: i.key, done: false })}>Undo</button>}</span>
                  : !i.can_verify ? <span className="inline-flex items-center gap-1.5 text-xs text-stone-500"><Eye size={12} /> {i.verifier_name} verifies the file{work.status === "handed_off" ? ": waiting for them" : " after the handoff"}</span>
                  : <Button type="button" variant="secondary" className="px-2 py-1 text-xs" disabled={act.isPending} onClick={() => act.mutate({ action: "verify", key: i.key, done: true })}><Eye size={12} /> I&apos;ve looked at the file: it&apos;s right</Button>}
              </div>
            );
            const about = i.description && <span className="block whitespace-pre-line text-xs text-stone-500">{i.description}</span>;
            if (i.kind === "built" || i.kind === "sketched") {
              const gap = work.missing.find((x) => x.startsWith(`${i.label}: `))?.slice(i.label.length + 2);
              return (
                <li key={i.key} className="flex items-start gap-2 text-sm">
                  {gap ? <CircleAlert size={14} className="mt-0.5 shrink-0 text-amber-600" /> : <Check size={14} className="mt-0.5 shrink-0 text-green-700" />}
                  <span className="min-w-0">{i.label}{gap ? <span className="block text-xs text-amber-800">{gap[0].toUpperCase() + gap.slice(1)}. {work.can_work && work.cue && <Link className="underline" href={`/w/${slug}/scoring/${work.project}/cues/${work.cue}?form=edit`}>Fill it in</Link>}</span> : <span className="ml-2 text-xs text-stone-500">checked for you</span>}{about}</span>
                </li>
              );
            }
            if (i.kind === "stems" && work.stem_sheet.length > 0) {
              return (
                <li key={i.key} className="text-sm">
                  <span className="flex items-start gap-2"><AudioLines size={14} className="mt-0.5 shrink-0 text-stone-500" /><span className="min-w-0">{i.label}<span className="ml-2 inline-flex items-center gap-1 text-xs text-stone-500"><FileText size={12} />screenshot needed</span>{about}</span></span>
                  <StemTicks rows={work.stem_sheet} ticks={c?.items ?? {}} disabled={!canTick(i.kind) || act.isPending} onTick={(instruments, done) => act.mutate({ action: "tick", key: i.key, done, instruments })} />
                  {seen}
                </li>
              );
            }
            return (
              <li key={i.key}>
                <label className={clsx("flex items-start gap-2 text-sm", canTick(i.kind) ? "cursor-pointer" : "cursor-default")}>
                  <input type="checkbox" className="mt-0.5" checked={Boolean(c?.done)} disabled={!canTick(i.kind) || act.isPending}
                    onChange={(e) => act.mutate({ action: "tick", key: i.key, done: e.target.checked })} />
                  <span className="min-w-0 flex-1">
                    <span className={clsx(c?.done && "text-stone-500 line-through")}>{i.label}</span>
                    {i.kind === "rights" && !done && <Link className="ml-2 text-xs text-brand-700 underline" href={`/w/${slug}/scoring/${work.project}/cue-sheet?form=${work.cue ?? "rights"}`}>Add or check them</Link>}
                    {i.kind !== "check" && i.kind !== "rights" && <span className="ml-2 inline-flex items-center gap-1 text-xs text-stone-500"><Icon size={12} />{i.kind === "document" ? "file needed" : i.kind === "stems" ? "screenshot needed" : "approval"}</span>}
                    {c?.done && c.by && <span className="ml-2 text-xs text-stone-500">{stamp(c.by, c.at)}</span>}
                    {about}
                  </span>
                </label>
                {seen}
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-stone-500">No gate checklist for this stage.</p>}
      {!done && work.missing.length > 0 && work.status !== "open" && work.status !== "sent_back" && (
        <p className="text-xs text-amber-700">Still to do: {work.missing.join("; ")}</p>
      )}
      {(work.files > 0 || (hasDocs && !compact)) && (
        <Attachments docType="score_stage" id={work.id} side="scoring" canAdd={!done && (work.can_work || work.can_accept)} onChange={onChanged} />
      )}
      <div className="flex flex-wrap gap-2">
        {(work.status === "open" || work.status === "sent_back") && work.can_work && !locked && (
          <Button onClick={() => setDialog("hand_off")}>Hand off</Button>
        )}
        {work.can_accept && <Button loading={act.isPending} onClick={() => act.mutate({ action: "accept" })}>Accept</Button>}
        {work.can_send_back && <Button variant="secondary" onClick={() => setDialog("send_back")}>Send back</Button>}
        {work.status === "handed_off" && work.can_work && !work.can_accept && (
          <Button variant="secondary" loading={act.isPending} onClick={() => act.mutate({ action: "recall" })}>Take it back</Button>
        )}
        {!done && can("scoring.manage") && !compact && (
          <Select className="max-w-60" value={work.assignee_id ?? ""} disabled={act.isPending} aria-label="Give it to"
            onChange={(e) => act.mutate({ action: "assign", assignee_id: e.target.value || null })}>
            <option value="">Give it to…</option>
            <PeopleOptions keep={work.assignee_id} />
          </Select>
        )}
      </div>
      {(work.handed_off_at || done) && <p className="text-xs text-stone-500">{[work.handed_off_at && work.status !== "open" && `Handed off by ${stamp(work.handed_off_by_name, work.handed_off_at)}`, done && `Accepted by ${stamp(work.accepted_by_name, work.accepted_at)}`].filter(Boolean).join(" · ")}</p>}
      <Modal open={dialog !== ""} title={dialog === "hand_off" ? `Hand off: ${work.stage.name}` : `Send back: ${work.stage.name}`} onClose={() => setDialog("")}>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: dialog, note }); }}>
          {dialog === "hand_off" && work.missing.length > 0 && (
            <p className="rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-800">Still open: {work.missing.join("; ")}. Approvals are ticked by whoever accepts.</p>
          )}
          {dialog === "hand_off" && work.next_note && <p className="whitespace-pre-line rounded-md border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-950"><strong>{work.next_name} always needs:</strong> {work.next_note}</p>}
          <Field label={dialog === "hand_off" ? "Note for whoever accepts (optional)" : "What needs doing before it can be accepted"}>
            <Textarea rows={4} value={note} required={dialog === "send_back"} onChange={(e) => setNote(e.target.value)} />
          </Field>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setDialog("")}>Cancel</Button>
            <Button type="submit" loading={act.isPending}>{dialog === "hand_off" ? "Hand off" : "Send back"}</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

/** The project's stages in a row: done, current, to come, with who's in charge of each. Click one for who did what in it, and when. */
export function FilmStages({ film, base, one, here }: { film: { number: number; position: number; spans: number[]; name: string; owner_label: string; state: string }[]; base: string; one: string; here?: number }) {
  return (
    <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
      {film.map((s) => (
        <li key={s.number} className="flex min-w-0">
          <Link href={`${base}/stages/${s.number}`} aria-current={here === s.number ? "page" : undefined} className={clsx("block aria-[current=page]:outline aria-[current=page]:outline-2 aria-[current=page]:outline-stone-900 w-full rounded-lg border p-3 text-sm hover:border-stone-500",
          s.state === "done" ? "border-green-200 bg-green-50" : s.state === "current" ? "border-blue-400 bg-blue-50 ring-1 ring-blue-300" : "border-stone-200 bg-white")}>
          <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
            <span>{s.position}</span>{s.state === "done" && <Check size={12} className="text-green-700" aria-label="Done" />}
            {s.state === "current" && <span className="text-blue-700">Now</span>}
          </div>
          <p className="mt-1 font-medium leading-snug">{s.name}</p>
          <p className="mt-1 text-xs text-stone-500">{s.owner_label}</p>
          {s.spans.length > 0 && !(s.spans.length === 1 && s.spans[0] === s.position) && <p className="mt-1 text-[11px] text-stone-500">{one} stage{s.spans.length > 1 ? `s ${s.spans[0]}–${s.spans.at(-1)}` : ` ${s.spans[0]}`}</p>}
          </Link>
        </li>
      ))}
    </ol>
  );
}

/** Where a cue comes in or goes out: its timecode, its bar, or both. */
export function Point({ time, bar }: { time?: string; bar?: string }) {
  if (!time && !bar) return <>—</>;
  return <>{time}{bar && <span className={time ? "block text-stone-500" : undefined}>bar {bar}</span>}</>;
}
