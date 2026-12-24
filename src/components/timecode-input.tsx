"use client";

import { Input } from "@/components/ui";

/** What was typed as HH:MM:SS:FF: "01023800" becomes 01:02:38:00, and "1:2" becomes 01:2. A semicolon before the frames (drop-frame) stays. */
export function asTimecode(typed: string): string {
  const drop = /;\d{0,2}$/.test(typed.trim());
  const parts = typed.split(/[:;.\s]/);
  const digits = parts.map((p, i) => (i < parts.length - 1 && /^\d$/.test(p.trim()) ? `0${p.trim()}` : p.replace(/\D/g, ""))).join("").slice(0, 8);
  const pairs = digits.match(/\d{1,2}/g) ?? [];
  return pairs.length === 4 && drop ? `${pairs.slice(0, 3).join(":")};${pairs[3]}` : pairs.join(":");
}

/** A timecode box: type only the digits and the colons go in by themselves. */
export function TimecodeInput({ value, onChange, ...rest }: { value: string; onChange: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  return (
    <Input {...rest} type="text" autoComplete="off" value={value} onChange={(e) => {
      const el = e.target;
      const caret = el.selectionStart ?? el.value.length;
      const middle = caret < el.value.length;
      let typed = el.value;
      // a digit typed inside a full timecode replaces the next one, instead of pushing the rest along
      if (middle && typed.replace(/\D/g, "").length === 9) typed = (typed.slice(0, caret) + typed.slice(caret).replace(/\d/, "")).replace(/[:.\s]/g, "");
      const text = asTimecode(typed);
      if (middle) {
        // keep the cursor after the same digit, not at the end
        let left = el.value.slice(0, caret).replace(/\D/g, "").length;
        let at = 0;
        while (at < text.length && left > 0) { if (/\d/.test(text[at])) left -= 1; at += 1; }
        requestAnimationFrame(() => el.setSelectionRange(at, at));
      }
      onChange(text);
    }} />
  );
}
