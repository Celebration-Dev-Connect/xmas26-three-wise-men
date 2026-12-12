// The Christmas tree: a painted fir with strings of lights, a star, gifts underneath, and one
// glass ornament per approved post.

import { QRCodeSVG } from "qrcode.react";
import { memo } from "react";
import type { Post } from "../api.ts";
import { Bauble, BaubleDefs } from "./Bauble.tsx";
import { CENTER, halfWidthAt, paintTree } from "./treePainting.ts";

// The drawing is 800 wide and 1000 tall. The fir itself is a painting (see treePainting.ts);
// everything else here is drawn on top of it.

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

// ---------- The scenery: drawn once, never changes ----------

/** A string of lights draped across the tree, sagging between its two ends. */
function garland(leftY: number, random: () => number) {
  const rightY = leftY + 58;
  const left = { x: CENTER - halfWidthAt(leftY) * 0.86, y: leftY };
  const right = { x: CENTER + halfWidthAt(rightY) * 0.86, y: rightY };
  const sag = { x: CENTER + 12, y: (leftY + rightY) / 2 + 52 };
  const count = Math.round((right.x - left.x) / 25);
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

// The star is a tree-topper: it sits on a gold holder pushed over the very tip of the tree.
const STAR = { x: CENTER, y: 92, outer: 37, inner: 15 };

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
  const garlands = [205, 300, 395, 490, 585, 680].map((y) => garland(y, random));
  const painting = paintTree();
  const firstLeft = { x: CENTER - halfWidthAt(205) * 0.86, y: 205 };
  const topRun = {
    d: `M ${CENTER + 6} ${STAR.y + 44} Q ${CENTER + 34} ${STAR.y + 96} ${firstLeft.x} ${firstLeft.y}`,
    lights: [0.3, 0.62, 0.9].map((t) => ({
      x: (1 - t) ** 2 * (CENTER + 6) + 2 * (1 - t) * t * (CENTER + 34) + t * t * firstLeft.x,
      y: (1 - t) ** 2 * (STAR.y + 44) + 2 * (1 - t) * t * (STAR.y + 96) + t * t * firstLeft.y,
      delay: -random() * 4,
      duration: 2.2 + random() * 2.6,
    })),
  };
  const tipNeedles = Array.from({ length: 46 }, () => {
    const x = CENTER + (random() - 0.5) * 30;
    const y = STAR.y + 40 + random() * 16;
    const lean = (x - CENTER) / 15 + (random() - 0.5) * 0.8;
    const length = 9 + random() * 9;
    return {
      x1: x,
      y1: y,
      x2: x + Math.sin(lean) * length,
      y2: y - Math.cos(lean) * length * 0.9,
      color: ["#0f4a2c", "#1c6a41", "#2f8a57", "#55ad78"][Math.floor(random() * 4)]!,
      width: 1 + random() * 0.7,
    };
  });

  return (
    <>
      <defs>
        <radialGradient id="tree-halo" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.28" />
          <stop offset="55%" stopColor="#ffd98a" stopOpacity="0.07" />
          <stop offset="100%" stopColor="#ffd98a" stopOpacity="0" />
        </radialGradient>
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
      </defs>

      <ellipse cx={CENTER} cy="520" rx="400" ry="500" fill="url(#tree-halo)" />

      {/* The snowy ground, then the painted fir standing on it */}
      <ellipse cx={CENTER} cy="948" rx="372" ry="46" fill="url(#tree-ground)" />
      <ellipse cx={CENTER} cy="930" rx="250" ry="20" fill="#16283f" opacity="0.35" filter="url(#tree-soft)" />
      <image href={painting} x="0" y="0" width="800" height="1000" />

      {/* Strings of lights */}
      {garlands.map((g, i) => (
        <g key={i}>
          <path d={g.d} fill="none" stroke="#03140b" strokeOpacity="0.5" strokeWidth="1.4" />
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

      {/* A short run of lights from the topper down to the first string */}
      <path d={topRun.d} fill="none" stroke="#03140b" strokeOpacity="0.5" strokeWidth="1.4" />
      {topRun.lights.map((l, k) => (
        <g key={k} className="tree-light" style={{ animationDelay: `${l.delay}s`, animationDuration: `${l.duration}s` }}>
          <circle cx={l.x} cy={l.y} r="11" fill="url(#light-halo)" />
          <circle cx={l.x} cy={l.y} r="3.1" fill="#fff4cf" />
        </g>
      ))}

      {/* The star topper: a soft glow, the gold holder over the tip, then the star itself */}
      <circle className="star-halo" cx={STAR.x} cy={STAR.y} r="74" fill="url(#star-halo)" opacity="0.8" />
      <path d={`M ${STAR.x - 7} ${STAR.y + 8} L ${STAR.x + 7} ${STAR.y + 8} L ${STAR.x + 12} ${STAR.y + 50} L ${STAR.x - 12} ${STAR.y + 50} Z`} fill="url(#bauble-cap)" />
      {[18, 28, 38, 48].map((dy) => (
        <path
          key={dy}
          d={`M ${STAR.x - 7 - dy * 0.11} ${STAR.y + dy} q ${7 + dy * 0.11} 5 ${14 + dy * 0.22} 0`}
          fill="none"
          stroke="#8a6a1c"
          strokeWidth="1.3"
          opacity="0.8"
        />
      ))}
      {starFacets().map((f) => (
        <polygon key={f.points} points={f.points} fill={f.light ? "#ffe89a" : "#e9a91f"} stroke="#fff6d6" strokeWidth="0.6" />
      ))}
      <circle cx={STAR.x} cy={STAR.y} r="3.5" fill="#fffbe6" />
      {/* Needles of the topmost twigs, in front of the holder, so the topper sits in the tree */}
      <g strokeLinecap="round">
        {tipNeedles.map((n, k) => (
          <line key={k} x1={n.x1} y1={n.y1} x2={n.x2} y2={n.y2} stroke={n.color} strokeWidth={n.width} />
        ))}
      </g>
    </>
  );
});

// ---------- The QR code, wrapped as a gift beside the tree ----------

// The gift is drawn at this size, then shrunk by `scale` towards its bottom-right corner, which
// stays put beside the tree's snow. Make `scale` bigger if phones struggle to read the code.
const GIFT = { x: -122, y: 826, size: 132, scale: 0.64 };

const QrGift = memo(function QrGift({ url }: { url: string }) {
  const { x, y, size, scale } = GIFT;
  const middle = x + size / 2;
  const label = size - 14;
  const corner = `${x + size} ${y + size}`;
  return (
    <g className="qr-gift" transform={`translate(${corner}) scale(${scale}) translate(${-(x + size)} ${-(y + size)})`}>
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
      <rect x={x + 7} y={y + 8} width={label} height={label} rx="6" fill="#fffaf0" />
      <QRCodeSVG value={url} x={x + 13} y={y + 14} size={label - 12} marginSize={0} fgColor="#0b1d33" bgColor="#fffaf0" />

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

const FIRST_Y = 218;
const LAST_Y = 836;
const SIZES = [19, 16, 13.5, 11.5, 9.5, 8, 6.5, 5.5];
const fraction = (n: number) => n - Math.floor(n);

/**
 * The hooks ornaments can hang from, for ornaments of one size: neat rows down the tree, evenly
 * spaced, each row offset from the one above like bricks.
 */
function hooks(size: number) {
  const list: Array<{ x: number; y: number }> = [];
  let row = 0;
  for (let y = FIRST_Y; y <= LAST_Y; y += size * 3.3, row++) {
    const reach = halfWidthAt(y) * 0.84 - size;
    if (reach <= 0) continue;
    const count = Math.max(1, Math.floor((2 * reach) / (size * 3.4)) + (row % 2));
    for (let k = 0; k < count; k++) {
      list.push({ x: count === 1 ? CENTER : CENTER - reach + (2 * reach * k) / (count - 1), y });
    }
  }
  // Fill the hooks in a fixed order that keeps a half-full tree balanced: spread from top to
  // bottom, and taking turns between the left and right sides.
  const spread = (side: typeof list) =>
    side
      .map((hook, i) => ({ hook, order: fraction(0.5 + i * 0.6180339887) }))
      .sort((a, b) => a.order - b.order)
      .map((entry) => entry.hook);
  const left = spread(list.filter((hook) => hook.x < CENTER - 1));
  const right = spread(list.filter((hook) => hook.x >= CENTER - 1));
  const turns: typeof list = [];
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    if (right[i]) turns.push(right[i]!);
    if (left[i]) turns.push(left[i]!);
  }
  return turns;
}

type TreeProps = {
  posts: Post[];
  featuredId: number | null;
  /** The address the QR code gift should open. Leave out to draw the tree without it. */
  qrUrl?: string;
};

export function Tree({ posts, featuredId, qrUrl }: TreeProps) {
  // Use the biggest ornaments that still leave a hook for every post.
  const size = SIZES.find((candidate) => hooks(candidate).length >= posts.length) ?? SIZES[SIZES.length - 1]!;
  const places = hooks(size);
  const placed = [...posts]
    .sort((a, b) => a.id - b.id)
    .map((post, i) => ({ post, ...places[i % places.length]! }))
    // Draw the featured ornament last, so its ring sits in front of its neighbours.
    .sort((a, b) => Number(a.post.id === featuredId) - Number(b.post.id === featuredId));
  return (
    <svg className="tree" viewBox="0 0 800 1000" role="img" aria-label={`A snowy Christmas tree with a gold star on top, strings of lights and ${posts.length} glass ornaments: red for thanks, gold for praise, blue for prayer.${qrUrl ? " A gift at its base carries a QR code that opens the page for adding an ornament." : ""}`}>
      <BaubleDefs />
      <Scenery />
      {qrUrl && <QrGift url={qrUrl} />}
      {placed.map(({ post, x, y }) => {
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
              <Bauble kind={post.kind} r={size} variant={post.id} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
