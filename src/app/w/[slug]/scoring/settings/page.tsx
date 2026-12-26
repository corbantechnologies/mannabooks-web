"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { useScoringSettings } from "@/components/scoring-palette";
import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringSettings } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";
import { ASKS } from "@/lib/music";

export default function ScoringSettingsPage() {
  const q = useScoringSettings();
  if (q.isLoading) return <Spinner />;
  if (!q.data) return <ErrorState error={q.error} />;
  return <SettingsForm initial={q.data} />;
}

function SettingsForm({ initial: s }: { initial: ScoringSettings }) {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const departments = useQuery({ queryKey: ["departments", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", { params: { path: { workspace: slug } } })) });
  const [f, setF] = useState({ department_id: s.department_id ?? "", department_for_work: s.department_for_work ?? false, top_layer: String(s.top_layer ?? 8), functions: (s.functions ?? []).join(", "), one_role: s.one_role ?? true, max_media_mb: String(s.max_media_mb ?? 50), note_lines: (s.note_lines ?? []).join(", "),
    film_sample_rates: (s.film_sample_rates ?? []).join(", "), song_sample_rates: (s.song_sample_rates ?? []).join(", ") });
  const listOf = (x: string) => x.split(",").map((y) => y.trim()).filter(Boolean);
  const [a, setA] = useState({ applications_open: s.applications_open ?? false, application_intro: s.application_intro ?? "", score_terms: s.score_terms ?? "", song_terms: s.song_terms ?? "", show_extra_costs: s.show_extra_costs ?? true,
    score_rate: s.score_rate ?? "", song_rate: s.song_rate ?? "", atmos_offered: s.atmos_offered ?? false, atmos_percent: String(Number(s.atmos_percent ?? 0)), video_needs_nda: s.video_needs_nda ?? true });
  const [asks, setAsks] = useState<Record<string, string>>((s.application_asks ?? {}) as Record<string, string>);
  const flag = (k: "applications_open" | "show_extra_costs" | "atmos_offered" | "video_needs_nda") => ({ type: "checkbox", className: "mt-0.5", checked: a[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setA({ ...a, [k]: e.target.checked }) });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/settings/", { params: { path: { workspace: slug } }, body: {
      department_id: f.department_id || null, department_for_work: f.department_for_work, top_layer: Number(f.top_layer), functions: listOf(f.functions), one_role: f.one_role, max_media_mb: Number(f.max_media_mb), note_lines: listOf(f.note_lines), film_sample_rates: listOf(f.film_sample_rates), song_sample_rates: listOf(f.song_sample_rates),
      ...a, score_rate: a.score_rate || null, song_rate: a.song_rate || null, atmos_percent: a.atmos_percent || "0", application_asks: Object.fromEntries(Object.entries(asks).filter(([, v]) => v)) as never } })),
    onSuccess: () => { toast.success("Saved"); for (const k of ["scoring-settings", "scoring-people"]) void qc.invalidateQueries({ queryKey: [k, slug] }); },
  });
  const ro = !can("scoring.manage");
  const list = departments.data?.results ?? [];
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/scoring`} className="text-sm text-stone-500 hover:underline">&larr; Scoring</Link>
      <PageHeader title="Scoring settings" guide="scoring-stages-setup" description="Whose names you choose from, how palettes are built, and the page where clients apply." />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset disabled={ro} className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="space-y-3 p-5">
            <h2 className="font-semibold">People and files</h2>
            <Field label="Choose leads from" hint="Anyone whose department this is, or who also works in it, and who can sign in. Set departments under Employees.">
              <Select value={f.department_id} onChange={(e) => setF({ ...f, department_id: e.target.value })}>
                <option value="">Everyone</option>
                {s.department_id && !list.some((d) => d.id === s.department_id) && <option value={s.department_id}>{s.department_name}</option>}
                {list.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" disabled={!f.department_id} checked={f.department_for_work && Boolean(f.department_id)} onChange={(e) => setF({ ...f, department_for_work: e.target.checked })} />
              <span>Give stages, handoffs and client changes only to them too<span className="block text-xs text-stone-500">Leave it off if people outside the department, such as an accountant, accept some stages.</span></span></label>
            <Field label="Largest sound or film file (MB)" hint="For MP4, MOV, WAV, MP3 and M4A files added to a stage. 10 to 100. Documents and pictures: 10"><Input type="number" min={10} max={100} required value={f.max_media_mb} onChange={(e) => setF({ ...f, max_media_mb: e.target.value })} /></Field>
          </Card>
          <Card className="space-y-3 p-5">
            <h2 className="font-semibold">Palettes</h2>
            <Field label="Top layer" hint="Layers go from 0 at the bottom up to this one"><Input type="number" min={1} max={12} required value={f.top_layer} onChange={(e) => setF({ ...f, top_layer: e.target.value })} /></Field>
            <Field label="What an instrument can do" hint="Separate with commas"><Input value={f.functions} onChange={(e) => setF({ ...f, functions: e.target.value })} /></Field>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f.one_role} onChange={(e) => setF({ ...f, one_role: e.target.checked })} />
              <span>One instrument, one role<span className="block text-xs text-stone-500">In a palette, only instruments marked as solo in the library do more than one thing.</span></span></label>
            <Field label="Lines for notes under a song's bars" hint="Separate with commas. Blank: no lines"><Input value={f.note_lines} onChange={(e) => setF({ ...f, note_lines: e.target.value })} /></Field>
            <p className="text-sm"><Link className="text-brand-700 underline" href={`/w/${slug}/scoring/library`}>Instrument library</Link></p>
          </Card>
          <Card className="space-y-3 p-5 lg:col-span-2">
            <div><h2 className="font-semibold">Sample rates</h2><p className="text-xs text-stone-500">What a project can be recorded at. Separate with commas, the usual one first. Blank: anything can be typed.</p></div>
            <div className="grid gap-3 lg:grid-cols-2">
              <Field label="Films"><Input value={f.film_sample_rates} onChange={(e) => setF({ ...f, film_sample_rates: e.target.value })} /></Field>
              <Field label="Songs"><Input value={f.song_sample_rates} onChange={(e) => setF({ ...f, song_sample_rates: e.target.value })} /></Field>
            </div>
          </Card>
          <Card className="space-y-4 p-5 lg:col-span-2">
            <div><h2 className="font-semibold">Application page</h2><p className="text-xs text-stone-500">A public page where clients hear your instruments and ask for a score or a song. What they send lands under Music applications.</p></div>
            <label className="flex items-start gap-2 text-sm"><input {...flag("applications_open")} /> <span>Take applications<span className="block break-all text-xs text-stone-500">{s.application_link}</span></span></label>
            <Button type="button" variant="secondary" onClick={() => void navigator.clipboard.writeText(s.application_link).then(() => toast.success("Link copied"))}>Copy the link</Button>
            <Field label="Words at the top"><Textarea rows={2} value={a.application_intro} onChange={(e) => setA({ ...a, application_intro: e.target.value })} /></Field>
            <div className="grid gap-3 lg:grid-cols-2">
              <Field label="Who owns a score" hint="Shown when they choose a score"><Textarea rows={3} value={a.score_terms} onChange={(e) => setA({ ...a, score_terms: e.target.value })} /></Field>
              <Field label="Who owns a song" hint="Shown when they choose a song"><Textarea rows={3} value={a.song_terms} onChange={(e) => setA({ ...a, song_terms: e.target.value })} /></Field>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Also ask for <span className="font-normal text-stone-500">(name, email and phone are always asked)</span></p>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {Object.entries(ASKS).map(([k, label]) => <Field key={k} label={label}><Select value={asks[k] ?? ""} onChange={(e) => setAsks({ ...asks, [k]: e.target.value })}><option value="">Don&apos;t ask</option><option value="optional">Ask, optional</option><option value="required">Must be filled in</option></Select></Field>)}
              </div>
            </div>
            <label className="flex items-start gap-2 text-sm"><input {...flag("video_needs_nda")} /> Ask for the video only once the NDA is marked signed</label>
            <label className="flex items-start gap-2 text-sm"><input {...flag("show_extra_costs")} /> Show clients what each paid instrument adds (set the amounts in the instrument library)</label>
            <label className="flex items-start gap-2 text-sm"><input {...flag("atmos_offered")} /> Ask whether they want Dolby Atmos</label>
            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="Usual price a minute: score" hint="For the estimate only you see"><Input inputMode="decimal" value={a.score_rate} onChange={(e) => setA({ ...a, score_rate: e.target.value })} /></Field>
              <Field label="Usual price a minute: song" hint="For the estimate only you see"><Input inputMode="decimal" value={a.song_rate} onChange={(e) => setA({ ...a, song_rate: e.target.value })} /></Field>
              <Field label="Dolby Atmos adds (%)" hint="On top of the whole price"><Input inputMode="decimal" value={a.atmos_percent} onChange={(e) => setA({ ...a, atmos_percent: e.target.value })} /></Field>
            </div>
          </Card>
        </fieldset>
        <FormError error={save.error} />
        {!ro && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save settings</Button></div>}
      </form>
    </div>
  );
}
