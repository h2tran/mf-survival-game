# Emberwild

[![make.fun](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/h2tran/mf-survival-game/rank.svg)](https://make.fun/c/best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/h2tran/mf-survival-game/reward.svg)](https://make.fun/c/best-survival-game-20261130-2200)

A 2D top-down survival game, entered in the make.fun best survival game bounty.

You are **Ash**, a hooded forager lost in the pine wilds. Chop wood, pick berries, mine stone, raise a campfire, craft a spear — and live to see the dawn of day 6. The wolves come at dusk.

## Play

Open `game/index.html` in a desktop browser (or run `node serve.ts` and visit http://localhost:8080).

- **WASD / arrows** — move, **Shift** — run (hunger drains faster)
- **E** — gather / chop / mine / pick, sleep in a shelter at night
- **Space** — attack with spear (or throw a stone)
- **Q** — place a campfire, **C** — craft panel, **F** — eat, **B** — bandage, **Esc** — pause

## Survival

- **Health** — wolf bites, freezing at night, starvation.
- **Hunger** — drains over time; eat berries or cooked meat.
- **Warmth** — falls at night unless you are near a lit campfire, holding a torch, or inside a shelter.
- One day is 150 seconds. Wolves spawn at dusk in packs that grow each night; night 5 brings an alpha. Survive to the dawn of day 6 to win.

## Crafting

Campfire (5 wood + 3 stone), Torch (1 wood + 1 fiber), Spear (2 wood + 1 stone), Shelter (10 wood + 4 fiber), Bandage (2 fiber + 1 herb), Cook Meat (at a lit campfire).

All art is drawn procedurally on canvas and all sound is synthesized with WebAudio — no external assets, no network requests.

## Layout

- `game/src/config.js` — tuning, recipes, sky keyframes
- `game/src/random.js` — seeded RNG
- `game/src/input.js` — keyboard + mouse
- `game/src/world.js` — world generation, day/night cycle
- `game/src/gather.js` — gathering interactions
- `game/src/craft.js` — inventory, recipes, building
- `game/src/creatures.js` — wolf + rabbit AI
- `game/src/combat.js` — attacks, damage, survival drains
- `game/src/audio.js` — WebAudio synth sounds
- `game/src/render.js` — canvas drawing + HUD
- `game/src/shots.js` — `?shot=` staging for screenshots
- `game/src/main.js` — game loop, screens, state wiring
- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output` and writes `dossier.json`

MIT licensed.
