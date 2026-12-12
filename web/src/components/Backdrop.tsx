// The winter night behind the screens: a moonlit sky full of stars, snowy mountains and hills,
// pine forests, and a little village with a church whose windows glow. Purely decoration.

import { memo } from "react";

// Always the same "random" numbers, so the scene looks identical every time it is drawn.
function randomNumbers(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type PineLook = { tree: string; snow: string; snowOpacity: number };
const FAR: PineLook = { tree: "#1b3058", snow: "#6f8fbf", snowOpacity: 0.55 };
const MIDDLE: PineLook = { tree: "#0f2140", snow: "#9bb8de", snowOpacity: 0.7 };
const NEAR: PineLook = { tree: "#07142a", snow: "#d6e5f8", snowOpacity: 0.85 };

/** One snow-dusted pine: stacked triangles, lit by the moon from the right. */
function Pine({ x, base, height, look }: { x: number; base: number; height: number; look: PineLook }) {
  const width = height * 0.46;
  const tiers = 5;
  return (
    <g>
      <rect x={x - height * 0.02} y={base - height * 0.08} width={height * 0.04} height={height * 0.08} fill={look.tree} />
      {Array.from({ length: tiers }, (_, i) => {
        const top = base - height + i * height * 0.165;
        const bottom = top + height * 0.34;
        const half = (width / 2) * (0.32 + (0.68 * (i + 1)) / tiers);
        return (
          <g key={i}>
            <polygon points={`${x},${top} ${x + half},${bottom} ${x - half},${bottom}`} fill={look.tree} />
            <polygon
              points={`${x},${top} ${x + half},${bottom} ${x + half * 0.42},${bottom - height * 0.045} ${x + half * 0.1},${top + height * 0.11}`}
              fill={look.snow}
              opacity={look.snowOpacity}
            />
          </g>
        );
      })}
    </g>
  );
}

/** A row of pines along a line across the scene. `skip` leaves a gap (for the big tree). */
function forest(
  random: () => number,
  options: { from: number; to: number; step: number; baseAt: (x: number) => number; min: number; max: number; skip?: [number, number] },
) {
  const pines: Array<{ x: number; base: number; height: number }> = [];
  for (let x = options.from; x <= options.to; x += options.step * (0.6 + random() * 0.8)) {
    if (options.skip && x > options.skip[0] && x < options.skip[1]) continue;
    pines.push({ x, base: options.baseAt(x) + random() * 8, height: options.min + random() * (options.max - options.min) });
  }
  return pines.sort((a, b) => a.base - b.base);
}

function Cottage({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <path className="smoke" d="M 20 -62 q -10 -22 4 -40 q 12 -18 -2 -40" fill="none" stroke="#dfe9f8" strokeWidth="9" strokeLinecap="round" opacity="0.22" filter="url(#bd-blur-6)" />
      <rect x="14" y="-66" width="11" height="22" fill="#172846" />
      <rect x="12" y="-70" width="15" height="6" rx="2" fill="#e3edfb" />
      <rect x="-34" y="-38" width="68" height="38" fill="#1a2c4f" />
      <rect x="6" y="-38" width="28" height="38" fill="#22386a" opacity="0.6" />
      <polygon points="-42,-36 0,-74 42,-36" fill="#dbe8fb" />
      <polygon points="-42,-36 0,-74 0,-68 -34,-36" fill="#9db6da" />
      <circle cx="-14" cy="-18" r="20" fill="url(#bd-window-glow)" />
      <rect x="-21" y="-25" width="14" height="14" rx="1.5" fill="#ffd27a" />
      <path d="M -14 -25 v 14 M -21 -18 h 14" stroke="#7a4a12" strokeWidth="1.2" />
      <rect x="10" y="-22" width="12" height="22" rx="1.5" fill="#3a2414" />
    </g>
  );
}

function Church({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`}>
      <ellipse cx="0" cy="-50" rx="190" ry="110" fill="url(#bd-village-glow)" />
      {/* The hall and its snowy roof */}
      <rect x="-78" y="-70" width="120" height="70" fill="#1b2d52" />
      <polygon points="-90,-68 -18,-128 54,-68" fill="#dfeafc" />
      <polygon points="-90,-68 -18,-128 -18,-120 -78,-68" fill="#9db6da" />
      {[-58, -30, -2].map((wx) => (
        <g key={wx}>
          <circle cx={wx + 7} cy="-38" r="24" fill="url(#bd-window-glow)" />
          <path d={`M ${wx} -22 v -22 a 7 7 0 0 1 14 0 v 22 z`} fill="#ffd27a" />
          <path d={`M ${wx + 7} -51 v 29 M ${wx} -38 h 14`} stroke="#7a4a12" strokeWidth="1.2" />
        </g>
      ))}
      {/* The tower, its spire and the cross */}
      <rect x="36" y="-156" width="46" height="156" fill="#213663" />
      <rect x="62" y="-156" width="20" height="156" fill="#2b4680" opacity="0.7" />
      <rect x="32" y="-160" width="54" height="8" rx="2" fill="#e3edfb" />
      <polygon points="33,-158 59,-248 85,-158" fill="#16264a" />
      <polygon points="59,-248 85,-158 68,-158 59,-226" fill="#dfeafc" />
      <path d="M 59 -274 v 28 M 50 -264 h 18" stroke="#f3d98a" strokeWidth="3.4" strokeLinecap="round" />
      <circle cx="59" cy="-118" r="22" fill="url(#bd-window-glow)" />
      <circle cx="59" cy="-118" r="8.5" fill="#ffd27a" />
      <circle cx="59" cy="-30" r="26" fill="url(#bd-window-glow)" />
      <path d="M 49 0 v -30 a 10 10 0 0 1 20 0 v 30 z" fill="#f2b85a" />
      <path d="M 59 -40 v 40" stroke="#7a4a12" strokeWidth="1.4" />
    </g>
  );
}

const MOON = { x: 1565, y: 185, r: 58 };

export const Backdrop = memo(function Backdrop() {
  const random = randomNumbers(1224);
  const stars = Array.from({ length: 240 }, () => ({
    x: random() * 1920,
    y: random() ** 1.4 * 640,
    r: 0.5 + random() ** 3 * 1.9,
    opacity: 0.35 + random() * 0.65,
    twinkle: random() > 0.8,
    delay: -random() * 5,
    duration: 2.5 + random() * 4,
  }));

  const farHill = (x: number) => 705 + Math.sin(x / 260) * 22 + Math.sin(x / 97) * 6;
  const middleHill = (x: number) => 792 + Math.sin(x / 310 + 1.3) * 20;
  const farForest = forest(random, { from: -20, to: 1940, step: 34, baseAt: farHill, min: 55, max: 115 });
  // The middle and near pines keep to the edges, leaving the village and the big tree in view.
  const middleForest = forest(random, { from: -30, to: 1950, step: 70, baseAt: middleHill, min: 150, max: 250, skip: [250, 1590] });
  const nearForest = [
    ...forest(random, { from: -70, to: 150, step: 110, baseAt: () => 985, min: 380, max: 600 }),
    ...forest(random, { from: 1770, to: 1990, step: 110, baseAt: () => 985, min: 380, max: 600 }),
  ];
  const sparkles = Array.from({ length: 90 }, () => ({ x: random() * 1920, y: 915 + random() * 160, r: 0.6 + random() * 1.2, delay: -random() * 5 }));

  return (
    <svg className="backdrop" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="bd-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#02040c" />
          <stop offset="30%" stopColor="#061230" />
          <stop offset="55%" stopColor="#0e2a57" />
          <stop offset="70%" stopColor="#27508a" />
          <stop offset="100%" stopColor="#4a74a8" />
        </linearGradient>
        <radialGradient id="bd-moon-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#e9f1ff" stopOpacity="0.55" />
          <stop offset="30%" stopColor="#b9d0f5" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#b9d0f5" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="bd-moon" cx="38%" cy="36%" r="70%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#eef0e2" />
          <stop offset="100%" stopColor="#cfd6d0" />
        </radialGradient>
        <linearGradient id="bd-mountain" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3b5a8c" />
          <stop offset="100%" stopColor="#1d3560" />
        </linearGradient>
        <linearGradient id="bd-hill-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#8aa8d3" />
          <stop offset="100%" stopColor="#3c5a8c" />
        </linearGradient>
        <linearGradient id="bd-hill-middle" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#b4cbea" />
          <stop offset="100%" stopColor="#5273a6" />
        </linearGradient>
        <linearGradient id="bd-ground" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#edf4ff" />
          <stop offset="45%" stopColor="#bcd0ec" />
          <stop offset="100%" stopColor="#7f9cc8" />
        </linearGradient>
        <radialGradient id="bd-window-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="bd-village-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffcf80" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#ffcf80" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="bd-tree-light" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffe2a0" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#ffe2a0" stopOpacity="0" />
        </radialGradient>
        <filter id="bd-blur-6" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id="bd-blur-30" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="30" />
        </filter>
        <filter id="bd-blur-2">
          <feGaussianBlur stdDeviation="1.6" />
        </filter>
      </defs>

      {/* Sky, a faint glow of northern lights, stars and the moon */}
      <rect width="1920" height="1080" fill="url(#bd-sky)" />
      <path d="M -100 420 C 300 250, 620 430, 980 300 S 1640 220, 2020 330 L 2020 470 C 1600 380, 1300 480, 960 440 S 300 420, -100 560 Z" fill="#3fd0a8" opacity="0.1" filter="url(#bd-blur-30)" />
      <path d="M -100 300 C 400 180, 800 320, 1200 210 S 1800 160, 2020 220 L 2020 300 C 1700 260, 1300 340, 1000 320 S 300 300, -100 400 Z" fill="#7a8cf0" opacity="0.1" filter="url(#bd-blur-30)" />
      {stars.map((s, i) => (
        <circle
          key={i}
          className={s.twinkle ? "tree-light" : undefined}
          style={s.twinkle ? { animationDelay: `${s.delay}s`, animationDuration: `${s.duration}s` } : undefined}
          cx={s.x}
          cy={s.y}
          r={s.r}
          fill="#fff"
          opacity={s.opacity}
        />
      ))}
      <circle cx={MOON.x} cy={MOON.y} r="330" fill="url(#bd-moon-halo)" />
      <circle cx={MOON.x} cy={MOON.y} r={MOON.r} fill="url(#bd-moon)" />
      <g fill="#b9c2c4" opacity="0.35">
        <circle cx={MOON.x - 18} cy={MOON.y - 12} r="11" />
        <circle cx={MOON.x + 20} cy={MOON.y + 16} r="8" />
        <circle cx={MOON.x + 8} cy={MOON.y - 26} r="5" />
        <circle cx={MOON.x - 22} cy={MOON.y + 22} r="6" />
      </g>
      <g fill="#c9d8f2" opacity="0.1" filter="url(#bd-blur-30)">
        <ellipse cx="1380" cy="270" rx="300" ry="34" />
        <ellipse cx="420" cy="210" rx="360" ry="30" />
        <ellipse cx="980" cy="120" rx="260" ry="22" />
      </g>

      {/* Distant mountains with snowy peaks, softened by the cold air */}
      <g filter="url(#bd-blur-2)">
        <path d="M 0 640 L 120 560 L 210 600 L 330 498 L 430 572 L 520 524 L 640 612 L 760 540 L 900 602 L 1010 508 L 1120 590 L 1240 530 L 1350 602 L 1480 488 L 1590 580 L 1720 518 L 1830 590 L 1920 550 L 1920 820 L 0 820 Z" fill="url(#bd-mountain)" />
        {[
          [120, 560], [330, 498], [520, 524], [760, 540], [1010, 508], [1240, 530], [1480, 488], [1720, 518],
        ].map(([px, py]) => (
          <polygon
            key={px}
            points={`${px},${py} ${px! + 40},${py! + 44} ${px! + 16},${py! + 36} ${px! + 2},${py! + 54} ${px! - 14},${py! + 34} ${px! - 32},${py! + 40}`}
            fill="#e4eefc"
            opacity="0.85"
          />
        ))}
      </g>
      <rect y="560" width="1920" height="200" fill="#9db9e0" opacity="0.1" filter="url(#bd-blur-30)" />

      {/* The far hill, its forest, and the village */}
      <path d={`M 0 ${farHill(0)} ${Array.from({ length: 49 }, (_, i) => `L ${i * 40} ${farHill(i * 40)}`).join(" ")} L 1920 1080 L 0 1080 Z`} fill="url(#bd-hill-far)" />
      {farForest.map((p, i) => (
        <Pine key={i} x={p.x} base={p.base} height={p.height} look={FAR} />
      ))}
      <Cottage x={352} y={middleHill(352) + 4} scale={1.05} />
      <Church x={462} y={middleHill(462) + 4} scale={1.12} />
      <Cottage x={590} y={middleHill(590) + 4} scale={0.9} />
      <Cottage x={1400} y={middleHill(1400) + 4} scale={1.05} />
      <Cottage x={1510} y={middleHill(1510) + 4} scale={0.9} />

      {/* The middle hill and its taller pines */}
      <path d={`M 0 ${middleHill(0)} ${Array.from({ length: 49 }, (_, i) => `L ${i * 40} ${middleHill(i * 40)}`).join(" ")} L 1920 1080 L 0 1080 Z`} fill="url(#bd-hill-middle)" />
      {middleForest.map((p, i) => (
        <Pine key={i} x={p.x} base={p.base + 40} height={p.height} look={MIDDLE} />
      ))}

      {/* The snowy ground the big tree stands on, lit warmly by it */}
      <path d="M 0 905 C 300 868, 620 932, 960 926 S 1620 872, 1920 908 L 1920 1080 L 0 1080 Z" fill="url(#bd-ground)" />
      <path d="M 0 990 C 400 960, 800 1010, 1200 985 S 1700 960, 1920 990 L 1920 1080 L 0 1080 Z" fill="#6f8dbd" opacity="0.28" />
      <ellipse cx="960" cy="985" rx="560" ry="90" fill="url(#bd-tree-light)" />
      {sparkles.map((s, i) => (
        <circle key={i} className="tree-light" style={{ animationDelay: `${s.delay}s`, animationDuration: "3.5s" }} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity="0.9" />
      ))}

      {/* Tall, dark pines framing the edges */}
      {nearForest.map((p, i) => (
        <Pine key={i} x={p.x} base={p.base} height={p.height} look={NEAR} />
      ))}
    </svg>
  );
});
