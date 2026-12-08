import Link from "next/link";
import { site } from "@/app/data/site";

/** The foot of every page: who, how to reach me, and the way back to the room. */
export default function PageFoot() {
  return (
    <footer className="pg-foot">
      <div className="pg-foot-in">
        <p className="pg-foot-who">
          {site.name}, {site.title.toLowerCase()} in {site.location.split(",")[0]}.
        </p>
        <ul className="pg-foot-links">
          <li><a href={`mailto:${site.email}`}>Email</a></li>
          <li><a href={site.links.github} target="_blank" rel="noopener">GitHub</a></li>
          <li><a href={site.links.linkedin} target="_blank" rel="noopener">LinkedIn</a></li>
          <li><a href={site.resume} target="_blank" rel="noopener">Résumé</a></li>
          <li><Link href="/now">Now</Link></li>
          <li><Link href="/cv">CV</Link></li>
        </ul>
        <p className="pg-foot-col">
          Set in Newsreader and VT323. Every figure on this site traces to a public repo.{" "}
          <Link href="/">Back to the room</Link>
        </p>
      </div>
    </footer>
  );
}
