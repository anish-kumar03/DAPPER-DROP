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

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = getSiteOrigin();
  return [
    {
      url: `${origin}/`,
      changeFrequency: "daily",
      priority: 1,
    },
  ];
}
