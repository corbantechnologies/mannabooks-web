import clsx from "clsx";

import type { AssetLight, AssetLightCount } from "@/lib/api/assets";

/** The colour of each light. The words always go with it, so nobody has to tell colours apart. */
const COLOUR: Record<string, string> = {
  fault: "bg-red-600 text-red-600", missing: "bg-fuchsia-700 text-fuchsia-700", overdue: "bg-orange-500 text-orange-500", working: "bg-amber-400 text-amber-400",
  due: "bg-sky-500 text-sky-500", ok: "bg-emerald-500 text-emerald-500", store: "bg-stone-400 text-stone-400", gone: "bg-stone-300 text-stone-300",
};

export function LightDot({ light }: { light: Pick<AssetLight, "key" | "blink"> }) {
  return <span aria-hidden className={clsx("inline-block h-2.5 w-2.5 shrink-0 rounded-full", COLOUR[light.key], light.blink && "asset-light")} />;
}

/** An asset's light, what it means, and why. */
export function Light({ light, reason = true, className }: { light?: AssetLight | null; reason?: boolean; className?: string }) {
  if (!light) return null;
  return (
    <span className={clsx("inline-flex items-start gap-2 text-sm", className)} title={light.reason || undefined}>
      <span className="mt-1.5 flex"><LightDot light={light} /></span>
      <span className="min-w-0"><span className="font-medium">{light.label}</span>{reason && light.reason && <span className="block text-xs text-stone-500">{light.reason}</span>}</span>
    </span>
  );
}

/** How many show each light: in a place, or in the whole register, where each can be clicked to show only those. */
export function LightCounts({ lights, chosen, onChoose }: { lights?: AssetLightCount[]; chosen?: string; onChoose?: (key: string) => void }) {
  if (!lights?.length) return null;
  return (
    <span className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-stone-700">
      {lights.map((x) => onChoose ? (
        <button key={x.key} type="button" aria-pressed={chosen === x.key} onClick={() => onChoose(chosen === x.key ? "" : x.key)}
          className={clsx("inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5", chosen === x.key ? "border-stone-800 bg-stone-100 font-medium" : "border-stone-200 bg-white hover:bg-stone-50")}>
          <LightDot light={x} />{x.label} <span className="tabular-nums text-stone-500">{x.count}</span>
        </button>
      ) : (
        <span key={x.key} className="inline-flex items-center gap-1.5"><LightDot light={x} />{x.count} {x.label.toLowerCase()}</span>
      ))}
    </span>
  );
}
