/** The studio's name and contacts at the top of its public music pages. */
export function MusicHeader({ business: b }: { business: { name: string; logo_url: string; email: string; phone: string } }) {
  return (
    <header className="flex items-center gap-3">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {b.logo_url ? <img src={b.logo_url} alt="" className="h-12 max-w-[8rem] object-contain" /> : null}
      <div className="min-w-0"><p className="font-semibold text-stone-900">{b.name}</p><p className="break-words text-xs text-stone-500">{[b.phone, b.email].filter(Boolean).join(" · ")}</p></div>
    </header>
  );
}
