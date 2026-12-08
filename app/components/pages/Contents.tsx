"use client";

import { useEffect, useState } from "react";

/** The contents beside a long page, with the section being read marked, as beside a post. */
export default function Contents({ sections, label = "Contents" }: { sections: { id: string; title: string }[]; label?: string }) {
  const [active, setActive] = useState(sections[0]?.id ?? "");
  useEffect(() => {
    const heads = sections.map((s) => document.getElementById(s.id)).filter((h): h is HTMLElement => !!h);
    const onScroll = () => {
      // the last heading above the top third; at the very end, the last one on screen (the last sections
      // can't scroll that high)
      const end = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 4;
      const line = end ? window.innerHeight * 0.85 : window.innerHeight * 0.3;
      let a = sections[0]?.id ?? "";
      for (const h of heads) if (h.getBoundingClientRect().top < line) a = h.id;
      setActive(a);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [sections]);
  return (
    <nav className="pg-toc" aria-label={label}>
      <p>{label}</p>
      {sections.map((s) => (
        <a key={s.id} href={`#${s.id}`} aria-current={active === s.id ? "true" : undefined}>
          {s.title}
        </a>
      ))}
    </nav>
  );
}
