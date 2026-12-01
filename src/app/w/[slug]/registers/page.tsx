"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Search } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { AskAccess } from "@/components/register-ask";
import { StatusBadge } from "@/components/register-settings";
import { Badge, Button, Card, EmptyState, ErrorState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

type Item = components["schemas"]["RegisterItem"];

/**
 * Registers: a list of the business's registers (software, licences, equipment...), each opening its own page. Search
 * looks across all of them ("do we have it?"). Everyone can look and ask for access.
 */
export default function RegistersPage() {
  const { slug, can } = useWorkspace();
  const router = useRouter();
  const manage = can("registers.manage");
  const regs = useQuery({ queryKey: ["registers", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/registers/", wsPath(slug))) });
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [asking, setAsking] = useState<Item | null>(null);
  const found = useQuery({
    queryKey: ["register-items", slug, "", q], enabled: q.trim().length > 0,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/registers/items/", { params: { path: { workspace: slug }, query: { q } } })),
  });
  const requests = useQuery({ queryKey: ["register-requests", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/registers/requests/", wsPath(slug))) });
  if (regs.isLoading) return <Spinner />;
  if (regs.error) return <ErrorState error={regs.error} />;
  const list = (regs.data ?? []).filter((r) => r.is_active || manage);
  const money = list.some((r) => r.monthly_cost !== null && r.monthly_cost !== undefined);
  const total = list.reduce((t, r) => t + Number(r.monthly_cost ?? 0), 0);
  return (
    <div className="w-full">
      <PageHeader title="Registers" guide="registers"
        description="What the business has, pays for and plans to buy: software and subscriptions, licences, insurance, vehicles, equipment and more. Renewals are reminded and show in Coming up."
        actions={manage ? <ActionMenu actions={[{ label: "New register", onClick: () => setAdding(true) }]} /> : undefined} />
      {(requests.data ?? []).length > 0 && (
        <Card className="mb-4 border-amber-300">
          <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">Asking for access ({requests.data!.length})</h2>
          <ul className="divide-y divide-stone-100">
            {requests.data!.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-x-3 px-4 py-2 text-sm">
                <span className="font-medium">{r.name}</span><span className="text-stone-600">asks for <Link className="text-brand-700 hover:underline" href={`/w/${slug}/registers/items/${r.item_id}`}>{r.item_name}</Link>: {r.reason}</span>
                <span className="ml-auto text-xs text-stone-500">{fmtDate(r.created_at)}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {money && <p className="text-sm text-stone-600">All registers: <span className="font-mono font-medium text-stone-900">{fmt(total)}</span> a month, <span className="font-mono">{fmt(total * 12)}</span> a year</p>}
        <div className="relative ml-auto">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-stone-400" />
          <Input className="w-72 pl-8" placeholder="Do we have...? Search every register" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      {q.trim() ? (
        <Card>
          {found.isLoading ? <div className="p-4"><Spinner /></div> : !found.data?.items.length ? <EmptyState title={`Nothing called “${q}”`}>Ask whoever manages registers if the business has it.</EmptyState> : (
            <Table head={["Name", "Register", "Status", "Responsible", "Renews", ""]}>
              {found.data.items.map((i) => (
                <tr key={i.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/registers/items/${i.id}`)}>
                  <Td className="font-medium">{i.name}{i.supplier_name && <span className="block text-xs font-normal text-stone-500">{i.supplier_name}</span>}</Td>
                  <Td>{i.register_name}</Td>
                  <Td><StatusBadge status={i.status} label={i.status_label} /></Td>
                  <Td>{i.owner_name || "-"}</Td>
                  <Td className="whitespace-nowrap">{i.renewal_date ? fmtDate(i.renewal_date) : "-"}</Td>
                  <Td className="text-right" onClick={(e) => e.stopPropagation()}>
                    {i.i_use_it ? <Badge tone="green">You have it</Badge> : i.i_asked ? <Badge tone="amber">Asked</Badge>
                      : i.status === "active" && <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => setAsking(i)}>Ask for access</button>}
                  </Td>
                </tr>
              ))}
            </Table>
          )}
        </Card>
      ) : list.length === 0 ? (
        <Card><EmptyState title="No registers yet">{manage ? "Start one under New register: software and subscriptions, or equipment and assets, are good first ones." : "An admin sets them up."}</EmptyState></Card>
      ) : (
        <Card>
          <Table head={["Register", "Items", "To buy", "Being repaired", ...(money ? ["A month"] : []), "Renewing in 30 days"]}>
            {list.map((r) => (
              <tr key={r.id} className={clsx("cursor-pointer hover:bg-stone-50", !r.is_active && "opacity-60")} onClick={() => router.push(`/w/${slug}/registers/${r.id}`)}>
                <Td>
                  <Link href={`/w/${slug}/registers/${r.id}`} className="font-medium text-brand-700 hover:underline" onClick={(e) => e.stopPropagation()}>{r.name}</Link>
                  {!r.is_active && <span className="ml-2"><Badge>Switched off</Badge></span>}
                  {r.description && <span className="block max-w-xl text-xs text-stone-500">{r.description}</span>}
                </Td>
                <Td className="text-right">{r.items}</Td>
                <Td className="text-right">{r.planned ? <span className="text-sky-700">{r.planned}</span> : "-"}</Td>
                <Td className="text-right">{r.in_repair ? <span className="text-amber-700">{r.in_repair}</span> : "-"}</Td>
                {money && <Td className="text-right font-mono">{r.monthly_cost != null ? fmt(r.monthly_cost) : ""}</Td>}
                <Td className={clsx("text-right", (r.renewing_soon ?? 0) > 0 && "font-medium text-amber-700")}>{r.renewing_soon || "-"}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
      {adding && <NewRegister onClose={() => setAdding(false)} />}
      {asking && <AskAccess item={asking} onClose={() => setAsking(null)} />}
    </div>
  );
}

function NewRegister({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const router = useRouter();
  const presets = useQuery({ queryKey: ["register-presets", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/registers/presets/", wsPath(slug))) });
  const [preset, setPreset] = useState("");
  const [name, setName] = useState("");
  const make = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/registers/", { ...wsPath(slug), body: { preset: preset as never, name } })),
    onSuccess: (r) => { void qc.invalidateQueries({ queryKey: ["registers", slug] }); router.push(`/w/${slug}/registers/${r.id}`); onClose(); },
  });
  const p = (presets.data ?? []).find((x) => x.key === preset);
  return (
    <Modal open title="New register" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); make.mutate(); }}>
        <Field label="Start from">
          <Select value={preset} onChange={(e) => setPreset(e.target.value)}>
            <option value="">Nothing: my own register</option>
            {(presets.data ?? []).map((x) => <option key={x.key} value={x.key} disabled={x.added}>{x.name}{x.added ? " (already added)" : ""}</option>)}
          </Select>
        </Field>
        {p && <p className="text-sm text-stone-600">{p.description}</p>}
        <Field label="Name" hint={preset ? "Blank: the preset's name" : undefined}><Input maxLength={80} required={!preset} value={name} onChange={(e) => setName(e.target.value)} placeholder={p?.name ?? "e.g. Keys and access cards"} /></Field>
        <FormError error={make.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={make.isPending}>Add the register</Button></div>
      </form>
    </Modal>
  );
}
