# Harbor Cup Soccer

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/aidesen40-ui/harbor-cup-soccer/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/aidesen40-ui/harbor-cup-soccer/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A 4v4 arcade soccer game for the make.fun best-soccer-game bounty
(best-soccer-game-20261207-1600). Ember Foxes (orange) host Harbor Seals
(blue) in a harbor derby, played top-down in a desktop browser, offline.

## How to play

- **WASD / arrow keys** — move the circled player (auto-switches to the
  teammate nearest the ball when possession changes).
- **Space** — pass to the most open teammate. **Click the pitch** — pass
  toward that spot. **X** — shoot; the ball rises and drops back down.
- **Shift** — sprint, draining the stamina bar (bottom left). **P** — pause.
  **R** — restart after full time.

## Rules

- 4v4 including goalkeepers; the keeper tracks the ball, rushes out and
  parries hard shots. Pressing a carrier for about a third of a second
  wins the ball. The AI builds attacks, passes to space and shoots in range.
- Arcade walls: the ball bounces off the touchlines, no throw-ins.
- A match is 2 real minutes, shown as a 90-minute clock; goals bring a
  crowd roar, a GOAL! banner and a fresh kick-off. Full time shows the
  final score and a restart option.

## Tech notes

- Plain ES modules on canvas 2D, split by job: `config`, `random` (seeded),
  `input`, `world` (pure simulation), `render`, `sound` (WebAudio synth —
  whistle, kick, crowd, no audio files), `shots`, `main`.
- No network requests; every file the page loads lives under `game/`.
- `?scene=kickoff|play|goal|fulltime&seed=N` stages a frozen deterministic
  scene and raises `window.__harborReady` for screenshots.
- `main.ts` (Node 22) copies `game/` and `screenshots/` to the output
  directory and writes `dossier.json` with the kit's `buildDossier`.
