import type { Metadata } from "next";
import WorkList from "@/app/components/pages/WorkList";
import { roomContent } from "@/app/room/content";
import { site } from "@/app/data/site";
import { anybody } from "@/app/type/display";

export const metadata: Metadata = {
  title: "Work",
  description: `${site.name}'s internships and projects: an LLM inference server, an agent evaluation harness, a voice agent and more, each with its measured results.`,
  alternates: { canonical: "/work" },
};

/** Every job and project in the room's rack, as a page: the list a case study's "All work" goes back to. */
export default async function WorkPage() {
  const c = await roomContent();
  const jobs = c.cards.filter((x) => x.kind === "role");
  const projects = c.cards.filter((x) => x.kind === "project");
  return (
    // the cards' labels are in Anybody, as on the rack
    <div className={`pg-wide wk-page ${anybody.variable}`}>
      <header>
        <h1 className="pg-h">Work</h1>
        <p className="pg-lede">
          Two internships and the projects I&apos;ve built, the four on my résumé first. Every number traces to the
          project&apos;s own repo.
        </p>
      </header>
      <section className="wk-sec" aria-labelledby="wk-jobs">
        <h2 className="wk-k" id="wk-jobs">Experience</h2>
        <WorkList items={jobs} />
      </section>
      <section className="wk-sec" aria-labelledby="wk-projects">
        <h2 className="wk-k" id="wk-projects">Projects</h2>
        <WorkList items={projects} />
      </section>
    </div>
  );
}
