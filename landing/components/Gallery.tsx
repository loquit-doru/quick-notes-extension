"use client";

import { useState } from "react";
import Image from "next/image";

const slides = [
  {
    id: "inbox",
    label: "Inbox & clips",
    src: "/assets/quick-notes/screenshot-1.png",
    title: "Save selected text without losing where it came from",
    copy: "Right-click any passage on a web page to file it into Inbox with its title and URL. Reopen the same page later and pull up matching notes with one click.",
  },
  {
    id: "editor",
    label: "Tasks & panel",
    src: "/assets/quick-notes/screenshot-2.png",
    title: "Turn quotes into checklists beside the page",
    copy: "Open the side panel while you read, pick a card color with one tap, track tasks, and revert up to 20 previous local versions per note.",
  },
  {
    id: "dark",
    label: "Dark mode",
    src: "/assets/quick-notes/screenshot-3.png",
    title: "Light archival paper or calm dark desk",
    copy: "Follows your system theme automatically or switches manually between Light and Dark. Pin priority cards so they stay raised at the top.",
  },
  {
    id: "search",
    label: "Ranked search",
    src: "/assets/quick-notes/screenshot-4.png",
    title: "Titles outrank passing mentions, matches highlight cleanly",
    copy: "Instant full-text search ignores hidden formatting and highlights every match right on the card. Pro unlocks search and custom folders after your trial.",
  },
  {
    id: "backup",
    label: "Backup & export",
    src: "/assets/quick-notes/screenshot-5.png",
    title: "Your writing leaves your browser only when you export it",
    copy: "Download a full JSON backup anytime, or export readable Markdown and plain text with line breaks intact. Pro keeps automatic local snapshots too.",
  },
] as const;

export function Gallery() {
  const [active, setActive] = useState(0);
  const current = slides[active];

  return (
    <div className="gallery">
      <div className="gallery-tabs" role="tablist" aria-label="Extension views">
        {slides.map((slide, idx) => (
          <button
            key={slide.id}
            type="button"
            role="tab"
            aria-selected={idx === active}
            onClick={() => setActive(idx)}
          >
            {slide.label}
          </button>
        ))}
      </div>

      <figure className="gallery-stage">
        <div className="gallery-frame">
          <Image
            key={current.src}
            src={current.src}
            width={1280}
            height={800}
            alt={current.title}
            priority={active === 0}
          />
        </div>
        <figcaption className="gallery-caption">
          <h3>{current.title}</h3>
          <p>{current.copy}</p>
        </figcaption>
      </figure>
    </div>
  );
}
