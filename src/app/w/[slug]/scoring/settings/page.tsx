"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { useScoringSettings } from "@/components/scoring-palette";
import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringSettings } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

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
  const [f, setF] = useState({ department_id: s.department_id ?? "", department_for_work: s.department_for_work ?? false, top_layer: String(s.top_layer ?? 8), functions: (s.functions ?? []).join(", ") });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/scoring/settings/", { params: { path: { workspace: slug } }, body: {
      department_id: f.department_id || null, department_for_work: f.department_for_work, top_layer: Number(f.top_layer), functions: f.functions.split(",").map((x) => x.trim()).filter(Boolean) } })),
    onSuccess: () => { toast.success("Saved"); for (const k of ["scoring-settings", "scoring-people"]) void qc.invalidateQueries({ queryKey: [k, slug] }); },
  });
  const ro = !can("scoring.manage");
  const list = departments.data?.results ?? [];
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/scoring`} className="text-sm text-stone-500 hover:underline">&larr; Scoring</Link>
      <PageHeader title="Scoring settings" guide="scoring-stages-setup" description="Whose names you choose from, and how palettes are built." />
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <fieldset disabled={ro} className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="space-y-3 p-5">
            <h2 className="font-semibold">People</h2>
            <Field label="Choose leads from" hint="Anyone whose department this is, or who also works in it, and who can sign in. Set departments under Employees.">
              <Select value={f.department_id} onChange={(e) => setF({ ...f, department_id: e.target.value })}>
                <option value="">Everyone</option>
                {s.department_id && !list.some((d) => d.id === s.department_id) && <option value={s.department_id}>{s.department_name}</option>}
                {list.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
              </Select>
            </Field>
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" disabled={!f.department_id} checked={f.department_for_work && Boolean(f.department_id)} onChange={(e) => setF({ ...f, department_for_work: e.target.checked })} />
              <span>Give stages, handoffs and client changes only to them too<span className="block text-xs text-stone-500">Leave it off if people outside the department, such as an accountant, accept some stages.</span></span></label>
          </Card>
          <Card className="space-y-3 p-5">
            <h2 className="font-semibold">Palettes</h2>
            <Field label="Top layer" hint="Layers go from 0 at the bottom up to this one"><Input type="number" min={1} max={12} required value={f.top_layer} onChange={(e) => setF({ ...f, top_layer: e.target.value })} /></Field>
            <Field label="What an instrument can do" hint="Separate with commas"><Input value={f.functions} onChange={(e) => setF({ ...f, functions: e.target.value })} /></Field>
            <p className="text-sm"><Link className="text-brand-700 underline" href={`/w/${slug}/scoring/library`}>Instrument library</Link></p>
          </Card>
        </fieldset>
        <FormError error={save.error} />
        {!ro && <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save settings</Button></div>}
      </form>
    </div>
  );
}
