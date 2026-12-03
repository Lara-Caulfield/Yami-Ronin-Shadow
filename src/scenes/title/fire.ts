/**
 * Fire burning along the ground. Flame tongues are filled teardrop shapes
 * with wavy sides and a hot-to-cool gradient, painted on their own layer,
 * softened with a light blur and added onto the scene. A wide elliptical
 * glow sits underneath (no hard edges).
 */
interface Tongue { x: number; y: number; phase: number; heat: number; w: number }

export class FireLine {
  private readonly tongues: Tongue[] = [];
  private lean = 0;
  private readonly layer: HTMLCanvasElement;
  private readonly lctx: CanvasRenderingContext2D | null;
  private readonly top: number;
  private readonly left: number;

  constructor(private readonly x0: number, private readonly x1: number, private readonly y: number,
              spacing: number, private readonly size: number, seed: number) {
    let s = seed * 9301 + 49297;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const spots = [rnd(), rnd(), rnd(), rnd(), rnd()];
    for (let x = x0; x <= x1; x += spacing * (0.6 + rnd() * 0.8)) {
      const k = (x - x0) / (x1 - x0);
      let heat = 0;
      for (const c of spots) heat = Math.max(heat, 1 - Math.abs(k - c) * 3.4);
      if (heat < 0.18) continue; // gaps: only embers on this stretch
      this.tongues.push({ x, y: y + (rnd() - 0.5) * 22, phase: rnd() * 20, heat: heat * (0.65 + rnd() * 0.35), w: size * (1.6 + rnd() * 1.4) });
    }
    this.left = x0 - 160;
    this.top = y - size * 16;
    this.layer = document.createElement("canvas");
    this.layer.width = Math.ceil(x1 - x0 + 320);
    this.layer.height = Math.ceil(size * 16 + 60);
    this.lctx = this.layer.getContext("2d");
  }

  update(dt: number, wind: number): void {
    const target = -(0.3 + wind * 0.9);
    this.lean += (target - this.lean) * Math.min(1, dt * 2);
  }

  private tongue(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, t: number, ph: number, core: boolean): void {
    const lean = this.lean * h * 0.55;
    const wob = (k: number) => Math.sin(t * 10 + ph + k * 6) * w * 0.18 * k;
    const g = c.createLinearGradient(x, y, x + lean, y - h);
    if (core) {
      g.addColorStop(0, "rgba(255,235,170,0.6)");
      g.addColorStop(0.5, "rgba(255,190,80,0.45)");
      g.addColorStop(1, "rgba(255,140,40,0)");
    } else {
      g.addColorStop(0, "rgba(255,150,50,0.55)");
      g.addColorStop(0.3, "rgba(255,105,30,0.55)");
      g.addColorStop(0.75, "rgba(190,35,15,0.32)");
      g.addColorStop(1, "rgba(120,15,10,0)");
    }
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(x - w / 2, y);
    c.bezierCurveTo(x - w * 0.6 + wob(0.3), y - h * 0.3, x - w * 0.2 + lean * 0.5 + wob(0.6), y - h * 0.65, x + lean + wob(1), y - h);
    c.bezierCurveTo(x + w * 0.15 + lean * 0.5 + wob(0.7), y - h * 0.6, x + w * 0.6 + wob(0.35), y - h * 0.3, x + w / 2, y);
    c.quadraticCurveTo(x, y + w * 0.25, x - w / 2, y);
    c.fill();
  }

  draw(ctx: CanvasRenderingContext2D, t: number): void {
    ctx.save();
    const cx = (this.x0 + this.x1) / 2, rx = (this.x1 - this.x0) / 2 + 120;
    ctx.translate(cx, this.y);
    ctx.scale(1, 0.32);
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, `rgba(255,110,30,${0.24 + 0.05 * Math.sin(t * 8)})`);
    g.addColorStop(1, "rgba(255,60,20,0)");
    ctx.globalCompositeOperation = "lighter";
    ctx.fillStyle = g;
    ctx.fillRect(-rx, -rx, rx * 2, rx * 2);
    ctx.restore();

    const c = this.lctx;
    if (!c) return;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, this.layer.width, this.layer.height);
    c.translate(-this.left, -this.top);
    c.globalCompositeOperation = "lighter";
    for (const tg of this.tongues) {
      const n = 0.72 + 0.2 * Math.sin(t * 6.3 + tg.phase) + 0.1 * Math.sin(t * 14.9 + tg.phase * 1.9);
      const h = this.size * 12 * tg.heat * n;
      this.tongue(c, tg.x, tg.y, tg.w, h, t, tg.phase, false);
      if (tg.heat > 0.7) this.tongue(c, tg.x, tg.y + 2, tg.w * 0.5, h * 0.5, t, tg.phase + 1, true);
    }
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    ctx.filter = "blur(3px)";
    ctx.drawImage(this.layer, this.left, this.top);
    ctx.filter = "none";
    ctx.globalAlpha = 0.35;
    ctx.drawImage(this.layer, this.left, this.top);
    ctx.restore();
  }
}
