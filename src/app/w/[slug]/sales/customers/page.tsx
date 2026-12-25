"use client";

import { useQuery } from "@tanstack/react-query";
import { Plus, Rows3, Search, Upload } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import toast from "react-hot-toast";

import { CustomerForm } from "@/components/customer-form";
import { Badge, Button, Card, EmptyState, ErrorState, Input, Modal, PageHeader, Select, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";
import { Pager, usePage } from "@/components/pager";

export default function CustomersPage() {
  const { slug, can, context } = useWorkspace();
  const [search, setSearch] = useState("");
  const [creating, setCreating] = useState(false);
  const [offers, setOffers] = useState("");
  const [listPage, setListPage] = usePage(["customers", slug, "all", search, offers]);
  const list = useQuery({
    queryKey: ["customers", slug, "all", search, offers, listPage],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/customers/", { params: { path: { workspace: slug }, query: { page: listPage, search: search || undefined, offers_ok: offers ? offers === "yes" : undefined, page_size: 200 } } })),
  });
  const rows = list.data?.results ?? [];

  return (
    <div className="w-full">
      <PageHeader
        title="Customers"
        description={`The people and businesses you sell to, and what each owes you (in ${context.workspace.currency}).`}
        guide="customers"
        actions={can("customers.manage") && <div className="flex flex-wrap gap-2"><Link href={`/w/${slug}/data?kind=customers`}><Button variant="secondary"><Upload className="h-4 w-4" /> Import</Button></Link><Link href={`/w/${slug}/sales/customers/bulk`}><Button variant="secondary"><Rows3 className="h-4 w-4" /> Add many</Button></Link><Button onClick={() => setCreating(true)}><Plus className="h-4 w-4" /> New customer</Button></div>}
      />
      <div className="mb-4 flex flex-wrap gap-3">
      <div className="relative w-full max-w-sm">
        <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
        <Input className="pl-9" placeholder="Search name, number, phone, PIN" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div>
      <Select aria-label="Offers" className="w-56" value={offers} onChange={(e) => setOffers(e.target.value)}><option value="">Everyone</option><option value="yes">Happy to receive offers</option><option value="no">Hasn&apos;t agreed to offers</option></Select>
      </div>
      <Card>
        {list.isLoading ? <div className="px-4"><Spinner /></div> : list.error ? <div className="p-4"><ErrorState error={list.error} /></div> : rows.length === 0 ? (
          <EmptyState title={search || offers ? "No customers match" : "No customers yet"} />
        ) : (
          <><Table head={["Number", "Name", "Phone", "KRA PIN", "Balance"]}>
            {rows.map((c) => (
              <tr key={c.id} className="hover:bg-stone-50">
                <Td className="font-mono text-xs">{c.number}</Td>
                <Td><Link href={`/w/${slug}/sales/customers/${c.id}`} className="font-medium hover:underline">{c.name}</Link> {!c.is_active && <Badge>Inactive</Badge>}</Td>
                <Td>{c.phone || "-"}</Td>
                <Td className="font-mono text-xs">{c.kra_pin || "-"}</Td>
                <Td className={`text-right font-mono ${Number(c.balance) < 0 ? "text-emerald-700" : ""}`}>{fmt(c.balance)}</Td>
              </tr>
            ))}
          </Table><Pager page={listPage} setPage={setListPage} count={list.data?.count} pageSize={200} /></>
        )}
      </Card>
      <Modal size="lg" open={creating} title="New customer" onClose={() => setCreating(false)}>
        <CustomerForm onSaved={() => { toast.success("Customer added"); setCreating(false); }} onCancel={() => setCreating(false)} />
      </Modal>
    </div>
  );
}
