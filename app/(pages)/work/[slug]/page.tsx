import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import Plate, { PLATE_KIND } from "@/app/components/art/Plate";
import Card from "@/app/components/pages/Card";
import Contents from "@/app/components/pages/Contents";
import PrintRoofline from "@/app/components/pages/PrintRoofline";
import ShotImage from "@/app/components/pages/ShotImage";
import { cardFor } from "@/app/data/cards";
import { lies } from "@/app/data/notes";
import { adjacentProject, areaWords, cap, getProjectBySlug, projects, split } from "@/app/data/projects";
import { SHOTS, type Shot } from "@/app/data/shots";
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

/** The running thing: a screenshot (in both lights when the app has both), or the demo video. */
function Figure({ shot }: { shot: Shot }) {
  return (
    <figure className="cs-fig">
      {shot.video ? (
        // no sound track, never plays by itself, and fetches nothing until asked
        <video className="cs-shot" controls preload="none" playsInline poster={shot.src} width={shot.w} height={shot.h} aria-label={shot.alt}>
          <source src={shot.video} type="video/mp4" />
        </video>
      ) : (
        <ShotImage src={shot.src} dark={shot.dark} w={shot.w} h={shot.h} alt={shot.alt} />
      )}
      <figcaption>
        <span className="cs-kind">{shot.kind === "video" ? "Demo video." : "Screenshot."}</span>
        {shot.caption}
      </figcaption>
    </figure>
  );
}

/** A plate's caption led by what kind of figure it is, without saying it twice: "Schematic: document
 *  chunks…" becomes "Schematic. Document chunks…", and a caption that opens with the word keeps it. */
function plateCaption(kind: "data" | "schematic", caption: string) {
  const label = kind === "data" ? "Measured." : "Schematic.";
  const m = caption.match(/^(?:Schematic|Measured):\s+([\s\S]*)$/);
  if (m) return (<><span className="cs-kind">{label}</span>{cap(m[1])}</>);
  if (/^(?:Schematic|Measured)\b/.test(caption)) return caption;
  return (<><span className="cs-kind">{label}</span>{caption}</>);
}

/** A case study: what it is beside the card pulled from the rack and what it measured, the running
 *  thing (or its plate), then the write-up in one reading column with its contents beside it. */
export default async function ProjectPage({ params }: Params) {
  const { slug } = await params;
  const p = getProjectBySlug(slug);
  if (!p) notFound();
  const prev = adjacentProject(p.slug, -1);
  const next = adjacentProject(p.slug, 1);
  const card = cardFor(p.slug);
  const shot = SHOTS[p.slug];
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
        <Link href="/work">All work</Link>
        <span>
          {n} of {projects.length}
        </span>
      </nav>

      <header className="cs-head">
        <div className="cs-intro">
          <h1 className="cs-title">{name}</h1>
          {sub && <p className="cs-sub">{cap(sub)}</p>}
          <p className="cs-blurb">{p.blurb}</p>
          <p className="cs-meta">
            {areaWords(p.area)}, {p.year}
          </p>
        </div>
        {card && (
          <div className="cs-card">
            <Card face={card} />
          </div>
        )}
        {p.headline.length > 0 && (
          <dl className="cs-spec" aria-label="What it measured">
            {p.headline.map((m) => (
              <div key={m.label}>
                <dt>{cap(m.label)}</dt>
                <dd>{m.value}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className="cs-acts">
          {p.github ? (
            <a className="pg-btn" href={p.github} target="_blank" rel="noopener">
              Read the code <span className="pg-out" aria-hidden>↗</span>
            </a>
          ) : (
            <span className="cs-meta">{p.codeStatus === "public" ? "Public repo" : "Private repo"}</span>
          )}
          {p.live && (
            <a className="pg-link" href={p.live} target="_blank" rel="noopener">
              See it live <span className="pg-out" aria-hidden>↗</span>
            </a>
          )}
          {card && (
            // a full load, so the head script can decide whether this browser gets the room
            <a className="pg-link" href={`/#work/${card.id}`}>
              {card.inRack ? "Its card in the room" : "Open it in the room"}
            </a>
          )}
        </p>
      </header>

      {shot ? (
        <Figure shot={shot} />
      ) : p.slug === "inferbench" ? (
        <PrintRoofline />
      ) : (
        plate && (
          <figure className="cs-fig">
            <div className="cs-fig-in">
              <Plate slug={p.slug} title={plate.caption} tone="paper" className="for-light" />
              <Plate slug={p.slug} tone="night" className="for-dark" />
            </div>
            <figcaption>
              {plateCaption(plate.kind, plate.caption)}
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
              {p.system.split(" → ").map((step, i) => (
                // a step can repeat (maatu crosses the WebSocket twice), so the key is its place
                <li key={i}>{cap(step.replace(/\.$/, ""))}</li>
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
            <p className="cs-stack">{p.stack.join(", ")}</p>
            <p className="cs-end">
              {p.github && (
                <a href={p.github} target="_blank" rel="noopener" className="pg-btn">
                  Read the code on GitHub <span className="pg-out" aria-hidden>↗</span>
                </a>
              )}
              {p.live && (
                <a href={p.live} target="_blank" rel="noopener" className="pg-link">
                  See it live <span className="pg-out" aria-hidden>↗</span>
                </a>
              )}
              <a href={site.resume} target="_blank" rel="noopener" className="pg-link">
                Résumé (PDF)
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
          const [qn, qs] = split(q.title);
          return (
            <Link key={k} href={`/work/${q.slug}`}>
              <span className="cs-pn-k">{k}</span>
              {face && <Card face={face} size="chip" />}
              <b>{qn}</b>
              {qs && <span className="cs-pn-sub">{cap(qs)}</span>}
            </Link>
          );
        })}
      </nav>
    </article>
  );
}
