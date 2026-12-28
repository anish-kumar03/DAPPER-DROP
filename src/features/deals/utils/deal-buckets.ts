export interface SeoDealBucketDefinition {
  readonly slug: string;
  readonly href: string;
  readonly title: string;
  readonly seoTitle: string;
  readonly subtitle: string;
  readonly seoDescription: string;
  readonly maxPriceInr?: number;
  readonly minDiscountPercent?: number;
}

export const SEO_DEAL_BUCKETS: readonly SeoDealBucketDefinition[] = [
  {
    slug: "under-499",
    href: "/deals/under-499",
    title: "Deals Under ₹499",
    seoTitle: "Men's Essentials & Grooming Deals Under ₹499",
    subtitle:
      "Face washes, daily crew socks, pocket essentials, and sunscreens under ₹499.",
    seoDescription:
      "Discover verified men's grooming picks, cleansers, daily basics, and accessories priced under ₹499 across approved partner storefronts.",
    maxPriceInr: 499,
  },
  {
    slug: "under-999",
    href: "/deals/under-999",
    title: "Deals Under ₹999",
    seoTitle: "Men's Tees, Grooming & Essential Deals Under ₹999",
    subtitle:
      "Supima tees, cleansers, SPF sunscreens, belts, and accessories under ₹999.",
    seoDescription:
      "Compare men's T-shirts, leather belts, skincare, and daily wardrobe deals under ₹999 with transparent historical context on Dapper Drop.",
    maxPriceInr: 999,
  },
  {
    slug: "under-1999",
    href: "/deals/under-1999",
    title: "Deals Under ₹1,999",
    seoTitle: "Men's Shirts, Polos & Fragrance Deals Under ₹1,999",
    subtitle:
      "Oxford button-downs, pique polos, leather belts, and Eau de Parfums under ₹1,999.",
    seoDescription:
      "Explore budget men's shirts, polos, fragrances, and everyday leather essentials under ₹1,999 tracked across verified marketplaces.",
    maxPriceInr: 1999,
  },
  {
    slug: "under-3999",
    href: "/deals/under-3999",
    title: "Deals Under ₹3,999",
    seoTitle: "Men's Court Sneakers, Chinos & Jackets Under ₹3,999",
    subtitle:
      "Court sneakers, tapered trousers, seasonal outerwear, and cordless trimmers.",
    seoDescription:
      "Browse men's leather court sneakers, chinos, jackets, and grooming hardware priced under ₹3,999 on Dapper Drop.",
    maxPriceInr: 3999,
  },
  {
    slug: "40-percent-off",
    href: "/deals/40-percent-off",
    title: "40%+ Verified Markdowns",
    seoTitle: "40%+ Off Men's Fashion, Shoes & Grooming Deals",
    subtitle: "High-markdown offers of 40% or greater off verified MRP.",
    seoDescription:
      "Browse verified high-markdown deals offering at least 40% off MRP across men's clothing, shoes, accessories, and grooming.",
    minDiscountPercent: 40,
  },
] as const;

export function findDealBucketBySlug(rawSlug: string): SeoDealBucketDefinition | null {
  const normalized = rawSlug.trim().toLowerCase();
  return SEO_DEAL_BUCKETS.find((bucket) => bucket.slug === normalized) ?? null;
}
