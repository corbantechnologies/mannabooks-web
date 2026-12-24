import type { Metadata, Viewport } from "next";

export const metadata: Metadata = {
  title: "Clock in",
  robots: { index: false, follow: false },  // private links: never in search results
  referrer: "no-referrer",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, maximumScale: 1, themeColor: "#065f46" };

export default function KioskLayout({ children }: { children: React.ReactNode }) {
  return <div className="min-h-dvh select-none bg-stone-50">{children}</div>;
}
