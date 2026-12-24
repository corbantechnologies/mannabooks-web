"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useState } from "react";
import toast from "react-hot-toast";

import { MyFaults, useMyAssets } from "@/components/asset-care";
import { CodeScanner } from "@/components/code-scanner";
import { Button, Card, EmptyState, ErrorState, Field, FormError, Input, PageHeader, Select, Spinner, Textarea } from "@/components/ui";
import { sendForm } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

/** Anyone who works here: something is broken. Opens a repair and tells whoever manages the assets. */
function ReportFault() {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const params = useSearchParams();
  const mine = useMyAssets(slug);
  const [assetId, setAssetId] = useState(params.get("asset") ?? "");
  const [typed, setTyped] = useState("");
  const looking = useDeferredValue(typed.trim());
  const [f, setF] = useState({ title: "", problem: "" });
  const [photo, setPhoto] = useState<File | null>(null);
  const [sent, setSent] = useState("");
  const look = async (query: { q?: string; id?: string }) => unwrap(await api.GET("/api/v1/w/{workspace}/assets/lookup/", { params: { path: { workspace: slug }, query } }));
  const found = useQuery({ queryKey: ["asset-lookup", slug, "q", looking], enabled: looking.length >= 2 && !assetId, queryFn: () => look({ q: looking }) });
  const picked = useQuery({ queryKey: ["asset-lookup", slug, assetId], enabled: Boolean(assetId), queryFn: () => look({ id: assetId }) });
  const send = useMutation({
    mutationFn: () => {
      const form = new FormData();
      form.append("asset_id", assetId); form.append("title", f.title); form.append("problem", f.problem);
      if (photo) form.append("photo", photo);
      return sendForm<{ id: string; number: string }>(`/api/v1/w/${slug}/assets/report/`, form);
    },
    onSuccess: (r) => { setSent(r.number); setAssetId(""); setTyped(""); setF({ title: "", problem: "" }); setPhoto(null); void qc.invalidateQueries({ queryKey: ["my-assets", slug] }); void qc.invalidateQueries({ queryKey: ["asset-jobs", slug] }); },
  });
  const scan = async (code: string) => {
    const rows = await look({ q: code }).catch(() => []);
    if (rows.length === 1) { setAssetId(rows[0].id); setSent(""); } else toast.error("That label isn't one of the items you can report on.");
  };
  if (mine.isLoading) return <Spinner />;
  if (mine.error) return <ErrorState error={mine.error} />;
  const d = mine.data!;
  const item = picked.data?.[0];
  return (
    <div className="w-full">
      <PageHeader title="Report a fault" guide="fixed-assets" description="Something broken or not working? Say what it is, and whoever looks after the equipment is told. You hear back when it is fixed." />
      {sent && <p className="mb-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">Reported as {sent}. The people who look after the equipment were told.</p>}
      {!d.can_report ? <Card><EmptyState title="Faults aren't reported here">Tell whoever looks after the equipment.</EmptyState></Card> : (
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
          <Card className="space-y-3 p-4">
            <h2 className="font-semibold">What is broken</h2>
            {assetId ? (picked.isLoading ? <Spinner /> : item ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-stone-200 p-3">
                <div><p className="font-medium">{item.name}</p><p className="text-xs text-stone-500">{[item.number, item.tag, item.place_name].filter(Boolean).join(" · ")}</p>
                  {item.open_jobs.length > 0 && <p className="mt-1 text-sm text-amber-700">Already reported: {item.open_jobs.join(", ")}. Report it again only if this is something else.</p>}</div>
                <button type="button" className="text-sm text-brand-700 underline" onClick={() => setAssetId("")}>Choose another</button>
              </div>
            ) : <p className="text-sm text-amber-700">You can&apos;t report on that item. <button type="button" className="underline" onClick={() => setAssetId("")}>Choose another</button></p>) : <>
              {d.items.length > 0 && <Field label="Something you hold"><Select value="" onChange={(e) => { setAssetId(e.target.value); setSent(""); }}><option value="">Choose</option>{d.items.map((i) => <option key={i.id} value={i.id}>{i.name} ({i.number})</option>)}</Select></Field>}
              {d.can_report_any && <Field label={d.items.length ? "Or anything else" : "Find it"} hint="Its name, or the number on its label."><Input value={typed} placeholder="Printer, FA-0012" onChange={(e) => setTyped(e.target.value)} /></Field>}
              {d.can_report_any && (found.data ?? []).length > 0 && <div className="divide-y divide-stone-100 rounded-md border border-stone-200">
                {found.data!.map((i) => <button key={i.id} type="button" className="block w-full px-3 py-2.5 text-left text-sm hover:bg-stone-50" onClick={() => { setAssetId(i.id); setSent(""); }}><span className="font-medium">{i.name}</span><span className="block text-xs text-stone-500">{[i.number, i.place_name].filter(Boolean).join(" · ")}</span></button>)}</div>}
              {d.can_report_any && looking.length >= 2 && found.isSuccess && !found.data.length && <p className="text-sm text-stone-500">Nothing matches that.</p>}
              <CodeScanner onCode={(c) => void scan(c)} />
            </>}
          </Card>
          <Card className="grid gap-3 p-4 lg:grid-cols-2">
            <Field label="What is wrong"><Input required maxLength={160} value={f.title} placeholder="Won't switch on" onChange={(e) => setF((p) => ({ ...p, title: e.target.value }))} /></Field>
            <Field label="Photo (optional)"><Input type="file" accept="image/*" key={sent} onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} /></Field>
            <div className="lg:col-span-2"><Field label="More about it (optional)"><Textarea rows={3} value={f.problem} placeholder="When it started, what you were doing, any noise or smell" onChange={(e) => setF((p) => ({ ...p, problem: e.target.value }))} /></Field></div>
          </Card>
          <FormError error={send.error} />
          <div className="flex justify-end"><Button type="submit" disabled={!item} loading={send.isPending}>Report it</Button></div>
        </form>
      )}
      {d.faults.length > 0 && <section className="mt-6"><h2 className="mb-2 text-sm font-semibold">Faults you reported</h2><MyFaults faults={d.faults} /></section>}
    </div>
  );
}

export default function ReportFaultPage() {
  return <Suspense><ReportFault /></Suspense>;
}
