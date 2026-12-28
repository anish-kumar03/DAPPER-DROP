import type { MetadataRoute } from "next";
import { resolveSiteOrigin } from "@/lib/seo/metadata";

export default function robots(): MetadataRoute.Robots {
  const origin = resolveSiteOrigin();
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/men", "/deals", "/brands", "/guides", "/product/", "/history"],
      disallow: [
        "/api/",
        "/admin",
        "/admin/",
        "/account",
        "/account/",
        "/go/",
        "/login",
        "/register",
        "/verify-otp",
        "/auth/",
        "/notifications/",
        "/search",
        "/saved",
        "/compare",
        "/maintenance",
      ],
    },
    sitemap: `${origin}/sitemap.xml`,
    host: origin,
  };
}
