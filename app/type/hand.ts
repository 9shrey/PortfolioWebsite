/* One face per module: next/font preloads every face a module declares wherever the module is imported,
   so each route imports only the faces it draws with. Roles (see also globals.css):
   VT323 what the machine prints, Newsreader what Shrey wrote, Anybody objects from the room,
   Familjen the room's small print, Nanum Pen notes left on the desk. All OFL, in app/fonts. */
import localFont from "next/font/local";

/** Notes left on the desk, and pen marks on a figure. */
export const nanum = localFont({
  src: "../fonts/nanum-pen-latin.woff2",
  variable: "--font-hand",
  weight: "400",
  display: "swap",
});
