"use client";

import clsx from "clsx";
import {
  ArrowDownToLine, ArrowDownUp, ArrowLeftRight, ArrowUpFromLine, BadgeCheck, Ban, Banknote, Bell, BookImage, BookOpen, BookOpenCheck, Boxes, Briefcase, Building, Building2, CalendarClock, CalendarDays, CalendarRange, ChartNoAxesCombined, ChartPie, CheckCheck, ChevronDown, ChevronsUpDown, ChevronUp, ClipboardCheck, ClipboardList, Clock, Coins, CreditCard, Factory, FileBarChart, FileInput, FileMinus, FilePlus, FileText, FolderKanban, Gift, Globe, HandCoins, Handshake, History, Inbox, Kanban, Landmark, Layers, LayoutDashboard, LifeBuoy, Link2, ListChecks, ListMusic, ListTodo, ListTree, MailWarning, MapPin, Menu, MonitorSmartphone, Columns3, Music, Network, NotebookPen, Package, PackageCheck, PanelLeftClose, PanelLeftOpen, Percent, Puzzle, Receipt, ReceiptText, Repeat, Scale, ScrollText, Settings, ShieldCheck, SlidersHorizontal, Smartphone, Sparkles, Star, Store, Tag, Tags, Target, Ticket, Timer, TrendingUp, TriangleAlert, Truck, Truck as TruckIcon, UserCog, UserPlus, UserRound, Users, UsersRound, Wallet, Wallet as WalletIcon, Warehouse as WarehouseIcon, Wrench, X,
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
import { ErrorState, Spinner } from "@/components/ui";
import { SERVER_PREFS, movePin, readNavPrefs, seedNavPrefs, subscribeNavPrefs, togglePin } from "@/lib/nav-prefs";
import { PeriodProvider } from "@/lib/period";
import { WorkspaceProvider, grants, useWorkspaceContextQuery, useWorkspaceSlug } from "@/lib/workspace";

type NavItem = { href: string; label: string; icon: typeof Users; perm: string[] | null };

const NAV: { section: string | null; items: NavItem[] }[] = [
  { section: null, items: [
    { href: "", label: "Overview", icon: LayoutDashboard, perm: null },
    { href: "/coming-up", label: "Coming up", icon: CalendarClock, perm: null },
    { href: "/analytics", label: "Analytics", icon: ChartNoAxesCombined, perm: null },
      { href: "/reports", label: "Reports", icon: FileBarChart, perm: null },
    { href: "/assistant", label: "Assistant", icon: Sparkles, perm: ["assistant.use"] },
    { href: "/my-department", label: "My department", icon: Network, perm: null },
    { href: "/all-departments", label: "All departments", icon: Network, perm: ["reports.view"] },
    { href: "/company-group", label: "Company group", icon: Building2, perm: null },
    { href: "/my-team", label: "My team", icon: UsersRound, perm: null },
    { href: "/stand-ins", label: "Stand-ins", icon: UsersRound, perm: null },
    { href: "/approvals", label: "Approvals", icon: CheckCheck, perm: null },
    { href: "/inbox", label: "Business inbox", icon: Inbox, perm: ["inbox.view", "inbox.send"] },
  ] },
  {
    section: "CRM",
    items: [
      { href: "/crm", label: "Pipeline", icon: Kanban, perm: ["crm.view"] },
      { href: "/crm/leads", label: "Leads", icon: UserPlus, perm: ["crm.view"] },
      { href: "/crm/deals", label: "Deals", icon: Handshake, perm: ["crm.view"] },
      { href: "/crm/tasks", label: "Follow-ups", icon: ListTodo, perm: ["crm.view"] },
    ],
  },
  {
    section: "Sales",
    items: [
      { href: "/sales/customers", label: "Customers", icon: Store, perm: ["customers.view"] },
      { href: "/portfolios", label: "Client portfolios", icon: Briefcase, perm: ["portfolios.view", "customers.view"] },
      { href: "/sales/products", label: "Products", icon: Package, perm: ["products.view"] },
      { href: "/sales/quotations", label: "Quotations", icon: ScrollText, perm: ["quotations.view"] },
      { href: "/sales/catalogues", label: "Catalogues", icon: BookImage, perm: ["quotations.view"] },
      { href: "/sales/invoices", label: "Invoices", icon: FileText, perm: ["invoices.view"] },
      { href: "/sales/invoice-groups", label: "Invoice groups", icon: FileText, perm: ["invoices.view"] },
      { href: "/sales/payments", label: "Customer payments", icon: Banknote, perm: ["payments.view"] },
      { href: "/sales/cash-sales", label: "Cash sales", icon: ReceiptText, perm: ["receipts.view"] },
      { href: "/sales/credit-notes", label: "Credit notes", icon: FileMinus, perm: ["creditnotes.view"] },
      { href: "/sales/debit-notes", label: "Debit notes", icon: FilePlus, perm: ["invoices.view"] },
      { href: "/sales/delivery-notes", label: "Delivery notes", icon: Truck, perm: ["deliverynotes.view"] },
      { href: "/sales/recurring-invoices", label: "Recurring invoices", icon: CalendarClock, perm: ["recurringinvoices.view"] },
      { href: "/sales/mpesa", label: "M-Pesa payments", icon: Smartphone, perm: ["payments.view"] },
      { href: "/sales/reminders", label: "Payment reminders", icon: MailWarning, perm: ["reminders.view"] },
      { href: "/sales/price-lists", label: "Price lists", icon: Tag, perm: ["products.view"] },
      { href: "/sales/loyalty", label: "Loyalty", icon: Gift, perm: ["loyalty.view"] },
      { href: "/sales/gift-vouchers", label: "Gift vouchers", icon: Ticket, perm: ["giftvouchers.view"] },
      { href: "/sales/payment-links", label: "Payment links", icon: Link2, perm: ["paymentlinks.view"] },
      { href: "/sales/online-orders", label: "Online orders", icon: Globe, perm: ["onlineorders.view"] },
    ],
  },
  {
    section: "Point of sale",
    items: [
      { href: "/pos", label: "Till", icon: MonitorSmartphone, perm: ["pos.sell"] },
      { href: "/pos/shifts", label: "Shifts", icon: Timer, perm: ["pos.view"] },
      { href: "/pos/registers", label: "Tills", icon: CreditCard, perm: ["pos.manage"] },
    ],
  },
  {
    section: "Purchasing",
    items: [
      { href: "/purchasing/suppliers", label: "Suppliers", icon: TruckIcon, perm: ["suppliers.view"] },
      { href: "/purchasing/approved-suppliers", label: "Approved suppliers", icon: TruckIcon, perm: ["suppliers.view"] },
      { href: "/purchasing/rfqs", label: "Requests for quotation", icon: ClipboardList, perm: ["suppliers.view"] },
      { href: "/purchasing/supplier-documents", label: "Supplier documents", icon: ClipboardList, perm: ["suppliers.view"] },
      { href: "/purchasing/supplier-scorecard", label: "Supplier scorecard", icon: TruckIcon, perm: ["suppliers.view"] },
      { href: "/purchasing/orders", label: "Purchase orders", icon: ClipboardList, perm: ["purchaseorders.view"] },
      { href: "/purchasing/service-orders", label: "Service orders", icon: Wrench, perm: ["purchaseorders.view"] },
      { href: "/purchasing/receipts", label: "Goods received", icon: PackageCheck, perm: ["goodsreceipts.view"] },
      { href: "/purchasing/bills", label: "Bills", icon: Receipt, perm: ["bills.view"] },
      { href: "/purchasing/vouchers", label: "Payment vouchers", icon: FileInput, perm: ["paymentvouchers.view"] },
      { href: "/purchasing/payments", label: "Supplier payments", icon: Wallet, perm: ["supplierpayments.view"] },
    ],
  },
  {
    section: "Inventory",
    items: [
      { href: "/inventory", label: "Stock", icon: Boxes, perm: ["inventory.view"] },
      { href: "/inventory/transfers", label: "Transfers", icon: ArrowLeftRight, perm: ["inventory.view"] },
      { href: "/inventory/adjustments", label: "Adjustments", icon: SlidersHorizontal, perm: ["inventory.view"] },
      { href: "/inventory/stock-takes", label: "Stock takes", icon: ClipboardCheck, perm: ["inventory.view"] },
      { href: "/inventory/warehouses", label: "Warehouses", icon: WarehouseIcon, perm: ["inventory.view"] },
      { href: "/manufacturing/recipes", label: "Recipes", icon: Layers, perm: ["manufacturing.view"] },
      { href: "/manufacturing/production", label: "Production", icon: Factory, perm: ["manufacturing.view"] },
      { href: "/manufacturing/needs", label: "What to buy", icon: ClipboardList, perm: ["manufacturing.view"] },
    ],
  },
  {
    section: "Cash and banking",
    items: [
      { href: "/banking", label: "Accounts", icon: Landmark, perm: ["banking.view"] },
      { href: "/banking/money", label: "Money in and out", icon: ArrowLeftRight, perm: ["banking.view"] },
      { href: "/banking/sales-and-purchases", label: "Sales and purchases", icon: ArrowDownUp, perm: ["invoices.view", "receipts.view", "bills.view", "banking.view"] },
      { href: "/banking/projection", label: "Cash forecast", icon: TrendingUp, perm: ["reports.view"] },
      { href: "/banking/expenses", label: "Expenses", icon: ArrowUpFromLine, perm: ["banking.view"] },
      { href: "/banking/income", label: "Other income", icon: ArrowDownToLine, perm: ["banking.view"] },
      { href: "/banking/transfers", label: "Transfers", icon: Repeat, perm: ["banking.view"] },
      { href: "/banking/owners", label: "Owners and directors", icon: Briefcase, perm: ["owners.view"] },
    ],
  },
  {
    section: "Accounting",
    items: [
      { href: "/accounting/chart", label: "Chart of accounts", icon: ListTree, perm: ["ledgeraccounts.view"] },
      { href: "/accounting/journals", label: "Journal entries", icon: NotebookPen, perm: ["journals.view"] },
      { href: "/accounting/unusual-entries", label: "Unusual entries", icon: TriangleAlert, perm: ["bills.view", "banking.view"] },
      { href: "/accounting/voided", label: "Voided documents", icon: Ban, perm: ["invoices.view", "bills.view", "banking.view"] },
      { href: "/accounting/reports", label: "Reports", icon: ChartPie, perm: ["reports.view"] },
      { href: "/accounting/trial-balance", label: "Trial balance", icon: Scale, perm: ["reports.view"] },
      { href: "/accounting/budgets", label: "Budgets", icon: Target, perm: ["budgets.view"] },
      { href: "/accounting/cost-centres", label: "Cost centres", icon: Tags, perm: ["budgets.view"] },
      { href: "/accounting/revenue-streams", label: "Revenue streams", icon: Tags, perm: ["budgets.view"] },
      { href: "/accounting/fixed-assets", label: "Asset register", icon: Building2, perm: ["fixedassets.view"] },
      { href: "/assets/maintenance", label: "Maintenance and repairs", icon: Wrench, perm: ["assets.view"] },
      { href: "/assets/locations", label: "Asset locations", icon: MapPin, perm: ["assets.view"] },
      { href: "/assets/counts", label: "Asset counts", icon: ClipboardCheck, perm: ["assets.view"] },
      { href: "/assets/handovers", label: "Who has what", icon: Users, perm: ["assets.view"] },
      { href: "/accounting/opening-balances", label: "Opening balances", icon: BookOpenCheck, perm: ["openingbalances.view"] },
      { href: "/accounting/months", label: "Months", icon: CalendarRange, perm: ["fiscalyears.view", "periods.view"] },
      { href: "/accounting/years", label: "Financial years", icon: CalendarRange, perm: ["fiscalyears.view", "periods.view"] },
      { href: "/accounting/currencies", label: "Currencies", icon: Coins, perm: ["currencies.view"] },
      { href: "/accounting/tax-rates", label: "Tax rates", icon: Percent, perm: ["taxrates.view"] },
      { href: "/accounting/tax", label: "Tax", icon: Percent, perm: ["tax.view", "tax.manage"] },
      { href: "/accounting/tax-certification", label: "Tax certification", icon: BadgeCheck, perm: ["reports.view"] },
    ],
  },
  {
    section: "Projects",
    items: [
      { href: "/projects", label: "Projects", icon: FolderKanban, perm: ["projects.view"] },
      { href: "/scoring", label: "Scoring", icon: Music, perm: ["scoring.view", "scoring.work", "scoring.manage"] },
      { href: "/scoring/board", label: "Scoring board", icon: Columns3, perm: ["scoring.view", "scoring.work", "scoring.manage"] },
      { href: "/scoring/library", label: "Instrument library", icon: ListMusic, perm: ["scoring.view", "scoring.work", "scoring.manage"] },
      { href: "/scoring/applications", label: "Music applications", icon: Inbox, perm: ["scoring.manage"] },
      { href: "/scoring/my-work", label: "My scoring work", icon: ListTodo, perm: ["scoring.work", "scoring.manage"] },
    ],
  },
  {
    section: "Work",
    items: [
      { href: "/tasks", label: "Tasks", icon: ListChecks, perm: null },
      { href: "/my-stages", label: "My stages", icon: FolderKanban, perm: null },
      { href: "/goals", label: "Goals", icon: Target, perm: null },
      { href: "/work-reports", label: "Work reports", icon: FileBarChart, perm: null },
      { href: "/meetings", label: "Meetings", icon: CalendarClock, perm: null },
      { href: "/documents", label: "Documents", icon: FileText, perm: null },
      { href: "/calendar", label: "Calendar", icon: CalendarDays, perm: null },
      { href: "/messages", label: "Messages", icon: Bell, perm: null },
      { href: "/assets/report", label: "Report a fault", icon: Wrench, perm: null },
    ],
  },
  {
    section: "People",
    items: [
      { href: "/me", label: "My leave and pay", icon: UserRound, perm: ["leave.request"] },
      { href: "/leave", label: "Leave", icon: CalendarDays, perm: ["leave.view", "leave.approve"] },
      { href: "/attendance", label: "Attendance", icon: Clock, perm: null },
      { href: "/advances", label: "Salary advances", icon: HandCoins, perm: ["advances.request"] },
      { href: "/expense-claims", label: "Expense claims", icon: Receipt, perm: null },
      { href: "/payroll", label: "Payroll", icon: WalletIcon, perm: ["payroll.view"] },
    ],
  },
  {
    section: "Organisation",
    items: [
      { href: "/employees", label: "Employees", icon: Users, perm: ["employees.view", "employees.view_own"] },
      { href: "/employees/summary", label: "Employee summary", icon: FileBarChart, perm: null },
      { href: "/departments", label: "Departments", icon: Network, perm: ["departments.view"] },
      { href: "/branches", label: "Branches", icon: Building, perm: ["branches.view"] },
      { href: "/registers", label: "Registers", icon: ClipboardList, perm: null },
      { href: "/modules", label: "Modules", icon: Puzzle, perm: null },
      { href: "/team", label: "Team and access", icon: UserCog, perm: ["members.view"] },
      { href: "/roles", label: "Roles", icon: ShieldCheck, perm: ["roles.view"] },
      { href: "/approvals/rules", label: "Approval rules", icon: ListChecks, perm: ["approvals.view"] },
      { href: "/etims", label: "KRA eTIMS", icon: BadgeCheck, perm: ["etims.view"] },
      { href: "/mpesa", label: "M-Pesa (Daraja)", icon: Smartphone, perm: ["mpesa.view"] },
      { href: "/card-payments", label: "Card payments", icon: CreditCard, perm: ["cardpayments.view"] },
      { href: "/audit-log", label: "Audit log", icon: History, perm: ["auditlogs.view"] },
      { href: "/settings", label: "Settings", icon: Settings, perm: ["workspace.manage"] },
      { href: "/billing", label: "Plan and billing", icon: CreditCard, perm: ["workspace.manage"] },
      { href: "/data", label: "Import and export", icon: ArrowLeftRight, perm: ["customers.manage", "products.manage", "openingbalances.manage", "ledgeraccounts.view"] },
    ],
  },
  { section: "Help", items: [
    { href: "/guide", label: "User guides", icon: BookOpen, perm: null },
    { href: "/help", label: "Help and requests", icon: LifeBuoy, perm: null },
  ] },
];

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
  const sections = NAV.map((s) => ({ ...s, items: s.items.filter(allowed) })).filter((s) => s.items.length > 0)
    .map((s, i) => ({ s, i })).sort((a, b) => (a.s.section ? 1 : 0) - (b.s.section ? 1 : 0) || rank(a.s.section) - rank(b.s.section) || a.i - b.i).map(({ s }) => s);
  const matches = (href: string) => {
    const target = base + href;
    return href === "" || href === "/pos" || href === "/inventory" || href === "/banking" || href === "/crm" ? pathname === target || (href === "/inventory" && pathname.startsWith(`${target}/products`)) || (href === "/banking" && /^\/w\/[^/]+\/banking\/(accounts|reconciliations)/.test(pathname)) : pathname === target || pathname.startsWith(`${target}/`);
  };
  // Only one item lights up: the most specific match (Employee summary, not Employees as well; Approval rules, not Approvals too).
  const activeHref = sections.flatMap((s) => s.items.map((i) => i.href)).filter(matches).sort((a, b) => b.length - a.length)[0];
  const isActive = (href: string) => href === activeHref;
  const everyItem = sections.flatMap((sec) => sec.items.map((item) => ({ ...item, section: sec.section })));
  const pinned = prefs.pinned.filter((h) => h.startsWith("/")).map((h) => everyItem.find((i) => i.href === h)).filter((i): i is (typeof everyItem)[number] => Boolean(i));
  const jumpItems: JumpItem[] = everyItem.map((i) => ({ href: base + i.href, label: i.label, section: i.section ?? undefined, icon: i.icon, pinned: prefs.pinned.includes(i.href) }));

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
                  <span className="flex items-center gap-1.5">{name}{folded && waiting > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[10px] font-medium normal-case tracking-normal text-white">{waiting}</span>}</span>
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
        <main className="min-w-0 flex-1 px-3 py-5 sm:px-6 sm:py-6 lg:px-8 print:p-0"><SubscriptionBanner /><CameFrom />{children}</main>
        <PeriodFixDialog />
      </div>
      </PeriodProvider>
    </WorkspaceProvider>
  );
}
