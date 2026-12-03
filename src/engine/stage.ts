/**
 * Fixed 1920x1080 logical stage, letterboxed into whatever the window is.
 * Everything in the game draws in logical units; the stage handles the
 * device pixel ratio and the scaling.
 */
export const STAGE_W = 1920;
export const STAGE_H = 1080;

export class Stage {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  private scale = 1;
  private offsetX = 0;
  private offsetY = 0;

  constructor(host: HTMLElement) {
    this.canvas = document.createElement("canvas");
    this.canvas.setAttribute("aria-label", "Yami Ronin Shadow");
    host.appendChild(this.canvas);
    const ctx = this.canvas.getContext("2d", { alpha: false });
    if (!ctx) throw new Error("Canvas 2D is not available in this browser.");
    this.ctx = ctx;
    window.addEventListener("resize", () => this.resize());
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.parentElement?.clientWidth ?? window.innerWidth;
    const h = this.canvas.parentElement?.clientHeight ?? window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    this.scale = Math.min(this.canvas.width / STAGE_W, this.canvas.height / STAGE_H);
    this.offsetX = (this.canvas.width - STAGE_W * this.scale) / 2;
    this.offsetY = (this.canvas.height - STAGE_H * this.scale) / 2;
  }

  /** Clears the letterbox and sets the logical transform. */
  begin(): CanvasRenderingContext2D {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    ctx.setTransform(this.scale, 0, 0, this.scale, this.offsetX, this.offsetY);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, STAGE_W, STAGE_H);
    ctx.clip();
    return ctx;
  }

  end(): void {
    this.ctx.restore();
  }

  /** Converts a client (CSS pixel) point into logical stage units. */
  toStage(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = this.canvas.width / rect.width;
    return {
      x: ((clientX - rect.left) * dpr - this.offsetX) / this.scale,
      y: ((clientY - rect.top) * dpr - this.offsetY) / this.scale,
    };
  }
}
