import Link from "next/link";
import type { Metadata } from "next";
import { StoreButtons } from "@/components/StoreButtons";
import { ClipDemo } from "@/components/ClipDemo";
import { Gallery } from "@/components/Gallery";
import { BrandMark } from "@/components/BrandMark";
import { guides } from "@/lib/guides";
import { CONTACT_MAILTO, SITE_URL, site } from "@/lib/site";
import "./home.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const strengths = [
  [
    "Offline and local-first",
    "Notes live in IndexedDB inside your browser profile. Disconnect from the internet and keep writing without creating an account.",
  ],
  [
    "Clip with source memory",
    "Save selected text into Inbox with the page title and URL. Return to any article later and pull up matching notes with This page.",
  ],
  [
    "20-version local history",
    "Every saved revision stays on your device. Restore an older version anytime without losing the text you had open.",
  ],
  [
    "Ranked search that highlights",
    "Titles outrank passing mentions, hidden HTML never triggers false hits, and matching words highlight right on each card (Pro after trial).",
  ],
  [
    "Side panel & checklists",
    "Keep notes open beside long reads, check off tasks as you go, pick a color ribbon, and enter Focus mode with one click.",
  ],
  [
    "Seven languages, honest price",
    "Translated in English, German, Spanish, French, Italian, Portuguese, and Romanian. Ten active notes free; $2.99 once for Pro.",
  ],
] as const;

const questions = [
  [
    "Can I use Quick Notes without an account?",
    "Yes. Create, edit and read notes offline in the same Chrome, Edge or Firefox profile. Pro payment and license services may require internet access and an email address.",
  ],
  [
    "Does it save every page I visit?",
    "You choose what to save. With Include Page Context enabled, a note can include the current page title and link. Turn it off under Settings → Context to save text alone.",
  ],
  [
    "What happens after the trial?",
    "The trial lasts seven days of use — only days you open Quick Notes count. Your existing notes stay readable and editable. On Free, you can create another note when you have fewer than ten active notes.",
  ],
  [
    "Can I move my notes to another computer?",
    "Yes. Download a JSON backup and import it in the new browser profile. There is no automatic cloud sync. Export before uninstalling because removing the extension deletes its local data.",
  ],
  [
    "How do I restore an earlier version?",
    "Open a note and choose Version history. Restore a previous version to bring its contents back. Up to 20 previous versions per note stay on this device.",
  ],
];

const schema = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: site.name,
      description: site.description,
      url: SITE_URL,
      operatingSystem: "Desktop",
      applicationCategory: "ProductivityApplication",
      browserRequirements: "Chrome, Microsoft Edge, or Firefox",
      image: SITE_URL + "/assets/quick-notes/screenshot-1.png",
      installUrl: [site.urls.chrome, site.urls.edge, site.urls.firefox],
      offers: [
        { "@type": "Offer", name: "Free", price: 0, priceCurrency: "USD" },
        { "@type": "Offer", name: "Pro", price: 2.99, priceCurrency: "USD" },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: questions.map(([name, text]) => ({
        "@type": "Question",
        name,
        acceptedAnswer: { "@type": "Answer", text },
      })),
    },
  ],
};

export default function Home() {
  return (
    <div className="qn">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(schema).replaceAll("<", "\\u003c"),
        }}
      />

      <header className="wrap topnav">
        <Link className="wordmark" href="/">
          <BrandMark size={28} />
          Quick Notes
        </Link>
        <nav aria-label="Primary">
          <a href="#demo">Try it</a>
          <a href="#strengths">Strengths</a>
          <a href="#plans">Pricing</a>
          <a href="#guides">Guides</a>
          <a href="#faq">FAQ</a>
        </nav>
        <a className="get" href="#install">
          Get Quick Notes
        </a>
      </header>

      <main>
        <div className="wrap intro">
          <div className="pitch">
            <h1>
              Save the quote.
              <br />
              Keep the source.
            </h1>
            <p>
              Right-click any passage to save it with its link. Write offline,
              check off tasks in the side panel, and keep 20 local versions per
              note — no account required.
            </p>
            <StoreButtons />
            <small>10 active notes free · Chrome, Edge &amp; Firefox · Local IndexedDB storage</small>
          </div>
          <ClipDemo />
        </div>

        <section className="wrap section" id="strengths">
          <div className="section-head">
            <h2>Built like index cards, fast as a shortcut</h2>
            <p>
              Open the actual interface below. Every view stays responsive even
              with hundreds of saved notes, in light archival paper or dark desk mode.
            </p>
          </div>
          <Gallery />
          <div className="strength-list">
            {strengths.map(([title, copy]) => (
              <div className="strength-item" key={title}>
                <h3>{title}</h3>
                <p>{copy}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="night" id="features">
          <div className="wrap split">
            <div>
              <h2>From reading to doing in 30 seconds</h2>
              <p>
                Clip a paragraph into Inbox. Turn a question into a task, set a
                reminder and find the card again the moment you revisit the page.
              </p>
              <Link className="text-link" href="/guides/save-selected-text">
                Read the clipping guide →
              </Link>
            </div>
            <video
              controls
              playsInline
              preload="none"
              aria-label="Quick Notes feature tour with on-screen text"
              poster="/assets/quick-notes/screenshot-1.png"
              src="/assets/quick-notes/quick-notes.mp4"
            />
          </div>
        </section>

        <section className="wrap section" id="plans">
          <div className="section-head">
            <h2>Start with seven active days of Pro</h2>
            <p>
              Only days you actually open Quick Notes count. Keep the core plan
              free afterwards, or unlock Pro with a single payment.
            </p>
          </div>
          <div className="plans">
            <article className="plan">
              <div className="plan-head">
                <h3>Free</h3>
                <b>$0</b>
              </div>
              <ul>
                <li>10 active notes with no character limit</li>
                <li>Right-click capture, side panel, tasks and reminders</li>
                <li>20-version history and 24 hours in Trash</li>
                <li>JSON, Markdown and plain-text exports</li>
              </ul>
            </article>
            <article className="plan plan-pro">
              <div className="plan-head">
                <h3>Pro</h3>
                <b>$2.99 once</b>
              </div>
              <ul>
                <li>Everything in Free, with unlimited notes</li>
                <li>Ranked full-text search with match highlights and folders</li>
                <li>PIN lock and background local backup snapshots</li>
                <li>Seven days in Trash</li>
              </ul>
            </article>
          </div>
        </section>

        <section className="wrap section split split-top" id="guides">
          <div>
            <h2>Practical guides</h2>
            <p>Short walkthroughs for clipping, side-panel tasks, offline use, and safe backups.</p>
          </div>
          <div>
            {guides.map((g) => (
              <Link className="row" key={g.slug} href={"/guides/" + g.slug}>
                {g.title} <span>↗</span>
              </Link>
            ))}
          </div>
        </section>

        <section className="wrap section split split-top" id="faq">
          <div>
            <h2>Common questions</h2>
            <p>Clear answers on storage, privacy, trials, and moving profiles.</p>
            <Link className="text-link" href="/privacy">
              Privacy Policy →
            </Link>
          </div>
          <div>
            {questions.map(([q, a]) => (
              <details key={q}>
                <summary className="row">
                  {q}
                  <span>+</span>
                </summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="night install" id="install">
          <div className="wrap">
            <h2>Keep your next good find.</h2>
            <p>Free to install on Chrome, Microsoft Edge and Firefox. No sign-up, no cloud lock-in.</p>
            <StoreButtons />
          </div>
        </section>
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
