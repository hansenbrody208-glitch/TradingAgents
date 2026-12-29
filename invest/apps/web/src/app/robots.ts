import type { MetadataRoute } from "next";

/** Private. No search engine has any business here. */
export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", disallow: "/" } };
}
