import type { Metadata } from "next";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { SubcategoryBrowsePage } from "@/features/catalog/components/subcategory-browse-page";
import { findSubcategoryMeta } from "@/services/discovery.service";

export function generateStaticParams() {
  const group = STOREFRONT_CATEGORIES.find((g) => g.slug === "accessories");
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
  const matched = findSubcategoryMeta("accessories", category);
  if (!matched) {
    return { title: "Accessories Category" };
  }
  return {
    title: `Men's ${matched.subcategory.name}`,
    description: matched.subcategory.description,
  };
}

export default function AccessoriesSubcategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <SubcategoryBrowsePage
      department="accessories"
      params={params}
      searchParams={searchParams}
    />
  );
}
