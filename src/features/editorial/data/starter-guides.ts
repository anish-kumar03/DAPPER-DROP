import type { StorefrontDepartment } from "@/types/domain";

export interface EditorialCategoryItem {
  readonly id: string;
  readonly slug: string;
  readonly name: string;
  readonly description: string | null;
  readonly sortOrder: number;
}

export interface EditorialRelatedProductCard {
  readonly productId: string;
  readonly slug: string;
  readonly title: string;
  readonly brand: string;
  readonly categoryName: string;
  readonly department: StorefrontDepartment;
  readonly editorNote: string | null;
  readonly imageUrl: string | null;
  readonly primaryOfferId: string | null;
  readonly salePriceMinor: number | null;
  readonly originalPriceMinor: number | null;
  readonly discountPercent: number | null;
  readonly marketplaceName: string | null;
}

export interface EditorialArticleView {
  readonly id: string;
  readonly slug: string;
  readonly title: string;
  readonly excerpt: string | null;
  readonly bodyMarkdown: string;
  readonly categorySlug: string | null;
  readonly categoryName: string | null;
  readonly coverImageUrl: string | null;
  readonly coverImageAlt: string;
  readonly authorName: string;
  readonly authorRole: string | null;
  readonly authorBio: string | null;
  readonly seoTitle: string | null;
  readonly seoDescription: string | null;
  readonly canonicalUrl: string | null;
  readonly readingTimeMinutes: number;
  readonly relatedDepartment: StorefrontDepartment | null;
  readonly isFeatured: boolean;
  readonly isSponsored?: boolean;
  readonly sponsorName?: string | null;
  readonly sponsorshipDisclosure?: string | null;
  readonly publishedAt: string | null;
  readonly updatedAt: string;
  readonly relatedProducts: readonly EditorialRelatedProductCard[];
  readonly isPreviewStarter: boolean;
}

export interface ParsedGuideBlock {
  readonly type: "paragraph" | "list";
  readonly text?: string;
  readonly items?: readonly string[];
}

export interface ParsedGuideSection {
  readonly id: string;
  readonly heading: string | null;
  readonly blocks: readonly ParsedGuideBlock[];
}

/**
 * Parses clean structured Markdown sections safely into React data structures
 * (zero `dangerouslySetInnerHTML`) with deterministic anchor IDs for guide navigation.
 */
export function parseGuideMarkdownSections(
  markdown: string,
): readonly ParsedGuideSection[] {
  const lines = markdown.replaceAll("\r\n", "\n").split("\n");
  const sections: ParsedGuideSection[] = [];
  let currentHeading: string | null = null;
  let currentBlocks: ParsedGuideBlock[] = [];
  let paragraphLines: string[] = [];
  let listItems: string[] = [];

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      currentBlocks.push({
        type: "paragraph",
        text: paragraphLines.join(" ").trim(),
      });
      paragraphLines = [];
    }
  };

  const flushList = () => {
    if (listItems.length > 0) {
      currentBlocks.push({
        type: "list",
        items: [...listItems],
      });
      listItems = [];
    }
  };

  const pushSection = () => {
    flushParagraph();
    flushList();
    if (currentHeading !== null || currentBlocks.length > 0) {
      const slugBase = (currentHeading ?? `section-${sections.length + 1}`)
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
      sections.push({
        id: slugBase || `section-${sections.length + 1}`,
        heading: currentHeading,
        blocks: currentBlocks,
      });
      currentBlocks = [];
    }
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph();
      flushList();
      continue;
    }
    if (trimmed.startsWith("# ") && sections.length === 0 && currentHeading === null) {
      // Skip duplicate H1 title line already rendered cleanly in page header
      continue;
    }
    if (trimmed.startsWith("## ") || trimmed.startsWith("### ")) {
      pushSection();
      currentHeading = trimmed.replace(/^#{2,3}\s+/, "").trim();
      continue;
    }
    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      flushParagraph();
      listItems.push(trimmed.slice(2).trim());
      continue;
    }
    flushList();
    paragraphLines.push(trimmed);
  }

  pushSection();
  return sections;
}

export const STARTER_EDITORIAL_CATEGORIES: readonly EditorialCategoryItem[] = [
  {
    id: "starter-cat-buying",
    slug: "buying-guides",
    name: "Men's Fashion Buying Guides",
    description: "Material specifications, weave weight, and construction checklists.",
    sortOrder: 10,
  },
  {
    id: "starter-cat-shirts",
    slug: "budget-shirts",
    name: "Best Budget Shirts",
    description: "Evaluating Oxford cloth GSM, collar roll, and seam durability.",
    sortOrder: 20,
  },
  {
    id: "starter-cat-sneakers",
    slug: "sneaker-recommendations",
    name: "Everyday Sneaker Recommendations",
    description: "Stitched cupsoles, leather grain checks, and cushioning breakdown.",
    sortOrder: 30,
  },
  {
    id: "starter-cat-grooming",
    slug: "mens-grooming",
    name: "Men's Grooming",
    description: "Cordless trimmer steel blades, battery cells, and EDT sillage notes.",
    sortOrder: 40,
  },
  {
    id: "starter-cat-skincare",
    slug: "skincare-essentials",
    name: "Skincare Essentials",
    description: "SPF UV filters, pH-balanced cleansers, and barrier hydration.",
    sortOrder: 50,
  },
  {
    id: "starter-cat-brands",
    slug: "brand-comparisons",
    name: "Brand Comparisons",
    description: "Sizing consistency, stitching standards, and durability comparisons.",
    sortOrder: 60,
  },
  {
    id: "starter-cat-outfits",
    slug: "outfit-combinations",
    name: "Outfit Combinations",
    description: "Cohesive pairing blueprints for office, commuting, and travel.",
    sortOrder: 70,
  },
  {
    id: "starter-cat-seasonal",
    slug: "seasonal-collections",
    name: "Seasonal Collections",
    description: "Humid-weather breathable weaves and wet-season shoe care.",
    sortOrder: 80,
  },
  {
    id: "starter-cat-compare",
    slug: "product-comparisons",
    name: "Product Comparison Articles",
    description: "Side-by-side specification and care analyses.",
    sortOrder: 90,
  },
];

export const STARTER_EDITORIAL_GUIDES: readonly EditorialArticleView[] = [
  {
    id: "starter-guide-smart-casual",
    slug: "five-piece-smart-casual-rotation",
    title: "Building a 5-Piece Smart Casual Rotation That Beats Impulse Buying",
    excerpt:
      "How to anchor an everyday wardrobe around breathable Oxford cloth, neutral trousers, stitched leather sneakers, and tonal hardware.",
    bodyMarkdown: [
      "## Why Modular Pairing Outperforms Closet Volume",
      "A concise wardrobe built around neutral charcoal, navy, crisp white, and sky-blue tones avoids awkward orphan pieces while simplifying morning dressing.",
      "- Two textured shirts: one mid-weight brushed Oxford (~155 GSM) and one airy summer linen-cotton blend.",
      "- Two versatile bottoms: tapered stretch chinos for desk days and dark indigo straight denim for casual wear.",
      "- One clean stitched cupsole leather court sneaker paired with a full-grain reversible belt.",
      "## Fabric & Construction Checks Before Ordering",
      "Inspect product descriptions for exact fabric composition (100% cotton vs high polyester blends), lock-stitched buttonholes, and collar interlining stability.",
      "## Care Habits That Double Garment Lifespan",
      "Cold-wash shirts inside out, air-dry away from harsh direct heat, and use cedar shoe trees in leather sneakers after wet commutes.",
    ].join("\n\n"),
    categorySlug: "outfit-combinations",
    categoryName: "Outfit Combinations",
    coverImageUrl: "/campaigns/menswear-campaign.jpg",
    coverImageAlt: "Draped navy wool, sky-blue cotton poplin, and grey linen fabrics",
    authorName: "Arjun Mehta",
    authorRole: "Menswear Research Editor",
    authorBio:
      "Focuses on textile weights, Asian sizing consistency, and practical wardrobe building.",
    seoTitle: "Building a 5-Piece Smart Casual Men's Wardrobe Rotation",
    seoDescription:
      "Research-led guide to pairing Oxford shirting, neutral trousers, and clean leather court sneakers for maximum daily versatility.",
    canonicalUrl: null,
    readingTimeMinutes: 6,
    relatedDepartment: "clothing",
    isFeatured: true,
    publishedAt: "2026-12-01T09:00:00.000Z",
    updatedAt: "2026-12-15T09:00:00.000Z",
    relatedProducts: [],
    isPreviewStarter: true,
  },
  {
    id: "starter-guide-budget-shirts",
    slug: "oxford-vs-poplin-budget-shirt-guide",
    title: "Oxford vs Poplin: How to Judge Budget Men's Shirts Before Buying",
    excerpt:
      "Inspect weave density, collar interfacing, and stitch frequency so affordable shirting drapes cleanly past the first five washes.",
    bodyMarkdown: [
      "## Oxford Cloth vs Crisp Poplin vs Linen Blends",
      "Basketweave Oxford offers natural texture and tear resistance without clinging to damp skin, while tight poplin shines neatly under blazers.",
      "- Choose Oxford (~145–170 GSM) for opaque structure without an undershirt.",
      "- Choose Poplin (~110–130 GSM) for formal office tuck-ins and crisp cuff creases.",
      "- Look for linen-cotton blends (55% linen / 45% cotton) in humid summer climates to curb deep creasing.",
      "## Five Seam & Collar Inspection Markers",
      "Compare single-needle side seams, spare buttons sewn onto the lower placket, crisp box pleats across the back yoke, and breathable cotton gussets.",
    ].join("\n\n"),
    categorySlug: "budget-shirts",
    categoryName: "Best Budget Shirts",
    coverImageUrl: "/campaigns/hero-campaign.jpg",
    coverImageAlt: "Minimalist sky-blue menswear tailoring editorial banner",
    authorName: "Rohan Kulkarni",
    authorRole: "Apparel Construction Analyst",
    authorBio:
      "Evaluates Indian and global menswear fabric GSM, shrinkage resilience, and collar finishing.",
    seoTitle: "Oxford vs Poplin Men's Shirt Buying Guide — Best Budget Checks",
    seoDescription:
      "Compare weave GSM, seam density, and breathability before buying men's formal and casual shirts online.",
    canonicalUrl: null,
    readingTimeMinutes: 5,
    relatedDepartment: "clothing",
    isFeatured: false,
    publishedAt: "2026-12-03T09:00:00.000Z",
    updatedAt: "2026-12-15T09:00:00.000Z",
    relatedProducts: [],
    isPreviewStarter: true,
  },
  {
    id: "starter-guide-sneakers",
    slug: "everyday-leather-sneaker-durability-guide",
    title: "Everyday Men's Sneakers: Cup-Sole Stitching, Leather Grain & Comfort",
    excerpt:
      "Separate cemented foam fast-fashion pairs from stitched rubber cupsoles built to handle urban pavement wear.",
    bodyMarkdown: [
      "## Sidewall Stitching Over Adhesive-Only Soles",
      "A 360-degree stitched cupsole anchors upper leather directly into dense rubber, resisting wet pavement sole peeling cleanly.",
      "- Inspect heel counter rigidity to stabilize ankle pronation during long walks.",
      "- Prefer breathable leather or cotton canvas linings over thick synthetic foam traps.",
      "## Low-Profile Court vs Performance Runner Crossovers",
      "White or off-white minimalist court profiles pair cleanly with chinos and selvedge denim, while EVA runners belong to heavy treadmill mileage.",
    ].join("\n\n"),
    categorySlug: "sneaker-recommendations",
    categoryName: "Everyday Sneaker Recommendations",
    coverImageUrl: "/campaigns/footwear-campaign.jpg",
    coverImageAlt: "Architectural footwear display steps in cool slate and blue light",
    authorName: "Kabir Nair",
    authorRole: "Footwear Specialist",
    authorBio:
      "Studies outsole durability, last shapes, and Indian size conversion charts.",
    seoTitle: "Everyday Men's Sneakers Guide: Cupsoles & Leather Quality",
    seoDescription:
      "Technical comparison of stitched cupsoles, leather thickness, and ergonomic arch support for daily commute sneakers.",
    canonicalUrl: null,
    readingTimeMinutes: 5,
    relatedDepartment: "shoes",
    isFeatured: false,
    publishedAt: "2026-12-05T09:00:00.000Z",
    updatedAt: "2026-12-15T09:00:00.000Z",
    relatedProducts: [],
    isPreviewStarter: true,
  },
  {
    id: "starter-guide-skincare",
    slug: "mens-three-step-skincare-spf-guide",
    title: "A Research-Backed 3-Step Skincare & Broad-Spectrum SPF Guide for Men",
    excerpt:
      "Cut through bloated 9-step routines by verifying pH-balanced cleansers, barrier humectants, and reliable PA++++ UV filters.",
    bodyMarkdown: [
      "## Step 1: Non-Stripping Daily Cleanse",
      "Avoid high-alkaline soap bars that leave tight dry skin and rebound oiliness. Select gentle amino-acid or low-percentage salicylic cleansers tuned near pH 5.5.",
      "## Step 2: Lightweight Humidity-Ready Hydration",
      "Look for glycerin, panthenol, hyaluronic acid, or niacinamide gel-creams that hydrate cleanly without greasy daytime shine.",
      "## Step 3: Broad-Spectrum UVA/UVB Protection",
      "Verify SPF 50 along with clear PA+++ or PA++++ UVA protection using modern photostable filters in zero-white-cast fluid emulsions.",
    ].join("\n\n"),
    categorySlug: "skincare-essentials",
    categoryName: "Skincare Essentials",
    coverImageUrl: "/campaigns/grooming-campaign.jpg",
    coverImageAlt:
      "Frosted glass prisms and cool water ripple skincare editorial still-life",
    authorName: "Dr. Sameer Verma",
    authorRole: "Grooming Formulation Reviewer",
    authorBio:
      "Translates dermatological ingredient labels into practical everyday routines.",
    seoTitle: "Men's 3-Step Skincare & Broad-Spectrum Sunscreen Buying Guide",
    seoDescription:
      "Inspect pH cleansers, barrier moisturizers, and photostable SPF 50 UV filters without marketing hype.",
    canonicalUrl: null,
    readingTimeMinutes: 7,
    relatedDepartment: "grooming",
    isFeatured: false,
    publishedAt: "2026-12-08T09:00:00.000Z",
    updatedAt: "2026-12-15T09:00:00.000Z",
    relatedProducts: [],
    isPreviewStarter: true,
  },
  {
    id: "starter-guide-grooming-hardware",
    slug: "cordless-trimmer-blades-and-battery-guide",
    title: "Men's Grooming Hardware: Blade Metallurgy, Li-Ion Cells & IPX Ratings",
    excerpt:
      "Compare self-sharpening titanium-coated steel blades, USB-C fast charging, and washable IPX7 waterproofing.",
    bodyMarkdown: [
      "## Stainless vs Titanium-Coated Blades",
      "Precision self-sharpening steel or titanium-coated cutters glide smoothly through coarse beard hair without tugging or overheating.",
      "- Prioritize Lithium-Ion batteries with true USB-C PD or 5V charging over legacy NiMH cells.",
      "- Verify genuine IPX7 washable certification when rinsing trimmer heads under running tap water.",
    ].join("\n\n"),
    categorySlug: "mens-grooming",
    categoryName: "Men's Grooming",
    coverImageUrl: "/campaigns/essentials-campaign.jpg",
    coverImageAlt: "Minimalist stone hardware display for everyday grooming essentials",
    authorName: "Arjun Mehta",
    authorRole: "Menswear Research Editor",
    authorBio:
      "Focuses on textile weights, Asian sizing consistency, and durable hardware picks.",
    seoTitle: "Cordless Beard Trimmer Buying Guide — Blades, Li-Ion & IPX7",
    seoDescription:
      "Understand cutter metallurgy, lithium battery runtimes, and lock-in length combs before picking a grooming trimmer.",
    canonicalUrl: null,
    readingTimeMinutes: 5,
    relatedDepartment: "grooming",
    isFeatured: false,
    publishedAt: "2026-12-10T09:00:00.000Z",
    updatedAt: "2026-12-15T09:00:00.000Z",
    relatedProducts: [],
    isPreviewStarter: true,
  },
  {
    id: "starter-guide-seasonal-linen",
    slug: "warm-weather-linen-and-monsoon-accessories-checklist",
    title:
      "Seasonal Checklist: Breathable Summer Linen & Wet-Season Leather Protection",
    excerpt:
      "Adapt shirting weaves, UV sunglasses, and water-resistant leather straps across harsh heat and monsoon transitions.",
    bodyMarkdown: [
      "## High-Humidity Wardrobe Adjustments",
      "Swap tight synthetic poly-knits for breathable long-staple cotton pique polos and slub-textured linen blends with open camp collars.",
      "- Pair polarized UV400 eyewear with neutral acetate frames for bright glare commutes.",
      "- Protect vegetable-tanned belts and formal Oxfords from monsoon puddles by rotating water-repellent suede sprays or molded EVA slides outdoors.",
    ].join("\n\n"),
    categorySlug: "seasonal-collections",
    categoryName: "Seasonal Collections",
    coverImageUrl: "/campaigns/menswear-campaign.jpg",
    coverImageAlt: "Seasonal breathable linen and cotton poplin menswear fabrics",
    authorName: "Rohan Kulkarni",
    authorRole: "Apparel Construction Analyst",
    authorBio:
      "Evaluates seasonal weave breathability and weatherproofing accessories.",
    seoTitle: "Seasonal Men's Style Checklist: Summer Linen & Monsoon Care",
    seoDescription:
      "Practical warm-weather weave selection and wet-season footwear and belt maintenance guide.",
    canonicalUrl: null,
    readingTimeMinutes: 4,
    relatedDepartment: "accessories",
    isFeatured: false,
    publishedAt: "2026-12-12T09:00:00.000Z",
    updatedAt: "2026-12-15T09:00:00.000Z",
    relatedProducts: [],
    isPreviewStarter: true,
  },
];
