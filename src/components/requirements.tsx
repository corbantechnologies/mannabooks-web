"use client";

import Link from "next/link";

import { fmtQty, type Requirement } from "@/lib/api/manufacturing";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

import { Badge, Table, Td } from "./ui";

/** What is needed against what is in stock: short lines in amber, and a way to make a component that has its own recipe. */
export function Requirements({ rows }: { rows: Requirement[] }) {
  const { slug } = useWorkspace();
  return (
    <Table head={["Ingredient", "Needed", "In stock", "Short", "Elsewhere", "On order", "Cost"]}>
      {rows.map((r) => {
        const short = Number(r.short) > 0;
        return (
          <tr key={r.component_id}>
            <Td className="min-w-40">{r.component_name}{short && r.bom_id && <Link className="block text-xs text-brand-700 underline" href={`/w/${slug}/manufacturing/production/new?recipe=${r.bom_id}&quantity=${Math.ceil(Number(r.short))}`}>Make some</Link>}</Td>
            <Td className="whitespace-nowrap text-right font-mono">{fmtQty(r.needed)} {r.unit}</Td>
            <Td className="text-right font-mono">{fmtQty(r.on_hand)}</Td>
            <Td className="text-right font-mono">{short ? <Badge tone="amber">{fmtQty(r.short)}</Badge> : ""}</Td>
            <Td className="text-right font-mono text-stone-500">{Number(r.elsewhere) ? fmtQty(r.elsewhere) : ""}</Td>
            <Td className="text-right font-mono text-stone-500">{Number(r.on_order) ? fmtQty(r.on_order) : ""}</Td>
            <Td className="text-right font-mono">{fmt(r.cost)}</Td>
          </tr>
        );
      })}
    </Table>
  );
}
