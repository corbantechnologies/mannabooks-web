"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";

import { ActionMenu } from "@/components/action-menu";
import { RecipeForm } from "@/components/recipe-form";
import { ErrorState, PageHeader, Spinner } from "@/components/ui";
import { api, unwrap } from "@/lib/api/client";
import { useWorkspace } from "@/lib/workspace";

export default function RecipePage() {
  const { slug, can } = useWorkspace();
  const { id } = useParams<{ id: string }>();
  const bom = useQuery({ queryKey: ["bom", slug, id], queryFn: async () => unwrap(await api.GET("/api/v1/w/{workspace}/bills-of-materials/{id}/", { params: { path: { workspace: slug, id } } })) });
  if (bom.isLoading) return <Spinner />;
  if (bom.error) return <ErrorState error={bom.error} />;
  const b = bom.data!;
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/manufacturing/recipes`} className="text-sm text-stone-500 hover:underline">&larr; Recipes</Link>
      <PageHeader title={b.product_name} description={`${b.name || "Recipe"}, version ${b.version}`} guide="manufacturing"
        actions={<ActionMenu primary label="Actions" actions={[
          { label: "Make some", href: `/w/${slug}/manufacturing/production/new?recipe=${id}`, hidden: !can("manufacturing.manage") || b.made_to_order || !b.is_active },
          { label: "Earlier versions", href: `/w/${slug}/manufacturing/recipes/${id}/versions` },
          { label: "How it went against plan", href: `/w/${slug}/reports/production_against_plan?product=${b.product_id}` },
          { label: "Open the product", href: `/w/${slug}/inventory/products/${b.product_id}` },
        ]} />} />
      <RecipeForm key={`${b.id}:${b.version}:${b.checked_cost}`} existing={b} />
    </div>
  );
}
