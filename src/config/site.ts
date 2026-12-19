export const siteConfig = {
  name: "Dapper Drop",
  domain: "https://dapperdrop.online",
  tagline: "Style Drops. Smarter Finds.",
  description:
    "Dapper Drop — Style Drops. Smarter Finds. Men's fashion, everyday essentials, footwear, grooming, and verified deal discovery.",
  phase: "Phase 02 — Brand & UI System",
  fixtureBannerNotice:
    "Development UI Preview: Displayed prices, stock states, and sample ratings are clearly labelled development fixtures. Live verified marketplace feeds activate in Phase 03.",
  navigation: [
    { label: "Clothing", href: "/men/clothing" },
    { label: "Shoes", href: "/men/shoes" },
    { label: "Accessories", href: "/men/accessories" },
    { label: "Grooming", href: "/men/grooming" },
    { label: "Featured Deals", href: "/deals" },
  ],
} as const;
