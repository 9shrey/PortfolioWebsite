import Link from "next/link";
import Card from "./Card";
import { areaWords, cap, split } from "@/app/data/projects";
import type { CardContent } from "@/app/room/types";
import "./work.css";

/** The rack laid flat: each job and project as a row with its GPU card, what it is, how to see more,
 *  and the number it is known by. Used by /work and by the home page's reading view, in résumé order. */

const face = (x: CardContent) => (x.shroud ? { label: x.label, spec: x.spec, shroud: x.shroud, accent: x.accent, inRack: x.inRack, id: x.id } : null);
const linkName = (label: string) => (label === "Read the case study" ? "Case study" : label);

function Row({ x, level }: { x: CardContent; level: 2 | 3 }) {
  const f = face(x);
  const page = x.links.find((l) => l.href.startsWith("/work/"));
  const out = x.links.filter((l) => l !== page);
  const [name, sub] = x.kind === "role" ? [x.title, ""] : split(x.title);
  const lead = x.metrics[0];
  const H = level === 2 ? "h2" : "h3";
  return (
    <article className={`wk-row${page ? " wk-has-page" : ""}`}>
      <div className="wk-card">{f && <Card face={f} size="chip" />}</div>
      <div className="wk-main">
        <H className="wk-name">{page ? <Link href={page.href}>{name}</Link> : name}</H>
        {sub && <p className="wk-sub">{cap(sub)}</p>}
        {x.kind === "role" ? (
          // a job is its résumé points, all of them alike (the room shows the first as the card's blurb)
          <ul className="wk-points">
            {[x.blurb, ...x.body.map((b) => b.v)].map((v) => (
              <li key={v}>{v}</li>
            ))}
          </ul>
        ) : (
          <p className="wk-blurb">{x.blurb}</p>
        )}
        <p className="wk-meta">{x.kind === "role" ? x.years : `${areaWords(x.area)}, ${x.years}`}</p>
        {(page || out.length > 0) && (
          <p className="wk-links">
            {page && <Link href={page.href}>Case study</Link>}
            {out.map((l) => (
              <a key={l.href} href={l.href} target="_blank" rel="noopener">
                {linkName(l.label)} <span className="pg-out" aria-hidden>↗</span>
              </a>
            ))}
          </p>
        )}
      </div>
      {lead && (
        <p className="wk-lead">
          <b>{lead.value}</b>
          <span>{cap(lead.label)}</span>
        </p>
      )}
    </article>
  );
}

export default function WorkList({ items, level = 3 }: { items: CardContent[]; level?: 2 | 3 }) {
  return (
    <ol className="wk-list">
      {items.map((x) => (
        <li key={x.id}>
          <Row x={x} level={level} />
        </li>
      ))}
    </ol>
  );
}
