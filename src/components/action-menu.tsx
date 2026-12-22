"use client";

import clsx from "clsx";
import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { useCallback, useRef, useState } from "react";

import { AnchoredPanel } from "./popover";

import { Button } from "./ui";

export interface MenuAction {
  label: string;
  onClick?: () => void;
  href?: string;
  danger?: boolean;
  /** Leave out of the menu (e.g. no permission). */
  hidden?: boolean;
}

/**
 * Secondary actions in one "More" menu, so a document page shows only its main action as a button.
 * Closes on a choice, a click outside or Escape.
 */
export function ActionMenu({ actions, label = "More", primary = false }: { actions: MenuAction[]; label?: string; primary?: boolean }) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const shown = actions.filter((a) => !a.hidden);
  if (!shown.length) return null;
  const item = (a: MenuAction) => clsx("block w-full px-3 py-2 text-left text-sm hover:bg-stone-50 max-sm:py-2.5", a.danger ? "text-red-600" : "text-stone-800");
  return (
    <div className="relative" ref={box}>
      <Button variant={primary ? "primary" : "secondary"} onClick={() => setOpen((v) => !v)} aria-haspopup="menu" aria-expanded={open}>
        {label} <ChevronDown className="h-4 w-4" />
      </Button>
      <AnchoredPanel anchor={box} open={open} onClose={close} role="menu" className="py-1">
          {shown.map((a) => a.href ? (
            <Link key={a.label} role="menuitem" href={a.href} className={item(a)} onClick={() => setOpen(false)}>{a.label}</Link>
          ) : (
            <button key={a.label} role="menuitem" type="button" className={item(a)} onClick={() => { setOpen(false); a.onClick?.(); }}>{a.label}</button>
          ))}
      </AnchoredPanel>
    </div>
  );
}
