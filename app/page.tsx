import type { Viewport } from "next";
import Plain from "./room/Plain";
import RoomGate from "./room/RoomGate";
import { roomContent } from "./room/content";
import { anybody } from "@/app/type/display";
import { nanum } from "@/app/type/hand";
import { familjen } from "@/app/type/sans";
import { newsreaderLazy } from "@/app/type/serif-lazy";
import "./room/room.css";

export const viewport: Viewport = { themeColor: "#07080c" };

/** Home is the room. Underneath it, server-rendered, is the same content as a plain page: what
 *  search engines, screen readers and browsers without a GPU get (and anyone who asks for it). */
export default async function Home() {
  const content = await roomContent();
  return (
    <div className={`home ${anybody.variable} ${familjen.variable} ${nanum.variable} ${newsreaderLazy.variable}`}>
      <Plain c={content} />
      <RoomGate content={content} />
    </div>
  );
}
