"use client";

import { useQuery } from "@tanstack/react-query";
import { Network, Plus } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { TopBar } from "@/components/top-bar";
import { Button, Card, EmptyState, ErrorState, Field, Modal, PageHeader, Select, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";

export default function GroupsPage() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [main, setMain] = useState("");
  const list = useQuery({ queryKey: ["groups"], queryFn: async () => unwrap(await api.GET("/api/v1/groups/")) });
  const mine = useQuery({ queryKey: ["group-candidates", "lead"], queryFn: async () => unwrap(await api.GET("/api/v1/groups/candidates/")) });
  const leads = (mine.data ?? []).filter((c) => c.can_lead);
  const member = new Set((mine.data ?? []).map((c) => c.slug));
  const groups = list.data?.results ?? [];
  return (
    <>
      <TopBar />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Link href="/workspaces" className="text-sm text-stone-500 hover:underline">&larr; Your workspaces</Link>
        <PageHeader title="Company groups" guide="company-groups"
          description="Several businesses you own, reported on together: one profit and loss and balance sheet, with what they sell to and lend each other taken out."
          actions={<Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> New group</Button>} />
        {list.isLoading ? <Spinner /> : list.error ? <ErrorState error={list.error} /> : groups.length === 0 ? (
          <Card><EmptyState title="No groups yet">Choose the main company, then add the other businesses.</EmptyState></Card>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {groups.map((g) => (
              <Link key={g.id} href={g.main_slug && member.has(g.main_slug) ? `/w/${g.main_slug}/company-group` : `/groups/${g.id}`}>
                <Card className="flex items-center gap-3 p-4 transition-colors hover:border-brand-600">
                  <span className="flex h-10 w-10 items-center justify-center rounded-md bg-brand-50 text-brand-700"><Network className="h-5 w-5" /></span>
                  <span>
                    <span className="block font-medium text-stone-900">{g.name}</span>
                    <span className="block text-sm text-stone-500">{g.companies.length} {g.companies.length === 1 ? "company" : "companies"} · {g.currency}</span>
                  </span>
                </Card>
              </Link>
            ))}
          </div>
        )}
        <Modal open={open} title="Which is the main company?" onClose={() => setOpen(false)}>
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); router.push(`/w/${main}/company-group`); }}>
            {mine.isLoading ? <Spinner /> : leads.length === 0 ? <p className="text-sm text-stone-600">None of your businesses can start a group: you need to manage its settings, and it can&apos;t already be in one.</p> : (
              <Field label="Main company" hint="The group is started inside it and reports in its currency. You add the others next.">
                <Select required value={main} onChange={(e) => setMain(e.target.value)}><option value="">Choose</option>{leads.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</Select>
              </Field>
            )}
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setOpen(false)}>Cancel</Button><Button type="submit" disabled={!main}>Continue</Button></div>
          </form>
        </Modal>
      </main>
    </>
  );
}
