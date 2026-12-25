import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Your music application",
  robots: { index: false, follow: false },  // private links: never in search results
};

export default function MusicStatusLayout({ children }: { children: React.ReactNode }) {
  return children;
}
