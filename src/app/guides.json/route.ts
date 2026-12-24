import { guideIndex } from "@/components/guide-article";
import { GUIDES } from "@/content/guides";

export const dynamic = "force-static";

/** Every guide's text by section, for the assistant's look-ups (the API reads it). Guides hold no business's data. */
export async function GET() {
  return Response.json({ guides: await guideIndex(GUIDES) });
}
