import type { Metadata } from "next";
import { nowItems, updated } from "@/app/data/now";

export const metadata: Metadata = {
  title: "Now",
  description: "What Shrey Singh is building, learning and reading at the moment.",
  alternates: { canonical: "/now" },
};

/** A /now page: what's on the desk at the moment, overwritten when it changes. */
export default function NowPage() {
  return (
    <div className="pg-doc">
      <header>
        <h1 className="pg-h">Now</h1>
        <p className="pg-stamp">last written {updated.toLowerCase()}</p>
        <p className="pg-lede">What&apos;s on the desk at the moment. Overwritten when it changes.</p>
      </header>
      <dl className="now">
        {nowItems.map((n) => (
          <div key={n.label}>
            <dt>{n.label}</dt>
            <dd>{n.text}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
