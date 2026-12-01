"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Badge, Button, Field, FormError, Input, Modal, Select, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace } from "@/lib/workspace";

type Register = components["schemas"]["RegisterType"];

/** A register's name, description, seats and up to eight fields of its own. */
export function RegisterSettings({ reg, onClose }: { reg: Register; onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const router = useRouter();
  const [f, setF] = useState({ name: reg.name, description: reg.description ?? "", has_seats: reg.has_seats ?? false, is_active: reg.is_active ?? true });
  const [rows, setRows] = useState((reg.fields ?? []).map((x) => ({ key: x.key ?? "", label: x.label, kind: x.kind, options: (x.options ?? []).join(", ") })));
  const done = () => { void qc.invalidateQueries({ queryKey: ["registers", slug] }); onClose(); };
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/registers/{id}/", {
      params: { path: { workspace: slug, id: reg.id } },
      body: { ...f, fields: rows.filter((r) => r.label.trim()).map((r) => ({ key: r.key, label: r.label, kind: r.kind, ...(r.kind === "choice" ? { options: r.options.split(",").map((o) => o.trim()).filter(Boolean) } : {}) })) },
    })),
    onSuccess: () => { toast.success("Saved"); done(); },
  });
  const remove = useMutation({
    mutationFn: async () => unwrap(await api.DELETE("/api/v1/w/{workspace}/registers/{id}/", { params: { path: { workspace: slug, id: reg.id } } })),
    onSuccess: () => { router.replace(`/w/${slug}/registers`); done(); },
  });
  return (
    <Modal open title={`${reg.name}: settings`} onClose={onClose} size="lg">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Name"><Input required maxLength={80} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Status"><Select value={f.is_active ? "on" : "off"} onChange={(e) => setF({ ...f, is_active: e.target.value === "on" })}><option value="on">In use</option><option value="off">Switched off (items kept)</option></Select></Field>
        </div>
        <Field label="Description"><Textarea rows={2} maxLength={255} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={f.has_seats} onChange={(e) => setF({ ...f, has_seats: e.target.checked })} /> Items have seats (logins, licences)</label>
        <div>
          <p className="mb-1 text-sm font-medium">Its own fields (at most eight)</p>
          <div className="space-y-2">
            {rows.map((r, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <Input className="w-56" placeholder="Field name" maxLength={60} value={r.label} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
                <Select className="w-32" value={r.kind} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, kind: e.target.value as typeof r.kind } : x)))}>
                  <option value="text">Text</option><option value="number">Number</option><option value="date">Date</option><option value="choice">Choice</option>
                </Select>
                {r.kind === "choice" && <Input className="w-56" placeholder="Choices, comma separated" value={r.options} onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, options: e.target.value } : x)))} />}
                <button type="button" className="text-xs text-red-600 hover:underline" onClick={() => setRows(rows.filter((_, j) => j !== i))}>Remove</button>
              </div>
            ))}
            {rows.length < 8 && <button type="button" className="text-sm text-brand-700 hover:underline" onClick={() => setRows([...rows, { key: "", label: "", kind: "text", options: "" }])}>+ Add a field</button>}
          </div>
        </div>
        <FormError error={save.error ?? remove.error} />
        <div className="flex flex-wrap justify-between gap-2">
          <Button type="button" variant="secondary" loading={remove.isPending} onClick={async () => { if (await ask(`Delete ${reg.name}? Only an empty register can be deleted.`, { confirmLabel: "Delete", danger: true })) remove.mutate(); }}>Delete</Button>
          <div className="flex gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </div>
      </form>
    </Modal>
  );
}

/** An item's status as a coloured badge: in use, to buy, being repaired, ended or disposed. */
export function StatusBadge({ status, label }: { status: string; label: string }) {
  const tone = status === "active" ? "green" : status === "planned" ? "blue" : status === "repair" ? "amber" : "stone";
  return <Badge tone={tone}>{label}</Badge>;
}
