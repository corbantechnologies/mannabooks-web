"use client";

import { useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Check } from "lucide-react";
import { useParams } from "next/navigation";

import { ProgressBar } from "@/components/scoring-progress";
import { Card, ErrorState, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";

/** A client's read-only view of their film's score: no sign-in. The film's stages, who's in charge, and each cue's stage. */
export default function ScoreLinkPage() {
  const { token } = useParams<{ token: string }>();
  const q = useQuery({
    queryKey: ["score-link", token],
    queryFn: async () => unwrap(await api.GET("/api/v1/score-links/{token}/", { params: { path: { token } } })),
    retry: false,
    refetchInterval: 300_000,
  });
  if (q.isLoading) return <div className="p-8"><Spinner /></div>;
  if (q.error || !q.data) return <div className="mx-auto max-w-lg p-8"><ErrorState error={q.error} /></div>;
  const d = q.data;
  const song = d.kind === "song";
  return (
    <main className="mx-auto w-full max-w-6xl space-y-5 px-4 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {d.business.logo_url ? <img src={d.business.logo_url} alt="" className="h-12 max-w-[8rem] object-contain" /> : null}
          <div>
            <p className="font-semibold text-stone-900">{d.business.name}</p>
            <p className="text-xs text-stone-500">{[d.business.phone, d.business.email].filter(Boolean).join(" · ")}</p>
          </div>
        </div>
        <p className="text-xs text-stone-500">Last change {new Date(d.updated_at).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" })}</p>
      </header>

      <div>
        <h1 className="text-2xl font-semibold text-stone-900">{d.code} {d.title}</h1>
        <p className="text-sm text-stone-600">{[d.director && (song ? d.director : `Director: ${d.director}`), d.lead && `Lead: ${d.lead}`, d.status_label].filter(Boolean).join(" · ")}</p>
      </div>

      <Card className="space-y-2 p-4">
        <p className="font-semibold"><span className="text-2xl tabular-nums">{d.percent}%</span> done</p>
        <ProgressBar percent={d.percent} label="Progress" />
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-4"><p className="text-xs text-stone-500">{song ? "The music is at" : "The score is at"}</p><p className="break-words text-lg font-semibold">{d.stage || "Delivered"}</p></Card>
        <Card className="p-4">
          <p className="text-xs text-stone-500">{song ? "Songs finished" : "Cues finished"}</p>
          <p className="break-words text-xl tabular-nums sm:text-2xl">{d.cues_done} of {d.cues_total}</p>
        </Card>
      </div>

      <section className="space-y-2">
        <h2 className="font-semibold">Stages</h2>
        <ol className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-[repeat(auto-fit,minmax(9rem,1fr))]">
          {d.film.map((s) => (
            <li key={s.number} className={clsx("rounded-lg border p-3 text-sm",
              s.state === "done" ? "border-green-200 bg-green-50" : s.state === "current" ? "border-blue-400 bg-blue-50 ring-1 ring-blue-300" : "border-stone-200 bg-white")}>
              <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-500">
                <span>{s.position}</span>{s.state === "done" && <Check size={12} className="text-green-700" aria-label="Done" />}
                {s.state === "current" && <span className="text-blue-700">Now</span>}
              </div>
              <p className="mt-1 font-medium leading-snug">{s.name}</p>
              <p className="mt-1 text-xs text-stone-500">{s.owner_label}</p>
              {s.person && <p className="mt-1 text-xs font-medium text-stone-700">{s.person}</p>}
            </li>
          ))}
        </ol>
      </section>

      {d.cues.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-semibold">{song ? "Songs" : "Cues"}</h2>
          <Card>
            <Table head={[song ? "Song" : "Cue", "Title", "Length", "Stage", "Version"]}>
              {d.cues.map((c) => (
                <tr key={c.code}>
                  <Td className="whitespace-nowrap font-medium">{c.code}</Td>
                  <Td>{c.title || "—"}</Td>
                  <Td className="text-right tabular-nums">{c.duration}</Td>
                  <Td>{c.done ? <span className="text-green-700">Done</span> : <><span className="text-xs text-stone-500">{c.stage}.</span> {c.stage_name}</>}</Td>
                  <Td className="tabular-nums">v{String(c.version).padStart(2, "0")}</Td>
                </tr>
              ))}
            </Table>
          </Card>
        </section>
      )}
      <p className="text-center text-xs text-stone-400">A read-only view shared by {d.business.name}. It updates as the work moves on.</p>
    </main>
  );
}
