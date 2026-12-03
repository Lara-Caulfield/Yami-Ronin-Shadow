import { STAGE_W, STAGE_H } from "../../engine/stage";
import { HORIZON, type House } from "./landscape";

type Kind = "ember" | "ash" | "leaf" | "smoke";

interface Particle {
  kind: Kind;
  x: number; y: number;
  vx: number; vy: number;
  rot: number; vr: number;
  size: number;
  life: number; age: number;
  hue: number;
}

/**
 * Embers and smoke rise from the burning houses; ash and red maple leaves
 * ride the wind across the whole screen.
 */
export class Weather {
  private items: Particle[] = [];
  private emberClock = 0;
  private leafClock = 0;
  private smokeClock = 0;

  constructor(private readonly houses: House[]) {
    for (let i = 0; i < 40; i++) this.spawnAsh(Math.random() * STAGE_W, Math.random() * STAGE_H);
    for (let i = 0; i < 10; i++) this.spawnLeaf(Math.random() * STAGE_W, Math.random() * STAGE_H * 0.8);
  }

  update(dt: number, wind: number): void {
    const burning = this.houses.filter((h) => h.burning);
    this.emberClock += dt;
    while (this.emberClock > 0.035 && burning.length) {
      this.emberClock -= 0.035;
      const h = burning[Math.floor(Math.random() * burning.length)];
      if (h) this.spawnEmber(h.x + Math.random() * h.w, HORIZON + 34 - h.h - 10);
    }
    this.smokeClock += dt;
    while (this.smokeClock > 0.12 && burning.length) {
      this.smokeClock -= 0.12;
      const h = burning[Math.floor(Math.random() * burning.length)];
      if (h) this.spawnSmoke(h.x + h.w / 2, HORIZON + 34 - h.h - 20);
    }
    this.leafClock += dt * (0.6 + wind * 3);
    while (this.leafClock > 0.5) {
      this.leafClock -= 0.5;
      this.spawnLeaf(STAGE_W + 40, Math.random() * STAGE_H * 0.85);
    }
    if (Math.random() < dt * 6) this.spawnAsh(STAGE_W + 20, Math.random() * STAGE_H);

    const push = -120 - wind * 520; // wind blows right to left
    for (let i = this.items.length - 1; i >= 0; i--) {
      const p = this.items[i];
      if (!p) continue;
      p.age += dt;
      if (p.age >= p.life || p.x < -120 || p.y < -120 || p.y > STAGE_H + 60) {
        this.items.splice(i, 1);
        continue;
      }
      switch (p.kind) {
        case "ember":
          p.vx += (push * 0.5 - p.vx) * dt * 0.8 + (Math.random() - 0.5) * 300 * dt;
          p.vy += -20 * dt;
          break;
        case "smoke":
          p.vx += (push * 0.35 - p.vx) * dt * 0.3;
          p.size += dt * 38;
          break;
        case "leaf":
          p.vx += (push - p.vx) * dt * 0.9;
          p.vy = 40 + Math.sin(p.age * 3 + p.hue) * 70;
          break;
        case "ash":
          p.vx += (push * 0.8 - p.vx) * dt;
          p.vy = 25 + Math.sin(p.age * 2 + p.hue) * 20;
          break;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
  }

  /** Smoke goes behind the foreground; everything else in front. */
  drawSmoke(ctx: CanvasRenderingContext2D): void {
    for (const p of this.items) {
      if (p.kind !== "smoke") continue;
      const k = p.age / p.life;
      ctx.fillStyle = `rgba(18,8,10,${0.32 * (1 - k)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  draw(ctx: CanvasRenderingContext2D): void {
    for (const p of this.items) {
      const k = p.age / p.life;
      const fade = k > 0.8 ? (1 - k) / 0.2 : 1;
      if (p.kind === "ember") {
        const flick = 0.6 + 0.4 * Math.sin(p.age * 30 + p.hue);
        ctx.globalCompositeOperation = "lighter";
        ctx.fillStyle = `rgba(255,${120 + p.hue * 60},40,${fade * flick})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalCompositeOperation = "source-over";
      } else if (p.kind === "ash") {
        ctx.fillStyle = `rgba(170,150,150,${0.45 * fade})`;
        ctx.fillRect(p.x, p.y, p.size, p.size * 0.6);
      } else if (p.kind === "leaf") {
        drawMaple(ctx, p.x, p.y, p.size, p.rot, `rgba(${150 + p.hue * 50},20,18,${0.9 * fade})`);
      }
    }
  }

  private spawnEmber(x: number, y: number): void {
    this.items.push({ kind: "ember", x, y, vx: (Math.random() - 0.5) * 40, vy: -60 - Math.random() * 120,
      rot: 0, vr: 0, size: 1 + Math.random() * 2.2, life: 2 + Math.random() * 2.5, age: 0, hue: Math.random() });
  }
  private spawnSmoke(x: number, y: number): void {
    this.items.push({ kind: "smoke", x, y, vx: 0, vy: -30 - Math.random() * 20,
      rot: 0, vr: 0, size: 14 + Math.random() * 10, life: 5 + Math.random() * 3, age: 0, hue: 0 });
  }
  private spawnLeaf(x: number, y: number): void {
    this.items.push({ kind: "leaf", x, y, vx: -200, vy: 40, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8,
      size: 9 + Math.random() * 9, life: 14, age: 0, hue: Math.random() });
  }
  private spawnAsh(x: number, y: number): void {
    this.items.push({ kind: "ash", x, y, vx: -100, vy: 20, rot: 0, vr: 0,
      size: 1.5 + Math.random() * 2.5, life: 20, age: 0, hue: Math.random() * 6 });
  }
}

/** Five-lobed momiji leaf. */
function drawMaple(ctx: CanvasRenderingContext2D, x: number, y: number, s: number, rot: number, color: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(rot * 1.7))); // flutter: leaf turning in the air
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i - 2) * 0.62;
    const r = s * (i === 2 ? 1 : 0.8);
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(a - 0.22) * r * 0.5, Math.sin(a - 0.22) * r * 0.5);
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    ctx.lineTo(Math.cos(a + 0.22) * r * 0.5, Math.sin(a + 0.22) * r * 0.5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(-0.6, 0, 1.2, s * 0.5);
  ctx.restore();
}
