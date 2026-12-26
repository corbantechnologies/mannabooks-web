"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Button, Card, ErrorState, Field, FormError, Input, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { saveBlob } from "@/lib/download";
import { fmtDate } from "@/lib/format";

type Page = components["schemas"]["PublicSigning"];
type Act = Partial<components["schemas"]["PublicSigningActionRequest"]> & { action: components["schemas"]["PublicSigningActionRequest"]["action"] };

const ENDED: Record<string, string> = {
  declined: "You declined to sign this. The business has been told why.",
  withdrawn: "The business has withdrawn this document. There is nothing to sign.",
  expired: "This link has expired. Ask the business to send you a new one.",
};

/** A person outside the business reads a document and signs it by their private link, with no account. */
export default function SignPage() {
  const { token } = useParams<{ token: string }>();
  const qc = useQueryClient();
  const [session, setSession] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const q = useQuery({
    queryKey: ["sign", token], retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/sign/{token}/", { params: { path: { token } } })),
  });
  const act = useMutation({
    mutationFn: async (body: Act) => unwrap(await api.POST("/api/v1/sign/{token}/", { params: { path: { token } }, body: body as never })),
    onSuccess: (r, b) => {
      if (b.action === "send_code") setSent(true);
      if (r.session) setSession(r.session);
      qc.setQueryData(["sign", token], r);
    },
  });
  if (q.isLoading) return <div className="p-8"><Spinner /></div>;
  if (q.error || !q.data) return <div className="mx-auto max-w-lg p-8"><ErrorState error={q.error} /></div>;
  const d = q.data;
  return (
    <main className="mx-auto w-full max-w-4xl space-y-5 px-4 py-8">
      <header className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {d.logo_url ? <img src={d.logo_url} alt="" className="h-12 max-w-[8rem] object-contain" /> : null}
        <p className="font-semibold text-stone-900">{d.business}</p>
      </header>
      <div>
        <h1 className="break-words text-2xl font-semibold text-stone-900">{d.title}</h1>
        <p className="text-sm text-stone-600">{d.number} · for {d.name}{d.role ? `, ${d.role}` : ""}</p>
      </div>
      {d.state === "signed" ? (
        <Card className="space-y-3 p-5 text-sm">
          <p className="text-base font-semibold text-emerald-700">Thank you, you have signed.</p>
          <p>{d.complete ? "Everyone has signed. A signed copy is on its way to your email." : "When everyone has signed, a signed copy comes to your email."}</p>
          {session && d.complete && <ReadDocument token={token} session={session} title={d.title} />}
        </Card>
      ) : d.state !== "waiting" ? <Card className="p-5 text-sm">{ENDED[d.state]}</Card>
        : !session ? (
          <Card className="space-y-4 p-5">
            {!d.require_code ? <Button loading={act.isPending} onClick={() => act.mutate({ action: "enter" })}>Open the document</Button>
              : !sent ? <>
                <p className="text-sm">To make sure it&apos;s you, we&apos;ll email a code to <b className="break-all">{d.email_hint}</b>.</p>
                <Button loading={act.isPending} onClick={() => act.mutate({ action: "send_code" })}>Send the code</Button>
                <button type="button" className="block text-sm text-brand-700 hover:underline" onClick={() => setSent(true)}>I already have a code</button>
              </> : (
                <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); act.mutate({ action: "enter", code }); }}>
                  <div className="max-w-xs"><Field label="The 6 numbers in the email"><Input autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="text-lg tracking-widest" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></Field></div>
                  <Button type="submit" loading={act.isPending && act.variables?.action === "enter"} disabled={code.length !== 6}>Open the document</Button>
                  <button type="button" className="block text-sm text-brand-700 hover:underline" onClick={() => act.mutate({ action: "send_code" })}>Send another code</button>
                </form>
              )}
            <FormError error={act.error} />
          </Card>
        ) : <>
          <ReadDocument token={token} session={session} title={d.title} />
          <SignForm d={d} session={session} error={act.error} busy={act.isPending ? act.variables?.action : undefined} onAct={(b) => act.mutate(b)} />
        </>}
      <p className="text-xs text-stone-500">This link is private to you and works until {fmtDate(d.expires_at)}. Sent with MannaBooks.</p>
    </main>
  );
}

function ReadDocument({ token, session, title }: { token: string; session: string; title: string }) {
  const [url, setUrl] = useState("");
  const file = useQuery({
    queryKey: ["sign-file", token, session], staleTime: Infinity, retry: false,
    queryFn: async () => {
      const res = await fetch(`/api/backend/api/v1/sign/${token}/file/`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ session }) });
      if (!res.ok) throw new Error(((await res.json().catch(() => null)) as { message?: string } | null)?.message ?? "The document couldn't be opened. Try again.");
      return res.blob();
    },
  });
  const blob = file.data;
  useEffect(() => {
    if (!blob) return;
    const u = URL.createObjectURL(blob);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address exists only while this is on screen
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [blob]);
  if (file.isLoading) return <Spinner label="Opening the document" />;
  if (file.error || !blob) return <ErrorState error={file.error} />;
  return (
    <div className="space-y-2">
      {/* a phone can't show a PDF inside a page: it opens in the phone's own reader */}
      {url && <iframe src={url} title={title} className="hidden h-[75vh] w-full rounded-lg border border-stone-200 bg-white md:block" />}
      <Button variant="secondary" onClick={() => void saveBlob(blob, `${title.replace(/[^\w ]+/g, "").trim() || "Document"}.pdf`)}><span className="md:hidden">Open and read the document</span><span className="hidden md:inline">Download a copy</span></Button>
    </div>
  );
}

function SignForm({ d, session, error, busy, onAct }: { d: Page; session: string; error: Error | null; busy?: string; onAct: (b: Act) => void }) {
  const [name, setName] = useState(d.name);
  const [how, setHow] = useState<"draw" | "type">(d.allow_drawn ? "draw" : "type");
  const [drawing, setDrawing] = useState("");
  const [agree, setAgree] = useState(false);
  const [declining, setDeclining] = useState(false);
  const [note, setNote] = useState("");
  if (declining) return (
    <Card className="p-5">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); onAct({ action: "decline", session, note }); }}>
        <h2 className="font-semibold">Decline to sign</h2>
        <Field label="Why? The business will see this."><Textarea required rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
        <FormError error={error} />
        <div className="flex flex-wrap gap-2"><Button type="submit" variant="danger" loading={busy === "decline"}>Decline</Button><Button type="button" variant="secondary" onClick={() => setDeclining(false)}>Back</Button></div>
      </form>
    </Card>
  );
  return (
    <Card className="p-5">
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); onAct({ action: "sign", session, name, agree, drawing: how === "draw" ? drawing : "" }); }}>
        <h2 className="font-semibold">Your signature</h2>
        <div className="max-w-sm"><Field label="Your full name"><Input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} /></Field></div>
        {d.allow_drawn && d.allow_typed && (
          <div className="flex gap-2" role="radiogroup" aria-label="How to sign">
            {([["draw", "Draw it"], ["type", "Type it"]] as const).map(([k, label]) => (
              <button key={k} type="button" role="radio" aria-checked={how === k} onClick={() => { setHow(k); setDrawing(""); }} className={`rounded-full border px-4 py-1.5 text-sm ${how === k ? "border-brand-700 bg-brand-50 font-medium text-brand-800" : "border-stone-300 text-stone-700"}`}>{label}</button>
            ))}
          </div>
        )}
        {how === "draw" ? <DrawPad onChange={setDrawing} /> : <p className="flex h-24 items-end break-words border-b border-stone-400 pb-2 font-serif text-3xl italic">{name}</p>}
        <label className="flex items-start gap-2 text-sm"><input type="checkbox" required className="mt-0.5" checked={agree} onChange={(e) => setAgree(e.target.checked)} /> I have read this document, I agree to it, and I want this to count as my signature.</label>
        <p className="text-xs text-stone-500">The time, your email, your internet address and your device are kept with your signature.</p>
        <FormError error={error} />
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={busy === "sign"} disabled={!agree || !name.trim() || (how === "draw" && !drawing)}>Sign</Button>
          <button type="button" className="text-sm text-stone-600 hover:underline" onClick={() => setDeclining(true)}>I don&apos;t want to sign</button>
        </div>
      </form>
    </Card>
  );
}

/** A box to sign in with a finger, a pen or the mouse. Gives the picture as a PNG, or "" when empty. */
function DrawPad({ onChange }: { onChange: (png: string) => void }) {
  const box = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const at = (e: React.PointerEvent<HTMLCanvasElement>): [number, number] => {
    const r = e.currentTarget.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * e.currentTarget.width, ((e.clientY - r.top) / r.height) * e.currentTarget.height];
  };
  const line = (from: [number, number], to: [number, number]) => {
    const c = box.current?.getContext("2d");
    if (!c) return;
    c.lineWidth = 4; c.lineCap = "round"; c.strokeStyle = "#1c1917";
    c.beginPath(); c.moveTo(...from); c.lineTo(...to); c.stroke();
  };
  const stop = () => { if (last.current && box.current) onChange(box.current.toDataURL("image/png")); last.current = null; };
  return (
    <div>
      <canvas ref={box} width={900} height={270} aria-label="Sign here" className="aspect-[10/3] w-full max-w-xl touch-none rounded-md border border-stone-300 bg-white"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = at(e); line(last.current, last.current); }}
        onPointerMove={(e) => { if (!last.current) return; const p = at(e); line(last.current, p); last.current = p; }}
        onPointerUp={stop} onPointerCancel={stop} />
      <button type="button" className="mt-1 text-sm text-brand-700 hover:underline" onClick={() => { box.current?.getContext("2d")?.clearRect(0, 0, 900, 270); onChange(""); }}>Clear</button>
    </div>
  );
}
