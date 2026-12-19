import type { MetadataRoute } from "next";

/** The whole app stays out of search indexes. A public page can allow its own path here later. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      disallow: "/",
    },
  };
}
