"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import ThemeToggle from "@/app/room/ThemeToggle";
import { site } from "@/app/data/site";
import "./chrome.css";

/** The bar on every page around the room: the name (the way back to the room) and three pages. The
 *  links stay on pages: a visitor reading a case study who asks for the work gets the list of it, not
 *  a 3D scene to load. */
const LINKS = [
  { href: "/work", label: "Work", on: (p: string) => p.startsWith("/work") },
  { href: "/writing", label: "Writing", on: (p: string) => p.startsWith("/writing") },
  { href: "/cv", label: "CV", on: (p: string) => p === "/cv" },
];

export default function SiteNav() {
  const path = usePathname() ?? "";
  return (
    <header className="pg-bar">
      <div className="pg-bar-in">
        {/* a full load, so the head script picks the room or its text before the first paint (and no page
            prefetches the room on the way) */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="pg-name" title="Back to the room">
          {site.name}
        </a>
        <nav aria-label="Primary" className="pg-links">
          {LINKS.map((l) => (
            <Link key={l.href} href={l.href} aria-current={l.on(path) ? "page" : undefined}>
              {l.label}
            </Link>
          ))}
        </nav>
        <ThemeToggle />
      </div>
    </header>
  );
}
