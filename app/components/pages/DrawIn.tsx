"use client";

import { useEffect, useRef } from "react";

/** A figure that draws itself the first time it's seen: the roof, then the measurements, then the
 *  pen notes, in the order the story goes. Without script, or with reduced motion, it is simply
 *  there, fully drawn (the CSS only hides what it will draw once this has armed it). */
export default function DrawIn({ className, children }: { className?: string; children: React.ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (el.getBoundingClientRect().top < innerHeight * 0.6) return;   // already in view on arrival: leave it be
    el.dataset.armed = "";
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.dataset.in = "";
        io.disconnect();
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <figure ref={ref} className={className}>
      {children}
    </figure>
  );
}
