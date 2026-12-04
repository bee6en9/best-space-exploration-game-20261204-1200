# Stellar Drift

![bounty](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/bee6en9/best-space-exploration-game-20261204-1200/rank.svg)
![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/bee6en9/best-space-exploration-game-20261204-1200/reward.svg)

A 2D top-down space exploration game for the [best space exploration game bounty](https://make.fun/c/best-space-exploration-game-20261204-1200). Chart seven unknown worlds on one tank of fuel.

## The game

You fly the survey ship *Drift* across a 3,600 × 2,600 star chart. The ship flies on thrust and drift — it keeps the velocity it earned, so every burn is a decision and stopping costs as much fuel as going.

- **Seven original worlds** — Virelia, Kethra, Solmire, Nyx Hollow, Aurora Reef, Cinder Forge and The Quiet Tomb — each with its own resource and a discovery the log records.
- **Fuel is the gamble.** Thrust burns it, a scan costs a chunk, and every discovery salvages a little back. Going further pays for going further, until it doesn't.
- **Scan mechanic.** Press **E** (or the on-screen SCAN button) to fire a radar ping: the expanding ring reveals the nearest unknown site and draws a bearing line to it.
- **Win:** chart all 7 sites and bring home 30 Helium-3. **Lose:** run dry and drift to a stop with the chart unfinished.

## How to play

| Input | Action |
| --- | --- |
| W / ↑ | Thrust |
| A / D or ← / → | Steer |
| S / ↓ | Brake (retro-thrust) |
| E or SCAN button | Radar scan (costs 3 fuel) |
| Mouse: hold | Steer toward the cursor and thrust |
| P / Esc | Pause |
| R | Fly again |

Open `game/index.html` in desktop Chrome — no build step, no network requests, all files local.

## Files

- `game/src/world.js` — rules and state: flight, fuel, sites, scan, discovery log
- `game/src/render.js` — canvas drawing: star map, planets, ship, HUD, minimap
- `game/src/feel.js` — juice: trauma shake, hit-stop, particles, number pops
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized WebAudio sounds, no audio files
- `game/src/shots.js` — staged screenshot scenes with an autopilot
- `game/src/config.js` — tuning and world data
- `game/src/random.js` — seeded random for the starfield
- `main.ts` — hands the game in: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

## License

MIT — see [LICENSE](LICENSE).
