"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Badge, Button, Card } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { openFile } from "@/lib/download";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

const STATE: Record<string, [string, "stone" | "amber" | "green" | "red"]> = {
  waiting: ["Waiting", "amber"], signed: ["Signed", "green"], declined: ["Declined", "red"], withdrawn: ["Withdrawn", "stone"], expired: ["Link expired", "red"],
};

export function useSigning(slug: string, id: string) {
  return useQuery({
    queryKey: ["document-signing", slug, id],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/{id}/signing/", { params: { path: { workspace: slug, id } } })),
  });
}

/** On a final document: who was asked to sign it online, and where each of them is. */
export function OnlineSigning({ id }: { id: string }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const q = useSigning(slug, id);
  const act = useMutation({
    mutationFn: async (body: { action: "withdraw" | "resend"; request_id?: string }) =>
      unwrap(await api.POST("/api/v1/w/{workspace}/documents/{id}/signing/action/", { params: { path: { workspace: slug, id } }, body })),
    onSuccess: (_, b) => { toast.success(b.action === "resend" ? "A new link is on its way" : "Withdrawn. The links no longer work."); void qc.invalidateQueries({ queryKey: ["document-signing", slug, id] }); },
    onError: (e) => toast.error(e.message),
  });
  const pack = q.data?.pack;
  if (!q.data || (!pack && !q.data.can_send)) return null;
  const again = <Link href={`/w/${slug}/documents/${id}/signing`}><Button variant="secondary">{pack ? "Send again" : "Send to be signed online"}</Button></Link>;
  return (
    <Card className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">Signing online {pack && <Badge tone={pack.status === "complete" ? "green" : pack.status === "open" ? "amber" : pack.status === "declined" ? "red" : "stone"}>{pack.status_label}</Badge>}</h2>
        <div className="flex flex-wrap gap-2">
          {pack?.status === "complete" && <Button onClick={() => void openFile(`/api/backend/api/v1/w/${slug}/documents/${id}/signing/file/`)}>Signed copy</Button>}
          {q.data.can_send && pack?.status === "open" && (
            <Button variant="secondary" loading={act.isPending && act.variables?.action === "withdraw"} onClick={() => void ask("Withdraw this? The links stop working and any signatures so far are set aside.").then((ok) => ok && act.mutate({ action: "withdraw" }))}>Withdraw</Button>
          )}
          {q.data.can_send && pack?.status !== "open" && pack?.status !== "complete" && again}
        </div>
      </div>
      {!pack ? <p className="text-sm text-stone-600">Email a client or supplier a private link to read this and sign it, with no account.</p> : (
        <ul className="divide-y divide-stone-100 text-sm">
          {pack.requests.map((r) => {
            const [label, tone] = STATE[r.state] ?? [r.state, "stone"];
            return (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="min-w-0"><span className="font-medium">{r.name}</span>{r.role && `, ${r.role}`} <span className="break-all text-stone-500">{r.email}</span>
                  <span className="block text-xs text-stone-500">{r.signed_at ? `Signed ${fmtDate(r.signed_at)}` : r.declined_note ? `"${r.declined_note}"` : r.opened_at ? `Opened ${fmtDate(r.opened_at)}, link works until ${fmtDate(r.expires_at)}` : `Not opened yet, link works until ${fmtDate(r.expires_at)}`}</span></span>
                <span className="flex items-center gap-2"><Badge tone={tone}>{label}</Badge>
                  {q.data.can_send && pack.status === "open" && (r.state === "waiting" || r.state === "expired") && <button type="button" className="text-xs text-brand-700 hover:underline" onClick={() => act.mutate({ action: "resend", request_id: r.id })}>Send a new link</button>}</span>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
