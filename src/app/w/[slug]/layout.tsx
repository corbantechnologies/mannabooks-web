"use client";

import clsx from "clsx";
import {
  ChevronDown, ChevronsUpDown, ChevronUp, Menu, PanelLeftClose, PanelLeftOpen, Star, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { AssistantButton } from "@/components/assistant";
import { CameFrom } from "@/components/came-from";
import { PeriodFixDialog } from "@/components/period-fix-dialog";
import { PeriodSwitcher } from "@/components/period-switcher";
import { type JumpItem, QuickJump } from "@/components/quick-jump";
import { SubscriptionBanner } from "@/components/subscription-banner";
import { TopBar } from "@/components/top-bar";
import { ErrorState, PageNameContext, Spinner } from "@/components/ui";
import { NAV, type MenuNames, type NavItem } from "@/lib/nav";
import { SERVER_PREFS, movePin, readNavPrefs, seedNavPrefs, subscribeNavPrefs, togglePin } from "@/lib/nav-prefs";
import { PeriodProvider } from "@/lib/period";
import { WorkspaceProvider, grants, useWorkspaceContextQuery, useWorkspaceSlug } from "@/lib/workspace";

/** Pages about the whole business, hidden from someone limited to one department (the API refuses them too). */
// Someone who sees only their own records (Self-service, or a role like it): these pages, and nothing about the business.
// Pages with a permission are already hidden by their role; this hides the open ones (Coming up, Analytics, Reports, Registers...).
const OWN_PAGES = ["", "/my-team", "/approvals", "/tasks", "/my-stages", "/goals", "/work-reports", "/meetings", "/calendar", "/messages", "/attendance",
  "/expense-claims", "/registers", "/guide", "/help", "/leave", "/assets/report", "/payslips", "/advances", "/me", "/my-details", "/accounting/budgets"];
// a department head also has their department's pages
const HEAD_PAGES = ["/my-department", "/stand-ins"];
const WHOLE_BUSINESS = ["/company-group", "/accounting/chart", "/accounting/journals", "/accounting/trial-balance", "/accounting/opening-balances", "/accounting/years", "/accounting/months"];

/** The module a menu item belongs to; switched-off modules leave the menu (their data stays). Null: always shown. */
/** Pages that belong to an add-on (People and Documents are handled on their own: admins see them to switch them on). */
const ADDON_PAGES: Record<string, string> = {
  "/assistant": "assistant", "/portfolios": "portfolios", "/sales/loyalty": "loyalty", "/sales/gift-vouchers": "loyalty", "/sales/online-orders": "store",
  "/assets/maintenance": "assets", "/assets/locations": "assets", "/assets/counts": "assets", "/assets/handovers": "assets", "/assets/report": "assets", "/scoring": "scoring", "/scoring/my-work": "scoring", "/scoring/board": "scoring", "/scoring/library": "scoring", "/scoring/applications": "scoring", "/goals": "performance",
};

function moduleOf(href: string): string | null {
  if (ADDON_PAGES[href]) return null;  // an add-on's pages follow the add-on, not the module switches
  // Shared lists every module uses stay on.
  if (["/sales/customers", "/sales/products", "/purchasing/suppliers"].includes(href)) return null;
  if (href.startsWith("/sales/loyalty") || href.startsWith("/pos")) return "pos";
  if (href.startsWith("/sales/online-orders")) return "store";
  if (href.startsWith("/sales")) return "sales";
  if (href.startsWith("/purchasing")) return "purchasing";
  if (href.startsWith("/manufacturing")) return "manufacturing";
  if (href.startsWith("/inventory")) return "inventory";
  if (href.startsWith("/banking")) return "banking";
  if (href.startsWith("/projects")) return "projects";
  if (href.startsWith("/crm")) return "crm";
  if (["/accounting/budgets", "/accounting/cost-centres", "/accounting/revenue-streams", "/approvals"].some((p) => href.startsWith(p))) return "control";
  if (["/me", "/leave", "/advances", "/payroll", "/work-reports"].some((p) => href === p || href.startsWith(`${p}/`))) return "people";
  return null;
}

// Hiding the sidebar on wider screens is remembered in this browser.
const SIDEBAR_KEY = "mannabooks.sidebar-hidden";
const sidebarListeners = new Set<() => void>();
function readSidebarHidden() {
  try { return localStorage.getItem(SIDEBAR_KEY) === "1"; } catch { return false; }
}
function setSidebarHidden(hidden: boolean) {
  try { localStorage.setItem(SIDEBAR_KEY, hidden ? "1" : "0"); } catch { /* private window: just for now */ }
  sidebarListeners.forEach((l) => l());
}
function subscribeSidebar(listener: () => void) {
  sidebarListeners.add(listener);
  return () => { sidebarListeners.delete(listener); };
}

export default function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const slug = useWorkspaceSlug();
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  // sections opened by hand, for this page only: moving to another page folds them again
  const [peek, setPeek] = useState<{ path: string; names: string[] }>({ path: "", names: [] });
  const peeked = peek.path === pathname ? peek.names : [];
  const togglePeek = (name: string) => setPeek({ path: pathname, names: peeked.includes(name) ? peeked.filter((n) => n !== name) : [...peeked, name] });
  const sidebarHidden = useSyncExternalStore(subscribeSidebar, readSidebarHidden, () => false);
  const prefs = useSyncExternalStore(subscribeNavPrefs, () => readNavPrefs(slug), () => SERVER_PREFS);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);
  const ctx = useWorkspaceContextQuery(slug);
  const serverPins = ctx.data?.menu_pins;
  useEffect(() => { if (serverPins) seedNavPrefs(slug, serverPins); }, [slug, serverPins]);

  if (ctx.isLoading) {
    return (
      <>
        <TopBar />
        <div className="px-6">
          <Spinner label="Opening workspace" />
        </div>
      </>
    );
  }
  if (ctx.error || !ctx.data) {
    return (
      <>
        <TopBar />
        <div className="mx-auto max-w-xl px-4 py-10">
          <ErrorState error={ctx.error} />
          <Link href="/workspaces" className="mt-4 inline-block text-sm text-brand-700 underline">
            Back to your workspaces
          </Link>
        </div>
      </>
    );
  }

  const context = ctx.data;
  const base = `/w/${slug}`;
  const switchedOn = (context.workspace.modules ?? []) as string[];  // empty: every module is on
  const addonsOn = (context.addons_on ?? []) as string[];  // switched on, or included in the plan
  const allowed = (item: NavItem) =>
    (item.href !== "/etims" || context.etims_enabled) &&
    (item.href !== "/attendance" || addonsOn.includes("people") || grants(context.permissions, "workspace.manage")) &&  // the People add-on
    (item.href !== "/documents" || addonsOn.includes("documents") || grants(context.permissions, "workspace.manage")) &&  // the Documents add-on: admins see it to switch it on
    (!ADDON_PAGES[item.href] || addonsOn.includes(ADDON_PAGES[item.href])) &&  // other add-ons: shown once the business has them
    (item.href !== "/my-department" || (context.headed_departments ?? []).length > 0) && // only for department heads
    (item.href !== "/all-departments" || !context.limited_department) && // the whole business: not for someone limited to one department
    // a company group: its reports for those who see reports; to start one, admins with another business or the module on
    (item.href !== "/company-group" || (context.workspace.group_id ? grants(context.permissions, "reports.view")
      : grants(context.permissions, "workspace.manage") && ((context.my_businesses ?? 1) > 1 || addonsOn.includes("groups")))) &&
    (item.href !== "/my-stages" || (context.my_stages ?? 0) > 0) && // only while a contract stage waits on them
    (item.href !== "/my-team" || (context.team_size ?? 0) > 0) && // only for people others report to
    !(context.limited_department && WHOLE_BUSINESS.includes(item.href)) &&
    (!context.own_only || OWN_PAGES.includes(item.href) || ((context.headed_departments ?? []).length > 0 && HEAD_PAGES.includes(item.href))) && // Self-service: their own pages only // hidden until KRA approves MannaBooks and signing is switched on
    (!switchedOn.length || !moduleOf(item.href) || switchedOn.includes(moduleOf(item.href)!)) &&
    (!item.perm || item.perm.some((code) => grants(context.permissions, code)) ||
      (item.href === "/accounting/budgets" && (context.headed_departments ?? []).length > 0)); // heads draft their department's budget
  const pinnedSections = prefs.pinned.filter((p) => p.startsWith("#")).map((p) => p.slice(1));
  const rank = (name: string | null | undefined) => { const i = name ? pinnedSections.indexOf(name) : -1; return i < 0 ? Number.MAX_SAFE_INTEGER : i; };
  // the first block (Overview...) stays on top; starred sections come next, in the order they were starred
  const names = (context.workspace.menu_names ?? {}) as MenuNames;  // what this business calls its pages and sections
  const sections = NAV.map((s) => ({ ...s, items: s.items.filter(allowed).map((i) => ({ ...i, label: names[i.href || "/"] || i.label, standard: i.label })) })).filter((s) => s.items.length > 0)
    .map((s, i) => ({ s, i })).sort((a, b) => (a.s.section ? 1 : 0) - (b.s.section ? 1 : 0) || rank(a.s.section) - rank(b.s.section) || a.i - b.i).map(({ s }) => s);
  const matches = (href: string) => {
    const target = base + href;
    return href === "" || href === "/pos" || href === "/inventory" || href === "/banking" || href === "/crm" ? pathname === target || (href === "/inventory" && ["products", "batches", "bins", "settings"].some((p) => pathname.startsWith(`${target}/${p}`))) || (href === "/banking" && /^\/w\/[^/]+\/banking\/(accounts|reconciliations)/.test(pathname)) : pathname === target || pathname.startsWith(`${target}/`);
  };
  // Only one item lights up: the most specific match (Employee summary, not Employees as well; Approval rules, not Approvals too).
  const activeHref = sections.flatMap((s) => s.items.map((i) => i.href)).filter(matches).sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === activeHref;
  const everyItem = sections.flatMap((sec) => sec.items.map((item) => ({ ...item, section: sec.section })));
  const pinned = prefs.pinned.filter((h) => h.startsWith("/")).map((h) => everyItem.find((i) => i.href === h)).filter((i): i is (typeof everyItem)[number] => Boolean(i));
  const jumpItems: JumpItem[] = everyItem.map((i) => ({ href: base + i.href, label: i.label, aka: i.standard === i.label ? undefined : i.standard, section: i.section ? names[`#${i.section}`] || i.section : undefined, icon: i.icon, pinned: prefs.pinned.includes(i.href) }));

  // a page's own heading follows the menu: "Service orders" reads "Work for hire" when that is its name here
  const pageNames = Object.fromEntries(everyItem.filter((i) => i.standard !== i.label && pathname.startsWith(base + i.href)).map((i) => [i.standard, i.label]));

  // counts shown beside a page, and on its section heading while the section is folded
  const countOf = (href: string) => (href === "/sales/online-orders" ? context.online_orders_new : href === "/inbox" ? context.inbox_new
    : href === "/approvals" ? context.tasks_to_check : href === "/my-stages" ? context.my_stages : href === "/messages" ? context.messages_unread : 0) || 0;

  const navLink = ({ href, label, icon: Icon }: NavItem, key: string, order?: { first: boolean; last: boolean }) => {
    const active = isActive(href);
    const isPinned = prefs.pinned.includes(href);
    return (
      <div key={key} className="group relative">
        <Link
          href={base + href}
          onClick={() => setMenuOpen(false)}
          className={clsx(
            "flex items-center gap-2.5 rounded-md py-2 pl-3 pr-8 text-sm",
            active ? "bg-brand-50 font-medium text-brand-700" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
          )}
        >
          <Icon className="h-4 w-4 shrink-0" aria-hidden /> <span className="min-w-0 flex-1">{label}</span>
          {countOf(href) > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-xs font-medium text-white">{countOf(href)}</span>}
        </Link>
        {order && (
          <span className="absolute right-7 top-1/2 flex -translate-y-1/2 flex-col opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100">
            <button type="button" disabled={order.first} onClick={() => movePin(slug, href, -1)} aria-label={`Move ${label} up`} title="Move up"
              className="rounded text-stone-400 hover:bg-stone-200 hover:text-stone-700 disabled:invisible"><ChevronUp className="h-3 w-3" /></button>
            <button type="button" disabled={order.last} onClick={() => movePin(slug, href, 1)} aria-label={`Move ${label} down`} title="Move down"
              className="rounded text-stone-400 hover:bg-stone-200 hover:text-stone-700 disabled:invisible"><ChevronDown className="h-3 w-3" /></button>
          </span>
        )}
        <button type="button" onClick={() => togglePin(slug, href)} aria-label={isPinned ? `Unpin ${label}` : `Pin ${label}`} title={isPinned ? "Unpin" : "Pin to the top"}
          className={clsx("absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 hover:bg-stone-200",
            isPinned ? "text-amber-500" : "text-stone-300 opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus:opacity-100")}>
          <Star className="h-3.5 w-3.5" fill={isPinned ? "currentColor" : "none"} />
        </button>
      </div>
    );
  };

  const nav = (
    <nav className="space-y-3 overflow-y-auto p-3">
      {pinned.length > 0 && (
        <div className="space-y-0.5">
          <p className="px-3 pb-1 text-xs font-medium uppercase tracking-wide text-amber-600">Pinned</p>
          {pinned.map((item, i) => navLink(item, `pin-${item.href}`, { first: i === 0, last: i === pinned.length - 1 }))}
        </div>
      )}
      {sections.map((section) => {
        const name = section.section;
        const hasActive = section.items.some((i) => isActive(i.href));
        const folded = Boolean(name) && !peeked.includes(name!) && !hasActive;  // only the section you're in is open, plus any you open here
        const waiting = section.items.reduce((n, i) => n + countOf(i.href), 0);
        return (
          <div key={name ?? "main"} className="space-y-0.5">
            {name && (
              <div className="group/section relative">
                <button type="button" onClick={() => togglePeek(name)} aria-expanded={!folded}
                  className="flex w-full items-center justify-between rounded py-0.5 pl-3 pr-1 text-xs font-medium uppercase tracking-wide text-stone-400 hover:text-stone-600">
                  <span className="flex items-center gap-1.5">{names[`#${name}`] || name}{folded && waiting > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[10px] font-medium normal-case tracking-normal text-white">{waiting}</span>}</span>
                  <ChevronDown className={clsx("mr-6 h-3.5 w-3.5 transition-transform", folded && "-rotate-90")} />
                </button>
                <button type="button" onClick={() => togglePin(slug, `#${name}`)} title={pinnedSections.includes(name) ? "Unpin the section" : "Move the section to the top"}
                  aria-label={pinnedSections.includes(name) ? `Unpin the ${name} section` : `Move the ${name} section to the top`}
                  className={clsx("absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 hover:bg-stone-200",
                    pinnedSections.includes(name) ? "text-amber-500" : "text-stone-300 opacity-100 md:opacity-0 md:group-hover/section:opacity-100 md:focus:opacity-100")}>
                  <Star className="h-3 w-3" fill={pinnedSections.includes(name) ? "currentColor" : "none"} />
                </button>
              </div>
            )}
            {!folded && section.items.map((item) => navLink(item, item.href))}
          </div>
        );
      })}
    </nav>
  );

  return (
    <WorkspaceProvider slug={slug} context={context}>
      <PeriodProvider slug={slug} context={context}>
      <TopBar tools={addonsOn.includes("assistant") && grants(context.permissions, "assistant.use") && <AssistantButton slug={slug} />}>
        <button className="rounded p-1.5 text-stone-600 hover:bg-stone-100 md:hidden" onClick={() => setMenuOpen(!menuOpen)} aria-label={menuOpen ? "Close menu" : "Menu"} aria-expanded={menuOpen}>
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <button className="hidden rounded p-1.5 text-stone-600 hover:bg-stone-100 md:inline-flex" onClick={() => setSidebarHidden(!sidebarHidden)}
          aria-label={sidebarHidden ? "Show the menu" : "Hide the menu"} title={sidebarHidden ? "Show the menu" : "Hide the menu"} aria-expanded={!sidebarHidden}>
          {sidebarHidden ? <PanelLeftOpen className="h-5 w-5" /> : <PanelLeftClose className="h-5 w-5" />}
        </button>
        <Link
          href="/workspaces"
          className="hidden min-w-0 items-center gap-1.5 rounded-md border border-stone-200 px-2.5 py-1 text-sm text-stone-700 hover:bg-stone-50 sm:flex"
          title="Switch workspace"
        >
          <span className="min-w-0 max-w-48 truncate">{context.workspace.name}</span>
          <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-stone-400" />
        </Link>
        <PeriodSwitcher />
        <QuickJump items={jumpItems} />
      </TopBar>
      <div className="flex">
        {!sidebarHidden && <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-56 shrink-0 overflow-y-auto border-r border-stone-200 bg-white md:block print:hidden">{nav}</aside>}
        {menuOpen && (
          <div className="fixed inset-0 top-14 z-40 md:hidden">
            <button type="button" aria-label="Close menu" className="absolute inset-0 bg-stone-900/30" onClick={() => setMenuOpen(false)} />
            <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col overflow-y-auto border-r border-stone-200 bg-white shadow-xl">
              <Link href="/workspaces" onClick={() => setMenuOpen(false)}
                className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-md border border-stone-200 px-3 py-2 text-sm text-stone-700 hover:bg-stone-50">
                <span className="truncate font-medium">{context.workspace.name}</span>
                <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-stone-400" />
              </Link>
              {nav}
            </aside>
          </div>
        )}
        <main className="min-w-0 flex-1 px-3 py-5 sm:px-6 sm:py-6 lg:px-8 print:p-0"><SubscriptionBanner /><CameFrom /><PageNameContext.Provider value={pageNames}>{children}</PageNameContext.Provider></main>
        <PeriodFixDialog />
      </div>
      </PeriodProvider>
    </WorkspaceProvider>
  );
}
