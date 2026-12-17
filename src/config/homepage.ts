import type { HomepageSectionConfig } from "@/types/domain";

/**
 * Editable homepage section pipeline (Sections A through O + Footer in RootLayout).
 * Reorder, disable, or update copy and item counts here without modifying page markup.
 */
export const HOMEPAGE_SECTIONS: readonly HomepageSectionConfig[] = [
  {
    id: "hero",
    order: 1,
    enabled: true,
    eyebrow: "Dapper Drop • Curated Menswear & Deal Radar",
    title: "Style Drops. Smarter Finds.",
    subtitle:
      "Discover men's fashion, everyday essentials, footwear, and grooming across trusted partner storefronts—with transparent price context and instant deal saving.",
    ctaLabel: "Explore Today's Deals",
    ctaHref: "/deals",
  },
  {
    id: "shop-by-category",
    order: 2,
    enabled: true,
    eyebrow: "Section B • Departments",
    title: "Shop by category",
    subtitle:
      "Browse 34 curated categories across Clothing, Shoes, Accessories, and Grooming.",
    ctaLabel: "All Men's Departments",
    ctaHref: "/men",
  },
  {
    id: "todays-best-deals",
    order: 3,
    enabled: true,
    eyebrow: "Section C • High-Markdown Preview",
    title: "Today's Best Deals",
    subtitle:
      "Development fixture showcase highlighting markdown layout and retailer handoff.",
    ctaLabel: "View all deals",
    ctaHref: "/deals",
    maxItems: 4,
  },
  {
    id: "trending-shirts",
    order: 4,
    enabled: true,
    eyebrow: "Section D • Tailored & Smart Casual",
    title: "Trending Shirts",
    subtitle: "Oxford button-downs, breathable linen, and crisp workwear overshirts.",
    ctaLabel: "Shop Shirts",
    ctaHref: "/men/clothing?category=shirts",
    maxItems: 4,
  },
  {
    id: "tees-and-essentials",
    order: 5,
    enabled: true,
    eyebrow: "Section E • Daily Wardrobe Core",
    title: "T-shirts and everyday essentials",
    subtitle: "Heavyweight crewnecks, polos, and breathable everyday layers.",
    ctaLabel: "Shop Essentials",
    ctaHref: "/men/clothing?category=t-shirts",
    maxItems: 4,
  },
  {
    id: "bottoms",
    order: 6,
    enabled: true,
    eyebrow: "Section F • Denim & Tailoring",
    title: "Jeans, trousers and cargos",
    subtitle:
      "Clean tapered silhouettes built for office, weekend, and travel rotation.",
    ctaLabel: "Shop Bottoms",
    ctaHref: "/men/clothing?category=jeans",
    maxItems: 4,
  },
  {
    id: "shoes-and-sneakers",
    order: 7,
    enabled: true,
    eyebrow: "Section G • Street & Athletic",
    title: "Shoes and sneakers",
    subtitle: "Minimal court leather, retro runners, and cushioned trainers.",
    ctaLabel: "Shop Shoes",
    ctaHref: "/men/shoes",
    maxItems: 4,
  },
  {
    id: "formal-footwear",
    order: 8,
    enabled: true,
    eyebrow: "Section H • Dress & Smart Casual",
    title: "Formal footwear",
    subtitle: "Oxfords, penny loafers, and Goodyear-inspired dress silhouettes.",
    ctaLabel: "Shop Formal Shoes",
    ctaHref: "/men/shoes?category=formal-shoes",
    maxItems: 4,
  },
  {
    id: "accessories",
    order: 9,
    enabled: true,
    eyebrow: "Section I • Finishing Details",
    title: "Accessories",
    subtitle: "Full-grain belts, slim wallets, watches, weekender bags, and eyewear.",
    ctaLabel: "Shop Accessories",
    ctaHref: "/men/accessories",
    maxItems: 4,
  },
  {
    id: "grooming",
    order: 10,
    enabled: true,
    eyebrow: "Section J • Skincare & Hardware",
    title: "Grooming and skincare",
    subtitle:
      "SPF protection, daily cleansers, Eau de Parfums, and precision trimmers.",
    ctaLabel: "Shop Grooming",
    ctaHref: "/men/grooming",
    maxItems: 4,
  },
  {
    id: "budget-collections",
    order: 11,
    enabled: true,
    eyebrow: "Section K • Smart Price Brackets",
    title: "Budget collections",
    subtitle: "Filter sample drops instantly by target price ceiling.",
    ctaLabel: "Browse by Budget",
    ctaHref: "/deals",
  },
  {
    id: "featured-brands",
    order: 12,
    enabled: true,
    eyebrow: "Section L • Brand Directory",
    title: "Featured brands",
    subtitle: "Sample brand index prepared for verified partner catalog mapping.",
    ctaLabel: "View all brands",
    ctaHref: "/brands",
    maxItems: 6,
  },
  {
    id: "recently-added",
    order: 13,
    enabled: true,
    eyebrow: "Section M • Fresh Feed Preview",
    title: "Recently added deals",
    subtitle: "Latest fixture additions structured for live feed ingestion.",
    ctaLabel: "See newest drops",
    ctaHref: "/deals?sort=newest",
    maxItems: 4,
  },
  {
    id: "editorial-collections",
    order: 14,
    enabled: true,
    eyebrow: "Section N • Campaign Lookbooks",
    title: "Editorial style collections",
    subtitle:
      "AI-generated campaign moodboards separate from marketplace product imagery.",
    ctaLabel: "Explore Men's Hub",
    ctaHref: "/men",
  },
  {
    id: "newsletter",
    order: 15,
    enabled: true,
    eyebrow: "Section O • Drop Alerts",
    title: "Never miss a smarter find",
    subtitle:
      "Subscribe for curated weekly style edits and verified price-drop notifications when live pipelines launch.",
  },
] as const;

export function getEnabledHomepageSections(): readonly HomepageSectionConfig[] {
  return [...HOMEPAGE_SECTIONS]
    .filter((section) => section.enabled)
    .sort((a, b) => a.order - b.order);
}
