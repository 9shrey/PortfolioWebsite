import Link from "next/link";
import { site } from "@/app/data/site";
import "./chrome.css";

/** The foot of every page: who, how to reach me, and the way back to the room. */
export default function PageFoot() {
  return (
    <footer className="pg-foot">
      <div className="pg-foot-in">
        <p className="pg-foot-who">
          {site.name}
          <span>
            {site.title}, {site.location.split(",")[0]}
          </span>
        </p>
        <ul className="pg-foot-links">
          <li><a href={`mailto:${site.email}`}>Email</a></li>
          <li><a href={site.links.github} target="_blank" rel="noopener">GitHub</a></li>
          <li><a href={site.links.linkedin} target="_blank" rel="noopener">LinkedIn</a></li>
          <li><a href={site.resume} target="_blank" rel="noopener">Résumé (PDF)</a></li>
          <li><Link href="/now">Now</Link></li>
        </ul>
        <p className="pg-foot-note">
          Every number on this site traces to a public repo. {/* a full load: see SiteNav */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">Back to the room</a>
        </p>
      </div>
    </footer>
  );
}
