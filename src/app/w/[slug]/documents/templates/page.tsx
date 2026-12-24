"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { Badge, Button, Card, EmptyState, ErrorState, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import type { DocTemplate } from "@/lib/api/documents";
import { useWorkspace } from "@/lib/workspace";

/** The business's own document templates. */
export default function TemplatesPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const q = useQuery({
    queryKey: ["doc-templates", slug, "all"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/templates/", { params: { path: { workspace: slug } } })) as unknown as DocTemplate[],
  });
  const rows = q.data ?? [];
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/documents`} className="text-sm text-stone-500 hover:underline">&larr; Documents</Link>
      <PageHeader title="Document templates" guide="documents"
        description="Set up each document once: build it here, or upload the Word document you already use. Choose who may use it and who signs it. Admins, owners, finance, HR and heads of department build templates."
        actions={<Link href={`/w/${slug}/documents/templates/new`}><Button>New template</Button></Link>} />
      <Card>
        {q.isLoading ? <div className="p-4"><Spinner /></div> : q.error ? <div className="p-4"><ErrorState error={q.error} /></div> : rows.length === 0 ? (
          <EmptyState title="No templates yet">New template starts from your own Word document, a blank page or a starting point: minutes, a weekly ledger, a cue sheet, a contract or an offer letter.</EmptyState>
        ) : (
          <Table head={["Template", "Kind", "Fields", "Signed by", "Used", ""]}>
            {rows.map((t) => (
              <tr key={t.id} className="cursor-pointer hover:bg-stone-50" onClick={() => router.push(`/w/${slug}/documents/templates/${t.id}`)}>
                <Td className="font-medium">{t.name} {t.is_word && <Badge>Word</Badge>}<span className="block text-xs font-normal text-stone-500">{t.prefix}-…</span></Td>
                <Td>{t.category_label}</Td>
                <Td>{t.fields.length}</Td>
                <Td className="text-sm">{t.signatory_names.join(", ") || "Nobody"}</Td>
                <Td>{t.used}</Td>
                <Td>{!t.is_active && <Badge>Off</Badge>}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
