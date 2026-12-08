"use client";

import { useSyncExternalStore } from "react";

/** Auto / Light / Dark for the pages and the reading view, as on Felix's. The choice is kept in this
 *  browser; the head script applies it before first paint, so nothing flashes. */
const ORDER = ["auto", "light", "dark"] as const;
type Theme = (typeof ORDER)[number];
const KEY = "plain.theme";

const listeners = new Set<() => void>();
function read(): Theme {
  try { const t = localStorage.getItem(KEY); return ORDER.includes(t as Theme) ? (t as Theme) : "auto"; } catch { return "auto"; }
}
function subscribe(f: () => void) { listeners.add(f); return () => { listeners.delete(f); }; }

export default function ThemeToggle({ className = "pg-theme" }: { className?: string }) {
  const theme = useSyncExternalStore(subscribe, read, () => "auto" as Theme);
  const next = () => {
    const t = ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length];
    if (t === "auto") document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem(KEY, t); } catch {}
    listeners.forEach((f) => f());
  };
  return (
    <button type="button" className={className} onClick={next} aria-label={`Colours: ${theme}. Switch to ${ORDER[(ORDER.indexOf(theme) + 1) % ORDER.length]}`}>
      <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
        <circle cx="8" cy="8" r="6.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        {theme === "auto" && <path d="M8 1.75a6.25 6.25 0 0 1 0 12.5z" fill="currentColor" />}
        {theme === "dark" && <circle cx="8" cy="8" r="6.25" fill="currentColor" />}
      </svg>
      <span>{theme}</span>
    </button>
  );
}
