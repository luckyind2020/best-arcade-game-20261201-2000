# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/luckyind2020/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/luckyind2020/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

VOIDSTRIKE — a neon arena shooter. One pilot against endless waves of drones, weavers, kamikazes, tanks and tumbling rocks: steer with arrows or WASD, dash through danger with Space, and keep the combo chain alive to raise the score multiplier up to x5. Kills drop spread-shot, shield and rare 1UP pickups; every wave cleared pays a bonus and the next wave spawns faster and meaner, with a kamikaze surge every fifth wave. Three lives, a persistent best score, particles, screen shake, hit-stop and fully synthesised WebAudio sound — no audio files, no network, just static files.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and fly. Arrows/WASD steer, Space dashes, P pauses, M mutes, Enter starts. Touch: drag to steer, double-tap to dash — the ship fires on its own.

## How it is built

Vanilla JavaScript on a canvas, no libraries: the simulation, waves, combo and scoring (`game/src/world.js`); the neon arena, ships, HUD and screens (`game/src/render.js`); synthesised WebAudio effects and bass pulse (`game/src/audio.js`); keyboard, mouse and touch input (`game/src/input.js`); deterministic screenshot scenes (`game/src/shots.js`); tuning constants (`game/src/config.js`); a seeded RNG (`game/src/random.js`). `main.ts` hands the game in with the vendored make.fun dossier library.

---

<sub>Entered on [make.fun](https://make.fun/?ref=4ha9jy2z&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
