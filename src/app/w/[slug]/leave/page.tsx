"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Settings2 } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";

import { AsPage, Badge, Button, Card, EmptyState, Field, FormError, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { LEAVE_STATUS } from "@/lib/api/people";
import { fmtDate } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";
import { useFormFlag } from "@/lib/page-form";
import { Pager, usePage } from "@/components/pager";

export default function LeavePage() {
  const { slug, can } = useWorkspace();
  const [status, setStatus] = useState("pending");
  const [listPage, setListPage] = usePage(["leave-requests", slug, status]);
  const list = useQuery({
    queryKey: ["leave-requests", slug, status, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/leave-requests/", { params: { path: { workspace: slug }, query: { page: listPage, status: (status || undefined) as never, page_size: 200 } } })),
  });
  const balances = useQuery({
    queryKey: ["leave-balances", slug, "all"], enabled: can("leave.view") || can("leave.approve"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/leave-requests/balances/", { params: { path: { workspace: slug }, query: { all: true } } })),
  });
  const act = useMutation({
    mutationFn: async ({ id, action }: { id: string; action: "approve" | "decline" }) => unwrap(await api.POST("/api/v1/w/{workspace}/leave-requests/{id}/action/", { params: { path: { workspace: slug, id } }, body: { action } })),
    onSuccess: (r) => toast.success(`${r.employee_name}: ${LEAVE_STATUS[r.status ?? "pending"].label.toLowerCase()}`),
    onError: (e) => toast.error(e.message),
  });
  void wsPath;
  const [rules, setRules] = useFormFlag("rules");
  const rows = list.data?.results ?? [];
  if (rules) {
    return <AsPage guide="leave"><LeaveRules onClose={() => setRules(false)} /></AsPage>;
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Leave" description="Requests from your team. Supervisors decide for the people who report to them; department heads for their department." guide="leave"
        actions={can("leave.approve") ? <Button variant="secondary" onClick={() => setRules(true)}><Settings2 className="h-4 w-4" /> Leave rules</Button> : undefined} />
      <div className="w-56"><Select value={status} onChange={(e) => setStatus(e.target.value)}><option value="pending">Waiting for approval</option><option value="approved">Approved</option><option value="rejected">Declined</option><option value="">All</option></Select></div>
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : rows.length === 0 ? <EmptyState title="Nothing here" /> : (
          <><Table head={["Employee", "Leave", "From", "To", "Days", "Reason", "Status", ""]}>
            {rows.map((r) => (
              <tr key={r.id}>
                <Td className="font-medium">{r.employee_name}</Td><Td>{r.leave_type_label}{r.short_notice && <span className="block"><Badge tone="amber">Short notice</Badge></span>}</Td><Td>{fmtDate(r.start_date)}</Td><Td>{fmtDate(r.end_date)}</Td>
                <Td className="text-right">{Number(r.days)}</Td><Td className="max-w-xs text-stone-600">{r.reason}</Td>
                <Td><Badge tone={LEAVE_STATUS[r.status ?? "pending"].tone}>{LEAVE_STATUS[r.status ?? "pending"].label}</Badge></Td>
                <Td className="whitespace-nowrap">{r.can_decide && <>
                  <Button variant="ghost" className="px-2 py-1 text-green-700" onClick={() => act.mutate({ id: r.id, action: "approve" })}>Approve</Button>
                  <Button variant="ghost" className="px-2 py-1 text-red-600" onClick={() => act.mutate({ id: r.id, action: "decline" })}>Decline</Button>
                </>}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={200} /></>
        )}
      </Card>
      {(balances.data ?? []).length > 0 && (
        <div>
          <h2 className="mb-2 text-sm font-semibold">Annual leave this year</h2>
          <Card>
            <Table head={["Employee", "Entitled", "Taken", "Booked", "Left"]}>
              {balances.data!.map((b) => <tr key={b.employee_id}><Td>{b.employee_name}</Td><Td className="text-right">{Number(b.entitlement)}</Td><Td className="text-right">{Number(b.taken)}</Td><Td className="text-right">{Number(b.pending)}</Td><Td className="text-right font-semibold">{Number(b.remaining)}</Td></tr>)}
            </Table>
          </Card>
        </div>
      )}
    </div>
  );
}

/** The business's leave rules, set by HR: how much notice each kind of leave needs, and what happens with less. */
function LeaveRules({ onClose }: { onClose: () => void }) {
  const { slug } = useWorkspace();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["leave-settings", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/leave-requests/settings/", wsPath(slug))) });
  const [days, setDays] = useState<Record<string, string> | null>(null);
  const [mode, setMode] = useState<"allow" | "block" | null>(null);
  const d = q.data;
  const shown = days ?? Object.fromEntries((d?.types ?? []).map((t) => [t.key, String(d?.notice_days?.[t.key] ?? "")]));
  const save = useMutation({
    mutationFn: async () => unwrap(await api.PATCH("/api/v1/w/{workspace}/leave-requests/settings/", {
      ...wsPath(slug), body: { notice_days: Object.fromEntries(Object.entries(shown).map(([k, v]) => [k, Number(v) || 0])), short_notice: mode ?? d?.short_notice } as never,
    })),
    onSuccess: (r) => { qc.setQueryData(["leave-settings", slug], r); toast.success("Leave rules saved"); onClose(); },
  });
  return (
    <Modal open title="Leave rules" onClose={onClose}>
      {!d ? <Spinner /> : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
          <p className="text-sm text-stone-600">How many days ahead each kind of leave must be asked for. Blank or 0: no notice needed.</p>
          <div className="grid grid-cols-2 gap-x-4 gap-y-2">
            {d.types.map((t) => (
              <Field key={t.key} label={t.label}>
                <Input type="number" min="0" max="365" inputMode="numeric" placeholder="0" value={shown[t.key] ?? ""} onChange={(e) => setDays({ ...shown, [t.key]: e.target.value })} />
              </Field>
            ))}
          </div>
          <Field label="When someone asks with less notice">
            <Select value={mode ?? d.short_notice} onChange={(e) => setMode(e.target.value as "allow" | "block")}>
              <option value="allow">Allow it with a reason, marked short notice for the approver</option>
              <option value="block">Don&apos;t allow it (HR can still enter it)</option>
            </Select>
          </Field>
          <FormError error={save.error} />
          <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Save</Button></div>
        </form>
      )}
    </Modal>
  );
}
