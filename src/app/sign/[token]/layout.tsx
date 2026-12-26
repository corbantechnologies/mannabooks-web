import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign a document", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default function SignLayout({ children }: { children: React.ReactNode }) {
  return children;
}
