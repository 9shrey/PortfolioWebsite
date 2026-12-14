import Link from "next/link";
import Card from "../components/pages/Card";
import SiteNav from "../components/pages/SiteNav";
import WorkList from "../components/pages/WorkList";
import { cap, split } from "@/app/data/projects";
import type { CardContent, RoomContent } from "./types";
import "./plain.css";

const face = (x: CardContent) => (x.shroud ? { label: x.label, spec: x.spec, shroud: x.shroud, accent: x.accent, inRack: x.inRack, id: x.id } : null);
const day = (iso: string) => new Date(iso + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" });
const date = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
/** The four projects on the résumé, shown with a picture of each running; the rest of the rack follows. */
const LEAD = 4;
const page = (x: CardContent) => x.links.find((l) => l.href.startsWith("/work/"));

/** One of the résumé's four: a picture of it running, what it is, the number it is known by. */
function Lead({ x }: { x: CardContent }) {
  const [name, sub] = split(x.title);
  const to = page(x);
  const out = x.links.filter((l) => l !== to);
  const m = x.metrics[0];
  return (
    <article className="pl-lead-item">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="pl-thumb" src={`/work/thumb-${x.id}.webp`} width={1200} height={750} loading="lazy" alt="" />
      <h3 className="pl-name">{to ? <Link href={to.href}>{name}</Link> : name}</h3>
      {sub && <p className="pl-sub">{cap(sub)}</p>}
      {m && (
        <p className="pl-figure">
          <b>{m.value}</b> {m.label}
        </p>
      )}
      <p className="pl-blurb">{x.blurb}</p>
      <p className="pl-links">
        {to && <Link href={to.href}>Case study</Link>}
        {out.map((l) => (
          <a key={l.href} href={l.href} target="_blank" rel="noopener">
            {l.label === "Read the case study" ? "Case study" : l.label} <span className="pg-out" aria-hidden>↗</span>
          </a>
        ))}
      </p>
    </article>
  );
}

/** The reading view: everything in the room, as one page. It is what search engines, screen readers and
 *  browsers that can't draw the room get, and anyone who asks for it (?plain=1). Same system as the
 *  pages: the bar, Newsreader for what's written, Familjen for the small print. */
export default function Plain({ c }: { c: RoomContent }) {
  const jobs = c.cards.filter((x) => x.kind === "role");
  const projects = c.cards.filter((x) => x.kind === "project");
  const lead = projects.slice(0, LEAD).filter((x) => page(x));
  const more = projects.filter((x) => !lead.includes(x));
  return (
    <div className="plain">
      <SiteNav />
      <main id="content" tabIndex={-1}>
        <header className="pl-hero">
          <div className="pl-hero-text">
            <h1 className="pl-h">{c.name}</h1>
            <p className="pl-lede">{c.about.lead}</p>
            <p className="pl-acts">
              {/* a full load, so the head script runs again and lets the room through */}
              {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
              <a className="pg-btn" href="/?room=1">Open the room</a>
              <a className="pg-link" href={c.resume} target="_blank" rel="noopener">Résumé (PDF)</a>
              <a className="pg-link" href={`mailto:${c.email}`}>Email</a>
            </p>
            <p className="pl-why">
              The home page is a room: a desk at night by a rainy window, where the work sits in a rack of GPU cards
              and an old monitor holds the rest. This is everything in it, as text.
            </p>
          </div>
          {/* a still of the room, like the one Felix's static page opens with */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="pl-still" src="/room/still.webp" width={1600} height={1000} fetchPriority="high"
            alt="A desk at night by a rainy window in New York: a lamp, GPU cards in a rack, an old beige monitor, a mug, and a year planner on the wall." />
        </header>

        <section className="pl-sec" id="work" aria-labelledby="h-work">
          <div className="pl-sec-head">
            <h2 id="h-work">Projects</h2>
            <Link className="pg-link" href="/work">All of it on one page</Link>
          </div>
          <div className="pl-leads">
            {lead.map((x) => (
              <Lead key={x.id} x={x} />
            ))}
          </div>
          <ul className="pl-more" aria-label="More projects">
            {more.map((x) => {
              const f = face(x);
              const to = page(x);
              const [name, sub] = split(x.title);
              const m = x.metrics[0];
              const row = (
                <>
                  <span className="pl-more-card">{f && <Card face={f} size="chip" />}</span>
                  <span className="pl-more-name">
                    <b>{name}</b>
                    {sub ? <i>{cap(sub)}</i> : <i>{x.blurb.split(". ")[0]}</i>}
                  </span>
                  {m ? (
                    <span className="pl-more-fig">
                      <b>{m.value}</b> {m.label}
                    </span>
                  ) : (
                    <span className="pl-more-fig">{x.years}</span>
                  )}
                </>
              );
              return (
                <li key={x.id}>
                  {to ? (
                    <Link className="pl-more-row" href={to.href}>
                      {row}
                    </Link>
                  ) : (
                    <a className="pl-more-row" href={x.links[0]?.href} target="_blank" rel="noopener">
                      {row}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </section>

        <section className="pl-sec" id="experience" aria-labelledby="h-experience">
          <div className="pl-sec-head">
            <h2 id="h-experience">Experience</h2>
            <Link className="pg-link" href="/cv">The CV</Link>
          </div>
          <WorkList items={jobs} />
        </section>

        <div className="pl-cols">
          <section className="pl-sec" id="about" aria-labelledby="h-about">
            <h2 id="h-about">About</h2>
            {c.about.paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
            <p className="pl-small">{c.about.education}</p>
            <dl className="pl-skills">
              {c.about.skills.map((s) => (
                <div key={s.group}>
                  <dt>{s.group.replace(/ ([A-Z][a-z]+)/g, (_, w: string) => ` ${w.toLowerCase()}`)}</dt>
                  <dd>{s.items.join(", ")}</dd>
                </div>
              ))}
            </dl>
          </section>

          <div>
            <section className="pl-sec" id="writing" aria-labelledby="h-writing">
              <div className="pl-sec-head">
                <h2 id="h-writing">Writing</h2>
                <Link className="pg-link" href="/writing">All posts</Link>
              </div>
              <ul className="pl-posts">
                {c.posts.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/writing/${p.slug}`}>{p.title}</Link>
                    <time dateTime={p.date}>{date(p.date)}</time>
                  </li>
                ))}
              </ul>
            </section>

            <section className="pl-sec" id="books" aria-labelledby="h-books">
              <h2 id="h-books">On the shelf</h2>
              <ul className="pl-books">
                {c.books.map((b, i) => (
                  <li key={i}>
                    <b>{b.title}</b>, {b.author}. {b.note}
                  </li>
                ))}
              </ul>
            </section>

            <section className="pl-sec" id="year" aria-labelledby="h-year">
              <h2 id="h-year">{c.year}, on the wall planner</h2>
              <ul className="pl-goals">
                {c.goals.map((g) => (
                  <li key={g.text}>
                    <span>{cap(`${g.kind} ${day(g.date)}`)}</span>
                    <span>
                      {g.done ? <s>{g.text}</s> : g.text}
                      {g.note ? ` (${g.note})` : ""}
                      {g.done ? ", done" : ""}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
        </div>

        <section className="pl-sec pl-contact" id="contact" aria-labelledby="h-contact">
          <h2 id="h-contact">Contact</h2>
          <p className="pl-mail">
            <a href={`mailto:${c.email}`}>{c.email}</a>
          </p>
          <p className="pl-links">
            {c.links.map((l) => (
              <a key={l.label} href={l.href} target="_blank" rel="noopener">
                {l.label}
              </a>
            ))}
            <a href={c.resume} target="_blank" rel="noopener">Résumé (PDF)</a>
            <Link href="/now">Now</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
