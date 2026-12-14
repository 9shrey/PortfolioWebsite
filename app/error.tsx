"use client";

import { useEffect } from "react";
import "./components/pages/chrome.css";

/** Something threw while rendering: say so plainly, and offer the two ways on. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="pg">
      <main id="content" tabIndex={-1} className="lost">
        <h1 className="lost-code">err</h1>
        <ul className="lost-term" aria-hidden>
          <li>render this page</li>
          <li className="lost-out">failed{error.digest ? ` (${error.digest})` : ""}.</li>
        </ul>
        <p className="pg-lede">This page hit an error while rendering. Trying again usually works.</p>
        <p className="lost-acts">
          <button type="button" className="pg-btn" onClick={reset}>
            Try again
          </button>
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="pg-link" href="/">
            Back to the room
          </a>
        </p>
      </main>
    </div>
  );
}
