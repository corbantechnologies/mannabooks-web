"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { askCancelHandover, useHandoverAnswer } from "@/components/asset-care";
import { useTechnicians } from "@/components/job-work";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { CONDITIONS, downloadFile, HANDOVER_STATUS } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Who was given what, whether they confirmed it, and what came back. */
export default function HandoversPage() {
  const { slug, can } = useWorkspace();
  const [person, setPerson] = useState("");
  const [status, setStatus] = useState("");
  const staff = useTechnicians(slug);
  const list = useQuery({
    queryKey: ["asset-handovers", slug, person, status],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/handovers/", { params: { path: { workspace: slug }, query: { employee: person || undefined, status: status || undefined } } })),
  });
  const held = useQuery({
    queryKey: ["asset-held", slug, person], enabled: Boolean(person),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assets/held/", { params: { path: { workspace: slug }, query: { employee: person } } })),
  });
  const answer = useHandoverAnswer();
  const who = staff.data?.results.find((e) => e.id === person);
  const manage = can("assets.manage");
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/fixed-assets`} className="text-sm text-stone-500 hover:underline">&larr; Asset register</Link>
      <PageHeader title="Who has what" guide="fixed-assets" description="Items given to people. Whoever is given one is asked to confirm it on My page; for anyone without a login, choose them below and print the form from Actions."
        actions={<ActionMenu primary label="Actions" actions={[
          { label: `Print ${who?.full_name}'s form to sign (PDF)`, hidden: !who,
            onClick: () => who && void downloadFile(`/api/v1/w/${slug}/assets/handover-form/?employee=${who.id}`, `company-items-${who.staff_number}.pdf`).catch((e) => toast.error(e.message)) },
          { label: "Report: who holds what", href: `/w/${slug}/reports/asset_holders` },
          { label: "Settings", href: `/w/${slug}/accounting/fixed-assets/settings`, hidden: !can("fixedassets.manage") },
        ]} />} />
      <div className="mb-4 flex flex-wrap gap-3">
        <div className="w-full sm:w-64"><Select aria-label="Person" value={person} onChange={(e) => setPerson(e.target.value)}><option value="">Everyone</option>{(staff.data?.results ?? []).map((e) => <option key={e.id} value={e.id}>{e.full_name}</option>)}</Select></div>
        <div className="w-full sm:w-56"><Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">Any answer</option>{Object.entries(HANDOVER_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</Select></div>
      </div>
      {person && <Card className="mb-4">
        <h2 className="border-b border-stone-200 px-4 py-2.5 text-sm font-semibold">{who?.full_name ?? "They"} has now</h2>
        {held.isLoading ? <Spinner /> : held.error ? <ErrorState error={held.error} /> : !held.data!.length ? <EmptyState title="Nothing is in their name" /> : (
          <Table head={["Item", "Serial number", "Where", "Condition"]}>
            {held.data!.map((i) => <tr key={i.id}><Td><Link className="hover:underline" href={`/w/${slug}/accounting/fixed-assets/${i.id}`}>{i.name}</Link><span className="block text-xs text-stone-500">{i.number}</span></Td><Td className="text-xs">{i.serial_number || "-"}</Td><Td className="text-xs">{i.place || "-"}</Td><Td>{i.condition}</Td></tr>)}
          </Table>
        )}
      </Card>}
      <Card>
        {list.isLoading ? <Spinner /> : list.error ? <ErrorState error={list.error} /> : !list.data!.length ? <EmptyState title="Nothing given out yet">Move an asset to someone and it shows here.</EmptyState> : (
          <Table head={["Date", "Item", "Person", "Condition", "Answer", ""]}>
            {list.data!.map((h) => (
              <tr key={h.id}>
                <Td className="whitespace-nowrap text-xs">{fmtDate(h.handed_on)}</Td>
                <Td><Link className="hover:underline" href={`/w/${slug}/accounting/fixed-assets/${h.asset_id}`}>{h.asset_name}</Link><span className="block text-xs text-stone-500">{h.asset_number}</span></Td>
                <Td>{h.kind === "return" ? "Back from " : ""}{h.employee_name}{h.status === "pending" && !h.has_login && <span className="block text-xs text-amber-700">No login: print the form</span>}</Td>
                <Td className="text-xs">{CONDITIONS.find(([k]) => k === h.condition)?.[1] ?? "-"}{h.note && <span className="block text-stone-500">{h.note}</span>}</Td>
                <Td>{h.kind === "return" ? <Badge>Given back</Badge> : <Badge tone={HANDOVER_STATUS[h.status].tone}>{HANDOVER_STATUS[h.status].label}</Badge>}</Td>
                <Td className="whitespace-nowrap text-xs">{manage && (h.status === "pending" || h.status === "disputed") && <button type="button" className="text-brand-700 underline" onClick={() => answer.mutate({ id: h.id, step: "paper" })}>Signed on paper</button>}
                  {manage && h.status === "pending" && <button type="button" className="ml-3 text-stone-500 underline" onClick={() => void askCancelHandover(h.employee_name).then((ok) => ok && answer.mutate({ id: h.id, step: "cancel" }))}>Stop asking</button>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
