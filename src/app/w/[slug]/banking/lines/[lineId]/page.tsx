"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Doc = components["schemas"]["PartyDocument"];
const num = (v: string) => Number(v.replace(/[,\s]/g, "")) || 0;

/** A bank statement line that is a customer's payment, or a payment to a supplier: choose who, and what it paid. */
export default function StatementLinePartyPage() {
  const { slug } = useWorkspace();
  const { lineId } = useParams<{ lineId: string }>();
  const router = useRouter();
  const [party, setParty] = useState("");
  const path = { workspace: slug, id: lineId };
  const start = useQuery({
    queryKey: ["statement-line-parties", slug, lineId],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/statement-lines/{id}/parties/", { params: { path } })),
  });
  const line = start.data?.line;
  const out = Number(line?.amount ?? 0) < 0;
  const people = useQuery({
    queryKey: [out ? "suppliers" : "customers", slug, "picker"], enabled: !!line,
    queryFn: async () => {
      const params = { path: { workspace: slug }, query: { page_size: 200 } };
      const found = out ? unwrap(await api.GET("/api/v1/w/{workspace}/suppliers/", { params })).results : unwrap(await api.GET("/api/v1/w/{workspace}/customers/", { params })).results;
      return found.map((p) => ({ id: p.id, name: p.name }));
    },
  });
  const docs = useQuery({
    queryKey: ["statement-line-parties", slug, lineId, party], enabled: !!party,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/statement-lines/{id}/parties/", { params: { path, query: { party } } })),
  });
  if (start.isLoading) return <Spinner />;
  if (start.error || !line) return <ErrorState error={start.error} />;
  const amount = Math.abs(Number(line.amount));
  const back = `/w/${slug}/banking/accounts/${line.bank_account}`;
  const likely = start.data!.likely;
  const known = new Set((people.data ?? []).map((p) => p.id));
  return (
    <div className="w-full">
      <button type="button" className="text-sm text-stone-500 hover:underline" onClick={() => router.push(back)}>&larr; Statement</button>
      <PageHeader title={`${out ? "Paid to a supplier" : "From a customer"}: ${fmt(amount)}`} guide="bank-reconciliation"
        description={`${fmtDate(line.line_date)} · ${line.description}${line.reference ? ` · ${line.reference}` : ""}`} />
      {line.status !== "unmatched" ? <Card className="p-4 text-sm text-stone-600">This line is already dealt with.</Card> : (
        <Card className="space-y-4 p-4 sm:p-5">
          {likely.length > 0 && (
            <div>
              <p className="mb-2 text-sm font-medium text-stone-700">Probably</p>
              <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {likely.map((p) => (
                  <button key={p.id} type="button" onClick={() => setParty(p.id)} className={`rounded-md border p-3 text-left text-sm ${party === p.id ? "border-brand-600 bg-brand-50" : "border-stone-200 hover:bg-stone-50"}`}>
                    <span className="block font-medium">{p.name}</span><span className="block text-xs text-stone-600">{p.why}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          <div className="max-w-sm">
            <Field label={out ? "Supplier" : "Customer"}>
              <Select value={party} onChange={(e) => setParty(e.target.value)}>
                <option value="">Choose</option>
                {likely.filter((p) => !known.has(p.id)).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                {(people.data ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </Select>
            </Field>
          </div>
          {party && (docs.isLoading ? <Spinner /> : docs.error ? <ErrorState error={docs.error} /> : (
            <Split key={party} lineId={lineId} party={party} docs={docs.data?.documents ?? []} amount={amount} out={out} onDone={() => router.push(back)} />
          ))}
        </Card>
      )}
    </div>
  );
}

function Split({ lineId, party, docs, amount, out, onDone }: { lineId: string; party: string; docs: Doc[]; amount: number; out: boolean; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [apply, setApply] = useState<Record<string, string>>(() => Object.fromEntries(docs.map((d) => [d.id, Number(d.apply) ? String(Number(d.apply)) : ""])));
  const used = Object.values(apply).reduce((t, v) => t + num(v), 0);
  const left = Math.round((amount - used) * 100) / 100;
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/statement-lines/{id}/action/", {
      params: { path: { workspace: slug, id: lineId } },
      body: { action: "party", party_id: party, allocations: docs.map((d) => ({ id: d.id, amount: String(num(apply[d.id] ?? "")) })).filter((a) => num(a.amount) > 0) } as never,
    })),
    onSuccess: () => { toast.success("Payment recorded and matched"); onDone(); },
  });
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      {docs.length === 0 ? <p className="text-sm text-stone-600">They have no unpaid {out ? "bills" : "invoices"} in this account&apos;s currency. The whole amount will stay on their account as credit.</p> : (
        <Table head={[out ? "Bill" : "Invoice", "Date", "Due", "Unpaid", "Pay now"]}>
          {docs.map((d) => (
            <tr key={d.id}>
              <Td className="font-mono">{d.number}</Td><Td>{fmtDate(d.date)}</Td><Td>{fmtDate(d.due_date)}</Td>
              <Td className="text-right font-mono">{fmt(d.balance_due)}</Td>
              <Td><Input aria-label={`Pay now on ${d.number}`} inputMode="decimal" className="min-w-28 text-right" value={apply[d.id] ?? ""} onChange={(e) => setApply((p) => ({ ...p, [d.id]: e.target.value }))} /></Td>
            </tr>
          ))}
        </Table>
      )}
      <p className={`text-sm ${left < 0 ? "text-red-600" : "text-stone-600"}`}>
        {left < 0 ? `${fmt(-left)} more than the line. Lower one of the amounts.` : left > 0 ? `${fmt(left)} stays on their account as credit.` : "All of it is used."}
      </p>
      <FormError error={save.error} />
      <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="secondary" onClick={onDone}>Cancel</Button><Button type="submit" loading={save.isPending} disabled={left < 0}>Record and match</Button></div>
    </form>
  );
}
