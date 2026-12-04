"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Copy, Download, Mail } from "lucide-react";
import Link from "next/link";
import toast from "react-hot-toast";

import { Button, Field, FormError, Input, Modal, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

type Option = { id: string; kind: string; bank_name: string; branch: string; account_name: string; account_number: string; swift_code: string; number: string; lines: string[]; sort_order: number };

/**
 * The business on one card: logo, name, contacts, KRA PIN, registration number and how to pay it (the main bank first).
 * To print, save as a PDF, copy, or email to a customer or supplier who asks for the company's details.
 */
export default function CompanyCardPage() {
  const { slug, context } = useWorkspace();
  const ws = context.workspace;
  const options = useQuery({
    queryKey: ["payment-options", slug],
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/payment-options/", { params: { path: { workspace: slug } } })),
  });
  const list = (((options.data as unknown as { results?: Option[] })?.results ?? options.data ?? []) as Option[]);
  const banks = list.filter((o) => o.kind === "bank");
  const mainBank = banks[0];
  const others = list.filter((o) => o !== mainBank);
  const name = ws.legal_name || ws.name;
  const rows: [string, string][] = ([
    ["Business name", name], ["Trading as", ws.legal_name && ws.name !== ws.legal_name ? ws.name : ""], ["Registration number", ws.registration_number ?? ""],
    ["KRA PIN", ws.kra_pin ?? ""], ["VAT number", ws.vat_registered ? ws.vat_number ?? "" : ""], ["Email", ws.email ?? ""], ["Phone", ws.phone ?? ""],
    ["Address", ws.address ?? ""],
  ] as [string, string][]).filter(([, v]) => v);
  const bankRows: [string, string][] = mainBank ? ([
    ["Bank", `${mainBank.bank_name}${mainBank.branch ? `, ${mainBank.branch} branch` : ""}`], ["Account name", mainBank.account_name], ["Account number", mainBank.account_number],
    ["SWIFT", mainBank.swift_code],
  ] as [string, string][]).filter(([, v]) => v) : [];
  const text = [name, "", ...rows.filter(([k]) => k !== "Business name").map(([k, v]) => `${k}: ${v}`),
    ...(bankRows.length ? ["", "Bank details", ...bankRows.map(([k, v]) => `${k}: ${v}`)] : []),
    ...(others.length ? ["", "Other ways to pay", ...others.flatMap((o) => o.lines)] : [])].join("\n");
  const copy = async () => { try { await navigator.clipboard.writeText(text); toast.success("Copied"); } catch { toast.error("Couldn't copy: select the text instead."); } };
  const [sending, setSending] = useState(false);
  const [mail, setMail] = useState({ to: "", message: "" });
  const send = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/w/{workspace}/company-card/send/", { params: { path: { workspace: slug } }, body: mail as never })),
    onSuccess: () => { toast.success("Sending: the PDF is attached"); setSending(false); setMail({ to: "", message: "" }); },
  });
  return (
    <div className="w-full">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/w/${slug}/settings`} className="text-sm text-stone-500 hover:underline">&larr; Settings</Link>
        {sending && (
          <Modal open title="Send the company profile" onClose={() => setSending(false)}>
            <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
              <Field label="To" hint="Separate several with commas"><Input required value={mail.to} onChange={(e) => setMail({ ...mail, to: e.target.value })} placeholder="accounts@customer.co.ke" /></Field>
              <Field label="Message (optional)" hint="Above a short note; the company profile PDF is attached."><Textarea rows={3} value={mail.message} onChange={(e) => setMail({ ...mail, message: e.target.value })} /></Field>
              <FormError error={send.error} />
              <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={() => setSending(false)}>Cancel</Button><Button type="submit" loading={send.isPending}>Send</Button></div>
            </form>
          </Modal>
        )}
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={copy}><Copy className="h-4 w-4" /> Copy the details</Button>
          <Button variant="secondary" onClick={() => setSending(true)}><Mail className="h-4 w-4" /> Send by email</Button>
          <Button onClick={() => { window.location.href = `/api/backend/api/v1/w/${slug}/company-card/pdf/?download=1`; }}><Download className="h-4 w-4" /> Download PDF</Button>
        </div>
      </div>
      <p className="mb-4 text-sm text-stone-600 print:hidden">Your company profile, for customers and suppliers who ask for your details. The PDF is a full A4 page with your logo; send it straight from MannaBooks, or download it. It is filled from <Link className="text-brand-700 hover:underline" href={`/w/${slug}/settings`}>Settings</Link>: the business details, logo and payment options (the first bank account is the main one). Add the registration number there if it is missing.</p>
      <article className="mx-auto max-w-2xl rounded-xl border border-stone-200 bg-white p-8 shadow-sm print:max-w-none print:border-0 print:shadow-none">
        <header className="flex items-center gap-4 border-b border-stone-200 pb-5">
          {ws.logo_url && (
            // eslint-disable-next-line @next/next/no-img-element -- the uploaded logo, printed as is
            <img src={ws.logo_url} alt="" className="h-16 w-16 object-contain" />
          )}
          <div>
            <h1 className="text-2xl font-semibold text-stone-900">{name}</h1>
            <p className="text-sm text-stone-500">Company profile</p>
          </div>
        </header>
        <dl className="mt-5 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-2">
          {rows.filter(([k]) => k !== "Business name").map(([k, v]) => (
            <div key={k} className={k === "Address" ? "sm:col-span-2" : ""}><dt className="text-xs uppercase tracking-wide text-stone-500">{k}</dt><dd className="whitespace-pre-line font-medium text-stone-900">{v}</dd></div>
          ))}
        </dl>
        {bankRows.length > 0 && (
          <section className="mt-6 rounded-lg bg-stone-50 p-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-600">Bank details</h2>
            <dl className="grid gap-x-8 gap-y-2 text-sm sm:grid-cols-2">
              {bankRows.map(([k, v]) => <div key={k}><dt className="text-xs text-stone-500">{k}</dt><dd className="font-medium text-stone-900">{v}</dd></div>)}
            </dl>
          </section>
        )}
        {others.length > 0 && (
          <section className="mt-4">
            <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-stone-600">Other ways to pay</h2>
            <ul className="space-y-2 text-sm">{others.map((o) => <li key={o.id} className="text-stone-800">{o.lines.join(" · ")}</li>)}</ul>
          </section>
        )}
      </article>
    </div>
  );
}
