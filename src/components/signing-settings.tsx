"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, Field, FormError, Input } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace } from "@/lib/workspace";

type Rules = components["schemas"]["SigningSettings"];

/** How clients sign documents online: how long links work, the code, and what counts as a signature. */
export function SigningSettings() {
  const { slug, context } = useWorkspace();
  const on = ((context.addons_on ?? []) as string[]).includes("documents");
  const q = useQuery({
    queryKey: ["signing-settings", slug], enabled: on,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/signing-settings/", { params: { path: { workspace: slug } } })),
  });
  return on && q.data ? <Rows start={q.data} /> : null;
}

function Rows({ start }: { start: Rules }) {
  const { slug, can } = useWorkspace();
  const [f, setF] = useState({ days_valid: String(start.days_valid ?? 14), remind_after: String(start.remind_after ?? 3), require_code: start.require_code ?? true, allow_typed: start.allow_typed ?? true, allow_drawn: start.allow_drawn ?? true });
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/documents/signing-settings/", { params: { path: { workspace: slug } }, body: { ...f, days_valid: Number(f.days_valid), remind_after: Number(f.remind_after) } })),
    onSuccess: () => toast.success("Saved"),
  });
  const tick = (k: "require_code" | "allow_typed" | "allow_drawn", label: string) => (
    <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5" checked={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.checked })} /> {label}</label>
  );
  return (
    <Card className="p-5">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <h2 className="font-semibold">Signing online</h2>
        <p className="text-sm text-stone-600">For documents you send to clients and suppliers to sign by a private link.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Days a link works"><Input type="number" min={1} max={180} required value={f.days_valid} onChange={(e) => setF({ ...f, days_valid: e.target.value })} /></Field>
          <Field label="Remind them every so many days" hint="0: never"><Input type="number" min={0} max={60} required value={f.remind_after} onChange={(e) => setF({ ...f, remind_after: e.target.value })} /></Field>
        </div>
        {tick("require_code", "Ask for a code sent to their email before they can read or sign. Keep this on: it shows the signature came from that person's email.")}
        {tick("allow_typed", "They may type their name as their signature")}
        {tick("allow_drawn", "They may draw their signature")}
        <FormError error={save.error} />
        {can("documents.manage") && <Button type="submit" loading={save.isPending}>Save</Button>}
      </form>
    </Card>
  );
}
