import PageFoot from "../components/pages/PageFoot";
import SiteNav from "../components/pages/SiteNav";
import { familjen } from "@/app/type/sans";
import { newsreader } from "@/app/type/serif";
import "./pages.css";

/** The work, the case studies, posts, the CV and /now: the paperwork on the desk in the room, in one of
 *  two lights. Newsreader for what Shrey wrote, Familjen Grotesk for the small print. */
export default function PagesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className={`pg ${newsreader.variable} ${familjen.variable}`}>
      <SiteNav />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <PageFoot />
    </div>
  );
}
