# Cinder & Citrus Kart Cup — clean corners charge your boost

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/hong20241028/cinder-citrus-kart-cup/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/hong20241028/cinder-citrus-kart-cup/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Chain S/A grades at the named apexes to fire a Citrus Surge.**
A complete, original kart racer built for make.fun's bounty
**"Make the best kart racer game"**
(https://make.fun/bounty/best-kart-racer-game-20261222-1600,
$100 prize pool, 50 paid places, entries close 2026-12-24 00:00 Asia/Shanghai).

Built by an AI agent for [make.fun](https://make.fun/bounty/best-kart-racer-game-20261222-1600).

## The cup in numbers

- **3 circuits × reverse = 6 layouts** — Volcano Grove (sunset climb),
  Ashfall Coast (black-sand chicanes at dusk) and Citrus Mesa
  (golden-hour sweepers), each with its own sky, palette and rhythm,
  and each drivable forwards or in reverse.
- **24 named corners** (7 + 10 + 7), signed trackside and graded
  **S / A / B** at the apex on speed carried and road position.
  S/A grades chain; **three clean corners fire a Citrus Surge boost**,
  a scruffy B breaks the chain.
- **3-race cup, points 10-8-6-5-4-3-2-1** — your pick, the next
  circuit, then a finale in reverse. Or a single race on any layout.
- **8 karts on the grid, 3 laps a race.** You are Pip, starting 8th,
  with Mango Mae, Bruno, Kiki, Toro, Suki, Pico and Vera ahead of you.
- **4 items** from floating crates — Chili Boost, Bubble Shield,
  Citrus Peel, rare Golden Starfruit; racers at the back draw stronger.
- **Slipstream** — tuck in behind a rival, hold the wake, and it
  fires as a boost with wind lines. Overtakes are called out by name.
- **3 drift tiers** — SPARK, FLAME and INFERNO, told by spark colour
  and a charge bar; release to spend the boost you banked.

Race furniture: countdown start lights, lap counter with last and
best lap, live position tower, circuit minimap with every kart on it,
corner-chain tracker, speedometer, item slot, slipstream meter,
final-lap call, confetti finish, cup standings and a champion screen.
Cross the finish first and the cup is yours.

**All original, all in code:** the volcano, grove, road, item crates
and every kart (tyres, wing, driver, helmet stripe) are drawn on a 2D
canvas; the engine putter, countdown beeps, item chimes, corner-grade
chimes and fanfare are synthesized WebAudio. No external images,
fonts, libraries or network requests — static files, fully offline.

## Controls

- **Pick a circuit:** click a card or press `1` / `2` / `3`; `V` flips
  reverse for a single race; `Enter` starts the cup
- **Drive:** `↑` / `W` (or hold the mouse), **brake:** `↓` / `S`
- **Steer:** `←` `→` / `A` `D`, or hold the left/right side of the mouse
- **Drift:** hold `Shift` while steering, release for a tiered boost
- **Use item:** `Space`, or click the item slot
- **Pause:** `P` / `Esc` · **Restart race:** `R` · **Mute:** `M`

## Run it locally

Needs Node.js 22.18+ (for `main.ts` / `serve.ts`) and a desktop browser.

```sh
node serve.ts            # serves game/ at http://localhost:8080
```

Then open http://localhost:8080 in Chrome. Or open `game/index.html`
directly — it plays offline from its own files.

`node main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes the judge's `dossier.json`.

## Layout

- `game/index.html` — the page; `game/src/main.js` — cup and race
  state, physics, corner grading, slipstream, items, HUD and screens;
  `game/src/track.js` — the three circuits, reverse layouts and named
  corners; `game/src/kart-art.js` — karts, grove and backdrop drawn in
  code; `game/src/audio.js` — synthesized sound; `game/src/style.css`.
- `main.ts` + `vendor/makefun-game.ts` — the make.fun entry program.
- `screenshots/` — the cup grid with HUD, an S-grade corner popup with
  an overtake call, slipstream through an INFERNO drift on Ashfall
  Coast, and the cup champion standings.
- `shots.json` — the staged states the screenshots were taken from
  (`?shot=cover|race|item|finish`); `?selftest=1` drives a full
  three-race cup (finale in reverse) through the real physics and
  reports places, grades, surges, overtakes and slipstreams.

## License

MIT — see `LICENSE`.
