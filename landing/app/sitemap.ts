import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

import { guides } from "@/lib/guides";
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    ...guides.map(g=>({url:SITE_URL+"/guides/"+g.slug,priority:0.8})),
    {
      url: SITE_URL,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 1,
    },
    {
      // Both store listings point here, so it must be crawlable and stable.
      url: `${SITE_URL}/privacy`,
      lastModified: new Date(),
      changeFrequency: "yearly",
      priority: 0.5,
    },
  ];
}
