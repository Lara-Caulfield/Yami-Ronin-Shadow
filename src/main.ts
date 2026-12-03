import { Stage } from "./engine/stage";
import { Input } from "./engine/input";
import { Game } from "./engine/scene";
import { TitleScene, FONTS } from "./scenes/title/TitleScene";

/** Waits for the display fonts so the first frame is not drawn in a fallback face. */
async function loadFonts(): Promise<void> {
  if (!("fonts" in document)) return;
  const faces = [`200px ${FONTS.brush}`, `900 64px ${FONTS.title}`, `150px ${FONTS.display}`, `700 22px ${FONTS.ui}`];
  const timeout = new Promise<void>((resolve) => setTimeout(resolve, 2500));
  await Promise.race([Promise.all(faces.map((f) => document.fonts.load(f, "流浪影YAMI RONIN SHADOW"))).then(() => undefined), timeout]);
}

async function boot(): Promise<void> {
  const host = document.getElementById("game");
  if (!host) throw new Error("Missing #game element.");
  await loadFonts();
  const stage = new Stage(host);
  const input = new Input(stage);
  const game = new Game(() => stage.begin(), () => stage.end(), input);
  game.setScene(new TitleScene(stage.ctx));
  game.start();
}

boot().catch((error: unknown) => {
  const host = document.getElementById("game");
  if (host) host.textContent = `Yami Ronin Shadow could not start: ${String(error)}`;
});
