import type { Metadata } from "next";
import { STOREFRONT_CATEGORIES } from "@/config/navigation";
import { SubcategoryBrowsePage } from "@/features/catalog/components/subcategory-browse-page";
import { findSubcategoryMeta } from "@/services/discovery.service";

export function generateStaticParams() {
  const group = STOREFRONT_CATEGORIES.find((g) => g.slug === "shoes");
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
  const matched = findSubcategoryMeta("shoes", category);
  if (!matched) {
    return { title: "Footwear Category" };
  }
  return {
    title: `Men's ${matched.subcategory.name}`,
    description: matched.subcategory.description,
  };
}

export default function ShoesSubcategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <SubcategoryBrowsePage
      department="shoes"
      params={params}
      searchParams={searchParams}
    />
  );
}
