// The Christmas tree, drawn as an SVG, with one ornament per approved post.

import type { Post } from "../api.ts";
import { KINDS } from "../kinds.ts";

// The drawing is 600 wide and 800 tall. The tree is four stacked triangles ("tiers"),
// each given as: the y of its tip, the y of its base, and half the width of its base.
const CENTER = 300;
const TIERS = [
  { tip: 60, base: 250, half: 95, fill: "#1f7a4d" },
  { tip: 150, base: 400, half: 140, fill: "#1c6f46" },
  { tip: 270, base: 560, half: 190, fill: "#19643f" },
  { tip: 400, base: 710, half: 240, fill: "#165938" },
];
const FIRST_Y = 135;
const LAST_Y = 690;

/** Half the tree's width at height y. */
function halfWidthAt(y: number) {
  return Math.max(
    0,
    ...TIERS.filter((t) => y >= t.tip && y <= t.base).map((t) => ((y - t.tip) / (t.base - t.tip)) * t.half),
  );
}

const fraction = (n: number) => n - Math.floor(n);

// The same post always lands in the same spot, and the spots spread out evenly instead of
// clumping: each id steps along by a fixed irrational amount (a "low-discrepancy sequence").
function spot(id: number, size: number) {
  const depth = Math.sqrt(fraction(0.5 + id * 0.7548776662)); // sqrt: more ornaments where the tree is wider
  const side = fraction(0.5 + id * 0.5698402909) * 2 - 1;
  const y = FIRST_Y + depth * (LAST_Y - FIRST_Y);
  return { x: CENTER + side * Math.max(0, halfWidthAt(y) - size - 6), y };
}

export function Tree({ posts, featuredId }: { posts: Post[]; featuredId: number | null }) {
  const size = posts.length > 80 ? 9 : posts.length > 40 ? 11 : 14;
  return (
    <svg className="tree" viewBox="0 0 600 800" role="img" aria-label={`Christmas tree with ${posts.length} ornaments`}>
      <rect x="270" y="700" width="60" height="70" rx="6" fill="#5b3a21" />
      {TIERS.map((t) => (
        <polygon
          key={t.tip}
          points={`${CENTER},${t.tip} ${CENTER + t.half},${t.base} ${CENTER - t.half},${t.base}`}
          fill={t.fill}
        />
      ))}
      <polygon
        className="star"
        fill="#f6c945"
        points="300,18 311,48 343,48 317,67 327,98 300,79 273,98 283,67 257,48 289,48"
      />
      {posts.map((post) => {
        const { x, y } = spot(post.id, size);
        const featured = post.id === featuredId;
        return (
          <g key={post.id} className={featured ? "ornament is-featured" : "ornament"} transform={`translate(${x} ${y})`}>
            {featured && <circle className="glow" r={size * 2.4} fill={KINDS[post.kind].color} />}
            <rect x={-2.5} y={-size - 5} width={5} height={6} rx={1.5} fill="#d9d2bd" />
            <circle r={featured ? size * 1.35 : size} fill={KINDS[post.kind].color} />
            <circle cx={-size * 0.3} cy={-size * 0.35} r={size * 0.28} fill="#fff" opacity="0.55" />
          </g>
        );
      })}
    </svg>
  );
}
