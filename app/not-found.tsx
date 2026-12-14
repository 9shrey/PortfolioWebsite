import Link from "next/link";
import PageFoot from "./components/pages/PageFoot";
import SiteNav from "./components/pages/SiteNav";
// the lazy faces: this boundary sits in every route, and a preloaded one would load on the room too
import { familjenLazy } from "@/app/type/sans-lazy";
import { newsreaderLazy } from "@/app/type/serif-lazy";

/** A page that isn't there, said the way the old monitor on the desk would say it. */
export default function NotFound() {
  return (
    <div className={`pg ${newsreaderLazy.variable} ${familjenLazy.variable}`}>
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
          {/* a full load, so the head script can decide whether this browser gets the room */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="pg-btn" href="/">
            Back to the room
          </a>
          <Link className="pg-link" href="/work">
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
