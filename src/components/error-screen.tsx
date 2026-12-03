"use client";

import { AlertTriangle } from "lucide-react";
import { useEffect } from "react";

/**
 * What a crashed page shows instead of a blank screen or the browser's own error: what happened in plain words,
 * Try again (re-renders the page), Reload and Back. The sidebar and header stay when it is a workspace page.
 */
export function ErrorScreen({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  const offline = typeof navigator !== "undefined" && !navigator.onLine;
  const chunk = /ChunkLoadError|Loading chunk|dynamically imported module|Failed to fetch/i.test(`${error?.name} ${error?.message}`);
  return (
    <div className="flex min-h-[50vh] w-full items-center justify-center px-4 py-10">
      <div className="max-w-md space-y-3 text-center">
        <AlertTriangle className="mx-auto h-10 w-10 text-amber-600" aria-hidden />
        <h1 className="text-lg font-semibold text-stone-900">{offline ? "You're offline" : chunk ? "MannaBooks was just updated" : "Something went wrong on this page"}</h1>
        <p className="text-sm text-stone-600">
          {offline ? "Check your connection, then try again. Nothing you saved is lost."
            : chunk ? "Reload to get the new version. Nothing you saved is lost."
            : "The rest of MannaBooks still works and nothing you saved is lost. Try again; if it keeps happening, tell us what you were doing."}
        </p>
        {error?.digest && <p className="text-xs text-stone-400">Reference {error.digest}</p>}
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {!chunk && <button type="button" onClick={retry} className="rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600">Try again</button>}
          <button type="button" onClick={() => window.location.reload()} className={chunk ? "rounded-md bg-brand-700 px-4 py-2 text-sm font-medium text-white hover:bg-brand-600" : "rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"}>Reload</button>
          <button type="button" onClick={() => window.history.back()} className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50">Back</button>
        </div>
      </div>
    </div>
  );
}
