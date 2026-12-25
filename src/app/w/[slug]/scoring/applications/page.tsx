"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { ActionMenu } from "@/components/action-menu";
import { seconds } from "@/components/scoring";
import { Badge, Card, EmptyState, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { APPLICATION_TONE } from "@/lib/music";
import { useWorkspace } from "@/lib/workspace";

/** Clients asking for a score or a song, from the public page. */
export default function MusicApplicationsPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const [status, setStatus] = useState("open");
  const q = useQuery({
    queryKey: ["music-applications", slug, status],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/scoring/applications/", { params: { path: { workspace: slug }, query: status ? { status } : {} } })),
  });
  const rows = q.data ?? [];
  return (
    <div className="w-full space-y-4">
      <PageHeader title="Music applications" guide="scoring-client-applications" description="Clients who asked for a score or a song on your application page. Talk, sign the NDA, ask for the video, quote, then start the project."
        actions={<ActionMenu label="Actions" primary actions={[{ label: "Application page settings", href: `/w/${slug}/scoring/settings` }, { label: "Instruments and recordings", href: `/w/${slug}/scoring/library` }]} />} />
      <div className="w-56"><Select aria-label="Show" value={status} onChange={(e) => setStatus(e.target.value)}>
        <option value="open">Still open</option><option value="new">New</option><option value="accepted">Project started</option><option value="declined">Declined</option><option value="">All</option></Select></div>
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : rows.length === 0 ? (
        <EmptyState title="No applications here">Turn on the page under Scoring settings, then share its link.</EmptyState>
      ) : (
        <Card>
          <Table head={["No.", "Title", "Client", "Music", "Needed by", "Budget", "Received", "Status"]}>
            {rows.map((a) => (
              <tr key={a.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/scoring/applications/${a.id}`)}>
                <Td className="whitespace-nowrap font-medium"><Link href={`/w/${slug}/scoring/applications/${a.id}`} onClick={(e) => e.stopPropagation()}>{a.number}</Link></Td>
                <Td>{a.title}</Td>
                <Td>{a.name}<span className="block text-xs text-stone-500">{a.phone}</span></Td>
                <Td className="whitespace-nowrap">{a.kind === "song" ? "Song" : "Score"}{a.seconds ? `, ${seconds(a.seconds)}` : ""}</Td>
                <Td className="whitespace-nowrap">{fmtDate(a.due_on)}</Td>
                <Td className="whitespace-nowrap text-right tabular-nums">{a.budget ? `${a.currency} ${fmt(a.budget)}` : "—"}</Td>
                <Td className="whitespace-nowrap">{fmtDate(a.created_at)}</Td>
                <Td><Badge tone={APPLICATION_TONE[a.status] ?? "stone"}>{a.status_label}</Badge></Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
