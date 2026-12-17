# Changelog

All notable changes to NIGHTWIRE. Versions follow semver; the Android versionCode is `major*10000 + minor*100 + patch`.

## [2.1.0] — 2026-12-17

### Added
- **Main menu** with four mode cards, profile strip (level, XP bar, credits), per-mode records, ARMORY button. Keyboard (← → / A D, Enter, U), gamepad (LB/RB, A) and touch.
- **BLACKOUT** (survival): endless waves in the Hafen from a deterministic wave director. Archetypes runner / crew / enforcer / heavy, heavies every 5th wave, HP scaling from wave 4, max-alive cap, staggered spawns at collision-checked points, intermission with heal + resupply, wave bonuses. Kill drops: ammo, med kit, frag; heavies drop a weapon cache that grants a locked gun for the run. Heat is frozen in this mode.
- **WIRE RUN** (time trial): 12 beam-marked targets across Hafen and Neon-Strip, running clock, +5 s per civilian hit, +15 s per down, GOLD/SILVER/BRONZE par times, best time saved.
- **NIGHT SHIFT** (free roam): the district without the story, banked XP for kills and time on shift.
- **Results card** for every mode: grade or medal, kills, headshots, accuracy, time, XP/credits, level progress, NEW BEST / LEVEL UP; PLAY AGAIN deploys straight back into the same mode. COLD CARGO books its clear on the end card (grade, XP, credits) and gets a MAIN MENU button. Pause menu gets **END SESSION**.
- **Profile and armory** (`localStorage` key `nightwire.profile.v1`, junk-tolerant): XP levels, credits, owned guns, 3-tier upgrades per gun (damage +8 %, mag +15 %, handling −8 % reload / −10 % spread per tier), frag carry upgrades.
- **Three new guns**: SPLICE-3 burst rifle (3-round burst), BRAKA-60 LMG (75-round mag, slower movement), HUSH-22 suppressed pistol (quiet, raises no Heat). Keys 6–8; locked guns are skipped when cycling.
- **KNOT frag grenade**: ballistic throw with wall and floor bounce, 1.6 s fuse, radial damage with line-of-sight check, self-damage, blast flash + light. Q / D-pad up / touch FRG; frag count on the weapon plate.
- **HUD**: mode line under the objective (wave + score, timer + par, kills + time), burst fire label.
- **Tests**: `npm run test:modes` (`src/modes/modes-selftest.mjs`): mode list, weapon defs (all 8 guns), burst trigger, wave specs 1–30, scoring, medals, grades, rewards, level curve, armory purchases and limits, upgrade math, profile storage round trip and junk input, run records. `scripts/smoke-browser.mjs --mode <id>` deploys into a mode.

### Changed
- Version 2.0.1 → **2.1.0** (Android versionCode 20001 → 20100).
- Enemy AI: NPCs take per-spawn HP, speed, damage and fire-rate overrides; hunters close in without line of sight; new helmeted "heavy" look; dead wave bodies are removed after 7 s; training dummies no longer start chasing you after being shot.
- The touch cluster only shows during a run (it used to cover the title screen).
- Title screen background: the referenced `title-harbor.jpg` never existed in the repo; it is now a real in-game render of the title camera.

### Fixed
- Wet-asphalt shader used `uRainAmount` without declaring it, so four materials failed to compile on every boot (the smoke test failed on `main` because of it).

### Known limits
- No real-device tests (Android, Windows, iOS Safari). Windows installers are unsigned. The APK is debug-signed.
- Optional photo textures (`/assets/tex/*.jpg` apart from the title image) and the KITE portrait are still not in the repo; procedural fallbacks are used.

## [2.0.1]
- Stability QA pass, Electron + Capacitor packaging, immersive and Ultra Spectrum passes (see `nightwire/docs/`).
