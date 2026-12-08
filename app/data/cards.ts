import rack from "@/assets/room/cards.json";

/** The GPU card each piece of work is in the room: its label, the spec printed beside it, and the
 *  shroud and accent colours. The rack's cards come from assets/room/cards.json (shared with the
 *  Blender build); projects written up after the room was baked have no card in the rack, so theirs
 *  are drawn only here, in the same manner. */
export interface CardFace {
  label: string;
  spec: string;
  shroud: string;
  accent: string;
  /** Whether it's in the room's rack (so it can be opened there). */
  inRack: boolean;
  /** The room's id for it, for /#work/<id>. */
  id: string;
}

const UNRACKED: Record<string, Omit<CardFace, "inRack" | "id">> = {
  "rag-knowledge-assistant": { label: "RAG ASSISTANT", spec: "cited answers · 65 tests", shroud: "#231f36", accent: "#b9a2ff" },
  "email-campaign-scheduler": { label: "SCHEDULER", spec: "delayed jobs · no cron", shroud: "#2e2a24", accent: "#f2c14e" },
};

export function cardFor(slug: string): CardFace | undefined {
  const c = rack.cards.find((x) => "slug" in x && x.slug === slug);
  if (c) return { label: c.label, spec: c.spec, shroud: c.shroud, accent: c.accent, inRack: true, id: c.id };
  const u = UNRACKED[slug];
  return u && { ...u, inRack: false, id: slug };
}
