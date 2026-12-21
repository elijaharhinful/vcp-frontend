import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/communicator", "/login", "/api", "/verify/"] },
    sitemap: `${siteOrigin()}/sitemap.xml`,
  };
}
