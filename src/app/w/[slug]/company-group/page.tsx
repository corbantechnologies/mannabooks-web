"use client";

import { CompanyGroup, StartGroup } from "@/components/company-group";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { useWorkspace } from "@/lib/workspace";

/** The group this company is in; or, when it is in none, starting one with this company as the main one. */
export default function CompanyGroupPage() {
  const { slug, context, can } = useWorkspace();
  const ws = context.workspace;
  if (ws.group_id) return <div className="w-full"><CompanyGroup key={ws.group_id} id={ws.group_id} home={`/w/${slug}/company-group`} /></div>;
  return (
    <div className="w-full">
      <PageHeader title="Start a company group" guide="company-groups"
        description="Own several businesses? Put them in one group to record sales and loans between them once, and to see one profit and loss and balance sheet for all of them." />
      {can("workspace.manage") ? <StartGroup slug={slug} name={ws.name} /> : <Card><EmptyState title="This business isn't in a group">Someone who manages its settings can start one here.</EmptyState></Card>}
    </div>
  );
}
