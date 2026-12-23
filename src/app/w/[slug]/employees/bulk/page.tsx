"use client";

import { useQuery } from "@tanstack/react-query";

import { type BulkColumn, RecordsBulk } from "@/components/records-bulk";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace, wsPath } from "@/lib/workspace";

const TYPES = [
  { id: "permanent", name: "Permanent" }, { id: "contract", name: "Contract" }, { id: "casual", name: "Casual" }, { id: "work_for_hire", name: "Work for hire" }, { id: "volunteer", name: "Volunteer" }, { id: "intern", name: "Intern" },
];

export default function EmployeesBulkPage() {
  const { slug, can } = useWorkspace();
  const departments = useQuery({ queryKey: ["departments", slug], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/departments/", wsPath(slug))) });
  const pay = can("payroll.manage");
  const columns: BulkColumn[] = [
    { key: "first_name", label: "First name", required: true }, { key: "last_name", label: "Last name", required: true }, { key: "phone", label: "Phone" }, { key: "email", label: "Work email", width: "min-w-[13rem]" },
    { key: "national_id", label: "ID number" }, { key: "kra_pin", label: "KRA PIN", upper: true }, { key: "job_title", label: "Job title", width: "min-w-[11rem]" },
    { key: "department_id", label: "Department", type: "select", options: departments.data?.results ?? [], width: "min-w-[11rem]" }, { key: "employment_type", label: "Type", type: "select", options: TYPES, start: "permanent" },
    { key: "hire_date", label: "Started on", type: "date" },
    ...(pay ? [{ key: "basic_salary", label: "Monthly salary", type: "number" as const }] : []),
  ];
  return (
    <RecordsBulk title="Add many employees" guide="employees" one="employee" many="employees" invalidate="employees" back={{ href: `/w/${slug}/employees`, label: "Employees" }} columns={columns}
      note={`Each gets the next staff number.${pay ? " A salary puts them on the payroll." : ""} Bank details, NSSF, SHA, managers and logins are added on each person's page.`}
      send={async (rows) => unwrap(await api.POST("/api/v1/w/{workspace}/employees/bulk/", { ...wsPath(slug), body: { rows: rows.map(({ basic_salary, ...r }) => ({
        ...r, department_id: r.department_id || null, hire_date: r.hire_date || null, employment_type: r.employment_type || "permanent",
        ...(pay && Number(basic_salary) > 0 ? { on_payroll: true, pay_type: "salary", basic_salary } : {}) })) } as never }))} />
  );
}
