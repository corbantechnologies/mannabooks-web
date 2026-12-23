"use client";

import { RecordsBulk } from "@/components/records-bulk";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace, wsPath } from "@/lib/workspace";

export default function DepartmentsBulkPage() {
  const { slug } = useWorkspace();
  return (
    <RecordsBulk title="Add many departments" guide="departments" one="department" many="departments" invalidate="departments" back={{ href: `/w/${slug}/departments`, label: "Departments" }}
      columns={[{ key: "name", label: "Name", required: true, width: "min-w-[14rem]" }, { key: "code", label: "Code", upper: true }, { key: "description", label: "Description", width: "min-w-[16rem]" }]}
      note="Open each one afterwards to choose its head, its modules and its people."
      send={async (rows) => unwrap(await api.POST("/api/v1/w/{workspace}/departments/bulk/", { ...wsPath(slug), body: { rows } as never }))} />
  );
}
