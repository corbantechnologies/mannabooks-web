"use client";

import { RecordsBulk } from "@/components/records-bulk";
import { ACCOUNT_TYPES, SUBTYPES } from "@/lib/api/accounting";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace, wsPath } from "@/lib/workspace";

// one list for the type and its kind: "expense:expense"; typing just "Expenses" or "Expense" works too
const KINDS = ACCOUNT_TYPES.flatMap((t) => (SUBTYPES[t.value] ?? []).map((s) => ({ id: `${t.value}:${s.value}`, name: s.label })));

export default function AccountsBulkPage() {
  const { slug } = useWorkspace();
  return (
    <RecordsBulk title="Add many accounts" guide="chart-of-accounts" one="account" many="accounts" invalidate="ledger-accounts" back={{ href: `/w/${slug}/accounting/chart`, label: "Chart of accounts" }}
      columns={[{ key: "code", label: "Code", required: true, width: "w-28" }, { key: "name", label: "Name", required: true, width: "min-w-[16rem]" },
        { key: "kind", label: "Kind", type: "select", options: KINDS, required: true, width: "min-w-[14rem]", errors: ["account_type", "subtype"] }, { key: "description", label: "Description", width: "min-w-[16rem]" }]}
      note="Each account's code must be new. Balances start at nothing: put balances from before MannaBooks under Opening balances."
      send={async (rows) => unwrap(await api.POST("/api/v1/w/{workspace}/ledger-accounts/bulk/", { ...wsPath(slug),
        body: { rows: rows.map(({ kind, ...r }) => ({ ...r, account_type: kind.split(":")[0], subtype: kind.split(":")[1] })) } as never }))} />
  );
}
