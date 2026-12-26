import type { Metadata } from "next";
import Link from "next/link";
import { BrandMark } from "@/components/BrandMark";
import { CONTACT_MAILTO, site } from "@/lib/site";
import "../home.css";

export const metadata: Metadata = {
  title: "Privacy Policy — Quick Notes",
  description:
    "Quick Notes stores your notes locally in your browser. What stays on your device, what leaves it, and when.",
  alternates: { canonical: "/privacy" },
};

const LOCAL_STORAGE = [
  "Notes, selected text, tasks, pending drafts, up to 20 prior versions per note, folders and trash use IndexedDB in your browser",
  "Settings, reminders, trial state, and a hashed PIN (if enabled): browser extension local storage",
  "Optional page context (URL, title, favicon): saved locally with the note when you enable “Include page context” and create a note or save selected text",
  "Review status (new / reviewed / archived) for your inbox — stored locally on each note",
  "Page Memory surfaces related notes on the current page or site — matching happens locally; URLs are not sent to our servers",
  "No cloud sync of note text — notes stay in your browser unless you export them",
];

const NOT_DONE = [
  "Collect, transmit, sell, or share your note content",
  "Track browsing history",
  "Send analytics or advertising trackers to Quick Notes servers",
  "Require an account for the free product",
];

const PERMISSIONS: Array<[string, string]> = [
  ["storage", "Local settings, reminders, license flags, and backup snapshots"],
  ["activeTab", "Optional page URL, title, and favicon when you open the popup and create a note"],
  ["contextMenus", "Save selected text when you choose Quick Notes in the right-click menu"],
  ["sidePanel", "Keep notes open beside a page"],
  ["alarms", "Schedule reminders and retry local backups"],
  ["notifications", "Show reminders, capture errors and update notices"],
];

export default function PrivacyPage() {
  return (
    <div className="qn privacy">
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
        <article>
          <Link className="text-link" href="/">
            ← Back to {site.name}
          </Link>
          <h1>Privacy Policy</h1>
          <small>Last updated: December 20, 2026</small>

          <div className="summary-card">
            <strong>Summary:</strong> Your notes stay on your device. Quick Notes does not
            collect, transmit, sell, or share note content. We do not track browsing history.
            Optional local usage insights can store minimal funnel counters on this device only
            (never note text, no server telemetry). Optional Pro payment may use third-party
            providers (email and license identifiers only — never your notes).
          </div>

          <section>
            <h2>Local storage</h2>
            <ul>
              {LOCAL_STORAGE.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2>What we do not do</h2>
            <ul>
              {NOT_DONE.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2>Permissions</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Permission</th>
                    <th>Purpose</th>
                  </tr>
                </thead>
                <tbody>
                  {PERMISSIONS.map(([name, purpose]) => (
                    <tr key={name}>
                      <td>
                        <code>{name}</code>
                      </td>
                      <td>{purpose}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section>
            <h2>License checks and payments</h2>
            <p>
              Quick Notes can check for a purchase in the background using a license identifier.
              Payment and email recovery are optional.
            </p>
            <p>
              <strong>ExtensionPay / Stripe</strong> — Card payments. Payment details are handled
              by Stripe; Quick Notes does not store card numbers.
            </p>
            <p>
              <strong>License API</strong> — Stripe/ExtensionPay restore and device activation
              (extension ID, device ID, email — not note contents).
            </p>
          </section>

          <section>
            <h2>Optional local usage insights</h2>
            <p>
              If enabled in Settings, Quick Notes stores a minimal local funnel log in{" "}
              <code>chrome.storage.local</code> (install, first open, first note, reminder
              created, paywall viewed, upgrade click, purchase restore).
            </p>
            <ul>
              <li>This data stays on your device and is not sent to Quick Notes servers</li>
              <li>Note content is never included</li>
              <li>You can disable this anytime in Settings → Privacy &amp; Trust</li>
            </ul>
          </section>

          <section>
            <h2>Contact</h2>
            <p>
              <a className="text-link" href={CONTACT_MAILTO}>
                {site.urls.contactEmail}
              </a>
            </p>
          </section>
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
