"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import clsx from "clsx";
import { Coffee, CreditCard, Delete, LogIn, LogOut, WifiOff } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";

import { api, ApiError, unwrap } from "@/lib/api/client";
import { hours } from "@/lib/attendance";

type Person = { name: string; state: string; minutes: number; first_in: string | null; actions: string[]; ticket: string };
type Done = { name: string; action: string; at: string; repeat: boolean };
type Screen = { step: "number" } | { step: "pin"; number: string } | { step: "who"; person: Person } | { step: "done"; done: Done } | { step: "problem"; text: string };

const IDLE = { number: 0, pin: 20000, who: 20000, done: 4000, problem: 5000 };  // back to the start by itself, for the next person
const LABEL: Record<string, string> = { in: "Clock in", out: "Clock out", break_start: "Start a break", break_end: "End the break" };
const online = (l: () => void) => { window.addEventListener("online", l); window.addEventListener("offline", l); return () => { window.removeEventListener("online", l); window.removeEventListener("offline", l); }; };
const said = (e: unknown) => (e instanceof ApiError && e.status !== 503 ? e.message : "No connection. Ask your supervisor to clock you.");

/** The tablet at the door: staff number and PIN, or a card on a reader plugged into the tablet. No sign-in: the link is the kiosk's own. */
export default function KioskPage() {
  const { token } = useParams<{ token: string }>();
  const path = { params: { path: { token } } };
  const q = useQuery({ queryKey: ["kiosk", token], refetchInterval: 60000, refetchOnReconnect: true, queryFn: async () => unwrap(await api.GET("/api/v1/kiosk/{token}/", path)) });
  const [screen, setScreen] = useState<Screen>({ step: "number" });
  const [typed, setTyped] = useState("");
  const on = useSyncExternalStore(online, () => navigator.onLine, () => true);
  const k = q.data;
  const go = useCallback((s: Screen) => { setTyped(""); setScreen(s); }, []);
  const problem = useCallback((e: unknown) => go({ step: "problem", text: said(e) }), [go]);

  const who = useMutation({
    networkMode: "always",
    mutationFn: async (body: { number?: string; pin?: string; card?: string }) => unwrap(await api.POST("/api/v1/kiosk/{token}/who/", { ...path, body })),
    onSuccess: (person) => go({ step: "who", person }), onError: problem,
  });
  const clock = useMutation({
    networkMode: "always",
    mutationFn: async (v: { ticket: string; action: string }) => unwrap(await api.POST("/api/v1/kiosk/{token}/clock/", { ...path, body: { ticket: v.ticket, action: v.action as "in" } })),
    onSuccess: (done) => go({ step: "done", done }), onError: problem,
  });
  const tap = useMutation({
    networkMode: "always",
    mutationFn: async (card: string) => unwrap(await api.POST("/api/v1/kiosk/{token}/tap/", { ...path, body: { card } })),
    onSuccess: (done) => go({ step: "done", done }), onError: problem,
  });
  const busy = who.isPending || clock.isPending || tap.isPending;

  // back to the start when someone walks away
  useEffect(() => {
    const wait = IDLE[screen.step];
    if (!wait || busy) return;
    const t = setTimeout(() => go({ step: "number" }), wait);
    return () => clearTimeout(t);
  }, [screen, typed, busy, go]);
  useEffect(() => {
    if (screen.step !== "number" || !typed) return;
    const t = setTimeout(() => setTyped(""), 20000);
    return () => clearTimeout(t);
  }, [screen.step, typed]);

  // keep the tablet's screen on while this page shows, where the browser allows it
  useEffect(() => {
    let lock: WakeLockSentinel | null = null;
    const hold = () => { if (document.visibilityState === "visible") navigator.wakeLock?.request("screen").then((l) => { lock = l; }).catch(() => undefined); };
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => { document.removeEventListener("visibilitychange", hold); void lock?.release().catch(() => undefined); };
  }, []);

  const press = (d: string) => {
    if (busy || (screen.step !== "number" && screen.step !== "pin")) return;
    if (screen.step === "number") { setTyped((t) => (t + d).slice(0, 12)); return; }
    setTyped((t) => (t + d).slice(0, 6));  // not cut at today's PIN length: PINs from before it changed still work
  };
  const next = () => {
    if (busy || !typed) return;
    if (screen.step === "number") go({ step: "pin", number: typed });
    else if (screen.step === "pin") who.mutate({ number: screen.number, pin: typed });
  };
  const back = () => { if (typed) setTyped((t) => t.slice(0, -1)); else go({ step: "number" }); };
  const card = (value: string) => {
    if (busy || !k?.allow_card) return;
    if (k.card_quick) tap.mutate(value); else who.mutate({ card: value });
  };

  // A card reader types the card's number, very fast, then Enter. A person at a keyboard is slower: their digits go to the keypad.
  const handlers = useRef({ press, next, back, card });
  useEffect(() => { handlers.current = { press, next, back, card }; });
  useEffect(() => {
    let buffer = "";
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = () => { const b = buffer; buffer = ""; if (b.length < 4) for (const c of b) if (/\d/.test(c)) handlers.current.press(c); };
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key.length === 1) {
        buffer += e.key;
        clearTimeout(timer);
        timer = setTimeout(flush, 80);
      } else if (e.key === "Enter") {
        e.preventDefault();  // never "press" a button left in focus
        clearTimeout(timer);
        if (buffer.length >= 4) { const b = buffer; buffer = ""; handlers.current.card(b); } else { flush(); handlers.current.next(); }
      } else if (e.key === "Backspace") handlers.current.back();
    };
    window.addEventListener("keydown", key);
    return () => { window.removeEventListener("keydown", key); clearTimeout(timer); };
  }, []);

  if (q.error && !k) {
    const gone = q.error instanceof ApiError && q.error.status !== 503;
    return <Centre><h1 className="text-xl font-semibold">{gone ? q.error.message : "MannaBooks can't be reached just now"}</h1>
      <button type="button" onClick={() => void q.refetch()} className="mt-5 rounded-lg bg-brand-700 px-5 py-3 text-white">Try again</button></Centre>;
  }
  if (!k) return <Centre><p className="text-stone-500">Opening…</p></Centre>;
  const time = (iso: string) => new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: k.timezone });
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 py-4 sm:px-8 sm:py-6">
      <header className="flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- the business's own logo, from the API */}
          {k.logo_url && <img src={k.logo_url} alt="" className="h-10 w-10 rounded object-contain" />}
          <div className="min-w-0"><p className="truncate font-semibold">{k.business}</p><p className="truncate text-sm text-stone-500">{k.label}</p></div>
        </div>
        <Now zone={k.timezone} server={k.now} />
      </header>
      {!on && <p role="alert" className="mt-4 flex items-center gap-2 rounded-lg bg-amber-100 px-4 py-3 text-amber-900"><WifiOff className="h-5 w-5 shrink-0" /> No connection. Ask your supervisor to clock you until it&apos;s back.</p>}
      <main className="flex flex-1 flex-col items-center justify-center py-6" aria-live="polite">
        {screen.step === "number" && !k.allow_pin && <div className="text-center"><CreditCard className="mx-auto h-16 w-16 text-brand-700" /><h1 className="mt-4 text-3xl font-semibold">Tap your card</h1></div>}
        {((screen.step === "number" && k.allow_pin) || screen.step === "pin") && (
          <div className="w-full max-w-sm">
            <h1 className="text-center text-2xl font-semibold">{screen.step === "pin" ? "Your PIN" : "Your staff number"}</h1>
            <p className="mt-1 text-center text-sm text-stone-500">{screen.step === "pin" ? `Staff number ${screen.number}` : k.allow_card ? "Just the digits, or tap your card" : "Just the digits: EMP-0012 is 12"}</p>
            <p aria-label={screen.step === "pin" ? `${typed.length} digits typed` : "Staff number typed"} className="my-5 flex h-14 items-center justify-center rounded-lg border border-stone-300 bg-white font-mono text-3xl tracking-widest">
              {screen.step === "pin" ? "•".repeat(typed.length) : typed}
            </p>
            <div className="grid grid-cols-3 gap-3">
              {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => <Pad key={d} onClick={() => press(d)}>{d}</Pad>)}
              <Pad label="Delete" onClick={back}><Delete className="mx-auto h-7 w-7" /></Pad>
              <Pad onClick={() => press("0")}>0</Pad>
              <Pad main disabled={busy || (screen.step === "pin" ? typed.length < 4 : !typed)} onClick={next}>{screen.step === "pin" ? "OK" : "Next"}</Pad>
            </div>
            {screen.step === "pin" && <button type="button" onClick={() => go({ step: "number" })} className="mt-4 block w-full px-4 py-3 text-stone-600">Start again</button>}
          </div>
        )}
        {screen.step === "who" && (
          <div className="w-full max-w-lg text-center">
            <h1 className="text-3xl font-semibold">Hello, {screen.person.name}</h1>
            <p className="mt-2 text-stone-600">{screen.person.first_in ? `In since ${time(screen.person.first_in)}${screen.person.minutes ? `, ${hours(screen.person.minutes)} worked` : ""}` : "Not clocked in today"}</p>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              {screen.person.actions.map((a) => (
                <button key={a} type="button" disabled={busy} onClick={() => clock.mutate({ ticket: screen.person.ticket, action: a })}
                  className={clsx("flex items-center justify-center gap-3 rounded-xl px-6 py-7 text-xl font-semibold disabled:opacity-50", screen.person.actions.length === 1 && "sm:col-span-2",
                    a === "in" ? "bg-brand-700 text-white active:bg-brand-800" : a === "out" ? "bg-stone-800 text-white active:bg-stone-900" : "border border-stone-300 bg-white active:bg-stone-100")}>
                  {a === "in" ? <LogIn /> : a === "out" ? <LogOut /> : <Coffee />}{LABEL[a]}
                </button>
              ))}
            </div>
            <button type="button" onClick={() => go({ step: "number" })} className="mt-6 px-4 py-3 text-stone-600">Not you? Start again</button>
          </div>
        )}
        {screen.step === "done" && (
          <button type="button" onClick={() => go({ step: "number" })} className="w-full max-w-lg rounded-2xl bg-emerald-700 px-6 py-12 text-center text-white">
            <span className="block text-3xl font-semibold">{{ in: "Welcome", out: "Goodbye", break_start: "Enjoy your break", break_end: "Welcome back" }[screen.done.action]}, {screen.done.name}</span>
            <span className="mt-3 block text-xl">{screen.done.repeat ? "Already " : ""}{{ in: "Clocked in", out: "Clocked out", break_start: "Break started", break_end: "Break ended" }[screen.done.action]?.replace(/^./, (c) => (screen.done.repeat ? c.toLowerCase() : c))} at {time(screen.done.at)}</span>
          </button>
        )}
        {screen.step === "problem" && (
          <button type="button" role="alert" onClick={() => go({ step: "number" })} className="w-full max-w-lg rounded-2xl bg-red-700 px-6 py-12 text-center text-white">
            <span className="block text-2xl font-semibold">{screen.text}</span><span className="mt-3 block">Touch to start again</span>
          </button>
        )}
      </main>
    </div>
  );
}

function Centre({ children }: { children: React.ReactNode }) {
  return <div className="flex min-h-dvh items-center justify-center p-6 text-center"><div>{children}</div></div>;
}

function Pad({ children, onClick, label, main, disabled }: { children: React.ReactNode; onClick: () => void; label?: string; main?: boolean; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick}
      className={clsx("h-16 rounded-xl text-2xl font-semibold disabled:opacity-40 sm:h-20", main ? "bg-brand-700 text-white active:bg-brand-800" : "border border-stone-200 bg-white active:bg-stone-100")}>{children}</button>
  );
}

/** MannaBooks' time, not the tablet's: what a clock-in is recorded at. */
function Now({ zone, server }: { zone: string; server: string }) {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    const skew = new Date(server).getTime() - Date.now();
    const show = () => setNow(new Date(Date.now() + skew));
    const first = setTimeout(show, 0);
    const t = setInterval(show, 1000);
    return () => { clearTimeout(first); clearInterval(t); };
  }, [server]);
  if (!now) return null;
  return (
    <div className="shrink-0 text-right">
      <p className="text-3xl font-semibold tabular-nums">{now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: zone })}</p>
      <p className="text-sm text-stone-500">{now.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: zone })}</p>
    </div>
  );
}
