/** Turning a CSV or Excel file's rows into rows of the bulk money pages. Nothing here talks to the server. */
import { toAmount, toIsoDate } from "@/lib/api/banking";

export type FileData = { name: string; headers: string[]; rows: string[][] };

export type FileColumns = {
  date: string; name: string; amount: string; money: string; kind: string; bank: string; item: string; quantity: string; account: string; vat: string;
  reference: string; description: string; invoice: string; etims: string;
};

export type FileRow = {
  date: string; name: string; amount: string; payOnly: boolean | null; bank: string; item: string; quantity: string; account: string; vat: string;
  reference: string; description: string; invoice: string; etims: string;
};

export function guessFileColumns(headers: string[], into: boolean): FileColumns {
  const taken = new Set<string>();
  const find = (...tries: RegExp[]) => {
    for (const re of tries) {
      const h = headers.find((x) => !taken.has(x) && re.test(x));
      if (h) { taken.add(h); return h; }
    }
    return "";
  };
  // the most particular first, so "Their eTIMS CU invoice no." isn't taken as the invoice number, or "Income account" as the bank
  const etims = find(/etims|cu inv/i);
  const date = find(/^date$/i, /payment date|transaction date|value date|completion time/i, /date|time/i);
  const money = into ? find(/paid in|money in|credit|deposit/i) : find(/withdrawn|money out|paid out|debit|withdrawal/i);
  const amount = money ? "" : find(/^amount/i, /amount|total|value|kes|ksh/i);
  const account = find(/(income|expense|ledger) account|what for|category/i);
  const bank = find(/received into|paid from|bank account|^bank$|paid into/i);
  const invoice = into ? "" : find(/invoice|bill no/i);
  const name = find(into ? /customer|client|^from$|payer|received from/i : /supplier|vendor|payee|paid to|^to$/i, /^name$|name|other party/i);
  const kind = find(/what it was|^type$|^kind$/i);
  const item = find(/^item|product/i);
  const quantity = find(/quantity|^qty/i);
  const vat = find(/^vat|^tax/i);
  const reference = find(/^ref|receipt no|reference|cheque|transaction (code|id)|mpesa code|m-pesa code/i);
  const description = find(/description|details|narration|particulars|notes?$/i);
  return { date, name, amount, money, kind, bank, item, quantity, account, vat, reference, description, invoice, etims };
}

/** A date that exists: 13/25/2026 (month first) is refused rather than guessed. */
export function realDate(value: string): string {
  const iso = toIsoDate(value ?? "");
  if (!iso) return "";
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : "";
}

/** The rows for this direction. A file with money both ways (a bank statement) gives only this page's side; `skipped` counts the rest. */
export function readFileRows(data: FileData, cols: FileColumns, into: boolean): { rows: FileRow[]; skipped: number } {
  const at = (row: string[], column: string) => (column ? (row[data.headers.indexOf(column)] ?? "").trim() : "");
  const amounts = data.rows.map((r) => toAmount(at(r, cols.money || cols.amount)));
  const signed = !cols.money && amounts.some((n) => n < 0) && amounts.some((n) => n > 0);
  const rows: FileRow[] = [];
  let skipped = 0;
  data.rows.forEach((r, i) => {
    const n = amounts[i];
    if (signed && (into ? n < 0 : n > 0)) { skipped++; return; }
    if (/delete this row/i.test(r.join(" "))) { skipped++; return; } // the template's example
    const raw = at(r, cols.money || cols.amount);
    const name = at(r, cols.name);
    if (!n && ((cols.money && !raw) || (!raw && !name && !at(r, cols.date)) || (cols.money && Number(raw.replace(/[,\s]/g, "")) === 0))) { skipped++; return; } // the other side, or an empty line
    const kind = at(r, cols.kind).toLowerCase();
    rows.push({
      date: realDate(at(r, cols.date)), name, amount: n ? Math.abs(n).toFixed(2).replace(/\.00$/, "") : "",
      payOnly: kind ? /payment|older|advance|deposit|balance/.test(kind) : null,
      bank: at(r, cols.bank), item: at(r, cols.item), quantity: at(r, cols.quantity).replace(/,/g, ""), account: at(r, cols.account), vat: at(r, cols.vat),
      reference: at(r, cols.reference).slice(0, 60), description: at(r, cols.description).slice(0, 255), invoice: at(r, cols.invoice).slice(0, 60), etims: at(r, cols.etims).slice(0, 60),
    });
  });
  return { rows, skipped };
}

/** The one record a file's words mean: the same name or code (any case), else the only one that starts with or contains them. */
export function matchByName<T extends { id: string; name: string; code?: string }>(list: T[], words: string): T | undefined {
  const w = words.trim().toLowerCase().replace(/\s+/g, " ");
  if (!w) return undefined;
  const exact = list.find((x) => x.name.trim().toLowerCase().replace(/\s+/g, " ") === w || x.code?.toLowerCase() === w || `${x.code} ${x.name}`.toLowerCase() === w);
  if (exact) return exact;
  const code = w.match(/^(\d{3,6})\b/)?.[1];
  return code ? list.find((x) => x.code === code) : undefined;
}

/** "16%", "16", "VAT 16%", "yes" -> the VAT rate; "no", "0", blank -> none. Undefined: words that match no rate. */
export function matchVat<T extends { id: string; name: string; rate?: string | number; is_default?: boolean }>(rates: T[], words: string): T | null | undefined {
  const w = words.trim().toLowerCase();
  if (!w || /^(no|none|n|0%?|no vat|exempt)$/.test(w)) return rates.find((r) => r.name.toLowerCase() === w) ?? null;
  const named = rates.find((r) => r.name.toLowerCase() === w);
  if (named) return named;
  if (/^(yes|y|vat|vatable)$/.test(w)) return rates.find((r) => r.is_default) ?? rates.find((r) => Number(r.rate) > 0);
  const n = Number(w.match(/\d+(\.\d+)?/)?.[0] ?? NaN);
  return rates.find((r) => Number(r.rate) === n && n > 0);
}
