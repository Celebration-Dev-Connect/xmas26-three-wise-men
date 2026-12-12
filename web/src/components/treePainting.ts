// Paints the fir tree itself: hundreds of drooping boughs, each made of a twig, side twigs and
// thousands of individual needles, with snow lying on top. It is painted once onto a hidden
// canvas (far quicker than SVG for this many strokes) and handed back as a picture for Tree.tsx.

/** The painting is 800 wide and 1000 tall, the same as the SVG it sits in. */
export const CENTER = 400;
export const TREE_TOP = 118;
export const TREE_BASE = 852;
const MAX_HALF_WIDTH = 318;

/** Half the width of the tree's foliage at height y. */
export function halfWidthAt(y: number) {
  if (y < TREE_TOP) return 0;
  const down = Math.min(1, (y - TREE_TOP) / (TREE_BASE - TREE_TOP));
  return 14 + (MAX_HALF_WIDTH - 14) * down ** 0.9;
}

// Always the same "random" numbers, so the tree looks identical every time it is painted.
function randomNumbers(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Point = { x: number; y: number };
type Colour = [number, number, number];

const DARK: Colour = [5, 36, 20];
const MID: Colour = [24, 100, 60];
const LIGHT: Colour = [92, 178, 122];

/** A needle colour for a brightness from 0 (deep shade) to 1 (catching the light). */
function green(brightness: number) {
  const b = Math.max(0, Math.min(1, brightness));
  const [from, to, t] = b < 0.55 ? [DARK, MID, b / 0.55] : [MID, LIGHT, (b - 0.55) / 0.45];
  const mix = (i: number) => Math.round(from[i]! + (to[i]! - from[i]!) * t);
  return `rgb(${mix(0)} ${mix(1)} ${mix(2)})`;
}

const rotate = (v: Point, angle: number): Point => ({
  x: v.x * Math.cos(angle) - v.y * Math.sin(angle),
  y: v.x * Math.sin(angle) + v.y * Math.cos(angle),
});

type Bough = {
  start: Point;
  /** 0 hangs straight down (towards the viewer); positive leans right, negative left. */
  angle: number;
  length: number;
  /** How well lit this bough is, 0 to 1. */
  light: number;
  snowy: boolean;
};

function paintBough(ctx: CanvasRenderingContext2D, random: () => number, bough: Bough) {
  const { start, angle, length, light } = bough;
  const direction = { x: Math.sin(angle), y: Math.cos(angle) };
  // "Up" is the side of the bough that faces the sky.
  const up = angle >= 0 ? { x: Math.cos(angle), y: -Math.sin(angle) } : { x: -Math.cos(angle), y: Math.sin(angle) };
  const upSide = angle >= 0 ? -1 : 1; // which way to turn from the twig to reach the sky side
  const end = { x: start.x + direction.x * length, y: start.y + direction.y * length };
  // Boughs arch out and then droop at the tip.
  const bend = { x: start.x + direction.x * length * 0.5 + up.x * length * 0.17, y: start.y + direction.y * length * 0.5 + up.y * length * 0.17 };
  const at = (t: number): Point => ({
    x: (1 - t) ** 2 * start.x + 2 * (1 - t) * t * bend.x + t * t * end.x,
    y: (1 - t) ** 2 * start.y + 2 * (1 - t) * t * bend.y + t * t * end.y,
  });
  const heading = (t: number): Point => {
    const x = 2 * (1 - t) * (bend.x - start.x) + 2 * t * (end.x - bend.x);
    const y = 2 * (1 - t) * (bend.y - start.y) + 2 * t * (end.y - bend.y);
    const size = Math.hypot(x, y) || 1;
    return { x: x / size, y: y / size };
  };

  // The shadow this bough casts on whatever is below it.
  const middle = at(0.55);
  ctx.save();
  ctx.translate(middle.x, middle.y + length * 0.16);
  ctx.rotate(Math.atan2(direction.y, direction.x));
  ctx.scale(1, 0.5);
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, length * 0.62);
  shade.addColorStop(0, "rgb(1 12 6 / 0.5)");
  shade.addColorStop(1, "rgb(1 12 6 / 0)");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, length * 0.62, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  /** Needles along one twig, from `from` towards `towards`, getting shorter to the tip. */
  const needles = (from: Point, towards: Point, twigLength: number, longest: number, tipLight: number) => {
    ctx.strokeStyle = "rgb(58 44 24 / 0.7)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(from.x + towards.x * twigLength, from.y + towards.y * twigLength);
    ctx.stroke();
    for (let d = 1.5; d <= twigLength; d += 2.9) {
      const t = d / twigLength;
      const p = { x: from.x + towards.x * d, y: from.y + towards.y * d };
      for (const side of [-1, 1]) {
        const spread = (1.05 - 0.55 * t) * (0.82 + random() * 0.36);
        const needle = rotate(towards, side * spread);
        const size = longest * (1 - 0.55 * t) * (0.75 + random() * 0.5);
        const skyward = side === upSide ? 0.13 : -0.12;
        ctx.strokeStyle = green(light * (0.62 + 0.5 * t * tipLight) + skyward + (random() - 0.5) * 0.16);
        ctx.lineWidth = 0.9 + random() * 0.7;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x + needle.x * size, p.y + needle.y * size);
        ctx.stroke();
      }
    }
  };

  // Side twigs first, then the main twig over the top of them.
  for (const t of [0.16, 0.32, 0.48, 0.64, 0.8]) {
    for (const side of [-1, 1]) {
      const twig = rotate(heading(t), side * (0.75 + random() * 0.25));
      needles(at(t), twig, length * 0.4 * (1 - t * 0.55) * (0.8 + random() * 0.4), 10, 1);
    }
  }
  const steps = Math.max(6, Math.round(length / 7));
  for (let i = 0; i < steps; i++) {
    const t = i / steps;
    needles(at(t), heading(t + 0.5 / steps), length / steps + 0.5, 14 * (1 - 0.5 * t), 0.4 + t);
  }

  // Snow lying along the sky side of the bough.
  // (Only on boughs that reach sideways: snow slides off the ones hanging straight down.)
  if (bough.snowy && Math.abs(angle) > 0.55) {
    for (let t = 0.2 + random() * 0.15; t < 0.8; t += 0.05 + random() * 0.04) {
      const p = at(t);
      const along = heading(t);
      const lift = 2.5 + random() * 2.5;
      const size = (10 - 5 * t) * (0.7 + random() * 0.5) * Math.min(1, length / 80);
      for (const [dy, colour] of [
        [1.8, "rgb(140 172 214 / 0.75)"],
        [0, "rgb(246 250 255 / 0.96)"],
      ] as const) {
        ctx.fillStyle = colour;
        ctx.beginPath();
        ctx.ellipse(p.x + up.x * lift, p.y + up.y * lift + dy, size, size * 0.42, Math.atan2(along.y, along.x), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

/** The trunk: tapering upwards, flaring into roots at the ground, with ridged bark. */
function paintTrunk(ctx: CanvasRenderingContext2D, random: () => number) {
  const top = 800;
  const ground = 944;
  // Half the trunk's width at height y: slim under the boughs, spreading out at the roots.
  const half = (y: number) => 17 + 7 * ((y - top) / (ground - top)) + 22 * Math.max(0, (y - (ground - 26)) / 26) ** 2;

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(CENTER - half(top), top);
  for (let y = top; y <= ground; y += 4) ctx.lineTo(CENTER - half(y), y);
  for (let y = ground; y >= top; y -= 4) ctx.lineTo(CENTER + half(y), y);
  ctx.closePath();
  ctx.clip();

  // Round it: dark at both edges, lit a little left of centre.
  const round = ctx.createLinearGradient(CENTER - 44, 0, CENTER + 44, 0);
  round.addColorStop(0, "#1c1009");
  round.addColorStop(0.25, "#4a301c");
  round.addColorStop(0.42, "#7b5636");
  round.addColorStop(0.7, "#4a2f1b");
  round.addColorStop(1, "#150b06");
  ctx.fillStyle = round;
  ctx.fillRect(CENTER - 60, top, 120, ground - top);

  // Bark: wandering ridges, dark furrows beside lighter edges, and a few cracks across.
  for (let i = 0; i < 46; i++) {
    let x = CENTER - 42 + random() * 84;
    let y = top + random() * 60;
    const dark = random() > 0.42;
    ctx.strokeStyle = dark ? `rgb(18 9 4 / ${0.35 + random() * 0.35})` : `rgb(170 128 88 / ${0.18 + random() * 0.22})`;
    ctx.lineWidth = dark ? 1.2 + random() * 1.8 : 0.8 + random();
    ctx.beginPath();
    ctx.moveTo(x, y);
    const length = 30 + random() * 90;
    for (let d = 0; d < length; d += 7) {
      x += (random() - 0.5) * 3.4 + ((x - CENTER) / 44) * 0.5 * Math.max(0, (y - (ground - 40)) / 40); // ridges fan out into the roots
      y += 7;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.strokeStyle = "rgb(14 7 3 / 0.5)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 12; i++) {
    const x = CENTER - 30 + random() * 60;
    const y = top + 50 + random() * 85;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 5, y + (random() - 0.5) * 4, x + 8 + random() * 8, y + (random() - 0.5) * 3);
    ctx.stroke();
  }
  // A knot where a branch once was.
  ctx.fillStyle = "rgb(16 8 4 / 0.75)";
  ctx.beginPath();
  ctx.ellipse(CENTER + 7, ground - 62, 5, 7.5, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgb(150 110 74 / 0.5)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.ellipse(CENTER + 7, ground - 62, 8, 11, 0.2, 0, Math.PI * 2);
  ctx.stroke();

  // The boughs above keep the top of the trunk in shadow.
  const shadow = ctx.createLinearGradient(0, top, 0, top + 95);
  shadow.addColorStop(0, "rgb(2 8 4 / 0.9)");
  shadow.addColorStop(1, "rgb(2 8 4 / 0)");
  ctx.fillStyle = shadow;
  ctx.fillRect(CENTER - 60, top, 120, 95);
  ctx.restore();

  // Snow drifted against the foot of the trunk.
  for (const [dx, width, lift] of [
    [-30, 26, 0],
    [24, 30, 2],
    [-4, 22, 5],
  ] as const) {
    ctx.fillStyle = "rgb(176 200 232 / 0.9)";
    ctx.beginPath();
    ctx.ellipse(CENTER + dx, ground + 2 - lift, width, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgb(247 251 255 / 0.97)";
    ctx.beginPath();
    ctx.ellipse(CENTER + dx, ground - 1 - lift, width, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Paints the tree and returns it as a picture address (a data URL) for an <image>. */
export function paintTree(sharpness = 2): string {
  const canvas = document.createElement("canvas");
  canvas.width = 800 * sharpness;
  canvas.height = 1000 * sharpness;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";
  ctx.scale(sharpness, sharpness);
  ctx.lineCap = "round";
  const random = randomNumbers(2026);

  paintTrunk(ctx, random);

  // The dark heart of the tree, seen between the boughs.
  ctx.fillStyle = "#041a0d";
  ctx.beginPath();
  ctx.moveTo(CENTER, TREE_TOP);
  const heartBase = TREE_BASE - 50;
  for (let y = TREE_TOP; y <= heartBase; y += 10) ctx.lineTo(CENTER + halfWidthAt(y) * 0.5, y);
  ctx.quadraticCurveTo(CENTER, heartBase + 40, CENTER - halfWidthAt(heartBase) * 0.5, heartBase);
  for (let y = heartBase; y >= TREE_TOP; y -= 10) ctx.lineTo(CENTER - halfWidthAt(y) * 0.5, y);
  ctx.fill();

  // Rows of boughs. They get longer and further apart towards the bottom, like a real fir.
  const rows: number[] = [];
  for (let y = TREE_TOP + 22, i = 0; y <= TREE_BASE - 34; i++) {
    rows.push(y);
    y += 21 + i * 1.15;
  }
  // Bottom row first, so each row's tips hang over the row below it.
  for (const y of [...rows].reverse()) {
    const down = (y - TREE_TOP) / (TREE_BASE - TREE_TOP);
    const width = halfWidthAt(y);
    const count = Math.max(3, Math.round(width / 13));
    const boughs: Array<Bough & { across: number }> = [];
    for (let j = 0; j < count; j++) {
      // Evenly spaced round each row, so the tree is full and balanced on both sides.
      const across = -1 + (2 * (j + 0.5)) / count + (random() - 0.5) * (0.35 / count);
      boughs.push({
        across,
        start: { x: CENTER + across * width * 0.62, y: y + (random() - 0.5) * 6 },
        // Side boughs reach out almost level; the ones facing us hang down.
        angle: across * 1.32 + (random() - 0.5) * 0.1,
        length: (62 + random() * 18) * (0.5 + 0.72 * down) * (1 + 0.45 * Math.abs(across)),
        // Brighter in the middle (facing us) and darker round the sides, so the tree looks round.
        light: 0.5 + 0.38 * (1 - Math.abs(across) ** 1.5) + (random() - 0.5) * 0.14,
        snowy: random() < 0.5,
      });
    }
    // Side boughs first; the ones reaching towards the viewer go on top.
    boughs.sort((a, b) => Math.abs(b.across) - Math.abs(a.across));
    for (const bough of boughs) paintBough(ctx, random, bough);
  }

  // The tip of the tree, reaching up to the star.
  for (const angle of [Math.PI - 0.5, Math.PI + 0.5, Math.PI]) {
    paintBough(ctx, random, { start: { x: CENTER, y: TREE_TOP + 34 }, angle, length: 46, light: 0.8, snowy: false });
  }

  return canvas.toDataURL("image/png");
}
