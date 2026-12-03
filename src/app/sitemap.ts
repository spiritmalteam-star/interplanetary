import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { PUBLIC_ROUTES } from "@/lib/seo";

/* The one honest map of the house — every public, indexable door,
   truthfully dated. Pages that are not ready (sovereign, pricing,
   privacy, terms) stay out of the map until they can be published
   truthfully, and never appear here as placeholders. */
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_ROUTES.map((route) => ({
    url: route.path === "/" ? SITE_URL : `${SITE_URL}${route.path}`,
    lastModified: new Date(),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
