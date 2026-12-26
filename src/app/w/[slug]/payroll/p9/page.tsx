"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Button, Card, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { MONTHS } from "@/lib/api/people";
import { openFile } from "@/lib/download";
import { fmt, fmtDate } from "@/lib/format";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

const THIS_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 6 }, (_, i) => THIS_YEAR - i);

/** Everyone's P9 tax deduction card for a year: open, download, email, and fill in months paid before MannaBooks. */
export default function P9Page() {
  const { slug, can, context } = useWorkspace();
  const [year, setYear] = useState(new Date().getMonth() < 6 ? THIS_YEAR - 1 : THIS_YEAR);
  const [form, setForm] = useFormParam();
  const list = useQuery({
    queryKey: ["p9", slug, year],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/statutory-files/p9/", { params: { path: { workspace: slug }, query: { year } } })),
  });
  const send = useMutation({
    mutationFn: async (employees?: string[]) => unwrap(await api.POST("/api/v1/w/{workspace}/statutory-files/p9/send/", { params: { path: { workspace: slug } }, body: { year, ...(employees ? { employees } : {}) } })),
    onSuccess: (r) => toast.success(`${r.sent} P9 ${r.sent === 1 ? "card" : "cards"} on the way.${r.no_email.length ? ` No email address for ${r.no_email.join(", ")}.` : ""}`, { duration: 8000 }),
    onError: (e) => toast.error(e.message),
  });
  if (form) return <PastPayForm employee={form === "past" ? "" : form} year={year} setYear={setYear} onClose={() => setForm(null)} />;
  const cards = list.data?.cards ?? [];
  const pdf = (employee?: string) => void openFile(`/api/backend/api/v1/w/${slug}/statutory-files/p9/pdf/?year=${year}${employee ? `&employee=${employee}` : ""}`);
  const noPin = cards.filter((c) => !c.kra_pin);
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/payroll`} className="text-sm text-stone-500 hover:underline">&larr; Payroll</Link>
      <PageHeader title={`P9 cards ${year}`} guide="p9-and-statutory-files"
        description="Each person's pay and PAYE for the year, in KRA's layout. They need it to file their own tax return."
        actions={<ActionMenu label="Actions" primary actions={[
          { label: "Download all (PDF)", onClick: () => pdf(), hidden: !context.pdf_enabled || !cards.length },
          { label: "Email everyone their card", hidden: !can("payroll.manage") || !cards.length || !context.pdf_enabled,
            onClick: () => void ask(`Email ${cards.length} ${cards.length === 1 ? "person" : "people"} their P9 for ${year}?${list.data?.sent_at ? ` They were last sent on ${fmtDate(list.data.sent_at)}.` : ""}`, { confirmLabel: "Send" }).then((ok) => ok && send.mutate(undefined)) },
          { label: "Add pay from before MannaBooks", onClick: () => setForm("past"), hidden: !can("payroll.manage") },
        ]} />} />
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="w-32"><Field label="Year"><Select value={year} onChange={(e) => setYear(Number(e.target.value))}>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</Select></Field></div>
        {list.data?.sent_at && <p className="pb-2 text-sm text-stone-600">Emailed to staff on {fmtDate(list.data.sent_at)}.</p>}
      </div>
      {!context.workspace.kra_pin && <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">Your business has no KRA PIN yet, so it&apos;s missing from the cards. Add it in <Link className="underline" href={`/w/${slug}/settings`}>Settings</Link>.</p>}
      {noPin.length > 0 && <p className="mb-3 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">No KRA PIN for {noPin.map((c) => c.name).join(", ")}. Add it on their employee record.</p>}
      <Card>
        {list.isLoading ? <Spinner /> : list.error ? <ErrorState error={list.error} /> : cards.length === 0 ? (
          <EmptyState title={`No pay with PAYE in ${year}`}>Cards are made from approved payrolls. For months paid before you used MannaBooks, choose Add pay from before MannaBooks.</EmptyState>
        ) : (
          <Table head={["Employee", "KRA PIN", "Months", "Gross pay", "Chargeable pay", "PAYE", ""]}>
            {cards.map((c) => (
              <tr key={c.employee}>
                <Td><span className="font-medium">{c.name}</span><div className="text-xs text-stone-500">{c.staff_number}</div></Td>
                <Td className="font-mono">{c.kra_pin || <span className="font-sans text-amber-700">Missing</span>}</Td>
                <Td className="text-right">{c.months}</Td>
                <Td className="text-right font-mono">{fmt(c.totals.gross)}</Td>
                <Td className="text-right font-mono">{fmt(c.totals.chargeable)}</Td>
                <Td className="text-right font-mono font-semibold">{fmt(c.totals.paye)}</Td>
                <Td className="whitespace-nowrap">
                  {context.pdf_enabled && <Button variant="ghost" className="px-2 py-1" onClick={() => pdf(c.employee)}>PDF</Button>}
                  {can("payroll.manage") && context.pdf_enabled && <Button variant="ghost" className="px-2 py-1" onClick={() => void ask(`Email ${c.name} their P9 for ${year}?`, { confirmLabel: "Send" }).then((ok) => ok && send.mutate([c.employee]))}>Email</Button>}
                  {can("payroll.manage") && <Button variant="ghost" className="px-2 py-1" onClick={() => setForm(c.employee)}>Earlier months</Button>}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}

const COLS = [
  ["basic", "Basic", "A"], ["benefits", "Benefits", "B"], ["quarters", "Housing", "C"], ["gross", "Gross", "D"], ["retirement", "NSSF and pension", "E2"],
  ["housing_levy", "Housing Levy", "F"], ["shif", "SHIF", "G"], ["medical_fund", "Medical fund", "H"], ["mortgage", "Home loan interest", "I"],
  ["chargeable", "Chargeable", "K"], ["tax", "Tax", "L"], ["personal_relief", "Personal relief", "M"], ["insurance_relief", "Insurance relief", "N"], ["paye", "PAYE", "O"],
] as const;
type Key = (typeof COLS)[number][0];
type Row = Partial<Record<Key, string>>;
const num = (v?: string) => Number(String(v ?? "").replace(/[,\s]/g, "")) || 0;

/** The months someone was paid elsewhere this year, copied from their old payslips. */
function PastPayForm({ employee, year, setYear, onClose }: { employee: string; year: number; setYear: (y: number) => void; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [picked, setPicked] = useState(employee);
  const staff = useQuery({
    queryKey: ["employees", slug, "past-pay"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/employees/", { params: { path: { workspace: slug }, query: { page_size: 200 } } })),
  });
  const saved = useQuery({
    queryKey: ["past-pay", slug, picked, year], enabled: !!picked,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/statutory-files/past-pay/{employee}/", { params: { path: { workspace: slug, employee: picked }, query: { year } } })),
  });
  return (
    <div className="w-full">
      <button type="button" onClick={onClose} className="mb-2 text-sm text-stone-500 hover:text-stone-800">&larr; P9 cards</button>
      <PageHeader title="Pay from before MannaBooks" guide="p9-and-statutory-files"
        description="Copy the months from the old payslips or last year's P9, so the card covers the whole year. This never changes your books." />
      <Card className="p-4">
        <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Employee"><Select value={picked} onChange={(e) => setPicked(e.target.value)}><option value="">Choose</option>{(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></Field>
          <Field label="Year"><Select value={year} onChange={(e) => setYear(Number(e.target.value))}>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</Select></Field>
        </div>
        {!picked ? <p className="text-sm text-stone-500">Choose who the pay was for.</p> : saved.isLoading ? <Spinner /> : saved.error ? <ErrorState error={saved.error} /> : (
          <PastPayGrid key={`${picked}-${year}`} employee={picked} year={year} rows={(saved.data?.rows ?? []) as (Row & { month: number })[]} taken={saved.data?.in_mannabooks ?? []} onClose={onClose} />
        )}
      </Card>
    </div>
  );
}

function PastPayGrid({ employee, year, rows, taken, onClose }: { employee: string; year: number; rows: (Row & { month: number })[]; taken: number[]; onClose: () => void }) {
  const { slug } = useWorkspace();
  const [grid, setGrid] = useState<Row[]>(() => MONTHS.map((_, i) => {
    const r = rows.find((x) => x.month === i + 1);
    return r ? Object.fromEntries(COLS.map(([k]) => [k, num(r[k]) ? String(num(r[k])) : ""])) : {};
  }));
  const set = (i: number, k: Key, v: string) => setGrid((g) => g.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PUT("/api/v1/w/{workspace}/statutory-files/past-pay/{employee}/", {
      params: { path: { workspace: slug, employee } },
      body: { employee, year, rows: grid.map((r, i) => ({ month: i + 1, ...Object.fromEntries(COLS.map(([k]) => [k, String(num(r[k]))])) })).filter((r) => !taken.includes(r.month)) } as never,
    })),
    onSuccess: () => { toast.success("Saved. Their P9 now includes these months."); onClose(); },
  });
  const first = grid.findIndex((r, i) => !taken.includes(i + 1) && COLS.some(([k]) => num(r[k])));
  return (
    <form onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <div className="overflow-x-auto">
        <table className="text-sm">
          <thead><tr><th className="sticky left-0 bg-white px-2 text-left text-xs font-medium text-stone-500">Month</th>{COLS.map(([k, label, letter]) => <th key={k} className="px-1 pb-1 text-right align-bottom text-xs font-medium text-stone-500">{label}<div className="font-normal text-stone-400">{letter}</div></th>)}</tr></thead>
          <tbody>
            {MONTHS.map((m, i) => (
              <tr key={m}>
                <td className="sticky left-0 whitespace-nowrap bg-white px-2 py-1 font-medium">{m}</td>
                {taken.includes(i + 1) ? <td colSpan={COLS.length} className="px-2 text-xs text-stone-500">From this month&apos;s payroll in MannaBooks</td>
                  : COLS.map(([k, label]) => <td key={k} className="p-0.5"><Input aria-label={`${label}, ${m}`} inputMode="decimal" className="min-w-24 text-right" value={grid[i][k] ?? ""} onChange={(e) => set(i, k, e.target.value)} /></td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs text-stone-500">The letters are the columns on the P9. Fill in the first month, then copy it down when the pay was the same.</p>
      <FormError error={save.error} />
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <Button type="button" variant="secondary" disabled={first < 0} onClick={() => setGrid((g) => g.map((r, i) => (i > first && !taken.includes(i + 1) && !COLS.some(([k]) => num(r[k])) ? { ...g[first] } : r)))}>
          Copy {first >= 0 ? MONTHS[first] : "the first month"} to the empty months
        </Button>
        <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
        <Button type="submit" loading={save.isPending}>Save</Button>
      </div>
    </form>
  );
}
