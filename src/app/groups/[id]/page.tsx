"use client";

import Link from "next/link";
import { useParams } from "next/navigation";

import { CompanyGroup } from "@/components/company-group";
import { TopBar } from "@/components/top-bar";

/** A group on its own page, for someone who isn't in its main company. Inside a company it is under Company group. */
export default function GroupPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <>
      <TopBar />
      <main className="w-full px-4 py-8 lg:px-8">
        <Link href="/groups" className="text-sm text-stone-500 hover:underline print:hidden">&larr; Company groups</Link>
        <CompanyGroup id={id} home="/groups" />
      </main>
    </>
  );
}
