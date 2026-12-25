"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import clsx from "clsx";
import { Check, LoaderCircle, Maximize2, Plus, Send, Sparkles, ThumbsDown, ThumbsUp, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { Button, ErrorState, FormError, Spinner } from "@/components/ui";
import { type AssistantMessage, useAssistant } from "@/lib/api/assistant";
import { api, unwrap } from "@/lib/api/client";

const EXAMPLES = ["Who owes me the most?", "Will I run short of cash this month?", "How much profit did I make last month?", "Which bills are due this week?"];
const HELP_EXAMPLES = ["How do I record a bill I've already paid?", "How do I send a customer their statement?", "How do I close a month?"];

/** An answer: only links to pages in this workspace are links. */
function Answer({ text, slug, onOpen }: { text: string; slug: string; onOpen?: () => void }) {
  return (
    <div className="prose-guide min-w-0 overflow-x-auto break-words text-sm">
      <ReactMarkdown remarkPlugins={[remarkGfm]} disallowedElements={["img"]} components={{
        a: ({ href = "", children }) => (href.startsWith(`/w/${slug}/`) ? <Link href={href} onClick={onOpen}>{children}</Link> : <>{children}</>),
      }}>{text}</ReactMarkdown>
    </div>
  );
}

function Feedback({ message, slug }: { message: AssistantMessage; slug: string }) {
  const [helpful, setHelpful] = useState<boolean | null>(message.helpful ?? null);
  const [note, setNote] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: async (v: { helpful: boolean; feedback?: string }) => unwrap(await api.POST("/api/v1/w/{workspace}/assistant/messages/{id}/feedback/", { params: { path: { workspace: slug, id: message.id } }, body: { helpful: v.helpful, feedback: v.feedback ?? "" } })),
    onSuccess: (_, v) => { setHelpful(v.helpful); if (v.feedback !== undefined) { setNote(null); toast.success("Thank you"); } else setNote(v.helpful ? null : ""); },
    onError: (e) => toast.error(e.message),
  });
  const button = "rounded p-1 hover:bg-stone-100";
  return (
    <div className="mt-1">
      <button type="button" aria-label="This helped" aria-pressed={helpful === true} className={clsx(button, helpful === true ? "text-emerald-700" : "text-stone-400")} onClick={() => send.mutate({ helpful: true })}><ThumbsUp className="h-3.5 w-3.5" /></button>
      <button type="button" aria-label="This didn't help" aria-pressed={helpful === false} className={clsx(button, helpful === false ? "text-red-700" : "text-stone-400")} onClick={() => send.mutate({ helpful: false })}><ThumbsDown className="h-3.5 w-3.5" /></button>
      {note !== null && (
        <form className="mt-1 flex gap-2" onSubmit={(e) => { e.preventDefault(); send.mutate({ helpful: false, feedback: note }); }}>
          <input aria-label="What was wrong" maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="What was wrong? (optional)" className="min-w-0 flex-1 rounded-md border border-stone-300 px-2 py-1 text-xs" />
          <Button type="submit" variant="secondary">Send</Button>
        </form>
      )}
    </div>
  );
}

/** One conversation: the questions, the answers as they arrive, and the box to ask. */
export function AssistantChat({ slug, conversationId, onConversation, onOpenLink }: { slug: string; conversationId: string | null; onConversation: (id: string) => void; onOpenLink?: () => void }) {
  const qc = useQueryClient();
  const pathname = usePathname();
  const status = useAssistant(slug, true);
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const key = ["assistant", slug, "conversation", conversationId];
  const chat = useQuery({
    queryKey: key, enabled: !!conversationId,
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/assistant/conversations/{id}/", { params: { path: { workspace: slug, id: conversationId! } } })),
    refetchInterval: (q) => (q.state.data?.messages.at(-1)?.status === "working" ? 1500 : false),
  });
  const messages = (conversationId && chat.data?.messages) || [];
  const last = messages.at(-1);
  const steps = (last?.steps as string[] | undefined)?.length;
  const working = last?.status === "working";
  const ask = useMutation({
    mutationFn: async (question: string) => unwrap(await api.POST("/api/v1/w/{workspace}/assistant/conversations/", {
      params: { path: { workspace: slug } }, body: { text: question, conversation_id: conversationId, page: pathname.replace(`/w/${slug}`, "").slice(0, 200) } })),
    onSuccess: (c) => {
      setText("");
      qc.setQueryData(["assistant", slug, "conversation", c.id], c);
      void qc.invalidateQueries({ queryKey: ["assistant", slug, "list"] });
      onConversation(c.id);
    },
  });
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages.length, last?.status, steps]);
  useEffect(() => { if (last?.status === "done" && last.role === "assistant") void qc.invalidateQueries({ queryKey: ["assistant", slug, "status"] }); }, [last?.id, last?.status, last?.role, qc, slug]);
  const s = status.data;
  if (status.isLoading) return <div className="p-4"><Spinner /></div>;
  if (status.error || !s) return <div className="p-4"><ErrorState error={status.error} /></div>;
  if (!s.can_ask) {
    return (
      <div className="p-4 text-sm text-stone-600">
        {!s.set_up ? "The assistant isn't set up on MannaBooks yet. Try again later." : !s.addon ? "The Assistant module isn't paid for at the moment. An admin can pay for it in Modules."
          : s.is_owner ? <>The assistant is off. Read what it sends and switch it on in <Link className="font-medium text-brand-700 underline" href={`/w/${slug}/settings/assistant`} onClick={onOpenLink}>Settings &gt; Assistant</Link>.</>
          : "The assistant is off. The owner can switch it on in Settings > Assistant."}
      </div>
    );
  }
  const left = s.questions?.left ?? 0;
  const submit = (question: string) => { if (question.trim() && !working && !ask.isPending) ask.mutate(question.trim()); };
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
        {!messages.length && !chat.isLoading && (
          <div>
            <p className="text-sm text-stone-600">{s.scope === "help" ? "Ask how to do anything in MannaBooks." : "Ask about your business or how to do something in MannaBooks. It looks things up with your own access, and can't change anything."}</p>
            <div className="mt-3 flex flex-col items-start gap-2">
              {(s.scope === "help" ? HELP_EXAMPLES : EXAMPLES).map((x) => <button key={x} type="button" disabled={ask.isPending || left <= 0} className="rounded-full border border-stone-300 px-3 py-1.5 text-left text-sm text-stone-700 hover:border-brand-400 hover:text-brand-700" onClick={() => submit(x)}>{x}</button>)}
            </div>
          </div>
        )}
        {chat.isLoading && conversationId && <Spinner />}
        {chat.error && <ErrorState error={chat.error} />}
        {messages.map((m) => m.role === "user" ? (
          <p key={m.id} className="ml-auto w-fit max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-brand-50 px-3 py-2 text-sm text-stone-900">{m.text}</p>
        ) : (
          <div key={m.id}>
            {m.status === "working" ? (
              <ul className="space-y-1 text-sm text-stone-500">
                {[...new Set(m.steps as string[])].map((x) => <li key={x} className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" />{x}</li>)}
                <li className="flex items-center gap-1.5"><LoaderCircle className="h-3.5 w-3.5 animate-spin" />{(m.steps as string[]).length ? "Working it out" : "Thinking"}</li>
              </ul>
            ) : m.status === "failed" ? <p className="text-sm text-red-700">{m.error}</p> : (
              <><Answer text={m.text} slug={slug} onOpen={onOpenLink} /><Feedback message={m} slug={slug} /></>
            )}
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="border-t border-stone-200 p-3" onSubmit={(e) => { e.preventDefault(); submit(text); }}>
        <FormError error={ask.error} />
        <div className="flex items-end gap-2">
          <textarea aria-label="Your question" rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Ask a question"
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); submit(text); } }}
            className="min-w-0 flex-1 resize-none rounded-md border border-stone-300 px-3 py-2 text-sm focus:border-brand-500 focus:outline-none" />
          <Button type="submit" aria-label="Ask" loading={ask.isPending} disabled={!text.trim() || working || left <= 0}><Send className="h-4 w-4" /></Button>
        </div>
        <p className="mt-1.5 text-xs text-stone-500">{left > 0 ? `${left} ${left === 1 ? "question" : "questions"} left ${s.questions?.trial ? "in the trial" : "this month"}.` : "No questions left for now."} Answers can be wrong: check the figures behind the links.</p>
      </form>
    </div>
  );
}

/** "Ask" in the top bar, opening a panel over any page. It keeps its conversation as you move around. */
export function AssistantButton({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [conversation, setConversation] = useState<string | null>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);
  const narrow = () => { if (window.innerWidth < 1024) setOpen(false); };  // on a phone the panel covers the page a link opens
  return (
    <>
      <button type="button" aria-label="Ask the assistant" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm text-brand-700 hover:bg-brand-50">
        <Sparkles className="h-4 w-4" /> <span className="max-sm:hidden">Ask</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Assistant" className="fixed bottom-0 right-0 top-14 z-40 flex w-full flex-col border-l border-stone-200 bg-white shadow-xl sm:w-[26rem] print:hidden">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-2">
            <h2 className="flex items-center gap-1.5 text-sm font-semibold"><Sparkles className="h-4 w-4 text-brand-700" /> Assistant</h2>
            <div className="flex items-center gap-1 text-stone-500">
              {conversation && <button type="button" aria-label="New conversation" title="New conversation" className="rounded p-1.5 hover:bg-stone-100" onClick={() => setConversation(null)}><Plus className="h-4 w-4" /></button>}
              <Link aria-label="Open the full page" title="Open the full page" className="rounded p-1.5 hover:bg-stone-100" href={`/w/${slug}/assistant${conversation ? `?c=${conversation}` : ""}`} onClick={() => setOpen(false)}><Maximize2 className="h-4 w-4" /></Link>
              <button type="button" aria-label="Close" className="rounded p-1.5 hover:bg-stone-100" onClick={() => setOpen(false)}><X className="h-4 w-4" /></button>
            </div>
          </div>
          <div className="min-h-0 flex-1"><AssistantChat slug={slug} conversationId={conversation} onConversation={setConversation} onOpenLink={narrow} /></div>
        </div>
      )}
    </>
  );
}
