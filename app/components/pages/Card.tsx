import type { CardFace } from "@/app/data/cards";
import "./card.css";

/** A GPU card from the rack in the room, side on: the bracket, the shroud with its printed label, the
 *  accent stripe and the gold fingers. On a case study it is the card the visitor pulled from the rack;
 *  in a list, a small swatch of it. Decorative: the page's heading says the same thing in words. */
/** Light shrouds (SchemaBench's silver, Timeblock's cream) are printed in black, as on the real labels. */
function inkFor(hex: string) {
  const n = parseInt(hex.replace("#", ""), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.55 ? "#131316" : "#edeae3";
}

export default function Card({ face, size = "full", className = "" }: { face: CardFace; size?: "full" | "chip"; className?: string }) {
  return (
    <div
      className={`gpu gpu-${size} ${className}`}
      style={{ "--shroud": face.shroud, "--accent": face.accent, "--label": inkFor(face.shroud), "--len": Math.max(face.label.length, 6) } as React.CSSProperties}
      aria-hidden
    >
      <span className="gpu-bracket" />
      <span className="gpu-body">
        <span className="gpu-label">{face.label}</span>
        {size === "full" && <span className="gpu-spec">{face.spec}</span>}
      </span>
      <span className="gpu-fingers" />
    </div>
  );
}
