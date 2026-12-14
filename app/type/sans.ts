/* One face per module: next/font preloads every face a module declares wherever the module is imported,
   so each route imports only the faces it draws with. Roles (see also globals.css):
   VT323 what the machine prints, Newsreader what Shrey wrote, Anybody objects from the room,
   Familjen the room's small print, Nanum Pen notes left on the desk. All OFL, in app/fonts. */
import localFont from "next/font/local";

/** The small print: the room's planner, phone and settings, and the pages' bar, labels and captions. */
export const familjen = localFont({
  src: "../fonts/familjen-grotesk-var.woff2",
  variable: "--font-sans",
  weight: "400 700",
  display: "swap",
});
