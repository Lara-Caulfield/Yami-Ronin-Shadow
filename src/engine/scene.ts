import type { Input } from "./input";

export interface Scene {
  update(dt: number, input: Input): void;
  draw(ctx: CanvasRenderingContext2D): void;
}

/** Runs the active scene with a clamped, time-based delta. */
export class Game {
  private scene: Scene | null = null;
  private last = 0;

  constructor(
    private readonly begin: () => CanvasRenderingContext2D,
    private readonly end: () => void,
    private readonly input: Input,
  ) {}

  setScene(scene: Scene): void {
    this.scene = scene;
  }

  start(): void {
    const frame = (now: number) => {
      const dt = this.last === 0 ? 0 : Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      if (this.scene) {
        this.scene.update(dt, this.input);
        const ctx = this.begin();
        this.scene.draw(ctx);
        this.end();
      }
      this.input.endFrame();
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }
}
