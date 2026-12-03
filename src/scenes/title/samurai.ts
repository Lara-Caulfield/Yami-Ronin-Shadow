/**
 * The two title samurai, cut from the key art into two layers (the one on
 * the right stands in front). Each layer moves as a rigid body pivoting on
 * its feet: it breathes (a slight lift of the chest) and settles its weight,
 * so the art is never sheared or torn. The burning ground lights them from
 * below, light runs along the blades and the oni mask's eyes smoulder.
 *
 * All coordinates below are in source-art pixels (1540x1220 crop).
 */
export const ART_W = 1540;
export const ART_H = 1220;
const FEET_Y = 1185;

type Blade = [number, number, number, number, number]; // tip x,y, hilt x,y, phase

interface Layer {
  img: HTMLImageElement;
  pivotX: number;      // between the feet
  phase: number;
  breath: number;      // breaths per second (radians)
  blades: Blade[];
  eyes: Array<[number, number]>;
}

export class SamuraiPair {
  private readonly layers: Layer[];
  private readonly buffer: HTMLCanvasElement;
  private readonly bctx: CanvasRenderingContext2D | null;

  constructor(leftSrc: string, rightSrc: string, private readonly x: number, private readonly y: number, private readonly scale: number) {
    const load = (src: string) => { const i = new Image(); i.src = src; return i; };
    this.layers = [
      { // the masked one: heavier, slower breathing
        img: load(leftSrc), pivotX: 470, phase: 0.7, breath: 1.9,
        blades: [[193, 379, 571, 557, 0], [57, 850, 370, 622, 1.3]],
        eyes: [[606, 299], [640, 299]],
      },
      {
        img: load(rightSrc), pivotX: 1140, phase: 2.9, breath: 1.6,
        blades: [[864, 31, 1086, 386, 2.4]],
        eyes: [],
      },
    ];
    this.buffer = document.createElement("canvas");
    this.buffer.width = Math.ceil(ART_W * scale);
    this.buffer.height = Math.ceil(ART_H * scale);
    this.bctx = this.buffer.getContext("2d");
  }

  get ready(): boolean {
    return this.layers.every((l) => l.img.complete && l.img.naturalWidth > 0);
  }

  draw(ctx: CanvasRenderingContext2D, t: number, wind: number, fireFlicker: number): void {
    const b = this.bctx;
    if (!b || !this.ready) return;
    b.setTransform(1, 0, 0, 1, 0, 0);
    b.clearRect(0, 0, this.buffer.width, this.buffer.height);

    for (const layer of this.layers) {
      const breathe = Math.sin(t * layer.breath + layer.phase);
      const settle = Math.sin(t * 0.7 + layer.phase * 2) * 0.0035 + wind * 0.0025;
      b.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      b.translate(layer.pivotX, FEET_Y);
      b.rotate(-settle);                                  // weight shifting, leaning into the wind
      b.scale(1 + 0.003 * breathe, 1 + 0.008 * breathe);  // chest rises, shoulders widen a touch
      b.translate(-layer.pivotX, -FEET_Y);
      b.drawImage(layer.img, 0, 0);
      this.drawBladeLight(b, layer, t);
      this.drawEyes(b, layer, t);
    }

    // firelight from the burning ground, flickering
    b.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    b.globalCompositeOperation = "source-atop";
    const g = b.createLinearGradient(0, ART_H, 0, ART_H * 0.25);
    g.addColorStop(0, `rgba(255,110,30,${0.34 * fireFlicker})`);
    g.addColorStop(0.5, `rgba(255,80,20,${0.12 * fireFlicker})`);
    g.addColorStop(1, "rgba(255,60,20,0)");
    b.fillStyle = g;
    b.fillRect(0, 0, ART_W, ART_H);
    b.globalCompositeOperation = "source-over";

    ctx.drawImage(this.buffer, this.x, this.y);
  }

  /** A short highlight sweeping from the hilt to the tip, then resting. */
  private drawBladeLight(b: CanvasRenderingContext2D, layer: Layer, t: number): void {
    b.save();
    b.globalCompositeOperation = "lighter";
    b.lineCap = "round";
    for (const [x0, y0, x1, y1, ph] of layer.blades) {
      const k = ((t * 0.45 + ph) % 2.2) / 1.2;
      if (k > 1) continue;
      const a = Math.max(0, k - 0.16), z = Math.min(1, k);
      const ax = x1 + (x0 - x1) * a, ay = y1 + (y0 - y1) * a;
      const zx = x1 + (x0 - x1) * z, zy = y1 + (y0 - y1) * z;
      const grad = b.createLinearGradient(ax, ay, zx, zy);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(0.7, "rgba(255,245,230,0.85)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      b.strokeStyle = grad;
      b.lineWidth = 6;
      b.beginPath();
      b.moveTo(ax, ay);
      b.lineTo(zx, zy);
      b.stroke();
    }
    b.restore();
  }

  private drawEyes(b: CanvasRenderingContext2D, layer: Layer, t: number): void {
    if (!layer.eyes.length) return;
    const glow = 0.45 + 0.35 * Math.sin(t * 2.3) + 0.2 * Math.sin(t * 7.1);
    b.save();
    b.globalCompositeOperation = "lighter";
    for (const [ex, ey] of layer.eyes) {
      const r = 13;
      const eg = b.createRadialGradient(ex, ey, 0, ex, ey, r);
      eg.addColorStop(0, `rgba(255,70,40,${glow})`);
      eg.addColorStop(1, "rgba(255,30,20,0)");
      b.fillStyle = eg;
      b.fillRect(ex - r, ey - r, r * 2, r * 2);
    }
    b.restore();
  }
}
