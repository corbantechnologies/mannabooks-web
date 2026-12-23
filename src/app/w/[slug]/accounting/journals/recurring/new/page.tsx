"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

import { toInput } from "@/components/journal-form";
import { RecurringJournalForm } from "@/components/recurring-journal-form";
import { ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** A new journal that repeats; ?from=<journal> starts from one already in the books. */
export default function NewRecurringJournalPage() {
  const { slug } = useWorkspace();
  const from = useSearchParams().get("from");
  const entry = useQuery({
    queryKey: ["journal", slug, from], enabled: Boolean(from),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/journals/{id}/", { params: { path: { workspace: slug, id: from! } } })),
  });
  if (from && entry.isLoading) return <Spinner />;
  if (entry.error) return <ErrorState error={entry.error} />;
  const e = entry.data;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/accounting/journals/recurring`} className="text-sm text-stone-500 hover:underline">&larr; Journals that repeat</Link>
      <PageHeader title="Add a journal that repeats" guide="journal-entries" />
      <RecurringJournalForm start={e ? { description: e.description, reference: e.reference ?? "", lines: e.lines.map(toInput) } : undefined} />
    </div>
  );
}
