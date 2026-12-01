import type { Metadata } from "next";

import { GuideCards, guideIndex } from "@/components/guide-article";
import { GuideSearch } from "@/components/guide-search";
import { PUBLIC_GUIDES } from "@/content/guides";

export const metadata: Metadata = { title: "User guides" };

export default async function GuideIndex() {
  const entries = await guideIndex(PUBLIC_GUIDES);
  return (
    <div>
      <h1 className="text-2xl font-semibold text-stone-900">User guides</h1>
      <p className="mt-1 text-sm text-stone-600">How each part of MannaBooks works. New guides arrive with each module.</p>
      <GuideSearch entries={entries} base="/guide"><GuideCards guides={PUBLIC_GUIDES} base="/guide" /></GuideSearch>
    </div>
  );
}
