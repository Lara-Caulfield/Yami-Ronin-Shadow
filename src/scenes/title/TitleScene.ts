import type { Scene } from "../../engine/scene";
import type { Input } from "../../engine/input";
import { STAGE_W, STAGE_H } from "../../engine/stage";
import { seeded, clamp, easeOutCubic, easeInOutCubic } from "../../engine/random";
import {
  paintBackdrop, paintCloud, makeVillage, makeBlades,
  drawFires, drawReflection, drawGround, drawGrass, type House,
} from "./landscape";
import { SamuraiPair } from "./samurai";
import { FireLine } from "./fire";
import { Weather } from "./particles";

export const FONTS = {
  brush: '"Yuji Boku", "Hiragino Mincho ProN", "Yu Mincho", serif',
  title: '"Cinzel", "Trajan Pro", "Times New Roman", serif',
  display: '"Rubik Dirt", "Impact", "Arial Black", sans-serif',
  ui: '"Shippori Mincho B1", "Hiragino Mincho ProN", "Yu Mincho", serif',
};

interface MenuItem { kanji: string; label: string; enabled: boolean; hint: string }

const MENU: MenuItem[] = [
  { kanji: "旅", label: "New Journey", enabled: true, hint: "Begin the wanderer's road through Edo." },
  { kanji: "続", label: "Continue", enabled: false, hint: "No saved journey yet." },
  { kanji: "決闘", label: "Duel", enabled: true, hint: "One blade against one blade." },
  { kanji: "道場", label: "Dojo", enabled: true, hint: "Practice your techniques." },
  { kanji: "設定", label: "Settings", enabled: true, hint: "Sound, screen shake and controls." },
];

type Phase = "intro" | "press" | "menu" | "leaving" | "notice";

const MENU_X = 150;
const MENU_Y = 738;
const MENU_STEP = 56;

export class TitleScene implements Scene {
  private t = 0;
  private phase: Phase = "intro";
  private phaseTime = 0;
  private selected = 0;
  private cursorY = MENU_Y;
  private wind = 0.15;
  private gust = 0;
  private lightning = 0;
  private nextLightning = 7;
  private shakeX = 0;
  private message = "";
  private readonly houses: House[];
  private readonly sky: HTMLCanvasElement;
  private readonly land: HTMLCanvasElement;
  private readonly clouds: Array<{ img: HTMLCanvasElement; x: number; y: number; speed: number }>;
  private readonly blades: Float32Array;
  private readonly samurai: SamuraiPair;
  private readonly fireBack = new FireLine(940, 1900, 985, 22, 15, 3);
  private readonly fireFront = new FireLine(980, 1880, 1068, 30, 14, 11);
  private readonly weather: Weather;
  private readonly stroke: HTMLCanvasElement;
  private readonly grain: HTMLCanvasElement[];
  private readonly scanlines: CanvasPattern | null;

  constructor(ctx: CanvasRenderingContext2D) {
    const rand = seeded(1603);
    this.houses = makeVillage(rand);
    const backdrop = paintBackdrop(this.houses);
    this.sky = backdrop.sky;
    this.land = backdrop.land;
    this.clouds = [
      { img: paintCloud(11, 1300, 140), x: 900, y: 190, speed: 14 },
      { img: paintCloud(23, 1000, 110), x: 200, y: 330, speed: 22 },
      { img: paintCloud(37, 1200, 120), x: 1500, y: 420, speed: 9 },
    ];
    this.blades = makeBlades(260, 980);
    this.samurai = new SamuraiPair("assets/title/samurai-left.webp", "assets/title/samurai-right.webp", 868, 198, 0.68);
    this.weather = new Weather(this.houses);
    this.stroke = paintBrushStroke();
    this.grain = [0, 1, 2].map((s) => makeGrain(s));
    this.scanlines = makeScanlines(ctx);
  }

  update(dt: number, input: Input): void {
    this.t += dt;
    this.phaseTime += dt;

    // wind: a calm baseline with occasional gusts
    if (Math.random() < dt * 0.15) this.gust = 0.5 + Math.random() * 0.5;
    this.gust = Math.max(0, this.gust - dt * 0.25);
    this.wind = 0.15 + this.gust * 0.65 + Math.sin(this.t * 0.4) * 0.05;

    this.nextLightning -= dt;
    if (this.nextLightning <= 0) {
      this.lightning = 1;
      this.nextLightning = 7 + Math.random() * 9;
    }
    this.lightning = Math.max(0, this.lightning - dt * 2.2);
    this.shakeX *= Math.pow(0.001, dt);

    for (const c of this.clouds) {
      c.x -= c.speed * (1 + this.wind) * dt;
      if (c.x + c.img.width < -50) c.x = STAGE_W + 50;
    }
    this.weather.update(dt, this.wind);
    this.fireBack.update(dt, this.wind);
    this.fireFront.update(dt, this.wind);

    switch (this.phase) {
      case "intro":
        if (this.phaseTime > 2.4 || input.anyPressed()) this.go("press");
        break;
      case "press":
        if (input.anyPressed()) this.go("menu");
        break;
      case "menu":
        this.updateMenu(input);
        break;
      case "leaving":
        if (this.phaseTime > 0.9) this.go("notice");
        break;
      case "notice":
        if (this.phaseTime > 0.6 && input.anyPressed()) this.go("menu");
        break;
    }
    this.cursorY += (MENU_Y + this.selected * MENU_STEP - this.cursorY) * clamp(dt * 18, 0, 1);
  }

  private updateMenu(input: Input): void {
    if (input.pressed("up")) this.selected = (this.selected + MENU.length - 1) % MENU.length;
    if (input.pressed("down")) this.selected = (this.selected + 1) % MENU.length;
    const p = input.pointer;
    let clickedItem = false;
    if (p.x >= MENU_X - 20 && p.x <= MENU_X + 520) {
      const i = Math.round((p.y - (MENU_Y - 14)) / MENU_STEP);
      if (i >= 0 && i < MENU.length && Math.abs(p.y - (MENU_Y - 14 + i * MENU_STEP)) < MENU_STEP / 2) {
        if (p.moved) this.selected = i;
        if (p.clicked) { this.selected = i; clickedItem = true; }
      }
    }
    if (input.pressed("confirm") || clickedItem) {
      const item = MENU[this.selected];
      if (!item) return;
      if (!item.enabled) {
        this.shakeX = 14;
        return;
      }
      this.message = item.label;
      this.go("leaving");
    }
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.phaseTime = 0;
  }

  draw(ctx: CanvasRenderingContext2D): void {
    const t = this.t;
    ctx.drawImage(this.sky, 0, 0);
    for (const c of this.clouds) ctx.drawImage(c.img, c.x, c.y - c.img.height / 2);
    if (this.lightning > 0) {
      const a = this.lightning * (0.6 + 0.4 * Math.sin(this.lightning * 40));
      ctx.fillStyle = `rgba(255,190,190,${0.18 * a})`;
      ctx.fillRect(0, 0, STAGE_W, 700);
    }
    ctx.drawImage(this.land, 0, 0);
    this.weather.drawSmoke(ctx);
    drawFires(ctx, this.houses, t);
    drawReflection(ctx, t);
    const flicker = 0.75 + 0.25 * Math.sin(t * 9.3) * Math.sin(t * 3.7 + 1);
    drawGround(ctx);
    this.fireBack.draw(ctx, t);                    // behind the samurai
    this.samurai.draw(ctx, t, this.wind, flicker);
    this.fireFront.draw(ctx, t);                   // licking at their feet
    drawGrass(ctx, t, this.wind, this.blades);
    this.weather.draw(ctx);

    // readability: an ink wash behind the logo and menu
    const wash = ctx.createLinearGradient(0, 0, 900, 0);
    wash.addColorStop(0, "rgba(0,0,0,0.72)");
    wash.addColorStop(0.7, "rgba(0,0,0,0.35)");
    wash.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, 900, STAGE_H);

    const intro = this.phase === "intro" ? this.phaseTime : 99;
    this.drawLogo(ctx, clamp((intro - 0.5) / 1.2, 0, 1));
    if (this.phase === "press") this.drawPressStart(ctx);
    if (this.phase === "menu" || this.phase === "leaving") this.drawMenu(ctx);
    this.drawFooter(ctx);
    this.drawOverlay(ctx);

    if (this.phase === "intro") {
      ctx.fillStyle = `rgba(0,0,0,${1 - easeOutCubic(clamp(this.phaseTime / 1.6, 0, 1))})`;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
    if (this.phase === "leaving") this.drawInkWipe(ctx, easeInOutCubic(clamp(this.phaseTime / 0.8, 0, 1)));
    if (this.phase === "notice") this.drawNotice(ctx);
  }

  private drawLogo(ctx: CanvasRenderingContext2D, reveal: number): void {
    if (reveal <= 0) return;
    ctx.save();
    // brush-stroke reveal from left to right with a ragged edge
    const edge = -100 + reveal * 1100;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    for (let y = 0; y <= 700; y += 25) ctx.lineTo(edge + Math.sin(y * 0.09) * 30 + ((y * 7919) % 37), y);
    ctx.lineTo(0, 700);
    ctx.closePath();
    ctx.clip();

    // red sumi brush stroke
    ctx.drawImage(this.stroke, 0, 0);

    // calligraphy
    ctx.font = `200px ${FONTS.brush}`;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "rgba(0,0,0,0.6)";
    ctx.fillText("流浪影", 128, 378);
    ctx.fillStyle = "#efe6dc";
    ctx.fillText("流浪影", 120, 370);

    // weathered title, bone-white with a hard drop shadow
    ctx.font = `88px ${FONTS.display}`;
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    drawSpaced(ctx, "YAMI RONIN", 128, 490, 4);
    drawSpaced(ctx, "YAMI RONIN", 122, 484, 4, bone(ctx, 410, 490));
    ctx.font = `150px ${FONTS.display}`;
    const shadowW = ctx.measureText("SHADOW").width;
    ctx.fillStyle = "rgba(0,0,0,0.75)";
    ctx.fillText("SHADOW", 126, 626);
    ctx.fillStyle = bone(ctx, 500, 626);
    ctx.fillText("SHADOW", 118, 618);

    // hanko seal
    ctx.save();
    ctx.translate(118 + shadowW + 70, 560);
    ctx.rotate(-0.06);
    ctx.fillStyle = "#b3161b";
    ctx.fillRect(-46, -46, 92, 92);
    ctx.strokeStyle = "#efe6dc";
    ctx.lineWidth = 3;
    ctx.strokeRect(-38, -38, 76, 76);
    ctx.fillStyle = "#efe6dc";
    ctx.font = `700 58px ${FONTS.ui}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("影", 0, 4);
    ctx.restore();

    ctx.font = `600 22px ${FONTS.ui}`;
    ctx.fillStyle = "rgba(239,230,220,0.7)";
    drawSpaced(ctx, "EDO · THE WANDERING BLADE", 136, 672, 5);
    ctx.restore();
  }

  private drawPressStart(ctx: CanvasRenderingContext2D): void {
    const a = 0.45 + 0.55 * Math.abs(Math.sin(this.t * 2.4));
    ctx.font = `700 36px ${FONTS.title}`;
    ctx.fillStyle = `rgba(239,230,220,${a})`;
    drawSpaced(ctx, "PRESS ANY KEY", MENU_X, MENU_Y + 40, 10);
    ctx.font = `24px ${FONTS.brush}`;
    ctx.fillStyle = `rgba(200,40,40,${a})`;
    ctx.fillText("いざ、参る", MENU_X, MENU_Y + 88);
  }

  private drawMenu(ctx: CanvasRenderingContext2D): void {
    const appear = this.phase === "menu" ? easeOutCubic(clamp(this.phaseTime / 0.4, 0, 1)) : 1;
    ctx.save();
    ctx.globalAlpha = appear;
    ctx.translate((1 - appear) * -40 + Math.sin(this.t * 60) * this.shakeX, 0);
    MENU.forEach((item, i) => {
      const y = MENU_Y + i * MENU_STEP;
      const on = i === this.selected;
      ctx.font = `${on ? 34 : 28}px ${FONTS.brush}`;
      ctx.fillStyle = on ? "#d4242a" : "rgba(212,36,42,0.55)";
      ctx.textAlign = "right";
      ctx.fillText(item.kanji, MENU_X + 92, y);
      ctx.textAlign = "left";
      ctx.font = `700 ${on ? 38 : 32}px ${FONTS.title}`;
      ctx.fillStyle = !item.enabled ? "rgba(239,230,220,0.28)" : on ? "#f4ead8" : "rgba(239,230,220,0.62)";
      if (on && item.enabled) {
        ctx.shadowColor = "rgba(220,60,40,0.8)";
        ctx.shadowBlur = 18;
      }
      drawSpaced(ctx, item.label.toUpperCase(), MENU_X + 120 + (on ? 14 : 0), y, 4);
      ctx.shadowBlur = 0;
    });
    // katana cursor
    drawKatana(ctx, MENU_X - 120, this.cursorY - 12, this.t);
    const hint = MENU[this.selected]?.hint ?? "";
    ctx.font = `22px ${FONTS.ui}`;
    ctx.fillStyle = "rgba(239,230,220,0.6)";
    ctx.fillText(hint, MENU_X + 120, MENU_Y + MENU.length * MENU_STEP + 6);
    ctx.restore();
  }

  private drawFooter(ctx: CanvasRenderingContext2D): void {
    ctx.font = `18px ${FONTS.ui}`;
    ctx.fillStyle = "rgba(239,230,220,0.45)";
    ctx.textAlign = "left";
    ctx.fillText("© 2026 Thatiane Alexandra", 40, STAGE_H - 28);
    ctx.textAlign = "right";
    ctx.fillText("v0.1.0 · prototype", STAGE_W - 40, STAGE_H - 28);
    ctx.textAlign = "left";
  }

  private drawOverlay(ctx: CanvasRenderingContext2D): void {
    const v = ctx.createRadialGradient(STAGE_W / 2, STAGE_H / 2, STAGE_H * 0.35, STAGE_W / 2, STAGE_H / 2, STAGE_H * 1.05);
    v.addColorStop(0, "rgba(0,0,0,0)");
    v.addColorStop(1, "rgba(0,0,0,0.75)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    const g = this.grain[Math.floor(this.t * 24) % this.grain.length];
    if (g) {
      ctx.globalAlpha = 0.07;
      const pattern = ctx.createPattern(g, "repeat");
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, STAGE_W, STAGE_H);
      }
      ctx.globalAlpha = 1;
    }
    if (this.scanlines) {
      ctx.fillStyle = this.scanlines;
      ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    }
  }

  /** Black ink swallowing the screen in a diagonal slash. */
  private drawInkWipe(ctx: CanvasRenderingContext2D, k: number): void {
    ctx.fillStyle = "#000";
    ctx.beginPath();
    const front = -400 + k * (STAGE_W + 900);
    ctx.moveTo(-10, -10);
    for (let y = -10; y <= STAGE_H + 10; y += 30) {
      ctx.lineTo(front - y * 0.4 + Math.sin(y * 0.05 + k * 8) * 40 + ((y * 131) % 53), y);
    }
    ctx.lineTo(-10, STAGE_H + 10);
    ctx.closePath();
    ctx.fill();
    // red slash line along the front
    ctx.strokeStyle = `rgba(200,30,30,${1 - k})`;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(front + 20, -10);
    ctx.lineTo(front - STAGE_H * 0.4 + 20, STAGE_H + 10);
    ctx.stroke();
  }

  private drawNotice(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    const a = easeOutCubic(clamp(this.phaseTime / 0.5, 0, 1));
    ctx.globalAlpha = a;
    ctx.textAlign = "center";
    ctx.font = `120px ${FONTS.brush}`;
    ctx.fillStyle = "#d4242a";
    ctx.fillText("未完", STAGE_W / 2, STAGE_H / 2 - 40);
    ctx.font = `700 44px ${FONTS.title}`;
    ctx.fillStyle = "#efe6dc";
    ctx.fillText(this.message.toUpperCase(), STAGE_W / 2, STAGE_H / 2 + 50);
    ctx.font = `24px ${FONTS.ui}`;
    ctx.fillStyle = "rgba(239,230,220,0.6)";
    ctx.fillText("This road is still being forged. Press any key to return.", STAGE_W / 2, STAGE_H / 2 + 110);
    ctx.textAlign = "left";
    ctx.globalAlpha = 1;
  }
}

function bone(ctx: CanvasRenderingContext2D, top: number, bottom: number): CanvasGradient {
  const g = ctx.createLinearGradient(0, top, 0, bottom);
  g.addColorStop(0, "#f6efe4");
  g.addColorStop(0.6, "#ddd0bf");
  g.addColorStop(1, "#a99a88");
  return g;
}

function steel(ctx: CanvasRenderingContext2D, top: number, bottom: number): CanvasGradient {
  const top0 = top - (bottom - top) * 2;
  const g = ctx.createLinearGradient(0, top0, 0, bottom);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.45, "#c9c5c2");
  g.addColorStop(0.55, "#4b4747");
  g.addColorStop(0.75, "#8d8784");
  g.addColorStop(1, "#d8d3cf");
  return g;
}

function drawSpaced(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, spacing: number, fill?: CanvasGradient): void {
  if (fill) ctx.fillStyle = fill;
  let cx = x;
  for (const ch of text) {
    ctx.fillText(ch, cx, y);
    cx += ctx.measureText(ch).width + spacing;
  }
}

/** Katana pointing at the selected option, with a light sweep on the blade. */
function drawKatana(ctx: CanvasRenderingContext2D, x: number, y: number, t: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#1b1312"; // tsuka with wrap
  ctx.fillRect(0, -6, 46, 12);
  ctx.fillStyle = "#6b1316";
  for (let i = 4; i < 44; i += 9) ctx.fillRect(i, -6, 4, 12);
  ctx.fillStyle = "#b08a3e"; // tsuba
  ctx.fillRect(46, -13, 7, 26);
  const blade = ctx.createLinearGradient(0, -5, 0, 5);
  blade.addColorStop(0, "#f2f0ee");
  blade.addColorStop(0.6, "#9d9997");
  blade.addColorStop(1, "#5e5a59");
  ctx.fillStyle = blade;
  ctx.beginPath();
  ctx.moveTo(53, -5);
  ctx.quadraticCurveTo(110, -8, 150, -2);
  ctx.lineTo(158, 0);
  ctx.lineTo(53, 5);
  ctx.closePath();
  ctx.fill();
  const sweep = ((t * 0.8) % 1.6) * 130;
  const sh = ctx.createLinearGradient(53 + sweep - 20, 0, 53 + sweep + 20, 0);
  sh.addColorStop(0, "rgba(255,255,255,0)");
  sh.addColorStop(0.5, "rgba(255,255,255,0.9)");
  sh.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = sh;
  ctx.fillRect(53, -5, 105, 10);
  ctx.restore();
}

/**
 * One wide red sumi-e stroke: hundreds of bristle lines that thin out and
 * break up toward the tail (dry brush), plus a few flung droplets.
 */
function paintBrushStroke(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 900;
  c.height = 560;
  const g = c.getContext("2d");
  if (!g) return c;
  const rand = seeded(5);
  const x0 = 70, x1 = 800, cy = 270, thick = 190;
  const path = (k: number) => cy - 40 * Math.sin(k * Math.PI) + k * 30; // gentle arc
  g.lineCap = "round";
  for (let b = 0; b < 320; b++) {
    const off = (rand() - 0.5) * thick;
    const edge = Math.abs(off) / (thick / 2);
    const start = rand() * 0.08 + edge * edge * 0.12;
    const end = 1 - rand() * (0.15 + edge * 0.45);
    const w = 1.5 + rand() * 4;
    g.strokeStyle = `rgba(${140 + Math.floor(rand() * 40)},${10 + Math.floor(rand() * 12)},${14 + Math.floor(rand() * 10)},${0.25 + rand() * 0.45})`;
    g.lineWidth = w;
    g.beginPath();
    let k = start;
    let drawing = true;
    g.moveTo(x0 + (x1 - x0) * k, path(k) + off * (1 - k * 0.35));
    while (k < end) {
      k += 0.01;
      const x = x0 + (x1 - x0) * k;
      const y = path(k) + off * (1 - k * 0.35);
      // dry-brush gaps grow toward the tail
      const gap = rand() < k * 0.08;
      if (gap && drawing) { g.stroke(); g.beginPath(); drawing = false; }
      else if (!gap && !drawing) { g.moveTo(x, y); drawing = true; }
      else if (drawing) g.lineTo(x, y);
    }
    g.stroke();
  }
  g.fillStyle = "rgba(150,14,18,0.8)";
  for (let i = 0; i < 26; i++) {
    const x = x1 - 60 + rand() * 120, y = cy + (rand() - 0.5) * 260, r = 1.5 + rand() * 7;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fill();
  }
  return c;
}

function makeGrain(seed: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d");
  if (!g) return c;
  const img = g.createImageData(256, 256);
  const rand = seeded(seed + 99);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = Math.floor(rand() * 255);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

function makeScanlines(ctx: CanvasRenderingContext2D): CanvasPattern | null {
  const c = document.createElement("canvas");
  c.width = 4;
  c.height = 4;
  const g = c.getContext("2d");
  if (!g) return null;
  g.fillStyle = "rgba(0,0,0,0.1)";
  g.fillRect(0, 0, 4, 1);
  return ctx.createPattern(c, "repeat");
}
