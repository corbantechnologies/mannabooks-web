import { redirect } from "next/navigation";

/** Add-ons are on the Modules page now; old links and bookmarks still arrive here. */
export default async function AddonsMoved({ params }: { params: Promise<{ slug: string }> }) {
  redirect(`/w/${(await params).slug}/modules`);
}
