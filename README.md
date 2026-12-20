# SCOOPFIRE — 9 sorties, 3 fronts, 2 refits, 6 houses

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/ragnardellinger/scoopfire/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/ragnardellinger/scoopfire/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

You are the water-bomber over a valley that is burning at last light.
Nine sorties before dark: skim the lake
low enough to fill your tank — too high and the scoop misses the water,
too low and the floats drag until the hull pays — then climb heavy and
drop the whole tank on one of three fire fronts before the flames eat
the six houses on the right bank. Wind drifts every drop sideways, so
watch the smoke lean and aim upwind. Put out a front to save its two
houses; between passes the fire spreads, the wind shifts, a new front
ignites, and the last one is a firewall at night. Every drop is a low
pass you chose.

Entry for the [make.fun best flight game bounty](https://make.fun/bounty/best-flight-game-20261220-1200).
Static desktop browser game, keyboard + mouse, no network, no assets —
everything is drawn and synthesised in code.

## Controls

| Input | Action |
| --- | --- |
| A / D or ← / →, mouse | Bank and line up the front |
| W / S or ↑ / ↓, mouse | Climb / descend into the skim band (3–15 m) |
| Space or click | Drop the tank |
| 1 / 2 / 3 | Choose a refit between fronts (big tank / fast scoop / repair) |
| Shift | Boost |
| P / H / M / R | Pause / help / mute / restart |
| Enter or click | Start, and fly again |

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Or open `game/index.html` directly in a desktop browser. To package the
entry dossier the way the grader does:

```sh
mkdir -p /tmp/scoop-out
MAKEFUN_OUTPUT_DIR=/tmp/scoop-out node main.ts
```

## Source map

- `game/src/main.js` — flight model, skim/drop loop, fire spread, win/lose
- `game/src/world.js` — valley, lake, fields, village, fire fronts
- `game/src/plane.js` — the water-bomber, spray arcs, water curtain
- `game/src/hud.js` — tank strip, prompts, title and debrief screens
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — oscillator engine, spray, splash and crackle
- `game/src/config.js` — tuning constants and palettes
