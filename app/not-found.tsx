import Link from "next/link";
import PageFoot from "./components/pages/PageFoot";
import SiteNav from "./components/pages/SiteNav";
// the lazy face: this boundary sits in every route, and a preloaded one would load on the room too
import { newsreaderLazy } from "@/app/type/serif-lazy";
import "./(pages)/pages.css";

/** A page that isn't there, said the way the old monitor on the desk would say it. */
export default function NotFound() {
  return (
    <div className={`pg ${newsreaderLazy.variable}`}>
      <SiteNav />
      <main id="content" tabIndex={-1} className="lost">
        <h1 className="lost-code">
          404<span className="sr-only">: page not found</span>
        </h1>
        <ul className="lost-term" aria-hidden>
          <li>open this page</li>
          <li className="lost-out">not found. nothing on this desk, not even dust.</li>
          <li>
            <span className="lost-cursor" />
          </li>
        </ul>
        <p className="pg-lede">That page doesn&apos;t exist, or it moved when the site was rebuilt.</p>
        <p className="lost-acts">
          <Link className="pg-btn" href="/">
            Back to the room
          </Link>
          <Link className="pg-link" href="/#work">
            See the work
          </Link>
          <Link className="pg-link" href="/writing">
            Read the writing
          </Link>
        </p>
      </main>
      <PageFoot />
    </div>
  );
}
