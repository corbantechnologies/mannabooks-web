"use client";

import { useMutation } from "@tanstack/react-query";
import { ScanLine } from "lucide-react";
import { useRef, useState } from "react";
import toast from "react-hot-toast";

import { Button, Card, FormError } from "@/components/ui";
import { sendForm } from "@/lib/api/assets";
import { type ReadingResult, useAssistant } from "@/lib/api/assistant";
import { api, unwrap } from "@/lib/api/client";
import type { components } from "@/lib/api/schema";
import { useWorkspace } from "@/lib/workspace";

type Reading = components["schemas"]["Reading"];
const MAX_SIDE = 2000;

/** A phone photo made small enough to send and still easy to read. A PDF, or a picture this browser can't open, goes as it is. */
async function smaller(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.85));
    return blob ? new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : file;
  } catch { return file; }
}

/** Put the photo or PDF on the saved bill or expense, so the proof stays with it. */
export async function keepReceipt(slug: string, docType: "bill" | "expense", id: string, file: File) {
  const form = new FormData();
  form.append("file", file);
  form.append("document_type", docType);
  form.append("object_id", id);
  form.append("kind", docType === "bill" ? "supplier_invoice" : "receipt");
  form.append("for_customer", "false");
  try { await sendForm(`/api/v1/w/${slug}/attachments/`, form); } catch { toast.error("Saved, but the photo couldn't be attached. Add it under Attachments."); }
}

/** "Fill in from a photo" on the expense and bill forms. Shown only when the assistant is on and may read receipts. */
export function ReceiptReader({ kind, onRead }: { kind: "expense" | "bill"; onRead: (r: ReadingResult, file: File) => void }) {
  const { slug, context } = useWorkspace();
  const status = useAssistant(slug, ((context.addons_on ?? []) as string[]).includes("assistant"));
  const input = useRef<HTMLInputElement>(null);
  const [notes, setNotes] = useState<string[] | null>(null);
  const read = useMutation({
    mutationFn: async (original: File) => {
      const file = await smaller(original);
      const form = new FormData();
      form.append("kind", kind);
      form.append("file", file);
      let r = await sendForm<Reading>(`/api/v1/w/${slug}/assistant/receipts/`, form);
      while (r.status === "working") {  // the API gives up after a few minutes and says so
        await new Promise((done) => setTimeout(done, 1500));
        r = unwrap(await api.GET("/api/v1/w/{workspace}/assistant/receipts/{id}/", { params: { path: { workspace: slug, id: r.id } } }));
      }
      if (r.status === "failed" || !r.result) throw new Error(r.error || "The receipt couldn't be read.");
      return { result: r.result, file };
    },
    onSuccess: ({ result, file }) => { setNotes(result.notes); onRead(result, file); },
  });
  if (!(kind === "expense" ? status.data?.can_read_expenses : status.data?.can_read_bills)) return null;
  const what = kind === "expense" ? "receipt" : "supplier's bill";
  const left = status.data?.receipts?.left ?? 0;
  return (
    <Card className="mb-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1 basis-64">
          <h2 className="text-sm font-semibold">Fill in from a photo</h2>
          <p className="text-xs text-stone-500">{read.isPending ? `Reading the ${what}. It takes up to a minute.` : `Take a photo of the ${what}, or choose a picture or PDF. You check everything before it is saved. ${left} left this month.`}</p>
        </div>
        <input ref={input} type="file" accept="image/*,application/pdf" className="hidden" aria-label={`Photo or PDF of the ${what}`}
          onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) { setNotes(null); read.mutate(f); } }} />
        <Button type="button" variant="secondary" loading={read.isPending} disabled={left <= 0} onClick={() => input.current?.click()}><ScanLine className="h-4 w-4" /> {notes ? "Read another" : `Read a ${kind === "expense" ? "receipt" : "bill"}`}</Button>
      </div>
      <FormError error={read.error} />
      {notes && (
        <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          <p className="font-medium">Filled in below. Check it against the {what} before you save.</p>
          {notes.length > 0 && <ul className="mt-1 list-disc space-y-0.5 pl-5">{notes.map((n) => <li key={n}>{n}</li>)}</ul>}
        </div>
      )}
    </Card>
  );
}
