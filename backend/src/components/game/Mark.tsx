import type { CSSProperties } from "react";
import type { Mark as MarkType } from "@/lib/game/engine";

/** X and O drawn as pen strokes, in the mark's colour. Decorative: the cell carries the label. */
export function Mark({
  mark,
  className = "",
  animate = true,
}: {
  mark: MarkType;
  className?: string;
  animate?: boolean;
}) {
  const stroke = animate ? "mark-stroke" : "";
  return (
    <svg
      viewBox="0 0 100 100"
      aria-hidden="true"
      className={`${mark === "X" ? "text-x" : "text-o"} ${className}`}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeWidth={9}
    >
      {mark === "X" ? (
        <>
          <path d="M22 22 L78 78" className={stroke} style={{ "--len": 80 } as CSSProperties} />
          <path
            d="M78 22 L22 78"
            className={stroke}
            style={{ "--len": 80, animationDelay: animate ? "110ms" : undefined } as CSSProperties}
          />
        </>
      ) : (
        <circle
          cx="50"
          cy="50"
          r="29"
          className={stroke}
          style={{ "--len": 183 } as CSSProperties}
          transform="rotate(-90 50 50)"
        />
      )}
    </svg>
  );
}
