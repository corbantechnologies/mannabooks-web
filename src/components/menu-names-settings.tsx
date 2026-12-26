"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, FormError, Input } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { type MenuNames, NAV } from "@/lib/nav";
import { useWorkspace, wsPath } from "@/lib/workspace";

/** What this business calls its menu sections and pages. Everyone in the business sees these names. */
export function MenuNamesSettings() {
  const { slug, context, can } = useWorkspace();
  const qc = useQueryClient();
  const [names, setNames] = useState<MenuNames>(() => ({ ...((context.workspace.menu_names ?? {}) as MenuNames) }));
  const [find, setFind] = useState("");
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/", { ...wsPath(slug), body: { menu_names: names } as never })),
    onSuccess: () => { toast.success("Menu saved for everyone"); void qc.invalidateQueries(); },
  });
  const catalog = new Set((context.addon_catalog as { key: string }[]).map((a) => a.key));
  const q = find.trim().toLowerCase();
  const hit = (label: string, key: string) => !q || label.toLowerCase().includes(q) || (names[key] ?? "").toLowerCase().includes(q);
  const sections = NAV.map((s) => ({ ...s, items: s.items.filter((i) => (i.href !== "/assistant" || catalog.has("assistant")) && (hit(i.label, i.href) || (s.section && hit(s.section, `#${s.section}`)))) }))
    .filter((s) => s.items.length);
  const row = (key: string, label: string, strong = false) => (
    <label key={key} className="grid grid-cols-2 items-center gap-3 px-4 py-1.5 text-sm">
      <span className={strong ? "font-semibold text-stone-900" : "text-stone-700"}>{label}</span>
      <Input value={names[key] ?? ""} maxLength={40} placeholder={label} disabled={!can("workspace.manage")} onChange={(e) => setNames((p) => ({ ...p, [key]: e.target.value }))} />
    </label>
  );
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Card className="p-5">
        <h2 className="font-semibold">Your own names</h2>
        <p className="mt-1 text-sm text-stone-600">Call a menu section or a page what your business calls it, such as <em>Work for hire</em> instead of <em>Service orders</em>. Leave a box empty for the standard name. The menu, the search and the page&apos;s heading change for everyone. Guides, reports and the documents you send keep the standard names.</p>
        <div className="mt-3 max-w-sm"><Input type="search" aria-label="Find a page" placeholder="Find a page" value={find} onChange={(e) => setFind(e.target.value)} /></div>
      </Card>
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {sections.map((s) => (
          <Card key={s.section ?? "top"} className="py-2">
            {s.section ? row(`#${s.section}`, s.section, true) : <p className="px-4 py-1.5 text-sm font-semibold">Top of the menu</p>}
            {s.items.map((i) => row(i.href || "/", i.label))}
          </Card>
        ))}
      </div>
      <FormError error={save.error} />
      {can("workspace.manage") && (
        <div className="sticky bottom-0 z-10 flex justify-end rounded-lg border border-stone-200 bg-white/95 px-4 py-3 backdrop-blur"><Button type="submit" loading={save.isPending}>Save names</Button></div>
      )}
    </form>
  );
}
