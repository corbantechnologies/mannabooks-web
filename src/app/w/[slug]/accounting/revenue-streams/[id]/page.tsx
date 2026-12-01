"use client";

import { useParams } from "next/navigation";

import { DimensionDetail } from "@/components/dimension-detail";

export default function DetailPage() {
  const { id } = useParams<{ id: string }>();
  return <DimensionDetail kind="revenue_stream" id={id} />;
}
