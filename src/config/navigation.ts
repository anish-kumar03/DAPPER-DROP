import type { StorefrontCategoryGroup } from "@/types/domain";

export const STOREFRONT_CATEGORIES: readonly StorefrontCategoryGroup[] = [
  {
    slug: "clothing",
    name: "Clothing",
    href: "/men/clothing",
    summary:
      "Tailored shirts, heavyweight tees, relaxed denim, trousers, and layered outerwear.",
    campaignImage: "/campaigns/menswear-campaign.jpg",
    campaignAlt:
      "Minimalist menswear linen, wool, and sky-blue poplin editorial fabrics",
    subcategories: [
      {
        slug: "shirts",
        name: "Shirts",
        href: "/men/clothing/shirts",
        description: "Oxford, linen, poplin, and structured overshirts.",
      },
      {
        slug: "t-shirts",
        name: "T-shirts",
        href: "/men/clothing/t-shirts",
        description: "Heavyweight Supima, relaxed crewnecks, and multipack basics.",
      },
      {
        slug: "polo-t-shirts",
        name: "Polo T-shirts",
        href: "/men/clothing/polo-t-shirts",
        description: "Pique knit and smart-casual collared polos.",
      },
      {
        slug: "jeans",
        name: "Jeans",
        href: "/men/clothing/jeans",
        description: "Slim-straight, tapered, and selvedge denim cuts.",
      },
      {
        slug: "trousers",
        name: "Trousers",
        href: "/men/clothing/trousers",
        description: "Pleated tailored pants, chinos, and crisp office trousers.",
      },
      {
        slug: "cargos",
        name: "Cargos",
        href: "/men/clothing/cargos",
        description: "Utility ripstop and tapered everyday cargos.",
      },
      {
        slug: "joggers",
        name: "Joggers",
        href: "/men/clothing/joggers",
        description: "Tapered French terry and commuter knit joggers.",
      },
      {
        slug: "shorts",
        name: "Shorts",
        href: "/men/clothing/shorts",
        description: "Tailored chino shorts and breathable lounge styles.",
      },
      {
        slug: "jackets",
        name: "Jackets",
        href: "/men/clothing/jackets",
        description: "Harrington, bomber, denim, and weather-ready shells.",
      },
      {
        slug: "hoodies",
        name: "Hoodies",
        href: "/men/clothing/hoodies",
        description: "Structured fleece pullovers and zip-through layers.",
      },
      {
        slug: "innerwear",
        name: "Innerwear",
        href: "/men/clothing/innerwear",
        description: "Breathable cotton briefs, trunks, and undershirts.",
      },
      {
        slug: "ethnic-wear",
        name: "Ethnic wear",
        href: "/men/clothing/ethnic-wear",
        description: "Short kurtas, Nehru jackets, and festive silhouettes.",
      },
    ],
  },
  {
    slug: "shoes",
    name: "Shoes",
    href: "/men/shoes",
    summary:
      "Court sneakers, performance runners, Goodyear-welted formal shoes, loafers, and slides.",
    campaignImage: "/campaigns/footwear-campaign.jpg",
    campaignAlt: "Minimalist architectural steps and anodized metal editorial platform",
    subcategories: [
      {
        slug: "sneakers",
        name: "Sneakers",
        href: "/men/shoes/sneakers",
        description: "Low-top leather court sneakers and retro runners.",
      },
      {
        slug: "casual-shoes",
        name: "Casual shoes",
        href: "/men/shoes/casual-shoes",
        description: "Canvas slip-ons, suede derbies, and everyday trainers.",
      },
      {
        slug: "formal-shoes",
        name: "Formal shoes",
        href: "/men/shoes/formal-shoes",
        description: "Oxfords, brogues, monk straps, and dress derbies.",
      },
      {
        slug: "sports-shoes",
        name: "Sports shoes",
        href: "/men/shoes/sports-shoes",
        description: "Cushioned road runners and cross-training footwear.",
      },
      {
        slug: "loafers",
        name: "Loafers",
        href: "/men/shoes/loafers",
        description: "Penny loafers, driving moccasins, and suede tassels.",
      },
      {
        slug: "sandals",
        name: "Sandals",
        href: "/men/shoes/sandals",
        description: "Strapped leather and cushioned recovery sandals.",
      },
      {
        slug: "slides",
        name: "Slides",
        href: "/men/shoes/slides",
        description: "Molded EVA post-gym and poolside slides.",
      },
      {
        slug: "clogs",
        name: "Clogs",
        href: "/men/shoes/clogs",
        description: "Contoured slip-on utility and suede clogs.",
      },
    ],
  },
  {
    slug: "accessories",
    name: "Accessories",
    href: "/men/accessories",
    summary:
      "Full-grain belts, slim wallets, timepieces, silk ties, weekender bags, and eyewear.",
    campaignImage: "/campaigns/essentials-campaign.jpg",
    campaignAlt: "Travertine stone and frosted glass everyday essentials still-life",
    subcategories: [
      {
        slug: "belts",
        name: "Belts",
        href: "/men/accessories/belts",
        description: "Reversible formal straps and braided casual belts.",
      },
      {
        slug: "wallets",
        name: "Wallets",
        href: "/men/accessories/wallets",
        description: "Slim RFID bifold wallets and minimalist cardholders.",
      },
      {
        slug: "watches",
        name: "Watches",
        href: "/men/accessories/watches",
        description: "Chronographs, field watches, and minimalist dress dials.",
      },
      {
        slug: "ties",
        name: "Ties",
        href: "/men/accessories/ties",
        description: "Woven silk neckties, knit ties, and pocket squares.",
      },
      {
        slug: "bags",
        name: "Bags",
        href: "/men/accessories/bags",
        description: "Work backpacks, leather duffels, and crossbody slings.",
      },
      {
        slug: "sunglasses",
        name: "Sunglasses",
        href: "/men/accessories/sunglasses",
        description: "Polarized aviators, wayfarers, and acetate frames.",
      },
    ],
  },
  {
    slug: "grooming",
    name: "Grooming",
    href: "/men/grooming",
    summary:
      "Daily skincare, cleansers, SPF protection, hair styling, fragrances, and precision trimmers.",
    campaignImage: "/campaigns/grooming-campaign.jpg",
    campaignAlt: "Frosted glass prisms and rippled cool water on pale slate stone",
    subcategories: [
      {
        slug: "skincare",
        name: "Skincare",
        href: "/men/grooming/skincare",
        description: "Targeted serums, under-eye gels, and barrier care.",
      },
      {
        slug: "face-wash",
        name: "Face wash",
        href: "/men/grooming/face-wash",
        description: "Salicylic, charcoal, and gentle hydrating cleansers.",
      },
      {
        slug: "moisturizers",
        name: "Moisturizers",
        href: "/men/grooming/moisturizers",
        description: "Oil-free matte gels and ceramide daily lotions.",
      },
      {
        slug: "sunscreen",
        name: "Sunscreen",
        href: "/men/grooming/sunscreen",
        description: "Zero-white-cast broad-spectrum SPF 50 protection.",
      },
      {
        slug: "haircare",
        name: "Haircare",
        href: "/men/grooming/haircare",
        description: "Matte clays, sea-salt sprays, and fortifying shampoos.",
      },
      {
        slug: "perfumes",
        name: "Perfumes",
        href: "/men/grooming/perfumes",
        description: "Woody, citrus, aquatic, and amber Eau de Parfums.",
      },
      {
        slug: "trimmers",
        name: "Trimmers",
        href: "/men/grooming/trimmers",
        description: "Cordless beard trimmers and precision body groomers.",
      },
      {
        slug: "grooming-kits",
        name: "Grooming kits",
        href: "/men/grooming/grooming-kits",
        description: "Curated travel skincare, shave, and beard gift sets.",
      },
    ],
  },
] as const;

export const FEATURED_COLLECTION_LINKS = [
  { label: "Today's Best Deals", href: "/deals" },
  { label: "Under ₹499 Finds", href: "/deals/under-499" },
  { label: "Under ₹999 Essentials", href: "/deals/under-999" },
  { label: "Office Rotation", href: "/men/clothing/shirts" },
  { label: "Sneaker Radar", href: "/men/shoes/sneakers" },
  { label: "Buying Guides", href: "/guides" },
  { label: "Compare Drops", href: "/compare" },
  { label: "Price History", href: "/history" },
] as const;

export const ACCOUNT_MENU_LINKS = [
  { label: "My Profile & Account", href: "/account" },
  { label: "Saved Deals", href: "/account/saved" },
  { label: "Recently Viewed", href: "/account/recent" },
  { label: "Deal Activity", href: "/account/activity" },
  { label: "Notifications", href: "/account/notifications" },
  { label: "Sign In", href: "/login" },
  { label: "Create Account", href: "/register" },
  { label: "Admin Console", href: "/admin" },
] as const;

export const MOBILE_BOTTOM_NAV_ITEMS = [
  { label: "Home", href: "/", key: "home" },
  { label: "Categories", href: "/men", key: "categories" },
  { label: "Deals", href: "/deals", key: "deals" },
  { label: "Saved", href: "/saved", key: "saved" },
  { label: "Account", href: "/account", key: "account" },
] as const;
