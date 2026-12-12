// Gently falling snow behind a screen. Purely decoration.
// Staff can turn it off for every screen from the staff page (see app/settings.py).

import { memo, useEffect, useState } from "react";

const CHECK_EVERY_MS = 5000;

/** Reads the snow switch. Snow is on until we hear otherwise, and stays on if we can't ask. */
export async function isSnowOn(): Promise<boolean> {
  try {
    const res = await fetch("/api/settings");
    if (!res.ok) return true;
    return (await res.json()).snow !== false;
  } catch {
    return true;
  }
}

/** Staff only: turn the snow on or off everywhere. */
export async function setSnow(on: boolean): Promise<boolean> {
  const res = await fetch("/api/staff/settings", {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ snow: on }),
  });
  if (!res.ok) throw new Error("Couldn't change the snow. Try again.");
  return (await res.json()).snow !== false;
}

/** Whether snow should fall right now. Checks again every few seconds, so a screen that is
 *  already open (the big one in the lobby) follows the staff switch without a refresh. */
export function useSnowSwitch() {
  const [on, setOn] = useState(true);
  useEffect(() => {
    let stopped = false;
    const check = () => void isSnowOn().then((value) => !stopped && setOn(value));
    check();
    const timer = setInterval(check, CHECK_EVERY_MS);
    return () => {
      stopped = true;
      clearInterval(timer);
    };
  }, []);
  return [on, setOn] as const;
}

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
  const [on] = useSnowSwitch();
  if (!on) return null;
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
