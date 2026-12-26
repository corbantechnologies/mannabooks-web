"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Trash2 } from "lucide-react";
import { Suspense } from "react";
import toast from "react-hot-toast";

import { ActionMenu } from "@/components/action-menu";
import { AssistantChat } from "@/components/assistant";
import { ask } from "@/components/confirm";
import { Card, ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useFormParam } from "@/lib/page-form";
import { useWorkspace } from "@/lib/workspace";

function Assistant() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const [current, setCurrent] = useFormParam("c");
  const list = useQuery({
    queryKey: ["assistant", slug, "list"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assistant/conversations/", { params: { path: { workspace: slug }, query: { page_size: 100 } } })),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { await api.DELETE("/api/v1/w/{workspace}/assistant/conversations/{id}/", { params: { path: { workspace: slug, id } } }); return id; },
    onSuccess: (id) => { toast.success("Deleted"); if (id === current) setCurrent(null); void qc.invalidateQueries({ queryKey: ["assistant", slug, "list"] }); },
    onError: (e) => toast.error(e.message),
  });
  const rows = list.data?.results ?? [];
  return (
    <div className="w-full">
      <PageHeader title="Assistant" guide="assistant" description="Ask your books a question. Only you see your conversations."
        actions={<ActionMenu label="Actions" primary actions={[{ label: "New conversation", onClick: () => setCurrent(null) }, { label: "Settings", href: `/w/${slug}/settings/assistant`, hidden: !can("workspace.manage") }]} />} />
      <div className="grid gap-4 lg:grid-cols-[18rem_minmax(0,1fr)]">
        <Card className="h-[calc(100dvh-15rem)] min-h-[26rem] lg:order-2"><AssistantChat key={current ?? "new"} slug={slug} conversationId={current} onConversation={setCurrent} /></Card>
        <Card className="self-start lg:order-1">
          <h2 className="border-b border-stone-100 px-4 py-2 text-sm font-semibold">Your conversations</h2>
          {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? <p className="p-4 text-sm text-stone-500">None yet.</p> : (
            <ul className="max-h-[28rem] divide-y divide-stone-100 overflow-y-auto">
              {rows.map((c) => (
                <li key={c.id} className={clsx("flex items-center gap-1 pr-2", c.id === current && "bg-brand-50")}>
                  <button type="button" className="min-w-0 flex-1 px-4 py-2 text-left text-sm" onClick={() => setCurrent(c.id)}><span className="block truncate">{c.title}</span><span className="block text-xs text-stone-500">{fmtDate(c.last_at.slice(0, 10))}</span></button>
                  <button type="button" aria-label={`Delete ${c.title}`} className="rounded p-1.5 text-stone-400 hover:text-red-600" onClick={() => void ask("Delete this conversation?", { confirmLabel: "Delete", danger: true }).then((ok) => ok && remove.mutate(c.id))}><Trash2 className="h-4 w-4" /></button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/** The assistant's full page: every conversation, and the one open now (?c=<id>). */
export default function AssistantPage() {
  const { context } = useWorkspace();
  if (!((context.addon_catalog ?? []) as { key: string }[]).some((a) => a.key === "assistant")) {
    return <div className="w-full"><PageHeader title="Assistant" /><Card className="p-5 text-sm">The Assistant isn&apos;t available at the moment.</Card></div>;
  }
  return <Suspense><Assistant /></Suspense>;
}
