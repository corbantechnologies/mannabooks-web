"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtWhen, type Meeting } from "@/lib/api/meetings";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** Meetings you called or are invited to: the ones waiting for your answer first. */
export default function MeetingsPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const [show, setShow] = useState("");
  const q = useQuery({
    queryKey: ["meetings", slug, show],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/tasks/meetings/", { params: { path: { workspace: slug }, query: { ...(show ? { status: show } : {}) } as never } })),
  });
  const rows = ((q.data as unknown as { results?: Meeting[] })?.results ?? []) as Meeting[];
  const needsMe = (m: Meeting) => m.status === "open" && !m.is_organiser && m.slots.every((s) => s.mine === null);
  const sorted = [...rows].sort((a, b) => Number(needsMe(b)) - Number(needsMe(a)));
  return (
    <div className="w-full">
      <PageHeader title="Meetings" guide="meetings"
        description="Call a meeting for a week and offer a few times. The people invited tick the times they can make, and you pick the one that suits most."
        actions={<Link href={`/w/${slug}/meetings/new`}><Button>New meeting</Button></Link>} />
      <div className="mb-3 w-56">
        <Select aria-label="Show" value={show} onChange={(e) => setShow(e.target.value)}>
          <option value="">All</option><option value="open">Choosing a time</option><option value="scheduled">Scheduled</option><option value="cancelled">Cancelled</option>
        </Select>
      </div>
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : sorted.length === 0 ? (
          <EmptyState title="No meetings">Press New meeting to call one.</EmptyState>
        ) : (
          <Table head={["Meeting", "Called by", "When", "Status"]}>
            {sorted.map((m) => (
              <tr key={m.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/meetings/${m.id}`)}>
                <Td className="font-medium">{m.title}{needsMe(m) && <Badge tone="amber">Your answer</Badge>}
                  <span className="block text-xs font-normal text-stone-500">{m.invitees.length} invited{m.location ? ` · ${m.location}` : ""}</span></Td>
                <Td>{m.is_organiser ? "You" : m.organiser_name}</Td>
                <Td className="whitespace-nowrap">{m.chosen_at ? fmtWhen(m.chosen_at) : `Week of ${fmtDate(m.week_of)}`}</Td>
                <Td><Badge tone={m.status === "scheduled" ? "green" : m.status === "open" ? "amber" : "stone"}>{m.status_label}</Badge>
                  {m.status === "open" && m.is_organiser && <span className="block text-xs text-stone-500">{m.waiting_on.length ? `${m.waiting_on.length} yet to answer` : "Everyone answered"}</span>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
