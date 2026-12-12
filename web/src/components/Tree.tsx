// The Christmas tree, drawn in SVG: layered boughs with needles and snow, strings of lights,
// a star, gifts underneath, and one glass ornament per approved post.

import { QRCodeSVG } from "qrcode.react";
import { memo } from "react";
import type { Post } from "../api.ts";
import { Bauble, BaubleDefs } from "./Bauble.tsx";

// The drawing is 800 wide and 1000 tall. The tree is seven stacked boughs ("tiers"), each given
// as: the y of its tip, the y of its bottom edge, and half the width of its bottom edge.
const CENTER = 400;
const TIERS = [
  { tip: 105, base: 255, half: 100 },
  { tip: 170, base: 350, half: 140 },
  { tip: 250, base: 450, half: 182 },
  { tip: 335, base: 552, half: 224 },
  { tip: 425, base: 655, half: 266 },
  { tip: 520, base: 760, half: 306 },
  { tip: 620, base: 862, half: 345 },
];
type Tier = (typeof TIERS)[number];

// Always the same "random" numbers, so the tree looks identical every time it is drawn.
function randomNumbers(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Half the width of one tier at height y (its sides curve inwards a little). */
function tierHalfWidthAt(tier: Tier, y: number) {
  if (y < tier.tip || y > tier.base) return 0;
  return tier.half * ((y - tier.tip) / (tier.base - tier.tip)) ** 1.3;
}

/** Half the width of the whole tree at height y. */
function halfWidthAt(y: number) {
  return Math.max(...TIERS.map((tier) => tierHalfWidthAt(tier, y)));
}

// ---------- The scenery: drawn once, never changes ----------

/** The outline of one tier, with drooping bough tips along the bottom. Also returns those tips. */
function tierShape(tier: Tier, random: () => number) {
  const { tip, base, half } = tier;
  const height = base - tip;
  const count = Math.round(half / 21) * 2 + 1;
  const tips = Array.from({ length: count }, (_, j) => {
    const x = CENTER - half + (2 * half * j) / (count - 1);
    const fromCenter = (x - CENTER) / half;
    return { x, y: base + 16 * (1 - fromCenter * fromCenter) + (random() - 0.5) * 9 };
  });
  let d = `M ${CENTER} ${tip} Q ${CENTER - half * 0.42} ${tip + height * 0.62} ${tips[0]!.x} ${tips[0]!.y}`;
  for (let j = 1; j < count; j++) {
    const from = tips[j - 1]!;
    const to = tips[j]!;
    const notchX = (from.x + to.x) / 2;
    const notchY = Math.min(from.y, to.y) - 17 - random() * 9;
    d += ` Q ${from.x + 4} ${notchY + 7} ${notchX} ${notchY} Q ${to.x - 4} ${notchY + 7} ${to.x} ${to.y}`;
  }
  d += ` Q ${CENTER + half * 0.42} ${tip + height * 0.62} ${CENTER} ${tip} Z`;
  return { d, tips };
}

/** Short strokes that read as pine needles. */
function needles(tier: Tier, random: () => number) {
  const count = Math.round(tier.half * 0.95);
  return Array.from({ length: count }, () => {
    const y = tier.tip + 26 + random() * (tier.base - tier.tip - 22);
    const side = random() * 2 - 1;
    const x = CENTER + side * Math.max(0, tierHalfWidthAt(tier, y) - 7);
    const lean = (side + (random() - 0.5) * 0.6) * 9;
    const length = 8 + random() * 9;
    return { x1: x, y1: y, x2: x + lean, y2: y + length, light: random() > 0.45, width: 1.2 + random() * 1.2 };
  });
}

/** A string of lights draped across one tier. */
function garland(tier: Tier, random: () => number) {
  const height = tier.base - tier.tip;
  const leftY = tier.base - height * 0.44;
  const rightY = tier.base - height * 0.15;
  const left = { x: CENTER - tierHalfWidthAt(tier, leftY) * 0.9, y: leftY };
  const right = { x: CENTER + tierHalfWidthAt(tier, rightY) * 0.9, y: rightY };
  const sag = { x: CENTER + 12, y: (leftY + rightY) / 2 + 44 };
  const count = Math.round((right.x - left.x) / 27);
  const lights = Array.from({ length: count }, (_, k) => {
    const t = (k + 0.5) / count;
    const u = 1 - t;
    return {
      x: u * u * left.x + 2 * u * t * sag.x + t * t * right.x,
      y: u * u * left.y + 2 * u * t * sag.y + t * t * right.y,
      color: ["#fff4cf", "#ffe08a", "#fff4cf", "#ffd0c2"][Math.floor(random() * 4)]!,
      delay: -random() * 4,
      duration: 2.2 + random() * 2.6,
    };
  });
  return { d: `M ${left.x} ${left.y} Q ${sag.x} ${sag.y} ${right.x} ${right.y}`, lights };
}

const GIFTS = [
  { x: 214, y: 872, w: 92, h: 66, box: "#b3262f", ribbon: "#f2c14e" },
  { x: 292, y: 898, w: 58, h: 44, box: "#f3ead6", ribbon: "#b3262f" },
  { x: 458, y: 884, w: 78, h: 58, box: "#1d5f8a", ribbon: "#f3ead6" },
  { x: 524, y: 904, w: 54, h: 40, box: "#f2c14e", ribbon: "#b3262f" },
];

const STAR = { x: CENTER, y: 86, outer: 46, inner: 19 };

/** The star as ten folded-paper triangles, alternating light and dark. */
function starFacets() {
  const point = (i: number) => {
    const radius = i % 2 === 0 ? STAR.outer : STAR.inner;
    const angle = (Math.PI / 5) * i - Math.PI / 2;
    return `${STAR.x + radius * Math.cos(angle)},${STAR.y + radius * Math.sin(angle)}`;
  };
  return Array.from({ length: 10 }, (_, i) => ({
    points: `${STAR.x},${STAR.y} ${point(i)} ${point(i + 1)}`,
    light: i % 2 === 0,
  }));
}

const Scenery = memo(function Scenery() {
  const random = randomNumbers(2026);
  const tiers = TIERS.map((tier) => ({
    tier,
    ...tierShape(tier, random),
    needles: needles(tier, random),
    snow: [] as Array<{ x: number; y: number; rx: number; ry: number }>,
  }));
  for (const t of tiers) {
    // Snow rests on the bough tips (not the two outermost ones, where it would hang in mid-air).
    t.snow = t.tips
      .slice(1, -1)
      .filter(() => random() > 0.4)
      .map((p) => ({ x: p.x + (random() - 0.5) * 3, y: p.y - 6 - random() * 2, rx: 6 + random() * 4.5, ry: 2.6 + random() * 1.4 }));
  }
  const garlands = TIERS.slice(1).map((tier) => garland(tier, random));

  return (
    <>
      <defs>
        <radialGradient id="tree-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#ffd98a" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="tree-green" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#3ea36a" />
          <stop offset="55%" stopColor="#1f7347" />
          <stop offset="100%" stopColor="#0d4229" />
        </linearGradient>
        {/* Darker towards the edges, so the tree looks round rather than flat. */}
        <linearGradient id="tree-round" gradientUnits="userSpaceOnUse" x1="55" x2="745" y1="0" y2="0">
          <stop offset="0%" stopColor="#031a10" stopOpacity="0.55" />
          <stop offset="38%" stopColor="#031a10" stopOpacity="0" />
          <stop offset="62%" stopColor="#031a10" stopOpacity="0.05" />
          <stop offset="100%" stopColor="#031a10" stopOpacity="0.65" />
        </linearGradient>
        <linearGradient id="tree-trunk" x1="0" x2="1">
          <stop offset="0%" stopColor="#3b2413" />
          <stop offset="45%" stopColor="#7a4e2a" />
          <stop offset="100%" stopColor="#2e1b0e" />
        </linearGradient>
        <radialGradient id="tree-ground" cx="50%" cy="20%" r="80%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#cfe0f5" />
          <stop offset="100%" stopColor="#8fa9cc" />
        </radialGradient>
        <radialGradient id="star-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff6cf" stopOpacity="0.95" />
          <stop offset="35%" stopColor="#ffd866" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#ffd866" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="light-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff1c0" stopOpacity="0.75" />
          <stop offset="100%" stopColor="#fff1c0" stopOpacity="0" />
        </radialGradient>
        <filter id="tree-soft" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="7" />
        </filter>
        {tiers.map((t, i) => (
          <clipPath key={i} id={`tier-clip-${i}`}>
            <path d={t.d} />
          </clipPath>
        ))}
      </defs>

      <ellipse cx={CENTER} cy="520" rx="400" ry="500" fill="url(#tree-halo)" />

      {/* The snowy ground and the trunk */}
      <ellipse cx={CENTER} cy="948" rx="372" ry="46" fill="url(#tree-ground)" />
      <ellipse cx={CENTER} cy="930" rx="250" ry="20" fill="#16283f" opacity="0.35" filter="url(#tree-soft)" />
      <rect x={CENTER - 30} y="846" width="60" height="92" rx="6" fill="url(#tree-trunk)" />

      {/* The boughs, bottom tier first so the upper ones overlap the lower ones */}
      {tiers
        .map((t, i) => (
          <g key={i}>
            <path d={t.d} fill="url(#tree-green)" />
            <g clipPath={`url(#tier-clip-${i})`} strokeLinecap="round">
              {t.needles.map((n, k) => (
                <line
                  key={k}
                  x1={n.x1}
                  y1={n.y1}
                  x2={n.x2}
                  y2={n.y2}
                  stroke={n.light ? "#7fd4a0" : "#062a19"}
                  strokeOpacity={n.light ? 0.38 : 0.5}
                  strokeWidth={n.width}
                />
              ))}
              {/* The shadow the tier above casts on this one */}
              {i > 0 && (
                <path d={tiers[i - 1]!.d} transform="translate(0 20)" fill="#021008" opacity="0.5" filter="url(#tree-soft)" />
              )}
            </g>
            <path d={t.d} fill="url(#tree-round)" />
            {t.snow.map((s, k) => (
              <ellipse key={k} cx={s.x} cy={s.y} rx={s.rx} ry={s.ry} fill="#f4f9ff" opacity="0.9" />
            ))}
          </g>
        ))
        .reverse()}

      {/* Strings of lights */}
      {garlands.map((g, i) => (
        <g key={i}>
          <path d={g.d} fill="none" stroke="#0a2a1a" strokeOpacity="0.55" strokeWidth="1.6" />
          {g.lights.map((l, k) => (
            <g key={k} className="tree-light" style={{ animationDelay: `${l.delay}s`, animationDuration: `${l.duration}s` }}>
              <circle cx={l.x} cy={l.y} r="11" fill="url(#light-halo)" />
              <circle cx={l.x} cy={l.y} r="3.1" fill={l.color} />
            </g>
          ))}
        </g>
      ))}

      {/* Gifts under the tree */}
      {GIFTS.map((g) => (
        <g key={g.x}>
          <rect x={g.x} y={g.y} width={g.w} height={g.h} rx="4" fill={g.box} />
          <rect x={g.x} y={g.y} width={g.w} height={g.h} rx="4" fill="#000" opacity="0.14" clipPath="inset(0 0 0 62%)" />
          <rect x={g.x - 3} y={g.y - 4} width={g.w + 6} height="13" rx="3" fill={g.box} />
          <rect x={g.x - 3} y={g.y + 7} width={g.w + 6} height="3" fill="#000" opacity="0.18" />
          <rect x={g.x + g.w / 2 - 5} y={g.y - 4} width="10" height={g.h + 4} fill={g.ribbon} />
          <path
            d={`M ${g.x + g.w / 2} ${g.y - 4} c -16 -20 -30 -6 -12 0 z M ${g.x + g.w / 2} ${g.y - 4} c 16 -20 30 -6 12 0 z`}
            fill={g.ribbon}
          />
        </g>
      ))}

      {/* The star */}
      <circle className="star-halo" cx={STAR.x} cy={STAR.y} r="120" fill="url(#star-halo)" />
      <g className="star-rays" stroke="#fff3c4" strokeLinecap="round">
        {Array.from({ length: 8 }, (_, i) => (
          <line
            key={i}
            x1={STAR.x}
            y1={STAR.y - 52}
            x2={STAR.x}
            y2={STAR.y - (i % 2 === 0 ? 96 : 74)}
            strokeWidth={i % 2 === 0 ? 2.4 : 1.4}
            strokeOpacity={i % 2 === 0 ? 0.7 : 0.45}
            transform={`rotate(${i * 45} ${STAR.x} ${STAR.y})`}
          />
        ))}
      </g>
      {starFacets().map((f) => (
        <polygon key={f.points} points={f.points} fill={f.light ? "#ffe89a" : "#e9a91f"} stroke="#fff6d6" strokeWidth="0.6" />
      ))}
    </>
  );
});

// ---------- The QR code, wrapped as a gift beside the tree ----------

const GIFT = { x: -122, y: 826, size: 132 }; // the box's top-left corner and width (it is square)

const QrGift = memo(function QrGift({ url }: { url: string }) {
  const { x, y, size } = GIFT;
  const middle = x + size / 2;
  const label = size - 24;
  return (
    <g className="qr-gift">
      {/* A drift of snow for it to sit on */}
      <ellipse cx={middle + 36} cy={y + size + 8} rx="140" ry="20" fill="url(#tree-ground)" />
      <ellipse cx={middle} cy={y + size + 2} rx={size * 0.62} ry="8" fill="#16283f" opacity="0.3" />

      {/* The box, its ribbon and its lid */}
      <rect x={x} y={y} width={size} height={size} rx="5" fill="#b3262f" />
      <rect x={x + size * 0.72} y={y} width={size * 0.28} height={size} rx="5" fill="#000" opacity="0.14" />
      <rect x={middle - 9} y={y} width="18" height={size} fill="#f2c14e" />
      <rect x={x - 5} y={y - 20} width={size + 10} height="24" rx="4" fill="#c2303a" />
      <rect x={x - 5} y={y + 1} width={size + 10} height="3" fill="#000" opacity="0.2" />
      <rect x={middle - 9} y={y - 20} width="18" height="24" fill="#f2c14e" />
      <path
        d={`M ${middle} ${y - 20} c -24 -30 -46 -9 -18 0 z M ${middle} ${y - 20} c 24 -30 46 -9 18 0 z`}
        fill="#f2c14e"
        stroke="#c9952f"
        strokeWidth="1"
      />
      <circle cx={middle} cy={y - 20} r="6" fill="#e0ad3a" />

      {/* The code itself, on a plain cream label so phones can read it */}
      <rect x={x + 12} y={y + 14} width={label} height={label} rx="6" fill="#fffaf0" />
      <QRCodeSVG value={url} x={x + 20} y={y + 22} size={label - 16} marginSize={0} fgColor="#0b1d33" bgColor="#fffaf0" />

      {/* The gift tag */}
      <path d={`M ${middle - 4} ${y - 22} q -30 -22 -52 -40`} fill="none" stroke="#e9d28a" strokeWidth="1.4" />
      <g transform={`rotate(-7 ${x - 10} ${y - 78})`}>
        <path
          d={`M ${x - 104} ${y - 104} h 150 l 18 26 l -18 26 h -150 a 6 6 0 0 1 -6 -6 v -40 a 6 6 0 0 1 6 -6 z`}
          fill="#fffaf0"
          stroke="#e0c98a"
          strokeWidth="1.2"
        />
        <circle cx={x + 50} cy={y - 78} r="3.5" fill="#0d2343" />
        <text className="qr-gift-text" x={x - 30} y={y - 83} textAnchor="middle">
          Scan to add
        </text>
        <text className="qr-gift-text" x={x - 30} y={y - 63} textAnchor="middle">
          your ornament
        </text>
      </g>
    </g>
  );
});

// ---------- The ornaments: one per post ----------

const FIRST_Y = 205;
const LAST_Y = 852;
const fraction = (n: number) => n - Math.floor(n);

// The same post always lands in the same spot, and the spots spread out evenly instead of
// clumping: each id steps along by a fixed irrational amount (a "low-discrepancy sequence").
function spot(id: number, size: number) {
  const depth = Math.sqrt(fraction(0.5 + id * 0.7548776662)); // sqrt: more ornaments where the tree is wider
  const side = fraction(0.5 + id * 0.5698402909) * 2 - 1;
  const y = FIRST_Y + depth * (LAST_Y - FIRST_Y);
  return { x: CENTER + side * Math.max(0, halfWidthAt(y) - size - 10), y };
}

type TreeProps = {
  posts: Post[];
  featuredId: number | null;
  /** The address the QR code gift should open. Leave out to draw the tree without it. */
  qrUrl?: string;
};

export function Tree({ posts, featuredId, qrUrl }: TreeProps) {
  const size = posts.length > 120 ? 10 : posts.length > 60 ? 13 : posts.length > 30 ? 16 : 19;
  // Draw the featured ornament last, so its glow sits in front of its neighbours.
  const ordered = [...posts].sort((a, b) => Number(a.id === featuredId) - Number(b.id === featuredId));
  return (
    <svg className="tree" viewBox="0 0 800 1000" role="img" aria-label={`Christmas tree with ${posts.length} ornaments`}>
      <BaubleDefs />
      <Scenery />
      {qrUrl && <QrGift url={qrUrl} />}
      {ordered.map((post) => {
        const { x, y } = spot(post.id, size);
        const featured = post.id === featuredId;
        return (
          <g key={post.id} transform={`translate(${x} ${y})`}>
            <ellipse cx={size * 0.25} cy={size * 0.35} rx={size} ry={size * 0.95} fill="#02140b" opacity="0.4" />
            <g
              className={featured ? "ornament is-featured" : "ornament"}
              style={{ animationDelay: `${-fraction(post.id * 0.37) * 5}s`, animationDuration: `${4 + fraction(post.id * 0.61) * 3}s` }}
            >
              {featured && (
                <>
                  <circle r={size * 1.55} fill="url(#light-halo)" opacity="0.7" />
                  <circle className="ornament-ring" r={size * 1.3} fill="none" stroke="#fff1c0" strokeWidth={size * 0.11} />
                </>
              )}
              <Bauble kind={post.kind} r={size} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
