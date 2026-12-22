"use client";

import clsx from "clsx";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const GAP = 4;
const EDGE = 12;

interface Place { top?: number; bottom?: number; left: number; width: number; maxHeight: number }

/**
 * A menu or panel that opens next to its button and always stays on screen: on a phone it keeps to the screen's
 * width and opens upwards when there's no room below. It sits on the page body, so a scrolling or clipped parent
 * can't hide it. Closes on a click outside (the button aside) or Escape.
 */
export function AnchoredPanel({ anchor, open, onClose, width = 240, align = "end", className, children, ...rest }: {
  anchor: React.RefObject<HTMLElement | null>; open: boolean; onClose: () => void; width?: number; align?: "start" | "end";
  className?: string; children: React.ReactNode;
} & Omit<React.HTMLAttributes<HTMLDivElement>, "className" | "children">) {
  const panel = useRef<HTMLDivElement>(null);
  const [place, setPlace] = useState<Place | null>(null);

  useLayoutEffect(() => {
    if (!open) return;  // measured again before it next shows
    const measure = () => {
      const a = anchor.current?.getBoundingClientRect();
      if (!a) return;
      const vw = window.innerWidth, vh = window.innerHeight;
      const w = Math.min(width, vw - EDGE * 2);
      let left = align === "end" ? a.right - w : a.left;
      left = Math.max(EDGE, Math.min(left, vw - w - EDGE));
      const below = vh - a.bottom - GAP - EDGE, above = a.top - GAP - EDGE;
      const natural = panel.current?.scrollHeight ?? 0;
      if (below >= Math.min(natural || 240, 240) || below >= above) setPlace({ top: a.bottom + GAP, left, width: w, maxHeight: below });
      else setPlace({ bottom: vh - a.top + GAP, left, width: w, maxHeight: above });
    };
    measure();
    const raf = requestAnimationFrame(measure);  // again once the content has its height
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, true);
    return () => { cancelAnimationFrame(raf); window.removeEventListener("resize", measure); window.removeEventListener("scroll", measure, true); };
  }, [open, anchor, width, align]);

  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !anchor.current?.contains(t)) onClose();
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", esc); };
  }, [open, onClose, anchor]);

  if (!open || typeof document === "undefined") return null;
  return createPortal(
    <div ref={panel} {...rest}
      style={{ position: "fixed", top: place?.top, bottom: place?.bottom, left: place?.left ?? -9999, width: place?.width ?? width, maxHeight: place?.maxHeight, visibility: place ? "visible" : "hidden" }}
      className={clsx("z-50 overflow-y-auto overscroll-contain rounded-md border border-stone-200 bg-white shadow-lg", className)}>
      {children}
    </div>,
    document.body,
  );
}
