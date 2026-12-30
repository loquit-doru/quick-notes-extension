/** Canonical store & contact URLs — always present in static HTML for crawlers. */
export const CHROME_WEB_STORE_URL =
  "https://chromewebstore.google.com/detail/quick-notes/nompejhpnnehhnedkgklfgpdgcfhkfem" as const;

export const EDGE_ADDONS_URL =
  "https://microsoftedge.microsoft.com/addons/detail/quick-notes/bpflnjinelkgbnbbjjddggnahdjhmadn" as const;

export const FIREFOX_ADDONS_URL =
  "https://addons.mozilla.org/en-US/firefox/addon/quick-notes-web-clipper/" as const;

export const CONTACT_MAILTO = "mailto:quicknotes.extension@gmail.com" as const;

/**
 * Canonical origin, shared by the metadata, sitemap and robots routes so they
 * cannot drift apart. Set NEXT_PUBLIC_SITE_URL to point a deploy elsewhere.
 */
const rawSiteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "https://getquicknotes.vercel.app"
).trim();

export const SITE_URL = rawSiteUrl.endsWith("/")
  ? rawSiteUrl.slice(0, -1)
  : rawSiteUrl;

export const site = {
  name: "Quick Notes",
  title: "Quick Notes – Offline Notepad & Web Clipper for Chrome, Edge & Firefox",
  description:
    "Save selected text with a source link. Write offline, add tasks in the side panel and export your notes. Free for 10 active notes. No account needed.",
  tagline: "Capture fast • Stay local • Upgrade only if needed",
  urls: {
    chrome: CHROME_WEB_STORE_URL,
    edge: EDGE_ADDONS_URL,
    firefox: FIREFOX_ADDONS_URL,
    privacy: process.env.NEXT_PUBLIC_PRIVACY_POLICY_URL ?? `${SITE_URL}/privacy`,
    contactEmail: "quicknotes.extension@gmail.com",
  },
} as const;

export const features = [
  {
    title: "Instant capture",
    description: "Save ideas while you browse, without switching apps.",
    icon: "⚡",
  },
  {
    title: "Page Memory",
    description: "Find notes for the current page or site with local-only matching.",
    icon: "🔖",
  },
  {
    title: "Inbox",
    description: "Keep fresh captures in Inbox until you review or archive them.",
    icon: "📥",
  },
  {
    title: "Quick search",
    description: "Find saved notes instantly (Pro after trial).",
    icon: "🔍",
  },
  {
    title: "Work and personal filters",
    description: "Separate notes by Work, Personal, and your custom folders.",
    icon: "📂",
  },
  {
    title: "Keyboard-friendly",
    description: "Use shortcuts like Ctrl+N for faster note-taking.",
    icon: "⌨️",
  },
  {
    title: "Offline-first",
    description: "Works without an account and without cloud sync.",
    icon: "📴",
  },
  {
    title: "Private by default",
    description: "Your notes stay locally in your browser.",
    icon: "🔒",
  },
] as const;

export const screenshots = [1, 2, 3, 4, 5] as const;
