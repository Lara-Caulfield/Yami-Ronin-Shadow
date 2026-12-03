import { STAGE_W, STAGE_H } from "../../engine/stage";
import { seeded } from "../../engine/random";

/**
 * Edo-period night landscape, painted procedurally in ink-wash layers:
 * blood moon, mountain ranges, a pagoda on the hill, a burning village,
 * rice paddies reflecting the moon, and wind-blown grass in front.
 */

export const MOON = { x: 1330, y: 330, r: 205 };
export const HORIZON = 690;
export const PADDY_TOP = 770;
export const GROUND_TOP = 930;

export interface House { x: number; w: number; h: number; burning: boolean; phase: number }

function offscreen(w = STAGE_W, h = STAGE_H): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D is not available.");
  return [c, ctx];
}

/** Midpoint-displacement ridge line. */
function ridge(rand: () => number, left: number, right: number, base: number, rough: number, levels = 8): number[] {
  const n = (1 << levels) + 1;
  const ys = new Array<number>(n).fill(base);
  ys[0] = base + (rand() - 0.5) * rough;
  ys[n - 1] = base + (rand() - 0.5) * rough;
  let step = n - 1;
  let amp = rough;
  while (step > 1) {
    const half = step / 2;
    for (let i = half; i < n - 1; i += step) {
      ys[i] = ((ys[i - half] ?? base) + (ys[i + half] ?? base)) / 2 + (rand() - 0.5) * amp;
    }
    step = half;
    amp *= 0.55;
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) out.push(left + ((right - left) * i) / (n - 1), ys[i] ?? base);
  return out;
}

function fillRidge(ctx: CanvasRenderingContext2D, pts: number[], bottom: number, fill: string | CanvasGradient): void {
  ctx.beginPath();
  ctx.moveTo(pts[0] ?? 0, bottom);
  for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i] ?? 0, pts[i + 1] ?? 0);
  ctx.lineTo(pts[pts.length - 2] ?? STAGE_W, bottom);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
}

function paintSky(ctx: CanvasRenderingContext2D): void {
  const g = ctx.createLinearGradient(0, 0, 0, HORIZON);
  g.addColorStop(0, "#050407");
  g.addColorStop(0.45, "#12070b");
  g.addColorStop(0.8, "#3a0b0e");
  g.addColorStop(1, "#5c1410");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, STAGE_W, HORIZON + 40);
  // moon halo
  const halo = ctx.createRadialGradient(MOON.x, MOON.y, MOON.r * 0.6, MOON.x, MOON.y, MOON.r * 3.2);
  halo.addColorStop(0, "rgba(220,60,40,0.45)");
  halo.addColorStop(0.35, "rgba(150,25,20,0.18)");
  halo.addColorStop(1, "rgba(80,10,10,0)");
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, STAGE_W, HORIZON + 40);
}

function paintMoon(ctx: CanvasRenderingContext2D, rand: () => number): void {
  const { x, y, r } = MOON;
  const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
  g.addColorStop(0, "#f07a52");
  g.addColorStop(0.55, "#c9342a");
  g.addColorStop(1, "#7d1412");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // maria: soft darker blotches clipped to the disc
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.clip();
  for (let i = 0; i < 14; i++) {
    const bx = x + (rand() - 0.5) * r * 1.5;
    const by = y + (rand() - 0.5) * r * 1.5;
    const br = r * (0.08 + rand() * 0.25);
    const bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    bg.addColorStop(0, "rgba(90,10,12,0.35)");
    bg.addColorStop(1, "rgba(90,10,12,0)");
    ctx.fillStyle = bg;
    ctx.fillRect(bx - br, by - br, br * 2, br * 2);
  }
  ctx.restore();
}

function paintMountains(ctx: CanvasRenderingContext2D, rand: () => number): void {
  const far = ridge(rand, -40, STAGE_W + 40, 470, 260);
  fillRidge(ctx, far, HORIZON + 40, "rgba(48,16,22,0.9)");
  mist(ctx, 520, 160, "rgba(120,30,30,0.18)");
  const mid = ridge(rand, -40, STAGE_W + 40, 560, 200);
  fillRidge(ctx, mid, HORIZON + 40, "#1d0a0f");
  mist(ctx, 610, 110, "rgba(140,40,35,0.16)");
  const near = ridge(rand, -40, STAGE_W + 40, 640, 90);
  fillRidge(ctx, near, HORIZON + 40, "#0e0508");
}

function mist(ctx: CanvasRenderingContext2D, y: number, h: number, color: string): void {
  const g = ctx.createLinearGradient(0, y - h / 2, 0, y + h / 2);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(0.5, color);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, y - h / 2, STAGE_W, h);
}

/** Five-storey pagoda silhouette on the left hill. */
function paintPagoda(ctx: CanvasRenderingContext2D, cx: number, baseY: number, scale: number): void {
  ctx.fillStyle = "#070305";
  // hill
  ctx.beginPath();
  ctx.moveTo(cx - 420 * scale, HORIZON + 30);
  ctx.quadraticCurveTo(cx - 120 * scale, baseY - 40 * scale, cx, baseY);
  ctx.quadraticCurveTo(cx + 160 * scale, baseY - 30 * scale, cx + 460 * scale, HORIZON + 30);
  ctx.fill();
  let y = baseY;
  for (let tier = 0; tier < 5; tier++) {
    const bodyW = (70 - tier * 9) * scale;
    const bodyH = 34 * scale;
    const roofW = bodyW * 1.9;
    ctx.fillRect(cx - bodyW / 2, y - bodyH, bodyW, bodyH);
    y -= bodyH;
    // upturned roof
    ctx.beginPath();
    ctx.moveTo(cx - roofW / 2 - 10 * scale, y - 6 * scale);
    ctx.quadraticCurveTo(cx - roofW / 4, y + 4 * scale, cx - bodyW / 2, y + 2 * scale);
    ctx.lineTo(cx + bodyW / 2, y + 2 * scale);
    ctx.quadraticCurveTo(cx + roofW / 4, y + 4 * scale, cx + roofW / 2 + 10 * scale, y - 6 * scale);
    ctx.lineTo(cx + bodyW * 0.35, y - 16 * scale);
    ctx.lineTo(cx - bodyW * 0.35, y - 16 * scale);
    ctx.closePath();
    ctx.fill();
    y -= 16 * scale;
  }
  // sorin spire
  ctx.fillRect(cx - 3 * scale, y - 70 * scale, 6 * scale, 70 * scale);
  for (let i = 0; i < 5; i++) ctx.fillRect(cx - 9 * scale, y - 12 * scale - i * 11 * scale, 18 * scale, 3 * scale);
}

/** Village minka (gabled, thatched) along the horizon. */
export function makeVillage(rand: () => number): House[] {
  const houses: House[] = [];
  let x = 560;
  while (x < 1900) {
    const w = 70 + rand() * 90;
    houses.push({ x, w, h: 40 + rand() * 40, burning: rand() < 0.45, phase: rand() * 10 });
    x += w + 10 + rand() * 60;
  }
  return houses;
}

function paintVillage(ctx: CanvasRenderingContext2D, houses: House[], rand: () => number): void {
  const base = HORIZON + 34;
  for (const h of houses) {
    ctx.fillStyle = "#040203";
    ctx.fillRect(h.x, base - h.h * 0.55, h.w, h.h * 0.55);
    ctx.beginPath(); // thatched roof, steep, overhanging
    ctx.moveTo(h.x - 12, base - h.h * 0.5);
    ctx.lineTo(h.x + h.w * 0.5, base - h.h - 18);
    ctx.lineTo(h.x + h.w + 12, base - h.h * 0.5);
    ctx.closePath();
    ctx.fill();
    // a lit paper window or two
    if (!h.burning && rand() < 0.7) {
      ctx.fillStyle = "rgba(255,170,90,0.55)";
      ctx.fillRect(h.x + h.w * (0.2 + rand() * 0.4), base - h.h * 0.4, 9, 7);
    }
  }
}

function paintPaddies(ctx: CanvasRenderingContext2D, rand: () => number): void {
  ctx.fillStyle = "#070305";
  ctx.fillRect(0, HORIZON + 30, STAGE_W, GROUND_TOP - HORIZON);
  // flooded terraces: thin bright water lines between dark dikes
  for (let y = HORIZON + 46; y < GROUND_TOP; y += 16 + (y - HORIZON) * 0.12) {
    const depth = (y - HORIZON) / (GROUND_TOP - HORIZON);
    ctx.fillStyle = `rgba(110,24,22,${0.22 + depth * 0.1})`;
    ctx.fillRect(0, y, STAGE_W, 3 + depth * 5);
    // rice stalk rows
    ctx.strokeStyle = "rgba(0,0,0,0.75)";
    ctx.lineWidth = 1 + depth;
    const gap = 9 + depth * 16;
    ctx.beginPath();
    for (let x = rand() * gap; x < STAGE_W; x += gap) {
      const hgt = 5 + depth * 16 + rand() * 4;
      ctx.moveTo(x, y + 2);
      ctx.lineTo(x + (rand() - 0.5) * 3, y + 2 - hgt);
    }
    ctx.stroke();
  }
}

/**
 * Static backdrop, painted once in two sheets so clouds can drift
 * between the sky and the mountains.
 */
export function paintBackdrop(houses: House[]): { sky: HTMLCanvasElement; land: HTMLCanvasElement } {
  const rand = seeded(1863);
  const [sky, s] = offscreen();
  paintSky(s);
  paintMoon(s, rand);
  const [land, l] = offscreen();
  paintMountains(l, rand);
  paintPagoda(l, 300, HORIZON - 40, 1.25);
  paintVillage(l, houses, rand);
  paintPaddies(l, rand);
  return { sky, land };
}

/** One long horizontal ink cloud, painted once and scrolled. */
export function paintCloud(seed: number, w: number, h: number): HTMLCanvasElement {
  const [c, ctx] = offscreen(w, h);
  const rand = seeded(seed);
  for (let i = 0; i < 60; i++) {
    const x = w * 0.1 + rand() * w * 0.8;
    const y = h * 0.5 + (rand() - 0.5) * h * 0.4;
    const rx = 40 + rand() * w * 0.18;
    const ry = 6 + rand() * h * 0.18;
    ctx.fillStyle = `rgba(10,5,8,${0.25 + rand() * 0.35})`;
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  // lit underside where the moon catches it
  ctx.globalCompositeOperation = "source-atop";
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(120,30,25,0.35)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  return c;
}

/** Moon reflection broken by ripples on the paddy water. */
export function drawReflection(ctx: CanvasRenderingContext2D, t: number): void {
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 26; i++) {
    const y = HORIZON + 50 + i * 8;
    const spread = MOON.r * (0.5 + i * 0.03);
    const wob = Math.sin(t * 1.6 + i * 1.3) * 18;
    const len = spread * (0.4 + 0.6 * Math.abs(Math.sin(t * 0.9 + i * 2.1)));
    ctx.fillStyle = `rgba(230,70,45,${0.16 - i * 0.004})`;
    ctx.fillRect(MOON.x - len / 2 + wob, y, len, 2.5);
  }
  ctx.restore();
}

/** Flames on burning roofs plus the glow they throw on the sky. */
export function drawFires(ctx: CanvasRenderingContext2D, houses: House[], t: number): void {
  const base = HORIZON + 34;
  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  for (const h of houses) {
    if (!h.burning) continue;
    const cx = h.x + h.w / 2;
    const top = base - h.h - 18;
    const flicker = 0.8 + 0.2 * Math.sin(t * 13 + h.phase) + 0.1 * Math.sin(t * 29 + h.phase * 2);
    const glow = ctx.createRadialGradient(cx, top + 10, 0, cx, top + 10, 190 * flicker);
    glow.addColorStop(0, "rgba(255,120,40,0.32)");
    glow.addColorStop(1, "rgba(255,60,20,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 200, top - 190, 400, 380);
    // licking tongues of fire along the roof ridge, leaning with the wind
    const tongues = Math.max(4, Math.round(h.w / 14));
    for (let i = 0; i < tongues; i++) {
      const k = (i + 0.5) / tongues;
      const roofY = top + 18 + Math.abs(k - 0.5) * 2 * (h.h * 0.5);
      const fx = h.x + h.w * k;
      const n = Math.sin(t * 6.3 + h.phase * 3 + i * 2.1) * 0.5 + Math.sin(t * 11.7 + i * 1.3) * 0.3;
      const fh = (30 + 46 * (1 - Math.abs(k - 0.5) * 1.6) + n * 22) * flicker;
      const fw = (h.w / tongues) * 1.4;
      const lean = -fh * 0.35 + Math.sin(t * 4 + i) * 6;
      const g = ctx.createLinearGradient(fx, roofY, fx + lean, roofY - fh);
      g.addColorStop(0, "rgba(255,230,140,0.85)");
      g.addColorStop(0.35, "rgba(255,130,40,0.7)");
      g.addColorStop(0.8, "rgba(200,40,20,0.35)");
      g.addColorStop(1, "rgba(120,10,10,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(fx - fw / 2, roofY);
      ctx.bezierCurveTo(fx - fw * 0.5, roofY - fh * 0.4, fx + lean * 0.4 - fw * 0.2, roofY - fh * 0.7, fx + lean, roofY - fh);
      ctx.bezierCurveTo(fx + lean * 0.4 + fw * 0.25, roofY - fh * 0.6, fx + fw * 0.5, roofY - fh * 0.35, fx + fw / 2, roofY);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Foreground earth: dark, scorched where the fire has passed. */
export function drawGround(ctx: CanvasRenderingContext2D): void {
  ctx.fillStyle = "#020102";
  ctx.beginPath();
  ctx.moveTo(0, GROUND_TOP + 20);
  ctx.bezierCurveTo(500, GROUND_TOP - 30, 1100, GROUND_TOP + 30, STAGE_W, GROUND_TOP - 10);
  ctx.lineTo(STAGE_W, STAGE_H);
  ctx.lineTo(0, STAGE_H);
  ctx.closePath();
  ctx.fill();
  const scorch = ctx.createRadialGradient(1420, 1010, 40, 1420, 1010, 620);
  scorch.addColorStop(0, "rgba(120,30,12,0.55)");
  scorch.addColorStop(1, "rgba(60,10,6,0)");
  ctx.fillStyle = scorch;
  ctx.fillRect(760, GROUND_TOP - 40, STAGE_W - 760, STAGE_H - GROUND_TOP + 40);
}

/** Swaying susuki grass in front of everything. */
export function drawGrass(ctx: CanvasRenderingContext2D, t: number, wind: number, blades: Float32Array): void {
  ctx.strokeStyle = "#030102";
  ctx.lineCap = "round";
  for (let i = 0; i < blades.length; i += 4) {
    const x = blades[i] ?? 0, h = blades[i + 1] ?? 0, ph = blades[i + 2] ?? 0, w = blades[i + 3] ?? 1;
    if (h < 1) continue;
    const bend = (Math.sin(t * 1.8 + ph + x * 0.004) * 0.35 + wind) * h;
    const y = GROUND_TOP + 10 + Math.sin(x * 0.003) * 18 + (ph % 1) * 60;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + bend * 0.3, y - h * 0.6, x + bend, y - h);
    ctx.stroke();
    // plume
    if (h > 150) {
      ctx.fillStyle = "rgba(60,20,22,0.55)";
      ctx.beginPath();
      ctx.ellipse(x + bend, y - h, 5, 18, Math.atan2(bend, h) + 0.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** Grass blades; right of `shortFrom` the field has burned away. */
export function makeBlades(count: number, shortFrom = STAGE_W): Float32Array {
  const rand = seeded(77);
  const b = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const x = rand() * STAGE_W;
    b[i * 4] = x;
    b[i * 4 + 1] = x > shortFrom ? 0 : 60 + rand() * 170; // burned ground: no grass
    b[i * 4 + 2] = rand() * 20;
    b[i * 4 + 3] = 2 + rand() * 3.5;
  }
  return b;
}

