"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { Folder, FolderPlus, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import toast from "react-hot-toast";

import { ask } from "@/components/confirm";
import { Badge, Button, Card, EmptyState, Field, FormError, Input, Modal, PageHeader, Spinner, Table, Td } from "@/components/ui";
import { sendForm } from "@/lib/api/assets";
import { api, unwrap } from "@/lib/api/client";
import { fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

type FolderRow = { id: string; name: string; kind: string; kind_label: string; parent_id: string | null; files: number };
type FileRow = { id: string; folder_id: string; folder_name: string; name: string; size: number; content_type: string; version: number; expires_on: string | null;
  tags: string; notes: string; uploaded_by: string; state: "valid" | "expiring" | "expired" | "no_expiry"; created_at: string; updated_at: string };
type Opened = { folder: FolderRow; trail: { id: string; name: string }[]; can_add: boolean; children: FolderRow[]; files: FileRow[] };

const size = (b: number) => (b > 1024 ** 3 ? `${(b / 1024 ** 3).toFixed(1)} GB` : b > 1024 ** 2 ? `${(b / 1024 ** 2).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const STATE: Record<FileRow["state"], [string, "green" | "amber" | "red" | "stone"] | null> = {
  valid: null, no_expiry: null, expiring: ["Runs out soon", "amber"], expired: ["Expired", "red"],
};

/** The document library: Company, departments, projects and employee files, each with folders and files inside. */
export default function LibraryPage() {
  const { slug } = useWorkspace();
  const router = useRouter();
  const params = useSearchParams();
  const open = params.get("folder");
  const [search, setSearch] = useState("");
  const [uploading, setUploading] = useState<{ replaces?: FileRow } | null>(null);
  const [naming, setNaming] = useState(false);
  const base = `/api/v1/w/${slug}/documents/library`;
  const tops = useQuery({
    queryKey: ["library", slug, "tops"],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/library/folders/", { params: { path: { workspace: slug } } })) as unknown as { folders: FolderRow[]; used: number; limit: number },
  });
  const folder = useQuery({
    queryKey: ["library", slug, "folder", open], enabled: Boolean(open),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/library/folders/{id}/", { params: { path: { workspace: slug, id: open! } } })) as unknown as Opened,
  });
  const found = useQuery({
    queryKey: ["library", slug, "search", search], enabled: search.trim().length > 1,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/library/search/", { params: { path: { workspace: slug }, query: { q: search } as never } })) as unknown as FileRow[],
  });
  const expiring = useQuery({
    queryKey: ["library", slug, "expiring"], enabled: !open,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/documents/library/search/", { params: { path: { workspace: slug }, query: { expiring: true } as never } })) as unknown as FileRow[],
  });
  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await api.DELETE("/api/v1/w/{workspace}/documents/library/files/{id}/", { params: { path: { workspace: slug, id } } })),
    onSuccess: () => { toast.success("Deleted. It can be brought back for 30 days."); void folder.refetch(); }, onError: (e) => toast.error(e.message),
  });
  const go = (id: string | null) => router.push(`/w/${slug}/documents/library${id ? `?folder=${id}` : ""}`);
  const groups: [string, FolderRow[]][] = [["Company", []], ["Departments", []], ["Projects", []], ["Employee files", []]];
  for (const f of tops.data?.folders ?? []) groups[{ company: 0, department: 1, project: 2, employee: 3 }[f.kind as "company"] ?? 0][1].push(f);
  const pct = tops.data ? Math.min(100, Math.round((tops.data.used / tops.data.limit) * 100)) : 0;
  return (
    <div className="w-full space-y-4">
      <Link href={`/w/${slug}/documents`} className="text-sm text-stone-500 hover:underline">&larr; Documents</Link>
      <PageHeader title="Document library" guide="documents"
        description="Policies, contracts, certificates, permits and scanned forms, kept by company, department, project and employee. Uploading over a file keeps the old version; files that run out are flagged 30 days ahead." />
      <div className="flex flex-wrap items-center gap-3">
        <div className="w-full max-w-sm"><Input placeholder="Search files by name, tag or note" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        {tops.data && <span className="text-xs text-stone-500">Storage: {size(tops.data.used)} of {size(tops.data.limit)} ({pct}%)</span>}
      </div>
      {search.trim().length > 1 ? (
        <Files rows={found.data ?? []} loading={found.isLoading} base={base} showFolder onOpenFolder={go} />
      ) : !open ? (
        <>
          {(expiring.data ?? []).length > 0 && (
            <Card className="border-amber-200 p-4">
              <p className="mb-2 text-sm font-semibold text-amber-900">Expired or running out within 30 days</p>
              <Files rows={expiring.data ?? []} base={base} showFolder onOpenFolder={go} bare />
            </Card>
          )}
          {tops.isLoading ? <Spinner /> : groups.filter(([, list]) => list.length).map(([title, list]) => (
            <section key={title}>
              <h2 className="mb-2 text-sm font-semibold text-stone-600">{title}</h2>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                {list.map((f) => (
                  <button key={f.id} type="button" onClick={() => go(f.id)} className="flex items-center gap-3 rounded-lg border border-stone-200 bg-white p-3 text-left hover:border-stone-300">
                    <Folder className="h-5 w-5 shrink-0 text-brand-700" aria-hidden />
                    <span className="min-w-0"><span className="block truncate font-medium">{f.name}</span><span className="text-xs text-stone-500">{f.files} file{f.files === 1 ? "" : "s"}</span></span>
                  </button>
                ))}
              </div>
            </section>
          ))}
        </>
      ) : folder.isLoading || !folder.data ? <Spinner /> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <nav className="flex flex-wrap items-center gap-1 text-sm">
              <button type="button" className="text-brand-700 hover:underline" onClick={() => go(null)}>Library</button>
              {folder.data.trail.map((t) => <span key={t.id}> / <button type="button" className="text-brand-700 hover:underline" onClick={() => go(t.id)}>{t.name}</button></span>)}
            </nav>
            {folder.data.can_add && (
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setNaming(true)}><FolderPlus className="h-4 w-4" /> New folder</Button>
                <Button onClick={() => setUploading({})}><Upload className="h-4 w-4" /> Add a file</Button>
              </div>
            )}
          </div>
          {folder.data.children.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {folder.data.children.map((c) => (
                <button key={c.id} type="button" onClick={() => go(c.id)} className="flex items-center gap-2 rounded-lg border border-stone-200 bg-white p-3 text-left hover:border-stone-300">
                  <Folder className="h-4 w-4 text-brand-700" aria-hidden /> {c.name}
                </button>
              ))}
            </div>
          )}
          <Files rows={folder.data.files} base={base} canEdit={folder.data.can_add} onReplace={(f) => setUploading({ replaces: f })}
            onDelete={(f) => void ask(`Delete ${f.name}? It is kept for 30 days in case.`).then((ok) => ok && remove.mutate(f.id))} />
          {uploading && <UploadFile folderId={folder.data.folder.id} replaces={uploading.replaces} onClose={() => setUploading(null)} onDone={() => { setUploading(null); void folder.refetch(); void tops.refetch(); }} />}
          {naming && <NewFolder parentId={folder.data.folder.id} onClose={() => setNaming(false)} onDone={() => { setNaming(false); void folder.refetch(); }} />}
        </>
      )}
    </div>
  );
}

function Files({ rows, loading, base, showFolder, canEdit, bare, onOpenFolder, onReplace, onDelete }: {
  rows: FileRow[]; loading?: boolean; base: string; showFolder?: boolean; canEdit?: boolean; bare?: boolean;
  onOpenFolder?: (id: string) => void; onReplace?: (f: FileRow) => void; onDelete?: (f: FileRow) => void;
}) {
  const table = (
    <Table head={["File", ...(showFolder ? ["Folder"] : []), "Expires", "Added", ""]}>
      {rows.map((f) => (
        <tr key={f.id}>
          <Td><a className="font-medium text-brand-700 hover:underline" href={`/api/backend${base}/files/${f.id}/download/`} target="_blank" rel="noreferrer">{f.name}</a>
            <span className="block text-xs text-stone-500">{size(f.size)}{f.version > 1 ? ` · version ${f.version}` : ""}{f.tags ? ` · ${f.tags}` : ""}{f.notes ? ` · ${f.notes}` : ""}</span></Td>
          {showFolder && <Td><button type="button" className="text-brand-700 hover:underline" onClick={() => onOpenFolder?.(f.folder_id)}>{f.folder_name}</button></Td>}
          <Td className="whitespace-nowrap">{f.expires_on ? fmtDate(f.expires_on) : "-"}{STATE[f.state] && <span className="ml-1"><Badge tone={STATE[f.state]![1]}>{STATE[f.state]![0]}</Badge></span>}</Td>
          <Td className="whitespace-nowrap text-sm">{fmtDate(f.updated_at)}<span className="block text-xs text-stone-500">{f.uploaded_by}</span></Td>
          <Td className="whitespace-nowrap text-xs">{canEdit && <>
            <button type="button" className="mr-3 text-brand-700 hover:underline" onClick={() => onReplace?.(f)}>New version</button>
            <button type="button" className="text-red-600 hover:underline" onClick={() => onDelete?.(f)}>Delete</button></>}</Td>
        </tr>
      ))}
    </Table>
  );
  if (bare) return table;
  return <Card>{loading ? <div className="p-4"><Spinner /></div> : rows.length === 0 ? <EmptyState title="No files here yet" /> : table}</Card>;
}

function UploadFile({ folderId, replaces, onClose, onDone }: { folderId: string; replaces?: FileRow; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [file, setFile] = useState<File | null>(null);
  const [f, setF] = useState({ name: replaces?.name ?? "", expires_on: replaces?.expires_on ?? "", tags: replaces?.tags ?? "", notes: "" });
  const save = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append("folder_id", folderId);
      form.append("file", file!);
      Object.entries(f).forEach(([k, v]) => { if (v) form.append(k, v); });
      if (replaces) form.append("replaces", replaces.id);
      return sendForm(`/api/v1/w/${slug}/documents/library/files/`, form);
    },
    onSuccess: () => { toast.success(replaces ? "New version saved; the old one is kept" : "File added"); onDone(); },
  });
  return (
    <Modal open title={replaces ? `New version of ${replaces.name}` : "Add a file"} onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="File" hint="Up to 25 MB"><input type="file" required onChange={(e) => { const x = e.target.files?.[0] ?? null; setFile(x); if (x && !f.name) setF((p) => ({ ...p, name: x.name })); }} className="block text-sm" /></Field>
        <Field label="Name"><Input maxLength={200} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Expires on (optional)" hint="Reminded 30 days before"><Input type="date" value={f.expires_on} onChange={(e) => setF({ ...f, expires_on: e.target.value })} /></Field>
          <Field label="Tags (optional)" hint="e.g. permit, insurance"><Input maxLength={200} value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></Field>
        </div>
        <Field label="Note (optional)"><Input maxLength={255} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={!file} loading={save.isPending}>Save</Button></div>
      </form>
    </Modal>
  );
}

function NewFolder({ parentId, onClose, onDone }: { parentId: string; onClose: () => void; onDone: () => void }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState("");
  const save = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/documents/library/folders/", { params: { path: { workspace: slug } }, body: { name, parent_id: parentId } as never })),
    onSuccess: () => { toast.success("Folder made"); onDone(); },
  });
  return (
    <Modal open title="New folder" onClose={onClose}>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
        <Field label="Name"><Input required maxLength={150} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Policies, Contracts 2026" /></Field>
        <FormError error={save.error} />
        <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" loading={save.isPending}>Make it</Button></div>
      </form>
    </Modal>
  );
}
