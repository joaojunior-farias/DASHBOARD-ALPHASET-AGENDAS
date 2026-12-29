import type { CSSProperties } from "react";

export function SportsWords({ text, offset = 0 }: { text: string; offset?: number }) {
  let word = offset;
  return (
    <>
      {text.split(/(\s+)/).map((part, index) =>
        part.trim() ? (
          <span
            key={index}
            className="sport-title-word"
            style={{ "--sport-word-delay": `${word++ * 85}ms` } as CSSProperties}
          >
            {part}
          </span>
        ) : (
          part
        ),
      )}
    </>
  );
}

export function SportsOrbits({
  side = "right",
  follow = false,
}: {
  side?: "left" | "right";
  follow?: boolean;
}) {
  const rings = (
    <div className="sport-orbits" aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
  return follow ? (
    <div className={`sport-orbit-field ${side}`} aria-hidden="true">
      {rings}
    </div>
  ) : (
    rings
  );
}
