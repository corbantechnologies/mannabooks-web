"use client";

import { useQuery } from "@tanstack/react-query";

import { Button, Card } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { openFile } from "@/lib/download";
import { fmt } from "@/lib/format";
import { useWorkspace, wsPath } from "@/lib/workspace";

/** The signed-in person's own P9 cards, for their tax return. */
export function MyP9() {
  const { slug, context } = useWorkspace();
  const cards = useQuery({ queryKey: ["p9", slug, "mine"], retry: false, queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/statutory-files/p9/mine/", wsPath(slug))) });
  if (!cards.data?.length) return null;
  const this_year = new Date().getFullYear();
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold">My P9 cards</h2>
      <div className="space-y-2">
        {cards.data.map((c) => (
          <Card key={c.year} className="flex items-center justify-between gap-3 p-3">
            <div className="min-w-0"><p className="font-medium">{c.year}{c.year === this_year ? " so far" : ""}</p>
              <p className="text-xs text-stone-500">Chargeable pay {fmt(c.totals.chargeable)} · PAYE {fmt(c.totals.paye)}</p></div>
            {context.pdf_enabled && <Button variant="secondary" onClick={() => void openFile(`/api/backend/api/v1/w/${slug}/statutory-files/p9/mine/pdf/?year=${c.year}`)}>PDF</Button>}
          </Card>
        ))}
      </div>
    </section>
  );
}
