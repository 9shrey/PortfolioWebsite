import PageFoot from "../components/pages/PageFoot";
import SiteNav from "../components/pages/SiteNav";
import { newsreader } from "@/app/type/serif";
import "./pages.css";

/** Case studies, posts, the CV and /now: documents from the desk in the room, in one of two lights. */
export default function PagesLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <div className={`pg ${newsreader.variable}`}>
      <SiteNav />
      <main id="content" tabIndex={-1}>
        {children}
      </main>
      <PageFoot />
    </div>
  );
}
