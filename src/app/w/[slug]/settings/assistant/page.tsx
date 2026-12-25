"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { Badge, Button, Card, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner } from "@/components/ui";
import { type AssistantStatus, useAssistant } from "@/lib/api/assistant";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type Settings = components["schemas"]["AssistantSettings"];

/** Settings > Assistant: the owner reads what is sent and switches it on; admins set its limits. */
export default function AssistantSettingsPage() {
  const { slug, context, can } = useWorkspace();
  const has = ((context.addons_on ?? []) as string[]).includes("assistant");
  const status = useAssistant(slug, has);
  const q = useQuery({
    queryKey: ["assistant", slug, "settings"], enabled: has && can("workspace.manage"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assistant/settings/", { params: { path: { workspace: slug } } })),
  });
  if (!can("workspace.manage")) return <ErrorState error={new Error("Only people who manage the workspace can open this.")} />;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/settings`} className="text-sm text-stone-500 hover:underline">&larr; Settings</Link>
      <PageHeader title="Assistant" guide="assistant" description="Answers questions about your business and reads receipts into forms. It can look, never change anything." />
      {!has ? (
        <Card className="p-5 text-sm"><p>The Assistant is an extra module. Switch it on in Modules first, then come back to choose what it may do.</p><Link href={`/w/${slug}/modules`} className="mt-3 inline-block"><Button>Open Modules</Button></Link></Card>
      ) : q.isLoading || status.isLoading ? <Spinner /> : q.error || status.error ? <ErrorState error={q.error ?? status.error} /> : <Fields key={String(q.data!.enabled)} initial={q.data!} status={status.data!} />}
    </div>
  );
}

function Fields({ initial, status }: { initial: Settings; status: AssistantStatus }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const [agreed, setAgreed] = useState(false);
  const [f, setF] = useState({
    scope: initial.scope ?? "business", read_receipts: initial.read_receipts ?? true, questions_month: initial.questions_month == null ? "" : String(initial.questions_month),
    questions_day: String(initial.questions_day ?? 50), keep_days: String(initial.keep_days ?? 30),
  });
  const save = useMutation({
    mutationFn: async (body: Record<string, unknown>) => unwrap(await api.PATCH("/api/v1/w/{workspace}/assistant/settings/", { params: { path: { workspace: slug } }, body: body as never })),
    onSuccess: (_, body) => { toast.success("enabled" in body ? (body.enabled ? "The assistant is on" : "The assistant is off") : "Saved"); void qc.invalidateQueries({ queryKey: ["assistant", slug] }); },
  });
  return (
    <div className="space-y-4">
      {!status.set_up && <Card className="border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">MannaBooks hasn&apos;t finished setting the assistant up. You can choose your settings now; it starts working once that is done.</Card>}
      <Card className="space-y-3 p-5">
        <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">What is sent, and to whom</h2><Badge tone={initial.enabled ? "green" : "stone"}>{initial.enabled ? "On" : "Off"}</Badge></div>
        <div className="space-y-2 text-sm text-stone-700">
          <p>The assistant runs on Claude, made by <b>Anthropic</b>, a company in the United States. When someone uses it, MannaBooks sends Anthropic:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>their question, the earlier ones in that conversation, your business&apos;s name and their role;</li>
            <li>the records needed to answer it, such as what customers owe, with names and amounts. Only what that person&apos;s role lets them see;</li>
            <li>the photo or PDF of a receipt or bill they choose to have read.</li>
          </ul>
          <p>Nothing is sent when nobody uses it. Anthropic keeps what it is sent for up to 30 days for safety checks. MannaBooks keeps conversations for the days you set below, and drops a receipt&apos;s photo once it has been read. See the <Link href="/privacy" className="text-brand-700 underline">privacy policy</Link>.</p>
          <p>Answers can be wrong. The links under each answer open the figures it used.</p>
        </div>
        {initial.enabled ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-3">
            <p className="text-sm text-stone-600">Switched on{initial.enabled_by_name ? ` by ${initial.enabled_by_name}` : ""}{initial.enabled_at ? ` on ${fmtDate(initial.enabled_at.slice(0, 10))}` : ""}.</p>
            <Button variant="secondary" loading={save.isPending} onClick={() => save.mutate({ enabled: false })}>Switch it off</Button>
          </div>
        ) : status.is_owner ? (
          <div className="space-y-3 border-t border-stone-100 pt-3">
            <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} /><span>I have read this, and I agree to these records being sent to Anthropic when my team uses the assistant.</span></label>
            <Button disabled={!agreed} loading={save.isPending} onClick={() => save.mutate({ enabled: true, agreed: true })}>Switch it on</Button>
          </div>
        ) : <p className="border-t border-stone-100 pt-3 text-sm text-stone-600">Only an owner can switch it on.</p>}
        <FormError error={save.error} />
      </Card>
      <Card className="p-5">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate({ scope: f.scope, read_receipts: f.read_receipts, questions_month: f.questions_month === "" ? null : Number(f.questions_month), questions_day: Number(f.questions_day), keep_days: Number(f.keep_days) }); }}>
          <h2 className="font-semibold">What it may do</h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <div className="sm:col-span-2 xl:col-span-4"><Field label="Questions it answers"><Select value={f.scope} onChange={(e) => setF({ ...f, scope: e.target.value as typeof f.scope })}><option value="business">About my business, and how to use MannaBooks</option><option value="help">Only how to use MannaBooks (no records are sent)</option></Select></Field></div>
            <Field label="Questions a month" hint={`Blank: all the module gives${status.questions ? ` (${status.questions.used} used)` : ""}`}><Input type="number" min={0} value={f.questions_month} onChange={(e) => setF({ ...f, questions_month: e.target.value })} /></Field>
            <Field label="Questions a day for one person"><Input type="number" required min={1} max={500} value={f.questions_day} onChange={(e) => setF({ ...f, questions_day: e.target.value })} /></Field>
            <Field label="Keep conversations (days)"><Input type="number" required min={1} max={365} value={f.keep_days} onChange={(e) => setF({ ...f, keep_days: e.target.value })} /></Field>
          </div>
          <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={f.read_receipts} onChange={(e) => setF({ ...f, read_receipts: e.target.checked })} /><span><span className="font-medium">Read receipts and bills into the forms</span><span className="block text-xs text-stone-500">For people who can record expenses or enter bills.{status.receipts ? ` ${status.receipts.left} of ${status.receipts.limit} left ${status.receipts.trial ? "in the trial" : "this month"}.` : ""}</span></span></label>
          <p className="text-sm text-stone-600">Who can ask is set in <Link href={`/w/${slug}/roles`} className="text-brand-700 underline">Roles</Link>: the permission is Assistant. Owners, admins and accountants have it.</p>
          <div className="flex justify-end"><Button type="submit" loading={save.isPending}>Save</Button></div>
        </form>
      </Card>
    </div>
  );
}
