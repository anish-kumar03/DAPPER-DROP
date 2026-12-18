import type { Metadata } from "next";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { SubcategoryBrowsePage } from "@/features/catalog/components/subcategory-browse-page";
import { buildSubcategorySeoMetadata } from "@/lib/seo/metadata";

export function generateStaticParams() {
  const group = STOREFRONT_CATEGORIES.find((g) => g.slug === "clothing");
  return (group?.subcategories ?? []).map((sub) => ({
    category: sub.slug,
  }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  return buildSubcategorySeoMetadata("clothing", category);
}

export default function ClothingSubcategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <SubcategoryBrowsePage
      department="clothing"
      params={params}
      searchParams={searchParams}
    />
  );
}
