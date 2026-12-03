"use client";

import { useIsMutating } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

/**
 * Any change being saved anywhere (a role picked, a box ticked, a status moved) shows at once: a bar along the top and a
 * "Saving" pill, so nobody waits for the toast to know something is happening. Quick saves (under 150 ms) show nothing.
 */
export function SavingIndicator() {
  const busy = useIsMutating() > 0;
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!busy) { const t = window.setTimeout(() => setShown(false), 0); return () => window.clearTimeout(t); }
    const t = window.setTimeout(() => setShown(true), 150);
    return () => window.clearTimeout(t);
  }, [busy]);
  if (!shown) return null;
  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-brand-100 print:hidden" aria-hidden>
        <div className="h-full w-1/3 animate-[saving_1s_ease-in-out_infinite] bg-brand-600" />
      </div>
      <div role="status" aria-live="polite"
        className="fixed bottom-4 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-2 rounded-full bg-stone-900 px-3 py-1.5 text-xs font-medium text-white shadow-lg print:hidden">
        <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden /> Saving…
      </div>
      <style>{"@keyframes saving{0%{transform:translateX(-100%)}100%{transform:translateX(300%)}}"}</style>
    </>
  );
}
