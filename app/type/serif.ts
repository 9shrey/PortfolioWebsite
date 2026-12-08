/* One face per module: next/font preloads every face a module declares wherever the module is imported,
   so each route imports only the faces it draws with. Roles (see also globals.css):
   VT323 what the machine prints, Newsreader what Shrey wrote, Anybody objects from the room,
   Familjen the room's small print, Nanum Pen notes left on the desk. All OFL, in app/fonts. */
import localFont from "next/font/local";

/** What Shrey wrote: the pages, preloaded there. */
export const newsreader = localFont({
  src: [
    { path: "../fonts/newsreader-var.woff2", style: "normal" },
    { path: "../fonts/newsreader-italic-var.woff2", style: "italic" },
  ],
  variable: "--font-serif",
  weight: "200 800",
  display: "swap",
  adjustFontFallback: "Times New Roman",
});
