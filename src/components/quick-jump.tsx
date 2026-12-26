"use client";

import { BookOpen, Search, Sparkles, Zap } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { GUIDES } from "@/content/guides";

export type JumpItem = { href: string; label: string; aka?: string; section?: string; icon: React.ComponentType<{ className?: string }>; pinned?: boolean };

/** Everyday words people type for a page, by its address after /w/<business>. Lets "fx", "leave cover" or "tender" find it. */
const WORDS: Record<string, string> = {
  "/stand-ins": "stand in standin acting cover delegate leave away in charge while away",
  "/purchasing/approved-suppliers": "approved suppliers vendor approval sourcing production supplier per product preferred",
  "/settings/company-card": "company profile card details registration number kra pin bank details letterhead share send supplier onboarding",
  "/accounting/tax": "tax income tax corporation tax turnover tax kra return it2c instalment tax payable compliance certificate filed return payment receipt balance owed kra",
  "/accounting/tax-certification": "tax certified etims etr receipt cu invoice number follow up supplier vat claim kra compliance",
  "/reports": "reports report sales by customer product salesperson branch purchases supplier stock movements low stock payroll cost leave headcount tasks goals project profit schedule excel pdf compare drill down",
  "/reports/custom": "custom report builder columns group filter my own report",
  "/modules": "modules add-ons addons add on extras switch on off attendance documents upgrade price goal",
  "/company-group": "company group companies holding consolidated intercompany main company subsidiaries several businesses",
  "/documents": "documents templates minutes ledger cue sheet contract letter offer letter sign signature signatory word pdf",
  "/employees/summary": "employee summary analytics staff performance attendance clock ins late absent leave tasks work reports goals compare team",
  "/sales/invoice-groups": "invoice groups group invoices together job lpo project month stay one payment one email combine batch",
  "/purchasing/supplier-documents": "supplier documents papers tax compliance certificate permit kebs expiry expired renew contract",
  "/purchasing/supplier-scorecard": "supplier scorecard rating performance on time delivery in full score vendor evaluation",
  "/purchasing/rfqs": "rfq request for quotation bids bidding tender procurement sourcing",
  "/accounting/months": "month monthly close period end month end reports closing",
  "/accounting/currencies": "currency currencies fx exchange rate usd dollar forex revalue revaluation multicurrency",
  "/accounting/revenue-streams": "revenue streams income source platform saas app ip licence royalty product line",
  "/accounting/cost-centres": "cost centre center branch vehicle project profit",
  "/manufacturing/recipes": "recipes bill of materials bom ingredients costing food cost margin price waste yield labour overheads",
  "/manufacturing/production": "production manufacturing make batch order yield wastage spoilt output",
  "/manufacturing/needs": "what to buy shortage ingredients needed requirements material planning mrp purchase",
  "/accounting/fixed-assets": "assets register equipment vehicles laptops labels qr code tag depreciation",
  "/assets/maintenance": "maintenance repair service breakdown km mileage hours meter technician",
  "/assets/counts": "asset count physical verification audit scan missing qr barcode",
  "/assets/handovers": "who has what handover custody issue return laptop phone clearance exit collect",
  "/assets/report": "report a fault broken repair not working damaged",
  "/registers": "registers assets equipment laptops licences permits subscriptions software insurance vehicles domains contracts repair disposal",
  "/departments": "departments groups department group executive director heads in charge",
  "/portfolios": "client portfolio services statement hosting retainer usage",
  "/goals": "goals targets kpi objectives",
  "/attendance": "attendance clock in out time sheet shifts kiosk pin card tablet location",
  "/approvals": "approvals approve pending waiting nudge remind",
  "/banking": "bank accounts cash mpesa m-pesa balances",
  "/banking/transfers": "transfer move money between accounts",
  "/coming-up": "coming up due upcoming bills to pay to collect calendar",
  "/payroll": "payroll payslips salaries paye nssf shif",
  "/sales/invoices": "invoices bill customer sales",
  "/purchasing/bills": "bills supplier invoices payable",
};

/** Things to do (not just pages), by address after /w/<business>. */
const ACTIONS: { href: string; label: string; words: string }[] = [
  { href: "/sales/invoices/new", label: "New invoice", words: "create invoice bill a customer" },
  { href: "/sales/quotations/new", label: "New quotation", words: "create quote estimate" },
  { href: "/sales/payments/new", label: "Record a customer payment", words: "receive payment paid customer" },
  { href: "/purchasing/bills/new", label: "Enter a bill", words: "supplier bill purchase" },
  { href: "/banking/expenses/new", label: "Record an expense (money out)", words: "spend expense money out" },
  { href: "/banking/income/new", label: "Receive money (other income)", words: "money in income receive" },
  { href: "/banking/transfers?form=new", label: "Move money between accounts", words: "transfer" },
  { href: "/stand-ins", label: "Ask for a stand-in", words: "stand in acting leave cover away" },
  { href: "/purchasing/rfqs", label: "Ask suppliers for bids", words: "rfq bids tender quotation" },
  { href: "/accounting/currencies?revalue=1", label: "Revalue foreign-currency invoices and bills", words: "revalue fx exchange month end" },
  { href: "/employees/new", label: "Add an employee", words: "new staff hire" },
  { href: "/tasks/new", label: "Give a task", words: "new task assign" },
];

/** Added recently: shown first, marked New, until people know where they are. */
const NEW: { href: string; label: string }[] = [
  { href: "/stand-ins", label: "Stand-ins" },
  { href: "/departments", label: "Department groups (on Departments)" },
  { href: "/purchasing/approved-suppliers", label: "Approved suppliers" },
  { href: "/purchasing/rfqs", label: "Requests for quotation" },
  { href: "/purchasing/supplier-applications", label: "Supplier applications" },
  { href: "/purchasing/supplier-documents", label: "Supplier documents" },
  { href: "/meetings", label: "Meetings" },
  { href: "/sales/invoice-groups", label: "Invoice groups" },
  { href: "/employees/summary", label: "Employee summary" },
  { href: "/documents", label: "Documents" },
  { href: "/modules", label: "Modules: everything you can switch on" },
  { href: "/company-group", label: "Company group" },
  { href: "/reports", label: "Reports" },
  { href: "/reports/custom", label: "Custom report" },
  { href: "/accounting/tax", label: "Tax: income tax and tax files" },
  { href: "/accounting/tax-certification", label: "Tax certification" },
  { href: "/settings/company-card", label: "Company profile card" },
  { href: "/documents/templates", label: "Document templates" },
  { href: "/documents/library", label: "Document library" },
  { href: "/purchasing/supplier-scorecard", label: "Supplier scorecard" },
  { href: "/accounting/months", label: "Months: reports and actions per month" },
  { href: "/accounting/revenue-streams", label: "Revenue streams" },
  { href: "/accounting/currencies", label: "Currencies, exchange gains and revaluation" },
  { href: "/registers", label: "Registers and equipment" },
];

type Row = { href: string; label: string; aka?: string; section?: string; icon: React.ComponentType<{ className?: string }>; pinned?: boolean; words?: string; tag?: string };

/** Ctrl+K (Cmd+K on a Mac), or the search button: type what you're after (a page, something to do, or a how-to) and press Enter. */
export function QuickJump({ items }: { items: JumpItem[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} title="Find a page, an action or a guide (Ctrl+K)" aria-label="Find a page"
        className="flex items-center gap-2 rounded-md border border-stone-200 px-2 py-1 text-sm text-stone-500 hover:bg-stone-50">
        <Search className="h-4 w-4" /><span className="hidden lg:inline">Find a page</span>
        <kbd className="hidden rounded border border-stone-200 bg-stone-50 px-1 text-[10px] font-medium text-stone-500 lg:inline">Ctrl K</kbd>
      </button>
      {open && <Palette items={items} onClose={() => setOpen(false)} go={(href) => { setOpen(false); router.push(href); }} />}
    </>
  );
}

function score(row: Row, words: string[]) {
  const label = row.label.toLowerCase();
  const all = `${label} ${(row.section ?? "").toLowerCase()} ${(row.words ?? "").toLowerCase()} ${(row.aka ?? "").toLowerCase()}`;
  if (!words.every((w) => all.includes(w))) return -1;
  let s = 0;
  if (label.startsWith(words[0])) s += 10;
  if (label.split(/\s+/).some((w) => w.startsWith(words[0]))) s += 5;
  if (words.every((w) => label.includes(w))) s += 4;
  if (row.pinned) s += 3;
  if (row.tag === "Guide") s -= 4;  // pages and actions before how-tos
  return s - label.length / 100;
}

function Palette({ items, onClose, go }: { items: JumpItem[]; onClose: () => void; go: (href: string) => void }) {
  const [q, setQ] = useState("");
  const [at, setAt] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { input.current?.focus(); }, []);
  // the workspace's base address, from any page item (/w/<business>)
  const base = items[0]?.href.split("/").slice(0, 3).join("/") ?? "";
  const known = useMemo(() => new Set(items.map((i) => i.href)), [items]);
  const rows: Row[] = useMemo(() => [
    ...items.map((i) => ({ ...i, words: WORDS[i.href.slice(base.length)] })),
    ...ACTIONS.map((a) => ({ href: base + a.href, label: a.label, words: a.words, icon: Zap, tag: "Action" })),
    ...GUIDES.filter((g) => g.audience !== "internal").map((g) => ({ href: `${base}/guide/${g.slug}`, label: g.title, words: `${g.summary} guide how help`, icon: BookOpen, tag: "Guide" })),
  ], [items, base]);
  const fresh: Row[] = useMemo(() => NEW.filter((n) => known.has(base + n.href.split("?")[0]) || n.href === "/purchasing/supplier-applications")
    .map((n) => ({ href: base + n.href, label: n.label, icon: Sparkles, tag: "New" })), [known, base]);
  const results: Row[] = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) return [...fresh, ...items.filter((i) => i.pinned)].slice(0, 16);
    const seen = new Set<string>();
    return rows.map((r) => ({ r, s: score(r, words) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s)
      .filter((x) => !seen.has(x.r.href + x.r.label) && seen.add(x.r.href + x.r.label)).slice(0, 14).map((x) => x.r);
  }, [rows, fresh, items, q]);
  const pick = Math.min(at, Math.max(results.length - 1, 0));
  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setAt((a) => Math.min(a + 1, results.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)); }
    else if (e.key === "Enter" && results[pick]) { e.preventDefault(); go(results[pick].href); }
    else if (e.key === "Escape") { e.preventDefault(); onClose(); }
  };
  return (
    <div className="fixed inset-0 z-[60] flex items-start justify-center bg-stone-900/40 p-3 pt-[12vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-label="Find a page" className="w-full max-w-lg overflow-hidden rounded-lg bg-white shadow-xl">
        <div className="flex items-center gap-2 border-b border-stone-200 px-3">
          <Search className="h-4 w-4 text-stone-400" />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setAt(0); }} onKeyDown={onKey}
            placeholder="What are you looking for? e.g. stand-in, exchange rate, new invoice" className="w-full py-3 text-sm outline-none" aria-label="Search" />
        </div>
        {!q.trim() && fresh.length > 0 && <p className="px-4 pt-2 text-xs font-medium uppercase tracking-wide text-stone-400">New in MannaBooks, then your pinned pages</p>}
        <ul className="max-h-96 overflow-y-auto py-1" role="listbox">
          {results.length === 0 && <li className="px-4 py-3 text-sm text-stone-500">Nothing matches. Try another word, or search the guides under Help.</li>}
          {results.map((r, i) => {
            const Icon = r.icon;
            return (
              <li key={`${r.href}-${r.label}`} role="option" aria-selected={i === pick}>
                <button type="button" onMouseEnter={() => setAt(i)} onClick={() => go(r.href)}
                  className={`flex w-full items-center gap-2.5 px-4 py-2 text-left text-sm ${i === pick ? "bg-brand-50 text-brand-800" : "text-stone-700"}`}>
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="flex-1">{r.label}</span>
                  {r.tag ? <span className={`rounded px-1.5 text-[10px] font-medium uppercase ${r.tag === "New" ? "bg-emerald-100 text-emerald-800" : "bg-stone-100 text-stone-500"}`}>{r.tag}</span>
                    : r.section && <span className="text-xs text-stone-400">{r.section}</span>}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="border-t border-stone-100 px-4 py-2 text-xs text-stone-400">Pages, things to do and guides. Up and down to choose, Enter to open, Esc to close.</p>
      </div>
    </div>
  );
}
