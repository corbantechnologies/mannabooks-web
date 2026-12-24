"use client";

/**
 * Clocking in and out from this device, with or without a connection.
 *
 * With a connection it goes straight to MannaBooks, with the phone's location if the business checks places. Without one, it is
 * kept on the device and sent once the connection is back. Every clock-in has its own reference, so one that did arrive
 * but whose answer was lost is never recorded twice. public/offline.html reads and writes the same two storage keys.
 */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import toast from "react-hot-toast";

import { api, ApiError, unwrap } from "@/lib/api/client";
import type { AttendanceMe } from "@/lib/attendance";

export type ClockAction = "in" | "out" | "break_start" | "break_end";
type Spot = { latitude: number; longitude: number; accuracy: number };
export type Waiting = { ref: string; action: ClockAction; at: string; spot?: Spot | null; problem?: string };
/** What this device remembers about you in one business, for when there's no connection. */
type Profile = { slug: string; business: string; employee: string; offline: string; wants_location: boolean; breaks: boolean; state: string; seen: string };

const PROFILES = "mb-clock-offline";
const queueKey = (slug: string, employee: string) => `mb-clock-queue-${slug}-${employee}`;
const CHANGED = "mannabooks:clock-queue";

function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "") as T; } catch { return fallback; }
}
function write(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
const profileOf = (slug: string) => read<Record<string, Profile>>(PROFILES, {})[slug];

/** Remember what the offline page needs, each time your attendance loads. */
export function rememberMe(slug: string, business: string, me: AttendanceMe) {
  const all = read<Record<string, Profile>>(PROFILES, {});
  if (me.enabled && me.tracked && me.employee_id) {
    all[slug] = { slug, business, employee: me.employee_id, offline: me.offline, wants_location: me.wants_location, breaks: Boolean(me.break_buttons), state: me.state, seen: new Date().toISOString() };
  } else delete all[slug];
  write(PROFILES, all);
}
/** Signing out: the next person on this device can't clock in as you. Anything still waiting is sent when you sign in again. */
export function forgetMe() {
  try { localStorage.removeItem(PROFILES); } catch { /* private window */ }
}

function save(slug: string, employee: string, rows: Waiting[]) {
  const ok = write(queueKey(slug, employee), rows);
  window.dispatchEvent(new Event(CHANGED));
  return ok;
}
const newRef = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);

/** Where the phone is, once, now. Blank if it can't say or isn't allowed to: MannaBooks then decides by the business's rule. */
export function locate(): Promise<Spot | null> {
  return new Promise((done) => {
    if (typeof navigator === "undefined" || !navigator.geolocation) return done(null);
    navigator.geolocation.getCurrentPosition(
      (p) => done({ latitude: p.coords.latitude, longitude: p.coords.longitude, accuracy: Math.round(p.coords.accuracy) }),
      () => done(null), { enableHighAccuracy: true, timeout: 12000, maximumAge: 30000 });
  });
}

const unreachable = (e: unknown) => !(e instanceof ApiError) || (e.status === 503 && e.code === "unavailable");

async function clockNow(slug: string, action: ClockAction): Promise<"done" | "kept"> {
  const ref = newRef();
  const at = new Date().toISOString();  // the moment it was tapped, not when the location or connection came
  let profile = profileOf(slug);
  let spot: Spot | null = null;
  try {
    if (navigator.onLine === false) throw new TypeError("offline");
    const me = unwrap(await api.GET("/api/v1/w/{workspace}/attendance/me/", { params: { path: { workspace: slug } } }));
    rememberMe(slug, profile?.business ?? "", me);
    profile = profileOf(slug);
    if (me.wants_location) spot = await locate();
    unwrap(await api.POST("/api/v1/w/{workspace}/attendance/clock/", { params: { path: { workspace: slug } }, body: { action, ref, ...(spot ? { spot } : {}) } }));
    return "done";
  } catch (e) {
    if (!unreachable(e)) throw e;
    if (!profile || profile.offline === "off") throw new Error("No connection. Try again once you're back online, or ask your supervisor to clock you.");
    if (!spot && profile.wants_location) spot = await locate();
    const rows = read<Waiting[]>(queueKey(slug, profile.employee), []);
    if (!save(slug, profile.employee, [...rows, { ref, action, at, spot }])) throw new Error("No connection, and this browser can't keep it for later. Ask your supervisor to clock you.");
    return "kept";
  }
}

const DONE: Record<ClockAction, string> = { in: "Clocked in", out: "Clocked out. See you tomorrow", break_start: "Enjoy your break", break_end: "Welcome back" };

/** The clock buttons' action, the same everywhere they show. */
export function useClock(slug: string, onDone?: () => void) {
  const qc = useQueryClient();
  return useMutation({
    networkMode: "always",  // with no connection it must still run: it keeps the clock-in on the device
    retry: false,
    mutationFn: (action: ClockAction) => clockNow(slug, action),
    onSuccess: (how, action) => {
      if (how === "kept") toast.success("No connection: kept on this device, and sent once you're back online", { duration: 7000 });
      else toast.success(DONE[action]);
      for (const k of ["workspace-context", "attendance-me", "attendance-people"]) void qc.invalidateQueries({ queryKey: [k, slug] });
      onDone?.();
    },
  });
}

/** The state after what's still waiting on the device: so the buttons are right with no connection. */
export function stateAfter(state: string, waiting: Waiting[]): string {
  const last = waiting.filter((w) => !w.problem).at(-1);
  return last ? { in: "in", out: "done", break_start: "on_break", break_end: "in" }[last.action] : state;
}

const listen = (l: () => void) => {
  window.addEventListener(CHANGED, l);
  window.addEventListener("storage", l);
  return () => { window.removeEventListener(CHANGED, l); window.removeEventListener("storage", l); };
};

/** Clock-ins on this device not yet recorded: still to be sent, or refused with the reason. */
export function useWaiting(slug: string, employee?: string | null): { rows: Waiting[]; dismiss: (ref: string) => void } {
  const raw = useSyncExternalStore(listen, () => { try { return employee ? localStorage.getItem(queueKey(slug, employee)) ?? "" : ""; } catch { return ""; } }, () => "");
  let rows: Waiting[] = [];
  try { rows = raw ? JSON.parse(raw) as Waiting[] : []; } catch { /* unreadable: nothing to show */ }
  return { rows, dismiss: useCallback((ref: string) => { if (employee) save(slug, employee, read<Waiting[]>(queueKey(slug, employee), []).filter((w) => w.ref !== ref)); }, [slug, employee]) };
}

const sending = new Set<string>();

async function sendWaiting(slug: string, employee: string): Promise<{ recorded: number; waiting: number; refused: string[] } | null> {
  const key = queueKey(slug, employee);
  const todo = read<Waiting[]>(key, []).filter((w) => !w.problem).slice(0, 50);
  if (!todo.length || navigator.onLine === false || sending.has(key)) return null;
  sending.add(key);
  try {
    const out = unwrap(await api.POST("/api/v1/w/{workspace}/attendance/offline/", {
      params: { path: { workspace: slug } }, body: { employee_id: employee, device_now: new Date().toISOString(), items: todo.map(({ ref, action, at, spot }) => ({ ref, action, at, spot: spot ?? null })) },
    }));
    const by = new Map(out.map((r) => [r.ref, r]));
    save(slug, employee, read<Waiting[]>(key, []).flatMap((w) => {
      const r = by.get(w.ref);
      return !r ? [w] : r.status === "refused" ? [{ ...w, problem: r.message }] : [];
    }));
    return { recorded: out.filter((r) => r.status === "recorded").length, waiting: out.filter((r) => r.status === "waiting").length, refused: out.filter((r) => r.status === "refused").map((r) => r.message) };
  } catch {
    return null;  // still no connection, or signed out: they stay on the device
  } finally {
    sending.delete(key);
  }
}

/** Sends what's waiting as soon as there's a connection: when the app opens, when it comes back online, and every minute. */
export function useSendWaiting(slug: string, signedIn: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!slug || !signedIn) return;
    const run = async () => {
      const p = profileOf(slug);
      const r = p ? await sendWaiting(slug, p.employee) : null;
      if (!r) return;
      if (r.recorded) toast.success(r.recorded === 1 ? "Your offline clock-in is recorded" : `${r.recorded} offline clock-ins recorded`);
      if (r.waiting) toast.success(r.waiting === 1 ? "Your offline clock-in was sent to your supervisor to approve" : `${r.waiting} offline clock-ins sent to your supervisor to approve`);
      if (r.refused.length) toast.error(`Not recorded: ${r.refused[0]}`, { duration: 10000 });
      for (const k of ["workspace-context", "attendance-me", "attendance-corrections", "attendance-days"]) void qc.invalidateQueries({ queryKey: [k, slug] });
    };
    void run();
    const again = () => void run();
    window.addEventListener("online", again);
    window.addEventListener(CHANGED, again);
    const timer = setInterval(again, 60000);
    return () => { window.removeEventListener("online", again); window.removeEventListener(CHANGED, again); clearInterval(timer); };
  }, [slug, signedIn, qc]);
}
