"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { ask } from "@/components/confirm";
import { Meta } from "@/components/document-view";
import { RecurringJournalForm } from "@/components/recurring-journal-form";
import { Badge, Card, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { FREQUENCIES, RECURRING_STATUS } from "@/lib/api/sales";
import { fmt, fmtDate } from "@/lib/format";
import { useFormFlag } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

export default function RecurringJournalPage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const path = { params: { path: { workspace: slug, id } } };
  const [editing, setEditing] = useFormFlag("edit");
  const rec = useQuery({ queryKey: ["recurring-journal", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/journals/recurring/{id}/", path)) });
  const act = useMutation({
    mutationFn: async (action: "pause" | "resume" | "end" | "run") => unwrap(await api.POST("/api/v1/w/{workspace}/journals/recurring/{id}/action/", { ...path, body: { action } })),
    onSuccess: (r, action) => {
      qc.setQueryData(["recurring-journal", slug, id], r);
      toast.success(action === "run" ? `Made ${r.last_entry_number || "a draft"}` : `Now ${RECURRING_STATUS[r.status].label.toLowerCase()}`);
    },
    onError: (e) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/journals/recurring/{id}/", path)),
    onSuccess: () => { toast.success("Removed. The entries it made stay."); router.replace(`/w/${slug}/accounting/journals/recurring`); }, onError: (e) => toast.error(e.message),
  });
  if (rec.isLoading) return <Spinner />;
  if (rec.error) return <ErrorState error={rec.error} />;
  const r = rec.data!;
  const manage = can("journals.create");
  if (editing) {
    return (
      <div className="w-full">
        <PageHeader title={`Edit ${r.name}`} guide="journal-entries" />
        <RecurringJournalForm existing={r} onDone={() => { setEditing(false); void rec.refetch(); }} />
      </div>
    );
  }
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/journals/recurring`} className="text-sm text-stone-500 hover:underline">&larr; Journals that repeat</Link>
      <PageHeader title={r.name} description={r.description} guide="journal-entries" actions={manage && <ActionMenu label="Actions" primary actions={[
        { label: "Make the next one now", onClick: () => act.mutate("run"), hidden: r.status !== "active" },
        { label: "Edit", onClick: () => setEditing(true), hidden: r.status === "ended" },
        { label: "Pause", onClick: () => act.mutate("pause"), hidden: r.status !== "active" },
        { label: "Resume", onClick: () => act.mutate("resume"), hidden: r.status !== "paused" },
        { label: "End it", danger: true, onClick: () => void ask("End this schedule? It can't be restarted.").then((ok) => ok && act.mutate("end")), hidden: r.status === "ended" },
        { label: "Remove", danger: true, onClick: () => void ask("Remove this schedule? The entries it made stay in the books.").then((ok) => ok && remove.mutate()) },
      ]} />} />
      {r.last_error && <div className="mb-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">The last one couldn&apos;t be made: {r.last_error} It is tried again each morning.</div>}
      <Card className="mb-4 grid gap-4 p-4 sm:grid-cols-4">
        <Meta label="Status"><Badge tone={RECURRING_STATUS[r.status].tone}>{RECURRING_STATUS[r.status].label}</Badge></Meta>
        <Meta label="Every">{FREQUENCIES[r.frequency ?? "monthly"]}{r.month_end ? ", on the month's last day" : ""}</Meta>
        <Meta label="Next entry">{r.status === "ended" ? "-" : fmtDate(r.next_run_date)}</Meta>
        <Meta label="Ends">{r.end_date ? fmtDate(r.end_date) : "When stopped"}</Meta>
        <Meta label="Made so far">{r.entries_created}</Meta>
        <Meta label="Last entry">{r.last_entry_id ? <Link className="font-mono text-xs text-brand-700 hover:underline" href={`/w/${slug}/accounting/journals/${r.last_entry_id}`}>{r.last_entry_number || "Draft"}</Link> : "-"}</Meta>
        <Meta label="Each one">{r.auto_post ? (r.reverse_next_day ? "Posted, then reversed the next day" : "Posted by itself") : "Saved as a draft"}</Meta>
      </Card>
      <Card>
        <Table head={["Account", "Description", "Debit", "Credit"]}>
          {(r.lines ?? []).map((l) => (
            <tr key={l.id}>
              <Td>{l.account_code} {l.account_name}</Td><Td>{l.description}</Td>
              <Td className="text-right font-mono">{Number(l.debit) ? fmt(l.debit) : ""}</Td><Td className="text-right font-mono">{Number(l.credit) ? fmt(l.credit) : ""}</Td>
            </tr>
          ))}
        </Table>
      </Card>
    </div>
  );
}
