import { guides } from "@/lib/guides";
import { site, SITE_URL } from "@/lib/site";

export const dynamic = "force-static";

export function GET() {
  const links = guides.map(g => "- [" + g.title + "](" + SITE_URL + "/guides/" + g.slug + ")");
  return new Response([
    "# Quick Notes", "", "> " + site.description, "",
    "Page context is optional. Notes are local to one browser profile. No automatic cloud sync. Export JSON before uninstalling.",
    "Free allows 10 active notes. The Pro trial counts seven days of use. Pro costs USD 2.99 once for unlimited notes, search, folders, PIN and local snapshots.",
    "", "## Product", "",
    "- [Overview and interactive demo](" + SITE_URL + "/)",
    "- [Chrome Web Store](" + site.urls.chrome + ")",
    "- [Microsoft Edge Add-ons](" + site.urls.edge + ")",
    "- [Firefox Add-ons](" + site.urls.firefox + ")",
    "- [Privacy](" + site.urls.privacy + ")",
    "", "## Guides", "", ...links, ""
  ].join("\n"), {headers:{"Content-Type":"text/plain; charset=utf-8"}});
}
