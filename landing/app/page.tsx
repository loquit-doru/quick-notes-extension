import Link from "next/link";
import type { Metadata } from "next";
import Image from "next/image";
import { StoreButtons } from "@/components/StoreButtons";
import { ClipDemo } from "@/components/ClipDemo";
import { guides } from "@/lib/guides";
import { CONTACT_MAILTO, SITE_URL, site } from "@/lib/site";
import "./home.css";

export const metadata: Metadata = { alternates: { canonical: "/" } };

const questions = [
  ["Can I use Quick Notes without an account?", "Yes. Create, edit and read notes offline in the same Chrome or Edge profile. Pro payment and license services may require internet access and an email address."],
  ["Does it save every page I visit?", "You choose what to save. With Include Page Context enabled, a note can include the current page title and link. Turn it off under Settings → Context to save text alone."],
  ["What happens after the trial?", "The trial lasts seven days of use. Your existing notes stay readable and editable. On Free, you can create another note when you have fewer than ten active notes."],
  ["Can I move my notes to another computer?", "Yes. Download a JSON backup and import it in the new browser profile. There is no automatic cloud sync. Export before uninstalling because removing the extension deletes its local data."],
  ["How do I restore an earlier version?", "Open a note and choose Version history. Restore a previous version to bring its contents back. Up to 20 previous versions per note stay on this device."],
];

const schema = {
  "@context":"https://schema.org", "@graph":[
    {"@type":"SoftwareApplication",name:site.name,description:site.description,url:SITE_URL,
      operatingSystem:"Desktop",applicationCategory:"ProductivityApplication",browserRequirements:"Chrome or Microsoft Edge",
      image:SITE_URL+"/assets/quick-notes/screenshot-1.png",installUrl:[site.urls.chrome,site.urls.edge],
      offers:[{"@type":"Offer",name:"Free",price:0,priceCurrency:"USD"},{"@type":"Offer",name:"Pro",price:2.99,priceCurrency:"USD"}]},
    {"@type":"FAQPage",mainEntity:questions.map(([name,text])=>({"@type":"Question",name,acceptedAnswer:{"@type":"Answer",text}}))},
  ],
};

export default function Home() {
  return <div className="qn">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(schema).replaceAll("<","\\u003c")}}/>
    <header className="wrap topnav">
      <Link className="wordmark" href="/"><Image src="/assets/quick-notes/icon.png" width={36} height={36} alt=""/>Quick Notes</Link>
      <nav><a href="#demo">Try it</a><a href="#plans">Pricing</a><a href="#guides">Guides</a><a href="#faq">FAQ</a></nav>
      <a className="get" href="#install">Get Quick Notes <span>↗</span></a>
    </header>
    <main>
      <div className="wrap intro">
        <div className="pitch">
          <div className="eyebrow"><i/> Offline notepad for Chrome &amp; Edge</div>
          <h1>Save the quote.<br/><em>Keep the source.</em></h1>
          <p>Right-click a passage to save it with a link. Add tasks in the side panel while you read. Your notes stay in your browser.</p>
          <StoreButtons/>
          <small>10 active notes free · No account required</small>
        </div>
        <ClipDemo/>
      </div>
      <section className="tour" id="features"><div className="wrap split">
        <div><div className="eyebrow">30-second tour</div><h2>From reading to doing</h2>
          <p>Clip a paragraph into Inbox. Turn a question into a task, set a reminder and find the note again when you revisit the page.</p>
          <Link href="/guides/save-selected-text">Read the clipping guide →</Link>
        </div>
        <video controls playsInline preload="none" aria-label="Quick Notes feature tour with on-screen text" poster="/assets/quick-notes/screenshot-1.png" src="/assets/quick-notes/quick-notes.mp4"/>
      </div></section>
      <section className="wrap section" id="plans">
        <div className="eyebrow">Free vs Pro</div><h2>Start with seven days of Pro</h2>
        <p>Only days you use Quick Notes count. Keep using Free afterwards or unlock Pro once.</p>
        <div className="plans">
          <article><h3>Free <b>$0</b></h3><ul><li>10 active notes with no length limit</li><li>Right-click capture, side panel, tasks and reminders</li><li>Version history and 24 hours in Trash</li><li>JSON, Markdown and text exports</li></ul></article>
          <article><h3>Pro <b>$2.99 once</b></h3><ul><li>Everything in Free, with unlimited notes</li><li>Full-text search and folders</li><li>PIN lock and local backup snapshots</li><li>Seven days in Trash</li></ul></article>
        </div>
      </section>
      <section className="wrap section split" id="guides">
        <div><div className="eyebrow">Practical guides</div><h2>Get more from your notes</h2></div>
        <div>{guides.map(g=><Link className="row" key={g.slug} href={"/guides/"+g.slug}>{g.title} <span>↗</span></Link>)}</div>
      </section>
      <section className="wrap section split" id="faq">
        <div><div className="eyebrow">FAQ</div><h2>Common questions</h2><Link href="/privacy">Privacy Policy →</Link></div>
        <div>{questions.map(([q,a])=><details key={q}><summary className="row">{q}<span>+</span></summary><p>{a}</p></details>)}</div>
      </section>
      <section className="install" id="install"><h2>Keep your next good find.</h2><StoreButtons/></section>
    </main>
    <footer className="wrap topnav"><strong>Quick Notes</strong><Link href="/privacy">Privacy Policy</Link><a href={CONTACT_MAILTO}>Contact</a></footer>
  </div>;
}
