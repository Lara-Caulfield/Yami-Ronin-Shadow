import type { Stage } from "./stage";

export type Action = "up" | "down" | "left" | "right" | "confirm" | "back";

const KEYMAP: Record<string, Action> = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  Enter: "confirm", Space: "confirm", KeyJ: "confirm",
  Escape: "back", Backspace: "back", KeyK: "back",
};

/**
 * Collects input between frames. Scenes read `pressed` once per update;
 * the buffer is cleared at the end of every frame.
 */
export class Input {
  private pressedNow = new Set<Action>();
  pointer = { x: -1, y: -1, moved: false, clicked: false };

  constructor(stage: Stage) {
    window.addEventListener("keydown", (e) => {
      const action = KEYMAP[e.code];
      if (!action) return;
      e.preventDefault();
      if (!e.repeat || action === "up" || action === "down") this.pressedNow.add(action);
    });
    const move = (e: PointerEvent) => {
      const p = stage.toStage(e.clientX, e.clientY);
      this.pointer.x = p.x;
      this.pointer.y = p.y;
      this.pointer.moved = true;
    };
    stage.canvas.addEventListener("pointermove", move);
    stage.canvas.addEventListener("pointerdown", (e) => {
      move(e);
      this.pointer.clicked = true;
    });
  }

  pressed(action: Action): boolean {
    return this.pressedNow.has(action);
  }

  anyPressed(): boolean {
    return this.pressedNow.size > 0 || this.pointer.clicked;
  }

  endFrame(): void {
    this.pressedNow.clear();
    this.pointer.moved = false;
    this.pointer.clicked = false;
  }
}
