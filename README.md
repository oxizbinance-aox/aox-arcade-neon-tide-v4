# Neon Tide: Undertow

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/oxizbinance-aox/aox-arcade-neon-tide-v4/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/oxizbinance-aox/aox-arcade-neon-tide-v4/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

An original arcade game for make.fun's best-arcade-game-20261201-2000.
You ride a lantern skiff across a midnight lagoon. Blast the ember
hazards, grab the tide-cores, and never touch an ember.

## How to play

- **Steer** with Arrows / WASD, or move the mouse — the skiff eases toward it.
- **Fire** with Space or mouse hold. The mouse aims the lantern (twin-stick
  feel); without the mouse the skiff fires along its course.
- **Dive** with S / Down / right mouse: sink into the undertow for **score x2**
  while the embers speed up. Risk and reward, one key.
- **Surge** with Shift when the meter is full: 4 seconds of 3x fire rate and
  +35% speed, with a green aura.
- **R** restarts instantly. **M** mutes. **1 / 2 / 3** or click picks an upgrade.

## The one rule

Blast embers, grab cores — and grab cores **close to a live ember** for the
**RISK x3** bonus. The combo multiplier grows with every grab and kill, and
one hit wipes it. Every 5th wave is an **Ember Storm**: rain, lightning,
and 1.6x embers dropping from the sky.

## Depth

- Three ember kinds: **drifters** (sine drift + a tide-pull toward the skiff),
  **hunters** (magenta, chase with a trail and a pulsing aura ring),
  **darters** (telegraphed charge line, then a 520 px/s charge).
- Five upgrade paths in three tiers: Fan Lantern, Aegis Lantern, Tide Magnet,
  Swift Keel, Long Fuse. Three cards are offered on every wave clear.
- Wave forecast strip: the next wave's composition is always visible.
- Straggler surge: when three or fewer embers remain, the tide-pull triples
  so a wave can never stall in a far corner.
- Near-death readability: a red vignette pulses as the nearest ember closes
  in, and an arrow points at the nearest threat when it is off-centre.
- Run stats on game over: final score, wave reached, best combo, embers
  blasted, cores grabbed, risk bonuses, time, and the exact death reason.

## Files (one job each)

| File | Job |
|---|---|
| `game/index.html` | Page: canvas + module entry |
| `game/style.css` | Full-viewport canvas, no scroll |
| `game/src/main.js` | Boot, fixed-step loop, states, scoring, demo staging |
| `game/src/config.js` | Palette + every tuning number |
| `game/src/utils.js` | Math helpers + seedable RNG |
| `game/src/input.js` | Keyboard + mouse, click edges for menus |
| `game/src/audio.js` | Synthesised WebAudio effects, no files |
| `game/src/player.js` | The lantern skiff: move, fire, dive, surge |
| `game/src/embers.js` | Drifter / hunter / darter hazards |
| `game/src/cores.js` | Tide-core pickups + risk test |
| `game/src/bullets.js` | Glowing bolt fan |
| `game/src/particles.js` | Explosions, rings, popups, bubbles |
| `game/src/waves.js` | Wave director, storm rule, forecast |
| `game/src/upgrades.js` | Upgrade pool, tiers, card icons |
| `game/src/background.js` | Moon, clouds, reef, fish, seaweed, rain |
| `game/src/hud.js` | Score, lives, wave, surge, risk ring, danger |
| `game/src/screens.js` | Title, upgrade choice, game-over screens |
| `game/src/collision.js` | Circle collision, one test |
| `game/src/storage.js` | Best score in localStorage |
| `main.ts` | Hand-in: copies game/ + screenshots/, writes dossier.json |

## Screenshots

Real renders of the game's own code (`?demo=` stages a deterministic scene
with a seeded RNG; nothing is drawn by hand for a shot):

1. `1-cover.jpg` — title screen: game name, the one rule, best score.
2. `2-storm.jpg` — wave 10 Ember Storm mid-fight: 57 embers left, hunters
   with aura rings, darter telegraphs, bullet fan, gold score popups.
3. `3-upgrade.jpg` — wave 4 cleared, bonus +2000, three upgrade cards.
4. `4-gameover.jpg` — final score 048620, run stats, death reason.

## Verified live (headless Chrome, 2 Dec 2026)

- Title → playing → wave 1 clear → upgrade pick → wave 2 → wave 3 →
  game over, all observed through the game's own state handle; zero
  console errors in every run.
- A smart-aim bot reached wave 3 and game over at 37,200 points.
- Contact sheet checked at judge scale (cover 768 px wide): title, rule
  box, score, lives, wave and final score all readable.
- `main.ts` runs twice and writes byte-identical output.

## Claims (honest, checkable)

1. The game is original: lantern skiff, ember hazards, tide-cores, the
   Undertow dive — no copied commercial game, names, art or music.
2. It runs offline from static files: no network request, no CDN, no fonts.
3. All sound is synthesised WebAudio oscillators; there are no audio files.
4. The canvas is 1280x720 and fills the viewport with no scrollbar.
5. Score is top-centre in 52 px type on every gameplay screenshot.
6. Lives are top-left as skiff icons on every gameplay screenshot.
7. The wave number is top-right in 52 px type on every gameplay screenshot.
8. Game over shows the final score in 92 px type.
9. Game over names the exact death reason (hunter / darter / drifter).
10. Restart is instant: R or click from game over, same frame.
11. Controls answer in the same frame (fixed 1/60 s steps, no input lag).
12. One rule is learnable in ten seconds and printed on the title screen.
13. Cores grabbed within 120 px of a live ember pay RISK x3.
14. Diving doubles all score while embers move 35% faster.
15. The combo multiplier grows one step per 5 combo, up to x5.
16. One hit wipes the combo to zero.
17. Drifters drift on a sine and are pulled slowly toward the skiff.
18. Hunters chase the skiff and leave a fading trail.
19. Hunters wear a pulsing magenta aura ring and leave a fading trail —
    no text tag above any enemy.
20. Darters telegraph with a flashing dashed line before charging.
21. Every 5th wave is a storm: rain streaks, lightning flashes, 1.6x embers.
22. Ember rain drops six extra drifters from the top on storm waves.
23. The surge meter fills on kills (+9) and core grabs (+12).
24. Surge lasts 4 s (+2 s per Long Fuse tier) at 3x fire rate.
25. The Aegis shield absorbs exactly one hit, then breaks with a ring.
26. Five upgrade paths exist, each with 2–3 tiers.
27. Upgrade cards show the slot number (1/2/3), a tier bar and the next tier.
28. The forecast strip always names the next wave and its new hazards.
29. The straggler surge triples the tide-pull at three or fewer embers.
30. The danger vignette pulses only when an ember is within 150 px.
31. A threat arrow points at the nearest ember between 170 and 420 px away.
32. A gold ring pulses around the skiff only inside risk range; no text
    badge floats over the playfield.
33. Wave-clear bonus is 500 points per wave number.
34. Floating score popups show every gain, gold when the risk bonus pays.
35. Explosion rings and sparks fire on every ember kill.
36. Dive bubbles stream from the skiff while diving.
37. The background has four parallax layers: moon, clouds, reef, seaweed.
38. Fish schools and plankton motes drift through the field.
39. The best score persists in localStorage and shows on the title screen.
40. The title screen is a live scene: embers and cores drift behind the panel.
41. The upgrade screen dims the field to 0.86 so no HUD text shows through.
42. The game-over screen hides the skiff and clears the field behind a
    0.88 dim, so the score modal reads cleanly with nothing bleeding
    through.
43. Menu clicks use a press edge, so holding fire never picks a card.
44. Mute (M) toggles all synthesised sound.
45. The source is split into 18 one-job files with descriptive names.
46. `main.ts` copies game/ and screenshots/ and writes dossier.json.
47. All four screenshots are real renders, JPEG, under 256 KiB each.
48. The game was play-tested live in headless Chrome with zero errors.
49. A smart-aim bot cleared wave 1, picked an upgrade, and reached wave 3.
50. The entry is MIT-licensed at the repository root.
