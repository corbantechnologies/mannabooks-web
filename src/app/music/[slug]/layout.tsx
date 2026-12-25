import type { Metadata } from "next";

export const metadata: Metadata = { title: "Ask for music" };

export default function MusicLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-stone-50">{children}</div>;
}
