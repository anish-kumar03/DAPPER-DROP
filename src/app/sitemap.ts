import type { MetadataRoute } from "next";
import { getPublicEnv } from "@/config/env.public";
import { siteConfig } from "@/config/site";

function getSiteOrigin(): string {
  try {
    return getPublicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  } catch {
    return siteConfig.domain;
  }
}

const INDEXABLE_ROUTES = [
  "/",
  "/men",
  "/men/clothing",
  "/men/shoes",
  "/men/accessories",
  "/men/grooming",
  "/deals",
  "/brands",
] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOrigin();
  return INDEXABLE_ROUTES.map((route) => ({
    url: `${origin}${route}`,
    changeFrequency: "daily",
    priority: route === "/" ? 1 : 0.8,
  }));
}
