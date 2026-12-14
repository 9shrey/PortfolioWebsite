import type { Metadata, Viewport } from "next";
import "./globals.css";

import { ROOM_SCRIPT } from "./room/script";
import { site } from "./data/site";
import { vt323 } from "@/app/type/pixel";

/* The root holds only what every route shares: the monitor's face, the colour tokens and the head
   script. The room (app/page.tsx) and the printed pages (app/(pages)/layout.tsx) each bring their own
   faces and styles, so a visitor to one doesn't download the other's. */

const personLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: site.name,
  jobTitle: site.role,
  worksFor: { "@type": "Organization", name: site.company },
  url: site.url,
  email: `mailto:${site.email}`,
  address: { "@type": "PostalAddress", addressLocality: "Bengaluru", addressCountry: "IN" },
  knowsAbout: site.knowsAbout,
  sameAs: [site.links.linkedin, site.links.github],
};

/** The résumé's summary, after the name. */
const description = `${site.name}: ${site.summary}`;

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: {
    default: `${site.name} · ${site.title}`,
    template: `%s · ${site.name}`,
  },
  description,
  authors: [{ name: site.name, url: site.url }],
  alternates: { canonical: "/" },
  openGraph: {
    title: `${site.name} · ${site.title}`,
    description: site.summary,
    url: "/",
    siteName: site.name,
    type: "website",
    locale: "en_IN",
  },
  twitter: {
    card: "summary_large_image",
    title: `${site.name} · ${site.title}`,
    description: site.summary,
  },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4f4f1" },
    { media: "(prefers-color-scheme: dark)", color: "#0d1418" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning className={vt323.variable}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: ROOM_SCRIPT }} />
      </head>
      <body>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(personLd) }} />
        <a href="#content" className="skip">
          Skip to content
        </a>
        {children}
      </body>
    </html>
  );
}
