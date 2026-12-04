import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

// Signed-in workspace pages hold private study data, so crawlers stay on the public pages.
const PRIVATE = ["/desk", "/home", "/library", "/profile", "/upload", "/progress", "/settings", "/lesson", "/welcome", "/offline", "/~offline", "/api/", "/auth/"];

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/", disallow: PRIVATE }, sitemap: `${SITE_URL}/sitemap.xml` };
}
