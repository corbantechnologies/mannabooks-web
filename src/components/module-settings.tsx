"use client";

import Link from "next/link";

import { useWorkspace } from "@/lib/workspace";

import { Button, Card } from "./ui";

/** Modules have their own page; Settings links to it. */
export function ModuleSettings() {
  const { slug, can } = useWorkspace();
  if (!can("workspace.manage")) return null;
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 p-5">
      <div><h2 className="font-semibold">Modules</h2><p className="mt-1 text-sm text-stone-600">Switch parts of MannaBooks on and off, those in your plan and the extra ones, all on one page.</p></div>
      <Link href={`/w/${slug}/modules`}><Button variant="secondary">Open Modules</Button></Link>
    </Card>
  );
}
