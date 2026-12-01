[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/catalysdrop/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/catalysdrop/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# NOVA DRIFT — neon arcade space shooter

Blast the swarm, chain combos, survive the waves. A complete arcade game that
runs offline in a desktop browser from its own static files — no network, no
build step, keyboard + mouse.

Entered in the make.fun bounty **[Make the best arcade game](https://make.fun/bounty/best-arcade-game-20261201-2000)** — $100 prize pool, 50 places paid.

## How to run

```sh
node serve.ts
```

Then open <http://localhost:8080> in a desktop browser.

## How to play

- **Fly:** WASD / arrow keys, or move the mouse — the ship follows your pointer.
- **Shoot:** hold Space, or hold the mouse button.
- **Start / restart:** Enter or click.
- **Pause:** P or Esc. **Mute:** M.

Four enemy types hunt you: weaving **drones**, fast **weavers**, hovering
**tanks** that fire 3-shot bursts, and an **elite frigate** boss every 5th wave
with a 5-way fan shot. Kills chain a combo multiplier up to x5; destroyed ships
sometimes drop power-ups — **S** shield (absorbs 2 hits), **R** rapid fire,
**3** spread shot, **+** extra life. Clearing a wave pays a bonus of 100 × the
wave number. Your best score is kept in local storage.

## Files

- `game/` — the game itself: `index.html` plus ES modules under `game/src/`
  (config, seeded random, WebAudio synth, pure world logic, input, renderer,
  screenshot scenes, boot + loop). No libraries, no network requests.
- `main.ts` — the make.fun harness entrypoint: copies `game/` and
  `screenshots/` to the output dir and writes `dossier.json`.
- `serve.ts` — tiny static server for local play.
- `screenshots/` — three real renders of the game's own code: title, wave 3
  in full flight, and game over.
- `shots.json` — the three shots and their query strings.

## Tech notes

- Fixed timestep (60 updates/second), deterministic seeded RNG
  (mulberry32) — the same seed replays the same enemy patterns.
- All sound is synthesised live with WebAudio; there are no audio files.
- Best score is stored under the localStorage key `nova-drift.best`.

<small>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)</small>
