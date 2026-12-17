# NIGHTWIRE 2.1 — Modes, Armory, Frags

Design and implementation notes for the 2.1 expansion. Player-facing overview: [../../README.md](../../README.md).

## Flow

`title (MainMenu) → DEPLOY → ModeDirector.start(id) → play → finish() → results card → PLAY AGAIN (reload + autodeploy) | MAIN MENU (reload)`

Returning to the menu reloads the page on purpose: the world, NPCs, campaign and heat are built once in `Game`'s constructor, and a reload is the one reset that cannot leave state behind. PLAY AGAIN stores `nightwire.autodeploy` in sessionStorage and the menu deploys straight away.

## Modules

| File | Role |
|---|---|
| `src/modes/rules.mjs` | Pure rules: `MODES`, `ARCHETYPES`, `waveSpec(n)` (seeded, deterministic), scoring, `contractMedal`, `gradeRun`, `rewards`, `formatTime` |
| `src/modes/progression.mjs` | Profile (`nightwire.profile.v1`), `normalizeProfile`, level curve, `buyWeapon` / `buyUpgrade` / `buyFrag`, `applyUpgrades`, `recordRun` |
| `src/modes/ModeDirector.js` | Runtime per mode: survival waves + drops, contract targets + beacons + penalties, free roam, stats, results card |
| `src/ui/menu.js` | Mode cards, profile strip, armory panel |
| `src/weapons/Grenades.js` | KNOT frag physics and blast |
| `src/modes/modes-selftest.mjs` | Node self-test for everything pure above |

## Balance numbers (2.1.0)

- Waves: count `min(26, 3 + 2n)`; runners from wave 2 (~30 %), enforcers from wave 3 (~28 %), random heavies from wave 6 (~6 %), plus `min(4, n/5)` heavies on every 5th wave. HP × `1 + 0.06·max(0, n−3)`. Max alive `min(9, 4 + n/2)`. Intermission 8 s (12 s after a boss wave).
- Wave enemies hit for 50 % of story-crew damage and pull the trigger 1.8× less often (several shoot at once).
- Score: runner 80, crew 100, enforcer 140, heavy 300, +50 headshot; wave bonus 250 (+25·n), 600 on boss waves.
- WIRE RUN par: GOLD ≤ 150 s, SILVER ≤ 220 s, BRONZE ≤ 320 s (penalties included).
- Rewards: 20 XP / 15 CR per kill, +10 XP / +5 CR per headshot; survival +60 XP per cleared wave and score/10 CR; contract clear +250…900 by medal; story clear +1200 XP / +1000 CR; free roam +1 XP per 6 s (max 300).
- Level L needs `250·L·(L−1)/2` XP in total.

## What was verified

- `npm test` (quality, layout, modes, build-config self-tests).
- Headless Chrome playthrough script (outside the repo): BLACKOUT to wave 2 with scripted aim (kills, frags, drops, weapon cache + key switch, death → results → PLAY AGAIN), WIRE RUN 12/12 with scripted teleport + aim (results, medal, best time saved), NIGHT SHIFT → END SESSION → results, armory purchase + upgrade applied to the live weapon, story deploy via Enter.
- Not verified: real touch hardware, real gamepads, Safari, long survival runs past wave ~3, balance by human players.
