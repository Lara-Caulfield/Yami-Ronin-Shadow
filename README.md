# Yami Ronin Shadow

A turn-based samurai battler for the browser, set in the late Edo period.
Duels happen in burning villages, flooded rice paddies, forests and mountain
passes: dark, chaotic, ink-and-blood.

> Status: **prototype v0.1.0**: title screen and engine foundation.

## Run it

Requires [Bun](https://bun.sh) (build) and TypeScript (type checking).

```bash
bun run build      # bundles src/ into dist/
bun run typecheck  # strict TypeScript check
```

Open `dist/index.html` through any static server, for example:

```bash
cd dist && python3 -m http.server 8080
```

Controls: arrow keys or WASD to move, Enter/Space/J to confirm, Esc/K to go back.
Mouse and touch also work.

## Project layout

```
src/
  main.ts                 boot: fonts, stage, input, first scene
  engine/
    stage.ts              fixed 1920x1080 logical stage, letterboxed, DPR aware
    input.ts              keyboard + pointer mapped to game actions
    scene.ts              scene interface and the time-based game loop
    random.ts             seeded PRNG and easing helpers
  scenes/title/
    TitleScene.ts         logo, press start, menu, ink-wipe transition
    landscape.ts          procedural Edo night: moon, mountains, pagoda,
                          burning village, rice paddies, grass
    samurai.ts            the two title samurai: breathing, firelight,
                          blade glints, smouldering mask eyes
    fire.ts               burning ground: blurred flame tongues
    particles.ts          embers, smoke, ash and maple leaves in the wind
public/index.html         page shell
public/assets/title/      samurai layers cut from the key art (WebP)
```

The scenery is painted in code. The only images are the two samurai layers,
cut from key art created for this project (see CREDITS.md).

## Roadmap

- [x] Title screen with menu
- [ ] Duel scene: turn order, HP/CP, elemental techniques, cooldowns
- [ ] Damage model with unit tests
- [ ] Battle feel: dash-in attacks, hit-stop, recoil, floor damage
- [ ] Stages: village, rice paddies, bamboo forest, mountain pass
- [ ] Story mode across Edo, save/continue
- [ ] Sound and settings

## Credits

See [CREDITS.md](CREDITS.md).
