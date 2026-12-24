import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/site";

/**
 * The privacy policy lives here rather than on GitHub Pages so its URL survives
 * anything that happens to the repository. Both store listings point at it, and
 * a policy that 404s is grounds for removal — tying that address to whichever
 * account happens to own the code was a liability.
 *
 * Content mirrors privacy.html in the extension repo; change both together.
 */
export const metadata: Metadata = {
  title: "Privacy Policy — Quick Notes",
  description:
    "Quick Notes stores your notes locally in your browser. What stays on your device, what leaves it, and when.",
  alternates: { canonical: "/privacy" }
};

const LOCAL_STORAGE = [
  "Notes, selected text, tasks, pending drafts, up to 20 prior versions per note, folders and trash use IndexedDB in your browser",
  "Settings, reminders, trial state, and a hashed PIN (if enabled): browser extension local storage",
  "Optional page context (URL, title, favicon): saved locally with the note when you enable “Include page context” and create a note or save selected text",
  "Review status (new / reviewed / archived) for your inbox — stored locally on each note",
  "Page Memory surfaces related notes on the current page or site — matching happens locally; URLs are not sent to our servers",
  "No cloud sync of note text — notes stay in your browser unless you export them"
];

const NOT_DONE = [
  "Collect, transmit, sell, or share your note content",
  "Track browsing history",
  "Send analytics or advertising trackers to Quick Notes servers",
  "Require an account for the free product"
];

const PERMISSIONS: Array<[string, string]> = [
  ["storage", "Local settings, reminders, license flags, and backup snapshots"],
  ["activeTab", "Optional page URL, title, and favicon when you open the popup and create a note"],
  ["contextMenus", "Save selected text when you choose Quick Notes in the right-click menu"],
  ["sidePanel", "Keep notes open beside a page"],
  ["alarms", "Schedule reminders and retry local backups"],
  ["notifications", "Show reminders, capture errors and update notices"]
];

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-bold tracking-tight text-white sm:text-2xl">{title}</h2>
      <div className="mt-4 space-y-3 text-slate-300">{children}</div>
    </section>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item} className="flex gap-3 leading-relaxed">
          <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-16 sm:py-20 lg:px-8">
      <Link href="/" className="text-sm text-violet-300 transition-colors hover:text-violet-200">
        &larr; Back to {site.name}
      </Link>

      <h1 className="mt-6 text-3xl font-bold tracking-tight text-white sm:text-4xl">
        Privacy Policy
      </h1>
      <p className="mt-2 text-sm text-slate-400">Last updated: December 20, 2026</p>

      <div className="mt-8 rounded-2xl border border-white/10 bg-white/[0.04] p-5 text-slate-200">
        <strong className="text-white">Summary:</strong> Your notes stay on your device. Quick
        Notes does not collect, transmit, sell, or share note content. We do not track browsing
        history. Optional local usage insights can store minimal funnel counters on this device
        only (never note text, no server telemetry). Optional Pro payment may use third-party
        providers (email and license identifiers only &mdash; never your notes).
      </div>

      <Section title="Local storage">
        <Bullets items={LOCAL_STORAGE} />
      </Section>

      <Section title="What we do not do">
        <Bullets items={NOT_DONE} />
      </Section>

      <Section title="Permissions">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-white/10 text-slate-400">
                <th className="py-2 pr-4 font-semibold">Permission</th>
                <th className="py-2 font-semibold">Purpose</th>
              </tr>
            </thead>
            <tbody>
              {PERMISSIONS.map(([name, purpose]) => (
                <tr key={name} className="border-b border-white/5 align-top">
                  <td className="py-3 pr-4 font-mono text-violet-300">{name}</td>
                  <td className="py-3 text-slate-300">{purpose}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="License checks and payments">
        <p>Quick Notes can check for a purchase in the background using a license identifier. Payment and email recovery are optional.</p>
        <p>
          <strong className="text-white">ExtensionPay / Stripe</strong> &mdash; Card payments.
          Payment details are handled by Stripe; Quick Notes does not store card numbers.
        </p>
        <p>
          <strong className="text-white">License API</strong> &mdash; Stripe/ExtensionPay restore
          and device activation (extension ID, device ID, email &mdash; not note contents).
        </p>
      </Section>

      <Section title="Optional local usage insights">
        <p>
          If enabled in Settings, Quick Notes stores a minimal local funnel log in{" "}
          <code className="rounded bg-white/10 px-1.5 py-0.5 font-mono text-sm text-violet-200">
            chrome.storage.local
          </code>{" "}
          (install, first open, first note, reminder created, paywall viewed, upgrade click,
          purchase restore).
        </p>
        <Bullets
          items={[
            "This data stays on your device and is not sent to Quick Notes servers",
            "Note content is never included",
            "You can disable this anytime in Settings → Privacy & Trust"
          ]}
        />
      </Section>

      <Section title="Contact">
        <p>
          <a
            href={`mailto:${site.urls.contactEmail}`}
            className="text-violet-300 transition-colors hover:text-violet-200"
          >
            {site.urls.contactEmail}
          </a>
        </p>
      </Section>
    </main>
  );
}
