# Harbor Cup Soccer

A tiny arcade soccer game for the make.fun bounty
「Make the best soccer game」 — Ember Foxes (orange) vs Harbor Seals
(blue), 4v4 including goalkeepers, top-down, two real minutes shown as
a 90-minute match.

## How to play

- WASD / arrow keys — move (the white ring is your player; when you
  lose the ball it jumps to the Fox nearest the ball)
- Space — pass to the open team-mate
- X — shoot (the ball lifts, then drops back to the grass)
- Shift — sprint (drains the stamina bar, bottom left)
- Click the pitch — pass toward that spot
- P — pause

## The rules

- Tackle by pressing the carrier: 0.32 s of contact wins the ball
- The AI builds attacks, passes to space and shoots in range
- Goalkeepers track the ball, rush loose balls and dive at shots
- Goals bring a crowd cheer, a GOAL! banner and a fresh kick-off
- Touchlines bounce the ball back — arcade rules, no throw-ins
- Full time shows the score and lets you play again

## Tech

- Static files only: open `game/index.html` in desktop Chrome, fully
  offline, no network requests
- Sound is synthesised live with WebAudio (whistle, kick, crowd) —
  no audio files
- `game/src/`: config / random / input / world (simulation) /
  render (drawing) / shots (screenshot scenes) / sound / main
- Screenshots are real renders (`?shot=start|play|goal|end&seed=1`),
  1280x800, each under 256 KiB
- Headless checks: `node sim-test.mjs` (full matches, several seeds)
  and `node playtest.mjs` (CDP: real keys, four screenshots, no
  page errors)

## Bounty

https://make.fun/bounty/best-soccer-game-20261207-1600 — $100,
opens 2026-12-07 11:00 EST, closes 2026-12-08 11:00 EST.
