"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, LogOut, ShieldCheck, UserRound, Download } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useCallback, useRef, useState } from "react";
import toast from "react-hot-toast";

import { AnchoredPanel } from "@/components/popover";
import { useInstall } from "@/components/pwa";
import { PresenceDot, presenceLabel, type Presence } from "@/components/presence";
import { api, unwrap } from "@/lib/api/client";

type ClockAction = "in" | "out" | "break_start" | "break_end";
const CLOCK_DONE: Record<ClockAction, string> = { in: "Clocked in", out: "Clocked out", break_start: "Enjoy your break", break_end: "Welcome back" };

export function UserMenu() {
  const { data } = useSession();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLButtonElement>(null);
  const closeMenu = useCallback(() => setOpen(false), []);
  const me = useQuery({ queryKey: ["me"], enabled: Boolean(data), staleTime: 300000, queryFn: async () => unwrap(await api.GET("/api/v1/auth/me/")) });
  // your name once it's known: no stand-in letter while the session loads
  const name = me.data?.full_name || data?.user?.name || me.data?.email || data?.user?.email || "";
  // inside a workspace: your status there (the same query as the workspace layout's)
  const slug = usePathname()?.match(/^\/w\/([^/]+)/)?.[1] ?? "";
  const qc = useQueryClient();
  const installer = useInstall();
  const ctx = useQuery({
    queryKey: ["workspace-context", slug], enabled: Boolean(slug && data),
    // clocked in: check in every 5 minutes while MannaBooks is open, even in a background tab or the installed app, so
    // "last seen" (used if a clock-out is forgotten) is when they really stopped; and refresh on focus or reconnecting
    refetchInterval: (q) => (["in", "on_break"].includes(String((q.state.data as { my_status?: { state?: string } } | undefined)?.my_status?.state)) ? 300000 : false),
    refetchIntervalInBackground: true, refetchOnWindowFocus: true, refetchOnReconnect: true,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/context/", { params: { path: { workspace: slug } } })),
  });
  // your own dot only means something with Attendance on and your time tracked (you are always "active" yourself)
  const raw = (slug ? ctx.data?.my_status : null) as (Presence & { can_clock?: boolean }) | null | undefined;
  const status = raw && raw.state != null ? raw : null;
  const clock = useMutation({
    mutationFn: async (action: ClockAction) => unwrap(await api.POST("/api/v1/w/{workspace}/attendance/clock/", { params: { path: { workspace: slug } }, body: { action } })),
    onSuccess: (_d, action) => {
      toast.success(CLOCK_DONE[action]);
      void qc.invalidateQueries({ queryKey: ["workspace-context", slug] });
      void qc.invalidateQueries({ queryKey: ["attendance-me", slug] });
      setOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });
  const actions: [ClockAction, string][] = !status?.can_clock ? []
    : status.state === "in" ? [["break_start", "Start a break"], ["out", "Clock out"]]
    : status.state === "on_break" ? [["break_end", "End the break"], ["out", "Clock out"]]
    : [["in", "Clock in"]];
  return (
    <div className="relative">
      <button
        ref={anchor}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-stone-700 hover:bg-stone-100"
        aria-expanded={open}
      >
        <span className="relative flex h-7 w-7 items-center justify-center rounded-full bg-brand-100 text-xs font-semibold text-brand-700">
          {name.trim().slice(0, 1).toUpperCase()}
          {status && <PresenceDot p={status} you className="absolute -bottom-0.5 -right-0.5" />}
        </span>
        <span className="hidden max-w-40 truncate lg:inline">{name}</span>
      </button>
      <AnchoredPanel anchor={anchor} open={open} onClose={closeMenu} width={224} className="py-1">
          {status && (
            <div className="mb-1 border-b border-stone-100 px-3 pb-2 pt-1">
              <p className="flex items-center gap-2 text-sm text-stone-700"><PresenceDot p={status} you />{presenceLabel(status, true)}</p>
              {actions.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {actions.map(([a, label]) => (
                    <button key={a} type="button" disabled={clock.isPending} onClick={() => clock.mutate(a)}
                      className={a === "out" ? "rounded border border-stone-300 px-2 py-1 text-xs text-stone-700 hover:bg-stone-50 disabled:opacity-50"
                        : "rounded bg-brand-700 px-2 py-1 text-xs font-medium text-white hover:bg-brand-800 disabled:opacity-50"}>{label}</button>
                  ))}
                </div>
              )}
            </div>
          )}
          <Link href="/workspaces" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-stone-50">
            <Building2 className="h-4 w-4" /> Your workspaces
          </Link>
          <Link href="/account" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-stone-50">
            <UserRound className="h-4 w-4" /> My account
          </Link>
          {slug && <EmailToggle slug={slug} />}
          {installer.can && (
            <button type="button" onClick={() => { setOpen(false); void installer.install(); }} className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-stone-50">
              <Download className="h-4 w-4" /> Install the app
            </button>
          )}
          {me.data?.is_staff && (
            <Link href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2 px-3 py-2 text-sm hover:bg-stone-50">
              <ShieldCheck className="h-4 w-4" /> MannaBooks admin
            </Link>
          )}
          <button
            onClick={async () => {
              await fetch("/api/session/logout", { method: "POST" });
              signOut({ callbackUrl: "/signin" });
            }}
            className="mt-1 flex w-full items-center gap-2 border-t border-stone-100 px-3 py-2 text-left text-sm hover:bg-stone-50"
          >
            <LogOut className="h-4 w-4" /> Sign out
          </button>
      </AnchoredPanel>
    </div>
  );
}

/** In a business: whether its reminders and alerts also come by email (the bell always shows them). */
function EmailToggle({ slug }: { slug: string }) {
  const q = useQuery({
    queryKey: ["my-preferences", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/members/me/preferences/", { params: { path: { workspace: slug } } })) as unknown as { email_alerts: boolean },
  });
  const save = useMutation({
    mutationFn: async (on: boolean) => unwrap(await api.PATCH("/api/v1/w/{workspace}/members/me/preferences/", { params: { path: { workspace: slug } }, body: { email_alerts: on } as never })),
    onSuccess: (_r, on) => { void q.refetch(); toast.success(on ? "Alerts will come by email too" : "No more alert emails from this business; the bell still shows them"); },
  });
  if (!q.data) return null;
  return (
    <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-stone-50">
      <input type="checkbox" checked={q.data.email_alerts} disabled={save.isPending} onChange={(e) => save.mutate(e.target.checked)} />
      Email me reminders and alerts
    </label>
  );
}
