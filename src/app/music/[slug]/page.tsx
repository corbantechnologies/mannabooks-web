"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { CheckCircle2 } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";

import { MinutesInput } from "@/components/minutes-input";
import { MusicHeader } from "@/components/music-header";
import { Button, Card, ErrorState, Field, FormError, Input, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt } from "@/lib/format";
import { ASKS } from "@/lib/music";

/** A client asks a studio for a score or a song, and hears the instruments they can choose. No sign-in. */
export default function MusicApplyPage() {
  const { slug } = useParams<{ slug: string }>();
  const q = useQuery({ queryKey: ["music-apply", slug], retry: false, queryFn: async () => unwrap(await api.GET("/api/v1/music/{slug}/", { params: { path: { slug } } })) });
  const [f, setF] = useState({ kind: "film", title: "", name: "", email: "", phone: "", about: "", due_on: "", budget: "", trap: "" });
  const [details, setDetails] = useState<Record<string, string>>({});
  const [length, setLength] = useState<number | null>(null);
  const [atmos, setAtmos] = useState(false);
  const [studio, setStudio] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });
  const send = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/music/{slug}/", { params: { path: { slug } }, body: { ...f, due_on: f.due_on || null, budget: f.budget || null, seconds: length || null, details, atmos,
      studio_chooses: studio, instrument_ids: studio ? [] : picked } as never })),
    onSuccess: () => window.scrollTo(0, 0),
  });
  if (q.isLoading) return <div className="p-8"><Spinner /></div>;
  if (q.error || !q.data) return <div className="mx-auto max-w-lg p-8"><ErrorState error={q.error} /></div>;
  const d = q.data;
  const song = f.kind === "song";
  const terms = song ? d.song_terms : d.score_terms;
  const asks = Object.keys(ASKS).filter((k) => d.asks[k]);
  const play = (id: string) => `/api/backend/api/v1/music/${slug}/samples/${id}/`;
  if (send.data) {
    const link = `/music/${slug}/${send.data.token}`;
    return (
      <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8">
        <MusicHeader business={d.business} />
        <Card className="space-y-3 p-5">
          <p className="flex items-center gap-2 text-lg font-semibold"><CheckCircle2 className="shrink-0 text-green-600" /> Sent. Your number is {send.data.number}.</p>
          <p className="text-sm text-stone-600">{d.business.name} will get in touch to talk it over and sign the paperwork.{song ? "" : " They ask for your video after that, not before."}</p>
          <p className="text-sm">Keep this link: it&apos;s your own page for this application.</p>
          <Link className="break-all text-sm font-medium text-brand-700 underline" href={link}>{typeof window === "undefined" ? link : `${window.location.origin}${link}`}</Link>
        </Card>
      </main>
    );
  }
  return (
    <main className="mx-auto w-full max-w-5xl space-y-5 px-4 py-8">
      <MusicHeader business={d.business} />
      <div><h1 className="text-2xl font-semibold text-stone-900">Ask for a score or a song</h1>{d.intro && <p className="mt-1 whitespace-pre-line text-sm text-stone-600">{d.intro}</p>}</div>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">What you need</h2>
          <div className="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="What you need">
            {[["film", "A score", "Music for a film, series, advert or game"], ["song", "A song", "A song or an album, written and produced"]].map(([v, label, hint]) => (
              <label key={v} className={clsx("flex cursor-pointer items-start gap-3 rounded-lg border p-3", f.kind === v ? "border-brand-600 bg-brand-50" : "border-stone-200")}>
                <input type="radio" name="kind" className="mt-1" checked={f.kind === v} onChange={() => setF({ ...f, kind: v })} /><span><span className="block font-medium">{label}</span><span className="block text-xs text-stone-500">{hint}</span></span>
              </label>
            ))}
          </div>
          {terms && <p className="whitespace-pre-line rounded-md bg-stone-100 px-3 py-2 text-sm text-stone-700"><strong>Who owns the music:</strong> {terms}</p>}
          <Field label={song ? "Name of the song or album" : "Name of the film or production"}><Input required maxLength={200} value={f.title} onChange={set("title")} /></Field>
          <Field label="Tell us about it" hint="The story, the feeling, music you like"><Textarea rows={4} maxLength={5000} value={f.about} onChange={set("about")} /></Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <MinutesInput label="How much music" value={length} onChange={setLength} hint="Your best guess" />
            <Field label="When you need it"><Input type="date" value={f.due_on} onChange={set("due_on")} /></Field>
            <Field label={`Your budget (${d.currency})`}><Input inputMode="decimal" value={f.budget} onChange={set("budget")} /></Field>
          </div>
          {d.atmos_offered && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={atmos} onChange={(e) => setAtmos(e.target.checked)} /> <span>I want it in Dolby Atmos<span className="block text-xs text-stone-500">Sound placed all around the listener. It adds to the price.</span></span></label>}
        </Card>

        {d.groups.length > 0 && (
          <Card className="space-y-4 p-5">
            <div><h2 className="font-semibold">Instruments</h2><p className="text-xs text-stone-500">Listen, then tick the ones you&apos;d like.</p></div>
            <label className="flex items-start gap-2 text-sm font-medium"><input type="checkbox" className="mt-0.5" checked={studio} onChange={(e) => setStudio(e.target.checked)} /> I&apos;m not sure: choose for me</label>
            <div className="space-y-5">
              {d.groups.map((g) => (
                <section key={g.name} className="space-y-2">
                  <h3 className="border-b border-stone-200 pb-1 text-sm font-semibold">{g.name}</h3>
                  {g.samples.map((x) => <Sample key={x.id} title={x.title} src={play(x.id)} />)}
                  <ul className="grid gap-2 md:grid-cols-2">
                    {g.instruments.map((i) => (
                      <li key={i.id} className={clsx("space-y-2 rounded-lg border p-3", !studio && picked.includes(i.id) ? "border-brand-600 bg-brand-50" : "border-stone-200")}>
                        <label className="flex items-start gap-2 text-sm">
                          <input type="checkbox" className="mt-0.5" disabled={studio} checked={!studio && picked.includes(i.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, i.id] : picked.filter((x) => x !== i.id))} />
                          <span className="min-w-0 flex-1"><span className="font-medium">{i.name}</span>{i.articulations.length > 0 && <span className="block text-xs text-stone-500">{i.articulations.join(", ")}</span>}</span>
                          <span className="whitespace-nowrap text-xs text-stone-600">{!i.paid ? "Included" : i.extra_cost ? `+ ${d.currency} ${fmt(i.extra_cost)}` : "Adds to the price"}</span>
                        </label>
                        {i.samples.map((x) => <Sample key={x.id} title={x.title} src={play(x.id)} />)}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </Card>
        )}

        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">About you</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="Your name"><Input required maxLength={150} autoComplete="name" value={f.name} onChange={set("name")} /></Field>
            <Field label="Email"><Input required type="email" autoComplete="email" value={f.email} onChange={set("email")} /></Field>
            <Field label="Phone"><Input required type="tel" maxLength={30} autoComplete="tel" value={f.phone} onChange={set("phone")} /></Field>
            {asks.map((k) => <Field key={k} label={`${ASKS[k]}${d.asks[k] === "required" ? "" : " (optional)"}`}><Input required={d.asks[k] === "required"} maxLength={300} value={details[k] ?? ""} onChange={(e) => setDetails({ ...details, [k]: e.target.value })} /></Field>)}
          </div>
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden"><label>Leave this empty<input tabIndex={-1} autoComplete="off" value={f.trap} onChange={set("trap")} /></label></div>
        </Card>
        <p className="text-sm text-stone-600">Please don&apos;t send any video or script yet.{song ? "" : " We ask for your video once the paperwork is signed, so your work is protected."}</p>
        <FormError error={send.error} />
        <Button type="submit" loading={send.isPending}>Send the application</Button>
      </form>
      <p className="text-center text-xs text-stone-400">Powered by MannaBooks</p>
    </main>
  );
}

function Sample({ title, src }: { title: string; src: string }) {
  return <div><p className="text-xs text-stone-500">{title}</p><audio controls preload="none" className="h-9 w-full max-w-sm" src={src} aria-label={title} onPlay={(e) => document.querySelectorAll("audio").forEach((x) => { if (x !== e.currentTarget) x.pause(); })} /></div>;
}
