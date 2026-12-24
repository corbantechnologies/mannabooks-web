"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarClock, TriangleAlert } from "lucide-react";
import Link from "next/link";

import { useForecastSettings } from "@/components/weekly-forecast";
import { Card } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { fmt, fmtDate } from "@/lib/format";
import { useWorkspace } from "@/lib/workspace";

/** On the Overview: the next week money may run short, and how many entries wait for a second look. Says so when there is neither. */
export function WatchCard() {
  const { slug, context, can } = useWorkspace();
  const cash = useForecastSettings(slug, can("reports.view") && !context.limited_department);
  const alerts = useQuery({
    queryKey: ["unusual", slug, "summary"], enabled: can("bills.view") || can("banking.view"),
    queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/unusual-entries/summary/", { params: { path: { workspace: slug } } })),
  });
  const week = cash.data?.next_short_week;
  const n = alerts.data?.open ?? 0;
  if (cash.isLoading || alerts.isLoading) return null;
  if (!week && !n) return <Card className="p-4 text-sm text-stone-600">Nothing needs a second look: no short week found, and no unusual entries to review.</Card>;
  const kinds = [[alerts.data?.duplicate, "possible duplicates"], [alerts.data?.price, "prices up"], [alerts.data?.large, "bigger than normal"]].filter(([c]) => c).map(([c, l]) => `${c} ${l}`).join(", ");
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {week && (
        <Link href={`/w/${slug}/banking/projection`}><Card className="h-full border-red-200 p-4 hover:border-red-300">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-red-700"><CalendarClock className="h-4 w-4" /> Money may run short</p>
          <p className="mt-1 text-sm text-stone-700">In the week of {fmtDate(week)}, by about {fmt(cash.data?.next_short_by ?? 0)}. See what makes it short &rarr;</p>
        </Card></Link>
      )}
      {n > 0 && (
        <Link href={`/w/${slug}/accounting/unusual-entries`}><Card className="h-full border-amber-200 p-4 hover:border-amber-300">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-amber-800"><TriangleAlert className="h-4 w-4" /> {n} {n === 1 ? "entry" : "entries"} worth a second look</p>
          <p className="mt-1 text-sm text-stone-700">{kinds}. Review them &rarr;</p>
        </Card></Link>
      )}
    </div>
  );
}
