"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { Badge, Card, EmptyState, ErrorState, Input, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

const TONE = { create: "green", update: "blue", delete: "red", other: "stone" } as const;

export default function AuditLogPage() {
  const { slug } = useWorkspace();
  const [action, setAction] = useState("");
  const [search, setSearch] = useState("");
  const [listPage, setListPage] = usePage(["audit-logs", slug, action, search]);
  const logs = useQuery({
    queryKey: ["audit-logs", slug, action, search, listPage],
    queryFn: async () =>
      unwrap(
        await api.GET("/api/v1/w/{workspace}/audit-logs/", {
          params: { path: { workspace: slug }, query: { page: listPage, action: (action || undefined) as "create" | "update" | "delete" | "other" | undefined, search: search || undefined } },
        }),
      ),
  });
  const rows = logs.data?.results ?? [];

  return (
    <div className="w-full">
      <PageHeader title="Audit log" description="Every change made in this workspace: who, what and when. It can't be edited." guide="audit-log" />
      <div className="mb-4 flex flex-wrap gap-2">
        <Select className="max-w-40" value={action} onChange={(e) => setAction(e.target.value)}>
          <option value="">All changes</option>
          <option value="create">Created</option>
          <option value="update">Updated</option>
          <option value="delete">Deleted</option>
        </Select>
        <Input className="max-w-xs" placeholder="Search record" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Card>
        {logs.isLoading ? <div className="px-4"><Spinner /></div> : logs.error ? <div className="p-4"><ErrorState error={logs.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No changes found" />
        ) : (
          <><Table head={["When", "Who", "Change", "Record", "Details"]}>
            {rows.map((log) => (
              <tr key={log.id}>
                <Td className="whitespace-nowrap text-xs text-stone-500">{new Date(log.created_at).toLocaleString("en-KE")}</Td>
                <Td>{log.actor_name || "System"}</Td>
                <Td><Badge tone={TONE[log.action]}>{log.action}</Badge></Td>
                <Td><span className="text-stone-500">{log.model.split(".")[1]}</span> {log.object_repr}</Td>
                <Td className="max-w-md text-xs text-stone-600"><Details changes={log.changes} /></Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={logs.data?.count} pageSize={50} /></>
        )}
      </Card>
    </div>
  );
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const LONG = 160, FEW = 6;

/** A value in words. Lists and groups are written out by what's in them, not as code. */
const show = (v: unknown): string => {
  if (v === null || v === undefined || v === "") return "-";
  if (typeof v === "boolean") return v ? "yes" : "no";
  if (Array.isArray(v)) return v.length ? v.map(show).join(", ") : "-";
  if (typeof v === "object") return Object.entries(v).filter(([, x]) => !blank(x) && !(typeof x === "string" && ID.test(x))).map(([k, x]) => `${k.replace(/_/g, " ")} ${show(x)}`).join("; ") || "-";
  return String(v);
};
const blank = (v: unknown): boolean => v === null || v === undefined || v === "" || (typeof v === "object" && Object.keys(v).length === 0);
const isPair = (v: unknown): v is { from?: unknown; to?: unknown } => Boolean(v) && typeof v === "object" && !Array.isArray(v) && ("from" in (v as object) || "to" in (v as object));

/**
 * What changed. An edit records {field: {from, to}}; other entries record whatever explains them (a status, what was sent,
 * a list of amounts), so anything that isn't a from/to pair is shown as it is, never assumed.
 */
function Details({ changes }: { changes: unknown }) {
  const [all, setAll] = useState(false);
  if (!changes || typeof changes !== "object") return changes ? <span>{show(changes)}</span> : null;
  // Short at first: what was filled in, without blanks and record ids. "Show everything" has the entry in full.
  const every = Object.entries(changes as Record<string, unknown>);
  const main = every.filter(([, v]) => isPair(v) || (!blank(v) && !(typeof v === "string" && ID.test(v))));
  const cut = (s: string) => (all || s.length <= LONG ? s : `${s.slice(0, LONG)}…`);
  const rows = all ? every : main.slice(0, FEW);
  const hidden = every.length > rows.length || rows.some(([, v]) => (isPair(v) ? [v.from, v.to] : [v]).some((x) => show(x).length > LONG));
  return (
    <>
      {rows.map(([field, change]) => (
        <div key={field} className="break-words">
          <strong>{field.replace(/_/g, " ")}</strong>: {isPair(change) ? <>{cut(show(change.from))} &rarr; {cut(show(change.to))}</> : cut(show(change))}
        </div>
      ))}
      {(all || hidden) && <button type="button" className="mt-1 text-brand-700 underline" onClick={() => setAll(!all)}>{all ? "Show less" : "Show everything"}</button>}
    </>
  );
}
