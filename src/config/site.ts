export const siteConfig = {
  name: "Dapper Drop",
  domain: "https://dapperdrop.online",
  tagline: "Style Drops. Smarter Finds.",
  description:
    "Dapper Drop — Style Drops. Smarter Finds. Men's fashion, everyday essentials, footwear, grooming, and verified deal discovery.",
  phase: "Production Ready — v1.0 Pre-Launch",
  fixtureBannerNotice:
    "Affiliate Disclosure: Dapper Drop curates men's fashion and verified retailer deals from approved partner feeds. Development sample previews are strictly restricted to unconfigured local/staging environments.",
  navigation: [
    { label: "Clothing", href: "/men/clothing" },
    { label: "Shoes", href: "/men/shoes" },
    { label: "Accessories", href: "/men/accessories" },
    { label: "Grooming", href: "/men/grooming" },
    { label: "Featured Deals", href: "/deals" },
  ],
} as const;
