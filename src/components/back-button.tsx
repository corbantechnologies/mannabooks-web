"use client";

import { ArrowLeft } from "lucide-react";
import { useRouter } from "next/navigation";

/** Back to the page before; when there isn't one (a link opened in a new tab), to the workspaces. */
export function BackButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  return (
    <button type="button" className={className}
      onClick={() => (window.history.length > 1 ? router.back() : router.push("/workspaces"))}>
      <ArrowLeft className="mr-1.5 inline h-4 w-4" aria-hidden />Go back
    </button>
  );
}
