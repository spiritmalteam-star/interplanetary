import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";
import { PUBLIC_ROUTES, SITE_UPDATED } from "@/lib/seo";

/* The one honest map of the house — every public, indexable door,
   truthfully dated. /pricing stays out of the map until real pricing
   can be published truthfully; it is never listed as a placeholder. */
export default function sitemap(): MetadataRoute.Sitemap {
  return PUBLIC_ROUTES.map((route) => ({
    url: route.path === "/" ? SITE_URL : `${SITE_URL}${route.path}`,
    lastModified: new Date(route.updated ?? SITE_UPDATED),
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
