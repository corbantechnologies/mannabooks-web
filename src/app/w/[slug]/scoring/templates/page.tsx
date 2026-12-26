"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronRight, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { NotesSheet } from "@/components/scoring-notes";
import { PaletteGrid, sectionColumns, toLayers } from "@/components/scoring-palette";
import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { ScoringTemplate } from "@/lib/api/types";
import { useWorkspace } from "@/lib/workspace";

/** The ways of building a song or a cue that are kept to start others from. */
export default function TemplatesPage() {
  const { slug } = useWorkspace();
  const list = (kind: "song" | "film") => ({ queryKey: ["scoring-templates", slug, kind], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/templates/", { params: { path: { workspace: slug }, query: { kind } } })) });
  const songs = useQuery(list("song"));
  const cues = useQuery(list("film"));
  if (songs.isLoading || cues.isLoading) return <Spinner />;
  if (!songs.data || !cues.data) return <ErrorState error={songs.error ?? cues.error} />;
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/scoring`} className="text-sm text-stone-500 hover:underline">&larr; Scoring</Link>
      <PageHeader title="Templates" guide="scoring-songs-and-palettes" description="Start a new song or cue from one built before. To add one, open a song or cue and choose Actions > Save as a template." />
      <h2 className="font-semibold">Songs</h2>
      <div className="space-y-3">{songs.data.map((t) => <Template key={t.id ?? t.name} t={t} />)}</div>
      <h2 className="font-semibold">Cues</h2>
      {cues.data.length === 0 ? <EmptyState title="No cue templates yet">Open a cue with a palette you want to use again, and choose Actions &gt; Save as a template.</EmptyState> : <div className="space-y-3">{cues.data.map((t) => <Template key={t.id ?? t.name} t={t} />)}</div>}
    </div>
  );
}

function Template({ t }: { t: ScoringTemplate }) {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/scoring/templates/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Template removed"); void qc.invalidateQueries({ queryKey: ["scoring-templates", slug] }); },
    onError: (e) => toast.error(e.message),
  });
  const sections = t.sections ?? [], sketch = t.sketch ?? [], layers = t.layers ?? [];
  const bars = sections.at(-1)?.to_bar;
  return (
    <Card className="overflow-hidden">
      <div className="flex items-center gap-2 pr-3">
        <button type="button" aria-expanded={open} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-left hover:bg-stone-50" onClick={() => setOpen(!open)}>
          {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}<span className="font-semibold">{t.name}</span>
          <span className="text-sm text-stone-500">{[bars && `${bars} bars`, sections.length && `${sections.length} sections`, sketch.length && `sketch in ${sketch.length} parts`, layers.length && `${layers.length} instruments`, t.tempo, t.key_signature].filter(Boolean).join(" · ")}</span>
          {t.ready_made && <Badge>Ready-made</Badge>}
        </button>
        {t.id && can("scoring.manage") && <Button variant="ghost" aria-label={`Remove ${t.name}`} onClick={() => void ask(`Remove the template ${t.name}? Songs and cues started from it stay as they are.`, { confirmLabel: "Remove", danger: true }).then((ok) => ok && remove.mutate(t.id!))}><Trash2 size={14} /></Button>}
      </div>
      {open && (
        <div className="divide-y divide-stone-200 border-t border-stone-200">
          {sketch.length > 0 && <div><p className="px-4 pt-3 text-sm font-semibold">Piano sketch</p><NotesSheet sections={sketch} notes /></div>}
          {sections.length > 0 && <PaletteGrid columns={sectionColumns(sections)} />}
          <NotesSheet sections={sections} />
          {layers.length > 0 && <PaletteGrid columns={[{ title: "", layers: toLayers(layers) }]} />}
        </div>
      )}
    </Card>
  );
}
