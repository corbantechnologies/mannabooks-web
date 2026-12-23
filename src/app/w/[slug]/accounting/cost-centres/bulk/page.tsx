"use client";

import { useQuery } from "@tanstack/react-query";

import { RecordsBulk } from "@/components/records-bulk";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace, wsPath } from "@/lib/workspace";

export default function CostCentresBulkPage() {
  const { slug } = useWorkspace();
  const departments = useQuery({ queryKey: ["departments", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", wsPath(slug))) });
  return (
    <RecordsBulk title="Add many cost centres" guide="cost-centres" one="cost centre" many="cost centres" invalidate="cost-centers" back={{ href: `/w/${slug}/accounting/cost-centres`, label: "Cost centres" }}
      columns={[{ key: "name", label: "Name", required: true, width: "min-w-[14rem]" }, { key: "code", label: "Code", upper: true },
        { key: "department_id", label: "Department", type: "select", options: departments.data?.results ?? [] }, { key: "description", label: "Description", width: "min-w-[16rem]" }]}
      note="Code blank: numbered for you."
      send={async (rows) => unwrap(await api.POST("/api/v1/w/{workspace}/cost-centers/bulk/", { ...wsPath(slug), body: { rows: rows.map((r) => ({ ...r, department_id: r.department_id || null })) } as never }))} />
  );
}
