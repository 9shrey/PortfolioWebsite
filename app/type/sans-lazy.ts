/* One face per module: next/font preloads every face a module declares wherever the module is imported,
   so each route imports only the faces it draws with. Roles (see also globals.css):
   VT323 what the machine prints, Newsreader what Shrey wrote, Anybody objects from the room,
   Familjen the small print, Nanum Pen notes left on the desk. All OFL, in app/fonts. */
import localFont from "next/font/local";

/** The small print for the 404, which sits in every route: not preloaded, so a visitor to the room
 *  doesn't download it twice. */
export const familjenLazy = localFont({
  src: "../fonts/familjen-grotesk-var.woff2",
  variable: "--font-sans",
  weight: "400 700",
  display: "swap",
  preload: false,
});
