import type { Metadata } from "next";
import Link from "next/link";
import { cap, projects, split } from "@/app/data/projects";
import { education, roles } from "@/app/data/experience";
import { skillGroups } from "@/app/data/skills";
import { site } from "@/app/data/site";

export const metadata: Metadata = {
  title: "CV",
  description: `${site.name}, ${site.title}. Experience, projects, education and skills on one printable page.`,
  alternates: { canonical: "/cv" },
};

const host = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "");
/** "Databases and Tools" -> "Databases and tools"; an acronym ("CS") keeps its capitals. */
const sentence = (s: string) => s.replace(/ ([A-Z][a-z]+)/g, (_, w: string) => ` ${w.toLowerCase()}`);
/** The four projects on the one-page résumé; the rest of the rack follows as a list. */
const ON_RESUME = 4;

/** The résumé as a page, for a recruiter in a hurry: the same order and words as the PDF, every project
 *  title a link to its case study, and it prints on paper. Generated from the same data as the rest. */
export default function CvPage() {
  const main = projects.slice(0, ON_RESUME);
  const more = projects.slice(ON_RESUME);
  return (
    <div className="pg-doc cv">
      <header>
        <h1 className="cv-name">{site.name}</h1>
        <p className="cv-summary">{site.summary}</p>
        <ul className="cv-contact">
          <li>{site.location}</li>
          <li><a href={`mailto:${site.email}`}>{site.email}</a></li>
          <li><a href={site.links.github} target="_blank" rel="noopener">{host(site.links.github)}</a></li>
          <li><a href={site.links.linkedin} target="_blank" rel="noopener">{host(site.links.linkedin)}</a></li>
        </ul>
        <p className="cv-actions">
          <a className="pg-btn" href={site.resume} target="_blank" rel="noopener">
            Download the PDF
          </a>
          <Link className="pg-link" href="/work">
            See all the work
          </Link>
        </p>
      </header>

      <h2 className="cv-k">Experience</h2>
      {roles.map((r) => (
        <div key={r.company} className="cv-item">
          <p className="cv-item-head">
            <b>
              {r.title}, {r.company}
            </b>
            <span>
              {r.from} – {r.to}, {r.location}
            </span>
          </p>
          <ul>
            {r.points.map((pt) => (
              <li key={pt}>{pt}</li>
            ))}
          </ul>
        </div>
      ))}

      <h2 className="cv-k">Projects</h2>
      {main.map((p) => (
        <div key={p.slug} className="cv-item">
          <p className="cv-item-head">
            <b>
              <Link href={`/work/${p.slug}`}>{p.title}</Link>
            </b>
            {p.github && (
              <span>
                <a href={p.github} target="_blank" rel="noopener">{host(p.github)}</a>
              </span>
            )}
          </p>
          <ul>
            <li>{p.resumeBullet}</li>
          </ul>
        </div>
      ))}

      <h2 className="cv-k">More projects</h2>
      <ul className="cv-more">
        {more.map((p) => {
          const [name, sub] = split(p.title);
          return (
            <li key={p.slug}>
              <Link href={`/work/${p.slug}`}>{name}</Link>
              {sub && <span>{cap(sub)}</span>}
            </li>
          );
        })}
      </ul>

      <h2 className="cv-k">Education</h2>
      <div className="cv-item">
        <p className="cv-item-head">
          <b>
            {education.degree}, {education.school}
          </b>
          <span>
            {education.from} – {education.to}, {education.grade}
          </span>
        </p>
      </div>

      <h2 className="cv-k">Skills</h2>
      <dl className="cv-skills">
        {skillGroups.map((g) => (
          <div key={g.label}>
            <dt>{sentence(g.label)}</dt>
            <dd>{g.items.join(", ")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
