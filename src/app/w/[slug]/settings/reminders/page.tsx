"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";

import { Badge, Button, Card, ErrorState, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

const CHANNELS: [string, string][] = [["email", "Email and the bell"], ["digest", "Morning digest"], ["app", "Only the bell"], ["off", "Off"]];
const LABEL = Object.fromEntries(CHANNELS);
const HOURS = Array.from({ length: 24 }, (_, h) => h);

type Kind = { kind: string; label: string; module: string; default_channel: string; channel: string; send_hour: number | null; staff_channel: string | null; sent_month: number; held: number };

export default function ReminderSettingsPage() {
  const { slug, can } = useWorkspace();
  const qc = useQueryClient();
  const manage = can("workspace.manage");
  const q = useQuery({
    queryKey: ["reminder-settings", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/reminder-settings/", { params: { path: { workspace: slug } } })),
  });
  const change = useMutation({
    mutationFn: async (body: { kind: string; channel: string; send_hour: number | null }) =>
      unwrap(await api.PATCH("/api/v1/w/{workspace}/reminder-settings/", { params: { path: { workspace: slug } }, body: body as never })),
    onSuccess: (data) => { qc.setQueryData(["reminder-settings", slug], data); toast.success("Saved"); },
    onError: (e) => toast.error(e.message),
  });
  const sendHeld = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/reminder-settings/send-held/", { params: { path: { workspace: slug } } })),
    onSuccess: (r) => { toast.success(`${r.sent} sent`); void qc.invalidateQueries({ queryKey: ["reminder-settings", slug] }); },
    onError: (e) => toast.error(e.message),
  });
  const d = q.data;
  const kinds = (d?.kinds ?? []) as Kind[];
  const held = kinds.reduce((n, k) => n + k.held, 0);
  return (
    <div className="w-full space-y-4">
      <PageHeader title="Reminders and emails"
        description="Choose how your team gets each kind of automatic reminder: by email, once a morning in a digest, only in the bell, or not at all. Everything except Off is always in the bell. Sign-in, invitation and billing emails always go."
        guide="workspace-settings"
        actions={manage && held > 0 && <Button variant="secondary" loading={sendHeld.isPending} onClick={() => sendHeld.mutate()}>Send waiting emails now</Button>} />
      {q.isLoading ? <Spinner /> : q.error ? <ErrorState error={q.error} /> : d && (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Card className="p-4"><p className="text-xs text-stone-500">Automatic emails this month</p>
              <p className="break-words text-xl tabular-nums sm:text-2xl">{d.used_month}{d.allowance != null && <span className="text-base text-stone-500"> of {d.allowance}</span>}</p>
              {d.allowance != null && d.used_month >= d.allowance && <p className="mt-1 text-xs text-amber-700">Used up: the rest of this month&apos;s reminders are in the bell only.</p>}
            </Card>
            <Card className="p-4"><p className="text-xs text-stone-500">Waiting to go out</p><p className="break-words text-xl tabular-nums sm:text-2xl">{held}</p>
              <p className="mt-1 text-xs text-stone-500">For the morning digest or your send time</p></Card>
          </div>
          <Card>
            <Table head={["Reminder", "Module", "How it goes", "Send from", "This month", "Waiting"]}>
              {kinds.map((k) => (
                <tr key={k.kind} className="hover:bg-stone-50">
                  <Td>{k.label}{k.staff_channel && <div className="mt-1"><Badge tone="amber">MannaBooks set: {LABEL[k.staff_channel] ?? k.staff_channel}</Badge></div>}</Td>
                  <Td className="capitalize">{k.module}</Td>
                  <Td>
                    <Select className="min-w-44" value={k.channel} disabled={!manage || change.isPending}
                      onChange={(e) => change.mutate({ kind: k.kind, channel: e.target.value, send_hour: k.send_hour })}>
                      {CHANNELS.map(([v, l]) => <option key={v} value={v}>{l}{v === k.default_channel ? " (usual)" : ""}</option>)}
                    </Select>
                  </Td>
                  <Td>
                    <Select className="min-w-32" value={k.send_hour ?? ""} disabled={!manage || change.isPending || k.channel !== "email"}
                      title="Emails ready earlier wait until this hour; ones ready later go at once"
                      onChange={(e) => change.mutate({ kind: k.kind, channel: k.channel, send_hour: e.target.value === "" ? null : Number(e.target.value) })}>
                      <option value="">When ready</option>
                      {HOURS.map((h) => <option key={h} value={h}>{String(h).padStart(2, "0")}:00</option>)}
                    </Select>
                  </Td>
                  <Td className="text-right tabular-nums">{k.sent_month}</Td>
                  <Td className="text-right tabular-nums">{k.held}</Td>
                </tr>
              ))}
            </Table>
          </Card>
          <p className="text-xs text-stone-500">Each person can also stop reminder emails for themselves under their name in the top bar; the bell still shows everything.</p>
        </>
      )}
    </div>
  );
}
