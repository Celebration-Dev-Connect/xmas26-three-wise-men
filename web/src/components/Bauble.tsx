// A glass Christmas ornament, drawn in SVG. Used on the tree and as an icon on the other screens.
//
// The colour says what kind of post it is. The painted decoration (band, snowflake, ribs or
// stars) is only there for variety, so a full tree doesn't look like one ornament copied.

import type { Kind } from "../api.ts";
import { KIND_ORDER, KINDS } from "../kinds.ts";

/** The colour blends the ornaments use. Put this once inside any <svg> that draws a <Bauble>. */
export function BaubleDefs() {
  return (
    <defs>
      {KIND_ORDER.map((kind) => (
        <radialGradient key={kind} id={`bauble-${kind}`} cx="38%" cy="32%" r="78%">
          <stop offset="0%" stopColor={KINDS[kind].light} />
          <stop offset="38%" stopColor={KINDS[kind].color} />
          <stop offset="100%" stopColor={KINDS[kind].dark} />
        </radialGradient>
      ))}
      {/* Darkens the rim, so the ball looks round instead of flat */}
      <radialGradient id="bauble-shade" cx="42%" cy="36%" r="66%">
        <stop offset="55%" stopColor="#000" stopOpacity="0" />
        <stop offset="88%" stopColor="#000" stopOpacity="0.3" />
        <stop offset="100%" stopColor="#000" stopOpacity="0.55" />
      </radialGradient>
      {/* The soft glow of a room light on the glass */}
      <radialGradient id="bauble-shine">
        <stop offset="0%" stopColor="#fff" stopOpacity="0.95" />
        <stop offset="45%" stopColor="#fff" stopOpacity="0.45" />
        <stop offset="100%" stopColor="#fff" stopOpacity="0" />
      </radialGradient>
      {/* Light from the tree's bulbs, bouncing back up into the bottom of the glass */}
      <radialGradient id="bauble-bounce" cx="62%" cy="86%" r="45%">
        <stop offset="0%" stopColor="#ffe9a8" stopOpacity="0.5" />
        <stop offset="100%" stopColor="#ffe9a8" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="bauble-cap" x1="0" x2="1">
        <stop offset="0%" stopColor="#7c5c14" />
        <stop offset="28%" stopColor="#d9b452" />
        <stop offset="48%" stopColor="#fff3c4" />
        <stop offset="70%" stopColor="#c49a35" />
        <stop offset="100%" stopColor="#6b4e10" />
      </linearGradient>
      <clipPath id="bauble-clip">
        <circle r="1" />
      </clipPath>
    </defs>
  );
}

// Everything below is drawn for a ball of radius 1 and then scaled up.

const ARMS = [0, 60, 120, 180, 240, 300];
const BAND_DOTS = [-0.72, -0.36, 0, 0.36, 0.72];
// A four-pointed sparkle, about 1 unit across.
const SPARKLE = "M0,-0.5 Q0.06,-0.06 0.5,0 Q0.06,0.06 0,0.5 Q-0.06,0.06 -0.5,0 Q-0.06,-0.06 0,-0.5 Z";
const STARS: Array<[x: number, y: number, size: number]> = [
  [0.1, 0.12, 0.62],
  [-0.48, 0.5, 0.3],
  [0.56, -0.3, 0.26],
  [0.52, 0.55, 0.22],
  [-0.62, -0.02, 0.2],
  [-0.05, 0.72, 0.18],
];

/** The painted decoration. `trim` is its colour: gold on red and blue glass, cream on gold. */
function Decoration({ variant, trim, dark }: { variant: number; trim: string; dark: string }) {
  switch (variant % 4) {
    case 0: // a band around the middle, curved the way it would wrap around a ball
      return (
        <>
          <path d="M-1.1,-0.2 Q0,0.14 1.1,-0.2 L1.1,0.14 Q0,0.5 -1.1,0.14 Z" fill={trim} opacity="0.9" />
          <path d="M-1.1,-0.3 Q0,0.04 1.1,-0.3" fill="none" stroke={trim} strokeWidth="0.035" opacity="0.8" />
          <path d="M-1.1,0.25 Q0,0.61 1.1,0.25" fill="none" stroke={trim} strokeWidth="0.035" opacity="0.8" />
          {BAND_DOTS.map((x) => (
            <circle key={x} cx={x} cy={0.14 - 0.17 * x * x} r={0.075 * (1 - 0.35 * x * x)} fill={dark} opacity="0.75" />
          ))}
        </>
      );
    case 1: // a frosted snowflake
      return (
        <g transform="translate(0.06 0.12)" stroke="#fff" strokeLinecap="round" fill="none" opacity="0.8">
          {ARMS.map((angle) => (
            <g key={angle} transform={`rotate(${angle})`}>
              <path d="M0,0 V-0.56" strokeWidth="0.055" />
              <path d="M0,-0.3 l-0.13,-0.12 M0,-0.3 l0.13,-0.12 M0,-0.44 l-0.09,-0.08 M0,-0.44 l0.09,-0.08" strokeWidth="0.04" />
            </g>
          ))}
          <circle r="0.07" fill="#fff" stroke="none" />
        </g>
      );
    case 2: // ribs from top to bottom, like a pressed-glass ornament
      return (
        <>
          {[0.3, 0.62, 0.86].map((rx) => (
            <g key={rx} fill="none">
              <ellipse rx={rx} ry="1" stroke="#000" strokeOpacity="0.22" strokeWidth="0.05" />
              <ellipse cx="-0.03" rx={rx} ry="1" stroke="#fff" strokeOpacity="0.2" strokeWidth="0.03" />
            </g>
          ))}
          <path d="M-1.1,-0.12 Q0,0.2 1.1,-0.12" fill="none" stroke={trim} strokeWidth="0.07" opacity="0.85" />
          <path d="M-1.1,0.02 Q0,0.34 1.1,0.02" fill="none" stroke={trim} strokeWidth="0.03" opacity="0.7" />
        </>
      );
    default: // scattered stars
      return (
        <>
          {STARS.map(([x, y, size]) => (
            <path key={`${x} ${y}`} d={SPARKLE} transform={`translate(${x} ${y}) scale(${size})`} fill={trim} opacity="0.9" />
          ))}
        </>
      );
  }
}

type BaubleProps = {
  kind: Kind;
  r: number;
  /** Which decoration to paint. Any whole number; pass the post's id so each post keeps its own. */
  variant?: number;
};

/** One ornament, centred on (0, 0), with radius r. Draw it inside an <svg>. */
export function Bauble({ kind, r, variant = KIND_ORDER.indexOf(kind) }: BaubleProps) {
  const look = KINDS[kind];
  // Too small to see: leave the fine detail out, which also keeps a very full tree quick to draw.
  const detailed = r >= 9;
  return (
    <g transform={`scale(${r})`}>
      {/* The wire loop and the metal cap */}
      <circle cy="-1.47" r="0.17" fill="none" stroke="#e9d28a" strokeWidth="0.06" />
      <path d="M-0.25,-1.3 h0.5 v0.4 h-0.5 Z" fill="url(#bauble-cap)" />
      <path d="M-0.27,-1.31 h0.54" stroke="#fff3c4" strokeWidth="0.05" strokeLinecap="round" />
      {detailed &&
        [-0.15, -0.05, 0.05, 0.15].map((x) => (
          <path key={x} d={`M${x},-1.27 v0.3`} stroke="#5c430c" strokeOpacity="0.45" strokeWidth="0.025" />
        ))}

      {/* The glass ball */}
      <circle r="1" fill={`url(#bauble-${kind})`} />
      {detailed && (
        <g clipPath="url(#bauble-clip)">
          <Decoration variant={variant} trim={look.trim} dark={look.dark} />
        </g>
      )}
      <circle r="1" fill="url(#bauble-shade)" />
      <circle r="1" fill="url(#bauble-bounce)" />
      <circle r="0.97" fill="none" stroke="#000" strokeOpacity="0.2" strokeWidth="0.06" />

      {/* The cap's scalloped collar, sitting on the glass */}
      <ellipse cy="-0.95" rx="0.33" ry="0.085" fill="url(#bauble-cap)" />
      <ellipse cy="-0.95" rx="0.33" ry="0.085" fill="none" stroke="#5c430c" strokeOpacity="0.5" strokeWidth="0.025" />

      {/* Reflections: a soft light, a crisp window, and a rim of light along the bottom */}
      <ellipse cx="-0.36" cy="-0.4" rx="0.34" ry="0.46" fill="url(#bauble-shine)" opacity="0.7" transform="rotate(38 -0.36 -0.4)" />
      <path
        d="M-0.62,-0.34 Q-0.56,-0.66 -0.3,-0.74 Q-0.22,-0.7 -0.26,-0.62 Q-0.44,-0.54 -0.5,-0.3 Q-0.57,-0.26 -0.62,-0.34 Z"
        fill="#fff"
        opacity="0.85"
      />
      {detailed && <circle cx="-0.18" cy="-0.76" r="0.045" fill="#fff" opacity="0.9" />}
      <path d="M0.2,0.78 A0.8,0.8 0 0 0 0.78,0.2" fill="none" stroke="#fff" strokeOpacity="0.3" strokeWidth="0.07" strokeLinecap="round" />
    </g>
  );
}

/** An ornament as a small picture you can put anywhere on a page. */
export function BaubleIcon({ kind, size = 32, className }: { kind: Kind; size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size * 1.3} viewBox="-12 -20 24 32" aria-hidden="true">
      <BaubleDefs />
      <Bauble kind={kind} r={10} />
    </svg>
  );
}
