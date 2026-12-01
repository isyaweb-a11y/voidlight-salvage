# Voidlight Salvage

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/isyaweb-a11y/voidlight-salvage/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/isyaweb-a11y/voidlight-salvage/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

An original top-down arcade shooter for the [best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000) on make.fun. You fly the salvage skiff *Moth-9* through waves of void mites: blast them, grab the salvage shards they drop, and do not get touched.

## How to play

- **WASD / arrows** — fly
- **Mouse** — aim, **hold click** — fire
- **Shift / Space** — dash through danger (brief invulnerability)
- **P** — pause

## The rules, in ten seconds

Kills build a **combo** (up to x3.0) that pays more the longer it runs. Kills made up
close pay a **RISKY bonus** (x1.5) — fly in close for the big money. Dead mites drop
**salvage shards** (+25 each, magnetised toward you). A near miss that never touches
you is a **graze** (+15). Three hull hits end the run.

- **Mites** chase you. **Spinners** keep their distance and shoot orbs. **Splitters**
  burst into two mites when killed. Every 5th wave the **Broodmother** arrives — big,
  tough, spawns mites, and drops a shield when it dies.
- Clearing a wave pays a wave bonus and the next wave comes faster and meaner.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts   # then open http://localhost:8080
```

No build step, no network requests, no libraries — plain static files and a canvas.

## Screenshots

Real renders of the game's own code, staged by `game/src/shots.js` (an autopilot plays
the real rules forward from a seeded world):

1. `1-elite.jpg` — wave 5, the Broodmother on screen
2. `2-play.jpg` — mid-wave action, combo running
3. `3-start.jpg` — title screen
4. `4-end.jpg` — game over with the final score

## Layout

- `main.ts` — the hand-in program (Node 22, stdlib only): copies `game/` and
  `screenshots/` to `/output` and writes `dossier.json` with the vendored library
- `game/index.html` — the page; `game/src/` is the game, one file per job:
  `config.js` (all tuning), `random.js` (seeded RNG), `input.js` (keyboard + mouse),
  `world.js` (rules, spawning, scoring), `particles.js` (sparks + floating text),
  `render.js` (canvas, HUD, screens), `shots.js` (screenshot scenes), `main.js`
  (boot + the one loop)
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `screenshots/` — the four screenshots above
