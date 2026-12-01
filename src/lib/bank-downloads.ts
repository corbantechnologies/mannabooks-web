import { api, unwrap } from "@/lib/api/client";
import { downloadCsv } from "@/lib/format";

/** Downloads for checking the books against the bank and suppliers: what was imported, matched and reconciled. */

const STATUS: Record<string, string> = { unmatched: "To match", matched: "Matched", excluded: "Ignored" };

/** Every imported statement line of a bank account (all pages), with whether and what it was matched to. */
export async function downloadStatementLines(slug: string, accountId: string, accountName: string, status = "") {
  const rows: (string | number)[][] = [["Date", "Description", "Reference", "Money in", "Money out", "Status", "Matched to"]];
  for (let page = 1; page < 100; page++) {
    const r = unwrap(await api.GET("/api/v1/w/{workspace}/statement-lines/", {
      params: { path: { workspace: slug }, query: { bank_account: accountId, status: (status || undefined) as never, page_size: 200, page } as never },
    }));
    for (const l of r.results) {
      const amount = Number(l.amount);
      rows.push([l.line_date, l.description, l.reference ?? "", amount > 0 ? amount.toFixed(2) : "", amount < 0 ? (-amount).toFixed(2) : "",
        STATUS[l.status ?? "unmatched"] ?? l.status ?? "", (l.matched_to as { description?: string } | null)?.description ?? ""]);
    }
    if (!r.next) break;
  }
  downloadCsv(`${accountName} statement lines${status ? ` (${STATUS[status] ?? status})` : ""}.csv`, rows);
}

/** A reconciliation: its balances, then every transaction in the books up to the statement date, ticked (cleared) or not. */
export async function downloadReconciliation(slug: string, id: string) {
  const path = { params: { path: { workspace: slug, id } } };
  const r = unwrap(await api.GET("/api/v1/w/{workspace}/reconciliations/{id}/", path));
  const lines = unwrap(await api.GET("/api/v1/w/{workspace}/reconciliations/{id}/lines/", path));
  const rows: (string | number)[][] = [
    [`Reconciliation of ${r.bank_account_name}`, `Statement of ${r.statement_date}`, r.status === "completed" ? "Completed" : "In progress"],
    ["Last reconciled balance", Number(r.opening_balance).toFixed(2)],
    ["Cleared per the books", Number(r.cleared_balance).toFixed(2)],
    ["Statement balance", Number(r.statement_balance).toFixed(2)],
    ["Difference", Number(r.difference).toFixed(2)],
    [],
    ["On the statement (ticked)", "Date", "Description", "Reference", "Money in", "Money out"],
    ...lines.map((l) => [l.cleared ? "Yes" : "No", l.date, l.description, l.reference ?? "",
      Number(l.money_in) ? Number(l.money_in).toFixed(2) : "", Number(l.money_out) ? Number(l.money_out).toFixed(2) : ""]),
  ];
  downloadCsv(`Reconciliation ${r.bank_account_name} ${r.statement_date}.csv`, rows);
}
