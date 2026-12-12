// A glass Christmas ornament, drawn in SVG. Used on the tree and as an icon on the other screens.

import type { Kind } from "../api.ts";
import { KIND_ORDER, KINDS } from "../kinds.ts";

/** The colour blends the ornaments use. Put this once inside any <svg> that draws a <Bauble>. */
export function BaubleDefs() {
  return (
    <defs>
      {KIND_ORDER.map((kind) => (
        <radialGradient key={kind} id={`bauble-${kind}`} cx="36%" cy="30%" r="75%">
          <stop offset="0%" stopColor={KINDS[kind].light} />
          <stop offset="42%" stopColor={KINDS[kind].color} />
          <stop offset="100%" stopColor={KINDS[kind].dark} />
        </radialGradient>
      ))}
      <linearGradient id="bauble-cap" x1="0" x2="1">
        <stop offset="0%" stopColor="#a8842c" />
        <stop offset="45%" stopColor="#fff0b8" />
        <stop offset="100%" stopColor="#8a6a1c" />
      </linearGradient>
    </defs>
  );
}

/** One ornament, centred on (0, 0), with radius r. Draw it inside an <svg>. */
export function Bauble({ kind, r }: { kind: Kind; r: number }) {
  return (
    <>
      <circle cy={-r - r * 0.5} r={r * 0.2} fill="none" stroke="#e9d28a" strokeWidth={r * 0.09} />
      <rect x={-r * 0.24} y={-r * 1.3} width={r * 0.48} height={r * 0.42} rx={r * 0.08} fill="url(#bauble-cap)" />
      <circle r={r} fill={`url(#bauble-${kind})`} />
      <circle r={r} fill="none" stroke="#000" strokeOpacity="0.18" strokeWidth={r * 0.06} />
      <ellipse
        cx={-r * 0.38}
        cy={-r * 0.42}
        rx={r * 0.2}
        ry={r * 0.32}
        fill="#fff"
        opacity="0.75"
        transform={`rotate(38 ${-r * 0.38} ${-r * 0.42})`}
      />
      <path
        d={`M ${r * 0.2} ${r * 0.74} A ${r * 0.78} ${r * 0.78} 0 0 0 ${r * 0.74} ${r * 0.2}`}
        fill="none"
        stroke="#fff"
        strokeOpacity="0.28"
        strokeWidth={r * 0.09}
        strokeLinecap="round"
      />
    </>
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
