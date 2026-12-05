"use client";

import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, FileText, Users } from "lucide-react";
import toast from "react-hot-toast";

import { Badge, Button, Card, FormError, PageHeader } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

type Addon = { key: string; label: string; description: string; free_until?: string; includes?: string[] };
const ICONS: Record<string, typeof Users> = { people: Users, documents: FileText };

/** The add-ons a business switches on for itself: each a whole part of MannaBooks, free until its date. */
export default function AddonsPage() {
  const { slug, context, can } = useWorkspace();
  const catalog = (context.addon_catalog ?? []) as unknown as Addon[];
  const on = (context.workspace.addons ?? []) as string[];
  const manage = can("workspace.manage");
  const save = useMutation({
    mutationFn: async (next: string[]) => unwrap(await api.PATCH("/api/v1/w/{workspace}/", { params: { path: { workspace: slug } }, body: { addons: next } as never })),
    onSuccess: () => { toast.success("Saved"); window.location.reload(); },
  });
  const free = (d?: string) => (d ? new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : "");
  return (
    <div className="w-full">
      <PageHeader title="Add-ons" guide="workspace-settings"
        description="Whole parts of MannaBooks you switch on when your business needs them. Switching one off hides it; its records stay and come back when you switch it on again." />
      <div className="grid gap-4 lg:grid-cols-2">
        {catalog.map((a) => {
          const active = on.includes(a.key);
          const Icon = ICONS[a.key] ?? FileText;
          return (
            <Card key={a.key} className={`flex flex-col p-5 ${active ? "border-emerald-300" : ""}`}>
              <div className="flex items-start gap-3">
                <span className="rounded-lg bg-brand-50 p-2 text-brand-700"><Icon className="h-6 w-6" aria-hidden /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold">{a.label}</h2>
                    {active ? <Badge tone="green">On</Badge> : <Badge>Off</Badge>}
                    {a.free_until && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-800">Free until {free(a.free_until)}</span>}
                  </div>
                  <p className="mt-1 text-sm text-stone-600">{a.description}</p>
                </div>
              </div>
              {a.includes && a.includes.length > 0 && (
                <ul className="mt-4 grid gap-1.5 text-sm text-stone-700 sm:grid-cols-2">
                  {a.includes.map((x) => <li key={x} className="flex items-start gap-2"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" aria-hidden />{x}</li>)}
                </ul>
              )}
              <div className="mt-auto flex justify-end pt-5">
                {manage ? (
                  <Button variant={active ? "secondary" : "primary"} loading={save.isPending}
                    onClick={() => save.mutate(active ? on.filter((x) => x !== a.key) : [...on, a.key])}>{active ? "Switch off" : `Switch on ${a.label}`}</Button>
                ) : <p className="text-xs text-stone-500">{active ? "Switched on for your business." : "Ask an admin to switch it on."}</p>}
              </div>
            </Card>
          );
        })}
      </div>
      <FormError error={save.error} />
      <p className="mt-4 text-xs text-stone-500">More add-ons are on the way.</p>
    </div>
  );
}
