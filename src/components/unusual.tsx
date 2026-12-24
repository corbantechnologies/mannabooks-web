"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Button, Card } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace } from "@/lib/workspace";

export type EntryAlert = components["schemas"]["EntryAlert"];
export const documentPath = (type: string, id: string) => (type === "bill" ? `/purchasing/bills/${id}` : `/banking/expenses/${id}`);

/** Before a bill or expense is saved: if something looks unusual, say what and ask. A check that fails never stops the saving. */
export async function saveAnyway(slug: string, body: components["schemas"]["CheckRequest"] | Record<string, unknown>): Promise<boolean> {
  let found: components["schemas"]["Finding"][];
  try {
    found = unwrap(await api.POST("/api/v1/w/{workspace}/unusual-entries/check/", { params: { path: { workspace: slug } }, body: body as never })) as never;
  } catch { return true; }
  if (!found.length) return true;
  return ask(found.map((f) => `${f.title}. ${f.detail}`).join("\n\n"), { title: "Worth a second look", confirmLabel: "Save anyway" });
}

export function useReviewAlert(slug: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: { id: string; status: "fine" | "open"; note?: string }) => unwrap(await api.PATCH("/api/v1/w/{workspace}/unusual-entries/{id}/", {
      params: { path: { workspace: slug, id: v.id } }, body: { status: v.status, ...(v.note !== undefined ? { note: v.note } : {}) } })),
    onSuccess: (_, v) => { toast.success(v.status === "fine" ? "Marked as fine" : "Back on the list"); void qc.invalidateQueries({ queryKey: ["unusual", slug] }); },
    onError: (e) => toast.error(e.message),
  });
}

/** On a bill or an expense: what looks unusual about it, with a button to say it's fine. */
export function UnusualBanner({ docType, id }: { docType: "bill" | "expense"; id: string }) {
  const { slug } = useWorkspace();
  const q = useQuery({
    queryKey: ["unusual", slug, docType, id], retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/unusual-entries/", { params: { path: { workspace: slug }, query: { document_type: docType, object_id: id, status: "open" } } })),
  });
  const review = useReviewAlert(slug);
  const rows = q.data?.results ?? [];
  if (!rows.length) return null;
  return (
    <Card className="mb-4 border-amber-300 bg-amber-50 p-4 print:hidden">
      <h2 className="flex items-center gap-1.5 text-sm font-semibold text-amber-900"><TriangleAlert className="h-4 w-4" /> Worth a second look</h2>
      <ul className="mt-2 space-y-3">
        {rows.map((a) => (
          <li key={a.id} className="flex flex-wrap items-start justify-between gap-2 text-sm text-amber-950">
            <span className="min-w-0 flex-1 basis-64"><b>{a.title}.</b> {a.detail}{a.other_id && <> <Link href={`/w/${slug}${documentPath(a.other_type, a.other_id)}`} className="font-medium underline">Open it</Link></>}</span>
            {a.can_review && <Button variant="secondary" loading={review.isPending && review.variables?.id === a.id} onClick={() => review.mutate({ id: a.id, status: "fine" })}>It&apos;s fine</Button>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
