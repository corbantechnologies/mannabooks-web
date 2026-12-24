"use client";

import Link from "next/link";

import { RecipeForm } from "@/components/recipe-form";
import { PageHeader } from "@/components/ui";
import { useWorkspace } from "@/lib/workspace";

export default function NewRecipePage() {
  const { slug } = useWorkspace();
  return (
    <div className="w-full">
      <Link href={`/w/${slug}/manufacturing/recipes`} className="text-sm text-stone-500 hover:underline">&larr; Recipes</Link>
      <PageHeader title="New recipe" description="Ingredients must track stock. The product made must track stock too, or be made when sold." guide="manufacturing" />
      <RecipeForm />
    </div>
  );
}
