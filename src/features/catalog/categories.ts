import type { DepartmentDefinition } from "@/types/domain";

export const DAPPER_DEPARTMENTS: readonly DepartmentDefinition[] = [
  {
    slug: "menswear",
    name: "Men's Fashion",
    tagline: "Tailored & Casual Apparel",
    description:
      "Structured overshirts, breathable linen button-downs, selvedge denim, and outerwear curated for daily rotation.",
    highlights: ["Outerwear", "Shirting", "Tailored Trousers"],
  },
  {
    slug: "essentials",
    name: "Everyday Essentials",
    tagline: "Foundational Wardrobe & Grooming",
    description:
      "Heavyweight Supima tees, merino socks, leather belts, everyday carry accessories, and core wardrobe staples.",
    highlights: ["Core Tees", "Leather Goods", "Grooming Kits"],
  },
  {
    slug: "footwear",
    name: "Footwear",
    tagline: "Sneakers, Boots & Loafers",
    description:
      "Minimalist court sneakers, Goodyear-welted Chelsea boots, loafers, and performance runners across verified sellers.",
    highlights: ["Court Sneakers", "Chelsea Boots", "Loafers"],
  },
  {
    slug: "deal-discovery",
    name: "Deal Discovery",
    tagline: "Verified Partner Price Drops",
    description:
      "Real-time affiliate feed synchronization tracking genuine markdowns, historical lows, and size-available offers.",
    highlights: ["Affiliate Feeds", "Price History", "Drop Alerts"],
  },
] as const;
