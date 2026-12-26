import Link from "next/link";
import { notFound } from "next/navigation";
import { guides } from "@/lib/guides";
import { StoreButtons } from "@/components/StoreButtons";
import { BrandMark } from "@/components/BrandMark";
import { CONTACT_MAILTO, SITE_URL } from "@/lib/site";
import "../../home.css";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return guides.map(({ slug }) => ({ slug }));
}

export const dynamicParams = false;

async function getGuide({ params }: Props) {
  const { slug } = await params;
  return guides.find((g) => g.slug === slug) ?? notFound();
}

export async function generateMetadata(props: Props) {
  const g = await getGuide(props);
  const title = g.title + " | Quick Notes";
  const url = "/guides/" + g.slug;
  return {
    title,
    description: g.intro,
    alternates: { canonical: url },
    openGraph: {
      title,
      url,
      description: g.intro,
      type: "article",
      images: ["/assets/quick-notes/screenshot-1.png"],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description: g.intro,
      images: ["/assets/quick-notes/screenshot-1.png"],
    },
  };
}

export default async function Guide(props: Props) {
  const g = await getGuide(props);
  return (
    <div className="qn guide">
      <header className="wrap topnav">
        <Link className="wordmark" href="/">
          <BrandMark size={28} />
          Quick Notes
        </Link>
        <Link className="get" href="/#install">
          Get Quick Notes
        </Link>
      </header>
      <main>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "TechArticle",
              headline: g.title,
              description: g.intro,
              url: SITE_URL + "/guides/" + g.slug,
              author: { "@type": "Organization", name: "Quick Notes" },
            }).replaceAll("<", "\\u003c"),
          }}
        />
        <article>
          <Link className="text-link" href="/#guides">
            ← Quick Notes / Guides
          </Link>
          <h1>{g.title}</h1>
          <p>{g.intro}</p>
          {g.steps.map(([title, text], i) => (
            <section key={title}>
              <h2>
                {i + 1}. {title}
              </h2>
              <p>{text}</p>
            </section>
          ))}
          <StoreButtons />
          <Link className="text-link" href="/#plans">
            Compare Free and Pro →
          </Link>
          <aside>
            {guides
              .filter((x) => x.slug !== g.slug)
              .map((x) => (
                <Link key={x.slug} className="row" href={"/guides/" + x.slug}>
                  {x.title} <span>↗</span>
                </Link>
              ))}
          </aside>
        </article>
      </main>
      <footer className="wrap topnav site-footer">
        <Link className="wordmark" href="/">
          <BrandMark size={24} />
          Quick Notes
        </Link>
        <div className="site-footer-links">
          <Link href="/privacy">Privacy Policy</Link>
          <a href={CONTACT_MAILTO}>Contact</a>
        </div>
      </footer>
    </div>
  );
}
