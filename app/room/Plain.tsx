import Card from "../components/pages/Card";
import ThemeToggle from "./ThemeToggle";
import type { CardContent, RoomContent } from "./types";

const face = (x: CardContent) => (x.shroud ? { label: x.label, spec: x.spec, shroud: x.shroud, accent: x.accent, inRack: x.inRack, id: x.id } : null);
const day = (iso: string) => new Date(iso + "T00:00").toLocaleDateString("en-GB", { day: "numeric", month: "long" });

/** The reading view: everything in the room, as one page of text. It is what search engines, screen
 *  readers and browsers that can't draw the room get, and anyone who asks for it (?plain=1). */
export default function Plain({ c }: { c: RoomContent }) {
  const jobs = c.cards.filter((x) => x.kind === "role");
  const projects = c.cards.filter((x) => x.kind === "project");
  return (
    <div className="plain" id="content">
      <header className="pl-head">
        {/* a still of the room, like the one Felix's static page opens with */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="pl-still" src="/room/still.webp" width={1600} height={1000} fetchPriority="high"
          alt="A desk at night by a rainy window in New York: a lamp, GPU cards in a rack, an old beige monitor, a mug, and a year planner on the wall." />
        <div className="pl-top">
          <h1>{c.name}</h1>
          <ThemeToggle className="pl-theme" />
        </div>
        <p className="pl-lead">{c.about.lead}</p>
        <p className="pl-why">
          The home page is a room: a desk at night by a rainy window, where the work sits in a rack of GPU
          cards and an old monitor holds the rest. This is everything in it, as text.{" "}
          {/* a full load, so the head script runs again and lets the room through */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/?room=1">Open the room</a>
        </p>
        <nav className="pl-nav" aria-label="Sections">
          <a href="#work">Work</a><a href="#about">About</a><a href="#writing">Writing</a><a href="#books">Books</a><a href="#year">Year</a><a href="#contact">Contact</a>
        </nav>
      </header>

      <section id="work" aria-labelledby="h-work">
        <h2 id="h-work">Work</h2>
        {jobs.map((j) => {
          const f = face(j);
          return (
            <article key={j.id} className="pl-item">
              {f && <Card face={f} size="chip" />}
              <h3>{j.title}</h3>
              <p className="pl-meta">{j.years}</p>
              <p>{j.blurb}</p>
              {j.body.map((b, i) => <p key={i}>{b.v}</p>)}
            </article>
          );
        })}
        <h2 className="pl-sub" id="projects">Projects</h2>
        {projects.map((p) => {
          const f = face(p);
          const page = p.links.find((l) => l.href.startsWith("/work/"));
          const code = p.links.find((l) => !l.href.startsWith("/work/"));
          return (
            <article key={p.id} className="pl-item">
              {f && <Card face={f} size="chip" />}
              <h3>{page ? <a href={page.href}>{p.title}</a> : p.title}</h3>
              <p className="pl-meta">{p.area}, {p.years}</p>
              <p>{p.blurb}</p>
              {(page || code) && (
                <p className="pl-links">
                  {page && <a href={page.href}>Read the case study</a>}
                  {p.links.filter((l) => l !== page).map((l) => <a key={l.href} href={l.href}>{l.label}</a>)}
                </p>
              )}
            </article>
          );
        })}
      </section>

      <section id="about" aria-labelledby="h-about">
        <h2 id="h-about">About</h2>
        {c.about.paragraphs.map((p, i) => <p key={i}>{p}</p>)}
        <p className="pl-meta">{c.about.education}</p>
        <dl className="pl-skills">
          {c.about.skills.map((s) => (
            <div key={s.group}><dt>{s.group}</dt><dd>{s.items.join(", ")}</dd></div>
          ))}
        </dl>
      </section>

      <section id="writing" aria-labelledby="h-writing">
        <h2 id="h-writing">Writing</h2>
        <ul className="pl-posts">
          {c.posts.map((p) => (
            <li key={p.slug}>
              <a href={`/writing/${p.slug}`}>{p.title}</a>
              <span className="pl-meta">{new Date(p.date).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}</span>
            </li>
          ))}
        </ul>
      </section>

      <section id="books" aria-labelledby="h-books">
        <h2 id="h-books">Books</h2>
        <p className="pl-intro">On the eye-level shelf, read off the spines.</p>
        <ul className="pl-books">{c.books.map((b, i) => <li key={i}><b>{b.title}</b>, {b.author}. {b.note}</li>)}</ul>
      </section>

      <section id="year" aria-labelledby="h-year">
        <h2 id="h-year">{c.year}, on the wall planner</h2>
        <ul className="pl-goals">{c.goals.map((g) => (
          <li key={g.text}>
            <span className="pl-meta">{g.kind} {day(g.date)}</span>
            <span>{g.done ? <s>{g.text}</s> : g.text}{g.note ? ` (${g.note})` : ""}{g.done ? ", done" : ""}</span>
          </li>
        ))}</ul>
      </section>

      <section id="contact" aria-labelledby="h-contact">
        <h2 id="h-contact">Contact</h2>
        <p className="pl-mail"><a href={`mailto:${c.email}`}>{c.email}</a></p>
        <p className="pl-links">{c.links.map((l) => <a key={l.label} href={l.href}>{l.label}</a>)} <a href={c.resume}>Résumé (PDF)</a></p>
      </section>
    </div>
  );
}
