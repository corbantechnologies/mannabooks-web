"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Check } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";

import { MusicHeader } from "@/components/music-header";
import { Button, Card, ErrorState, Field, FormError, Input, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";

/** A client's own page for their application: how far it has got, and where they give the link to their video when asked. */
export default function MusicStatusPage() {
  const { slug, token } = useParams<{ slug: string; token: string }>();
  const qc = useQueryClient();
  const key = ["music-status", slug, token];
  const path = { params: { path: { slug, token } } };
  const q = useQuery({ queryKey: key, retry: false, queryFn: async () => unwrap(await api.GET("/api/v1/music/{slug}/{token}/", path)) });
  const [url, setUrl] = useState("");
  const send = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/music/{slug}/{token}/", { ...path, body: { url } })),
    onSuccess: (d) => { setUrl(""); qc.setQueryData(key, d); },
  });
  if (q.isLoading) return <div className="p-8"><Spinner /></div>;
  if (q.error || !q.data) return <div className="mx-auto max-w-lg p-8"><ErrorState error={q.error} /></div>;
  const d = q.data;
  const at = ["new", "contacted", "nda_sent", "nda_signed", "accepted"].indexOf(d.status);
  const steps: [string, boolean][] = [["Application received", true], ["We talk it over", at >= 1], ["NDA sent to you", at >= 2], ["NDA signed", at >= 3],
    ...(d.kind === "song" ? [] : [["We have your video", Boolean(d.video_url)] as [string, boolean]]), ["Work has started", at >= 4]];
  return (
    <main className="mx-auto w-full max-w-3xl space-y-5 px-4 py-8">
      <MusicHeader business={d.business} />
      <div><h1 className="break-words text-2xl font-semibold text-stone-900">{d.title}</h1><p className="text-sm text-stone-600">Application {d.number} · {d.name}</p></div>
      {d.status === "declined" ? <Card className="p-5 text-sm">{d.business.name} can&apos;t take this on this time. The reason is in the email they sent you.</Card> : (
        <Card className="p-5"><ol className="space-y-3">{steps.map(([label, done]) => (
          <li key={label} className="flex items-center gap-3 text-sm"><span className={clsx("flex h-6 w-6 shrink-0 items-center justify-center rounded-full border", done ? "border-green-600 bg-green-600 text-white" : "border-stone-300")}>{done && <Check size={14} />}</span><span className={done ? "font-medium" : "text-stone-500"}>{label}</span></li>
        ))}</ol></Card>
      )}
      {d.wants_video && (
        <Card className="space-y-3 p-5">
          <h2 className="font-semibold">Your video</h2>
          {d.video_url && <p className="break-all text-sm">We have: {d.video_url}</p>}
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
            <Field label={d.video_url ? "Send a different link" : "Link to your video"} hint="Put it on Google Drive, Dropbox, Vimeo or WeTransfer, let anyone with the link open it, and paste the link here"><Input type="url" required maxLength={1000} placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)} /></Field>
            <FormError error={send.error} />
            <Button type="submit" loading={send.isPending}>Send the link</Button>
          </form>
        </Card>
      )}
      {d.progress && <Card className="p-5 text-sm"><a className="font-medium text-brand-700 underline" href={d.progress}>See how the music is coming along</a></Card>}
      <p className="text-center text-xs text-stone-400">Powered by MannaBooks</p>
    </main>
  );
}
