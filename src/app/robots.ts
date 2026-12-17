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

export default function robots(): MetadataRoute.Robots {
  const origin = getSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/admin", "/account", "/saved", "/login", "/register"],
    },
    sitemap: `${origin}/sitemap.xml`,
  };
}
