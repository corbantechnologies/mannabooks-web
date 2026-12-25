/** How much of a scoring project is done, as a straight line. */
export function ProgressBar({ percent, label, className }: { percent: number; label: string; className?: string }) {
  return (
    <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={label} className={`h-2.5 overflow-hidden rounded-full bg-stone-200 ${className ?? ""}`}>
      <div className={`h-full rounded-full transition-[width] duration-500 ${percent >= 100 ? "bg-green-600" : "bg-brand-600"}`} style={{ width: `${percent > 0 ? Math.max(percent, 1) : 0}%` }} />
    </div>
  );
}
