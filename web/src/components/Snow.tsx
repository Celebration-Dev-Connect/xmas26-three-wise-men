// Gently falling snow behind a screen. Purely decoration.

import { memo } from "react";

// Always the same "random" numbers, so the snow doesn't jump when the screen redraws.
function randomNumbers(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const Snow = memo(function Snow({ flakes = 60 }: { flakes?: number }) {
  const random = randomNumbers(7);
  return (
    <div className="snow" aria-hidden="true">
      {Array.from({ length: flakes }, (_, i) => {
        const size = 2 + random() * 5;
        return (
          <i
            key={i}
            style={{
              left: `${random() * 100}%`,
              width: size,
              height: size,
              opacity: 0.25 + random() * 0.55,
              animationDuration: `${9 + random() * 14}s`,
              animationDelay: `${-random() * 20}s`,
            }}
          />
        );
      })}
    </div>
  );
});
