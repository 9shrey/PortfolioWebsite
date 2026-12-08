import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Plate, { PLATE_KIND } from "@/app/components/art/Plate";
import Card from "@/app/components/pages/Card";
import Contents from "@/app/components/pages/Contents";
import PrintRoofline from "@/app/components/pages/PrintRoofline";
import { cardFor } from "@/app/data/cards";
import { lies } from "@/app/data/notes";
import { adjacentProject, getProjectBySlug, projects, split } from "@/app/data/projects";
import { site } from "@/app/data/site";
import { anybody } from "@/app/type/display";
import { nanum } from "@/app/type/hand";

type Params = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const p = getProjectBySlug(slug);
  if (!p) return {};
  const url = `/work/${p.slug}`;
  return {
    title: p.title,
    description: p.blurb,
    alternates: { canonical: url },
    openGraph: { title: p.title, description: p.blurb, url, type: "article", siteName: site.name },
    twitter: { card: "summary_large_image", title: p.title, description: p.blurb },
  };
}

const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "");

/** A case study: the card pulled from the rack, what it is and what it measured, the figure, then the
 *  write-up in one reading column with its contents beside it. */
export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  const p = getProjectBySlug(slug);
  if (!p) notFound();
  const prev = adjacentProject(p.slug, -1);
  const next = adjacentProject(p.slug, 1);
  const card = cardFor(p.slug);
  const plate = PLATE_KIND[p.slug];
  const [name, sub] = split(p.title);
  const notes = lies.filter((l) => l.slug === p.slug);
  const n = projects.findIndex((x) => x.slug === p.slug) + 1;

  const ld = {
    "@context": "https://schema.org",
    "@type": "SoftwareSourceCode",
    name: p.title,
    description: p.blurb,
    url: `${site.url}/work/${p.slug}`,
    codeRepository: p.github,
    programmingLanguage: p.stack,
    author: { "@type": "Person", name: site.name, url: site.url },
  };

  const prose: [id: string, title: string, body: string][] = [
    ["evidence", "Evidence", p.evidence],
    ["interesting", "Why it's interesting", p.technicalInterest],
    ["hard", "What was hard", p.challenges],
    ["retrospect", "In retrospect", p.retrospect],
  ];
  const sections = [
    { id: "in-short", title: "In short" },
    { id: "system", title: "The system" },
    ...prose.map(([id, title]) => ({ id, title })),
    ...(notes.length ? [{ id: "lies", title: "Things that lied to me" }] : []),
    { id: "stack", title: "Stack" },
  ];

  return (
    <article className={`cs ${anybody.variable} ${nanum.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />

      <nav className="cs-crumb" aria-label="Breadcrumb">
        <Link href="/#work">◂ work/</Link>
        <span>
          {n} of {projects.length}
        </span>
      </nav>

      <header className="cs-head">
        {card && <Card face={card} className="cs-card" />}
        <h1 className="cs-title">{name}</h1>
        {sub && <p className="cs-sub">{sub}</p>}
        <div className="cs-intro">
          <p className="cs-blurb">{p.blurb}</p>
          {p.headline.length > 0 && (
            <dl className="cs-read">
              {p.headline.map((m) => (
                <div key={m.label}>
                  <dt>{m.label}</dt>
                  <dd>{m.value.split("×").flatMap((part, i) => (i ? [<span key={i} className="cs-x">×</span>, part] : [part]))}</dd>
                </div>
              ))}
            </dl>
          )}
        </div>
        <ul className="cs-facts">
          <li>{p.area}</li>
          <li>{p.year}</li>
          {p.testCount > 0 && <li>{p.testCount} tests</li>}
          {p.github ? (
            <li>
              <a href={p.github} target="_blank" rel="noopener">
                {host(p.github)} <span aria-hidden>↗</span>
              </a>
            </li>
          ) : (
            <li>{p.codeStatus === "public" ? "Public repo" : "Private repo"}</li>
          )}
          {p.live && (
            <li>
              <a href={p.live} target="_blank" rel="noopener">
                See it live <span aria-hidden>↗</span>
              </a>
            </li>
          )}
          {card && (
            <li>
              {/* a full load, so the head script can decide whether this browser gets the room */}
              <a href={`/#work/${card.id}`}>{card.inRack ? "Its card in the room" : "Open it in the room"}</a>
            </li>
          )}
        </ul>
      </header>

      {p.slug === "inferbench" ? (
        <PrintRoofline />
      ) : (
        plate && (
          <figure className="cs-fig">
            <div className="cs-fig-in">
              <Plate slug={p.slug} title={plate.caption} tone="paper" className="for-light" />
              <Plate slug={p.slug} tone="night" className="for-dark" />
            </div>
            <figcaption>
              <span className="cs-kind">{plate.kind === "data" ? "Measured data" : "Schematic"}</span> {plate.caption}
            </figcaption>
          </figure>
        )
      )}

      <div className="cs-body">
        <Contents sections={sections} />
        <div className="cs-col">
          <section id="in-short" aria-labelledby="in-short-h">
            <h2 id="in-short-h">In short</h2>
            <p>
              <b>Problem.</b> {p.tldr.problem}
            </p>
            <p>
              <b>Approach.</b> {p.tldr.approach}
            </p>
            <p>
              <b>Result.</b> {p.tldr.result}
            </p>
          </section>

          <section id="system" aria-labelledby="system-h">
            <h2 id="system-h">The system</h2>
            <ol className="cs-steps">
              {p.system.split(" → ").map((step) => (
                <li key={step}>{step.replace(/\.$/, "")}</li>
              ))}
            </ol>
          </section>

          {prose.map(([id, title, body]) => (
            <section key={id} id={id} aria-labelledby={`${id}-h`}>
              <h2 id={`${id}-h`}>{title}</h2>
              <p>{body}</p>
            </section>
          ))}

          {notes.length > 0 && (
            <section id="lies" aria-labelledby="lies-h">
              <h2 id="lies-h">Things that lied to me here</h2>
              <ol className="cs-lies">
                {notes.map((l) => (
                  <li key={l.looked}>
                    <p className="cs-lie-looked">
                      <span>It looked like</span> {l.looked}
                    </p>
                    <p>
                      <span>It was</span> {l.was}
                    </p>
                    <p>
                      <span>Now</span> {l.now}
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section id="stack" aria-labelledby="stack-h">
            <h2 id="stack-h">Stack</h2>
            <ul className="cs-stack">
              {p.stack.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <p className="cs-acts">
              {p.github && (
                <a href={p.github} target="_blank" rel="noopener" className="pg-btn">
                  Read the code on GitHub <span aria-hidden>↗</span>
                </a>
              )}
              {p.live && (
                <a href={p.live} target="_blank" rel="noopener" className="pg-link">
                  See it live <span aria-hidden>↗</span>
                </a>
              )}
              <a href={site.resume} target="_blank" rel="noopener" className="pg-link">
                Résumé (PDF) <span aria-hidden>↗</span>
              </a>
            </p>
          </section>
        </div>
      </div>

      <nav className="cs-pn" aria-label="More work">
        {[
          { p: prev, k: "Previous" },
          { p: next, k: "Next" },
        ].map(({ p: q, k }) => {
          const face = cardFor(q.slug);
          return (
            <Link key={k} href={`/work/${q.slug}`} className={`cs-pn-${k.toLowerCase()}`}>
              <span className="cs-pn-k">{k === "Previous" ? "◂ previous" : "next ▸"}</span>
              {face && <Card face={face} size="chip" />}
              <b>{split(q.title)[0]}</b>
              <span className="cs-pn-sub">{split(q.title)[1]}</span>
            </Link>
          );
        })}
      </nav>
    </article>
  );
}
