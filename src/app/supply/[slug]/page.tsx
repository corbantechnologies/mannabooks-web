"use client";

import { useMutation, useQuery } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";

import { Button, Card, ErrorState, Field, FormError, Input, Spinner, Textarea } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";

/** "Become a supplier": a business applies to supply this one, picking the products they offer. No sign-in. */
export default function SupplyApplyPage() {
  const { slug } = useParams<{ slug: string }>();
  const info = useQuery({ queryKey: ["supply-apply", slug], retry: false,
    queryFn: async () => unwrap(await api.GET("/api/v1/suppliers-public/apply/{slug}/", { params: { path: { slug } } })) });
  const [f, setF] = useState({ company: "", contact_name: "", email: "", phone: "", kra_pin: "", other_products: "", message: "" });
  const [picked, setPicked] = useState<string[]>([]);
  const send = useMutation({
    mutationFn: async () => unwrap(await api.POST("/api/v1/suppliers-public/apply/{slug}/", { params: { path: { slug } }, body: { ...f, product_ids: picked } as never })),
  });
  if (info.isLoading) return <div className="p-8"><Spinner /></div>;
  if (info.error || !info.data) return <div className="mx-auto max-w-lg p-8"><ErrorState error={info.error} /></div>;
  const d = info.data;
  return (
    <main className="mx-auto max-w-2xl space-y-4 px-4 py-8">
      <h1 className="text-2xl font-semibold">Supply {d.business}</h1>
      {!d.open ? <Card className="p-4 text-sm text-stone-600">{d.business} isn&apos;t taking supplier applications right now.</Card>
        : send.isSuccess ? (
          <Card className="flex items-start gap-3 p-4"><CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
            <p className="text-sm">Thank you. {d.business} will review your application and reply by email.</p></Card>
        ) : (
          <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); send.mutate(); }}>
            <p className="text-sm text-stone-600">Tell us about your business and what you can supply. We&apos;ll review it and reply by email.</p>
            <Card className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Company name"><Input required value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></Field>
              <Field label="KRA PIN"><Input value={f.kra_pin} onChange={(e) => setF({ ...f, kra_pin: e.target.value })} /></Field>
              <Field label="Your name"><Input required value={f.contact_name} onChange={(e) => setF({ ...f, contact_name: e.target.value })} /></Field>
              <Field label="Phone"><Input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
              <div className="sm:col-span-2"><Field label="Email"><Input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field></div>
            </Card>
            {d.products.length > 0 && (
              <Card className="p-4">
                <p className="mb-2 text-sm font-medium">Which of these can you supply?</p>
                <div className="grid max-h-72 gap-1 overflow-y-auto sm:grid-cols-2">
                  {d.products.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={picked.includes(p.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, p.id] : picked.filter((x) => x !== p.id))} />{p.name}
                    </label>
                  ))}
                </div>
              </Card>
            )}
            <Field label="Anything else you supply"><Textarea rows={2} value={f.other_products} onChange={(e) => setF({ ...f, other_products: e.target.value })} /></Field>
            <Field label="Message (optional)" hint="Certifications, capacity, delivery areas"><Textarea rows={3} value={f.message} onChange={(e) => setF({ ...f, message: e.target.value })} /></Field>
            <FormError error={send.error} />
            <Button type="submit" loading={send.isPending}>Send the application</Button>
          </form>
        )}
      <p className="text-center text-xs text-stone-400">Powered by MannaBooks</p>
    </main>
  );
}
