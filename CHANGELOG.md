# Changelog

All notable changes to NIGHTWIRE. Versions follow semver; the Android versionCode is `major*10000 + minor*100 + patch`.

## [2.6.0] — 2026-12-21 — 3-Phase Harbor Boss (WARDEN KRAUSE) & Tactical Cover/Flanking Enemy AI

### Added (branch `gameplay/boss-tactical-ai-v2.6-20261221`)
- **Tactical Enemy AI** (`src/ai/tacticalAI.mjs`, `src/characters/NPC.js`):
  - Pure deterministic cover selection & LOS-protection scoring behind containers, crates, walls, and pillars with anti-clumping occupied-spot penalties.
  - Full combat state machine (`advance` → `seek_cover` → `in_cover` with ducked posture → `peek_fire` controlled bursts → `flank` left/right arcs → `evade` dodging incoming KNOT FRAG grenades).
  - Squad role coordination (`suppressor`, `flanker_left`, `flanker_right`, `rusher`) and subtle diegetic `#ai-callout` cues (`FLANKING LEFT`, `GRENADE EVADE`, etc.).
- **3-Phase Harbor Boss — WARDEN KRAUSE // DOCK ENFORCER** (`src/ai/bossSystem.mjs`, `src/characters/archetypes.mjs`, `src/characters/NPC.js`, `src/modes/ModeDirector.js`, `src/ui/hud.js`, `src/style.css`):
  - Towering exo-armor 3D boss rig with wide armored pauldrons, glowing crimson tactical visor, shoulder-mounted launcher pod, and glowing chest reactor weak-point core (2.1× weak-point crit vs 0.78× heavy body armor).
  - **Phase I (100%–65% — Armored Advance):** Methodical heavy suppression; head/reactor crits stagger & flash the boss HUD.
  - **Phase II (65%–30% — Flank & Barrage):** Calls in tactical flankers and launches telegraphed shock-grenade barrages with pulsing crimson ground warning rings so the player can tactical-slide clear.
  - **Phase III (<30% — Overdrive Enrage):** Visor & reactor flare bright crimson with a 1.15 s red laser lock-on telegraph before a high-RPM suppression sweep; dramatic defeat reward (+2,500 Score, +600 CR).
  - Dedicated dark-glass top-center `#boss-hud` bar (Desktop & Mobile/APK responsive), spawning automatically on Survival boss waves and via `director.spawnBoss()`.
- **Self-tests & version**: added 2 new test groups in `modes-selftest.mjs` covering Tactical AI & 3-Phase Boss logic (19/19 groups passing); bumped `nightwire/package.json` to `2.6.0` (Android `versionCode` `20600`).

## [2.5.0] — 2026-12-21 — Noir Harbor Graphical Overhaul (Procedural PBR, Volumetric Lighting & Combat FX)

### Added (branch `visuals/graphical-overhaul-v2.5-20261221`)
- **Procedural PBR Material & Texture Overhaul** (`src/world/textures.mjs`, `src/world/props.mjs`, `src/world/city.mjs`):
  - Added procedural corrugated shipping container bump relief (`makeContainerBump`), weathered timber dockside cargo crates with industrial `DUISPORT // 09` stencils (`makeCrateTex`, `makeCrateBump`), tiled harbor water ripple bump maps (`makeWaterBump`), and radial charred bullet-impact scorch/pockmark decals (`makeScorchDecal`).
  - Fixed `makeNightEnv()` to populate the full 2048×1024 equirectangular noir harbor reflection environment, sharpening metallic & wet-asphalt reflections across the entire district.
- **Cinematic Noir Harbor Lighting & Atmosphere** (`src/world/props.mjs`):
  - Color-matched streetlamp glow halos (`glowCyan` for cool dock lamps, `glowWarm` for sodium-amber lamps) with scaled volumetric cones and richer harbor water reflections (`envMapIntensity: 1.95`).
- **Upgraded Combat & Full-Color 3D Weapon Visuals** (`src/fx/CombatFX.js`, `src/weapons/Viewmodel.js`):
  - Added a volumetric additive muzzle flash cone alongside dynamic muzzle point-lights and rising smoke wisps, boosted ricochet spark bursts, and upgraded surface bullet-impact decals to rotated radial scorch marks with quality-scaled pooling.
  - Enhanced PBR specular/environment sheen on all 8 full-color multi-tone 3D weapons and the 3D WIRE AXE (strictly preserving v2.4.1 multi-tone colors).
- **Quality Scaling & Self-Tests** (`src/fx/graphicsV25.mjs`, `src/modes/modes-selftest.mjs`):
  - Added pure Node-safe tier scaling (`GRAPHICS_V25_TIERS` across ULTRA / HIGH / MEDIUM / MOBILE) and a dedicated v2.5 test group (17/17 groups passing); bumped `nightwire/package.json` to `2.5.0` (Android `versionCode` `20500`).

## [2.4.1] — 2026-12-21 — Full-Color Multi-Tone Vector Weapon Set & Restored Multi-Tone 3D Weapons

### Changed (branch `style/silhouette-weapons-v2.4-20261221`, updates PR #8)
- **Full-color multi-tone flat-vector SVG weapon set** (`src/weapons/weaponIcons.mjs`, `docs/images/weapons/*.svg`): upgraded all 10 weapon icons from monochrome `#0B1F16` / `currentColor` to crisp, cohesive multi-tone tactical color blocks while keeping the exact 45° diagonal cutout shapes and negative-space mechanical seams — `vpr9` (slate + titanium + cyan holo + brass mag window), `rh47` (walnut wood + blued gunmetal + Bakelite rust-orange curved mag), `kestrel` (two-tone stainless slide + charcoal frame + amber tritium + cyan-white light), `haul12` (walnut stock & 8-rib walnut pump + blued steel dual barrel + silver port + red 12G accent), `nord6` (olive-drab & tan chassis + emerald scope lens + brass hardware), `splice3` (urban navy-slate + coyote-tan + crimson reflex), `braka60` (olive ammo box + brass belt + amber heat accent), `hush22` (FDE tan frame + black slide + tungsten suppressor with teal ring + green tritium sights), `axe` (warm hickory wrapped handle + forged gunmetal head + bright brushed steel cutting edge), and `frag` (military olive segmented body + gold pin + steel spoon + yellow tactical band).
- **Dark-glass HUD & Armory weapon plates** (`src/style.css`): replaced the light monochrome stencil badges with sleek dark tactical plates (`#0c1218` with subtle cyan border glow and drop-shadowed SVGs) so the full-color icons pop vividly in the HUD weapon plate, weapon-slot strip, KNOT FRAG counter, and Armory cards.
- **Multi-tone 3D weapon & WIRE AXE PBR colors** (`src/weapons/Viewmodel.js`): removed the uniform `#0B1F16` monochrome tint and restored/enhanced distinct PBR materials matching every colored SVG icon (walnut wood stocks/forends, Bakelite mag, stainless KESTREL slide, olive/tan chassis, brass belt rounds, warm hickory handle + bright steel blade on WIRE AXE).
- **Tests & version**: updated `modes-selftest.mjs` to assert all 10 weapon icons carry `>= 4` distinct hex fill colors and no `currentColor`; bumped `nightwire/package.json` to `2.4.1` (Android `versionCode` `20401`).

## [2.4.0] — 2026-12-21 — Monochrome Silhouette Weapon Style, Stencil Icon Set & Tactical Hatchet

### Added (branch `style/silhouette-weapons-v2.4-20261221`, builds on v2.2.0 & v2.3.0)
- **Bespoke 10-icon monochrome silhouette weapon SVG set** (`src/weapons/weaponIcons.mjs`, `docs/images/weapons/*.svg`): crisp 45° diagonal flat monochrome negative-space stencil icons (`#0B1F16` / `currentColor`) with razor-sharp cutout seams for ejection ports, trigger guards, segmented shrouds/ribs, optics, suppressors and magazines — covering `vpr9`, `rh47`, `kestrel`, `haul12`, `nord6`, `splice3`, `braka60`, `hush22`, `axe` (WIRE AXE), and `frag` (KNOT FRAG).
- **HUD & Armory stencil integration** (`index.html`, `src/ui/hud.js`, `src/ui/menu.js`, `src/style.css`): active weapon silhouette badge (`#w-icon`), owned weapon slot strip (`#w-strip`), compact KNOT FRAG icon in the HUD, and crisp silhouette weapon badges on every Armory card (all 8 guns, KNOT FRAG, and WIRE AXE).
- **3D Tactical Hatchet (WIRE AXE) & HAUL-12 refinement** (`src/weapons/Viewmodel.js`, `src/weapons/defs.js`): upgraded melee viewmodel to a dark-emerald tactical hatchet with pommel seam, handle, bearded curved blade and rear poll; refined HAUL-12 with 8-rib segmented pump forend, buttpad seam and recessed ejection port; harmonized all 8 3D weapons with a subtle `#0B1F16`-inspired dark-emerald gunmetal finish.
- **Self-tests & version**: added unit tests for all 10 silhouette SVG icons (16 test groups total in `modes-selftest.mjs`); bumped `nightwire/package.json` to `2.4.0` (Android `versionCode` `20400`).

## [2.3.0] — 2026-12-20 — Sculpted 3D Weapons, Tactical Enemy Characters & Physical Bullets

### Added (branch `visuals/weapons-enemies-bullets-v2.3-20261220`, builds on v2.2.0)
- **8 distinct 3D weapon designs** (`src/weapons/weaponSpecs.mjs`, `src/weapons/Viewmodel.js`, `src/weapons/WeaponSystem.js`): every gun now has its own sculpted silhouette, PBR material contrast (parkerized gunmetal, brushed steel, polymer, walnut wood, brass), Picatinny rails, trigger guards, optics/sights with glowing reticles, and reciprocating `bolt` / slide & `pump` animation:
  - `VPR-9` (SMG): holographic optic with cyan reticle, perforated shroud, angled stick mag, vertical grip, folded wire stock.
  - `RH-47` (Rifle): wood handguard & stock, gas tube, slant brake, curved banana magazine, steel charging handle.
  - `KESTREL` (Sidearm): serrated reciprocating slide, under-rail tactical light, 3-dot tritium sights.
  - `HAUL-12` (Shotgun): barrel + underbarrel tube, perforated heat shield, cycling ribbed walnut pump forend.
  - `NORD-6` (DMR): long fluted barrel, multi-baffle brake, vented free-float handguard, magnified scope with turrets, folded bipod, cheek riser.
  - `SPLICE-3` (Burst Carbine): sleek carbine shroud, reflex optic, angled foregrip, burst status bar.
  - `BRAKA-60` (LMG): top carry handle, perforated barrel shroud, ammo box with visible brass belt feed links, bipod.
  - `HUSH-22` (Suppressed Pistol): cylindrical baffled suppressor with machined cooling rings, raised suppressor-height tritium sights.
- **Upgraded enemy characters & archetype gear** (`src/characters/archetypes.mjs`, `src/characters/NPC.js`, `makeWorldGun`): distinct bone-parented tactical gear per archetype — `runner` (hood, respirator mask, sling rig, SMG), `crew` (beanie, plate carrier with 3 mag pouches, belt/holster, rifle), `security` Enforcer (ballistic helmet, glowing cyan visor, comms earpieces, plate carrier, shoulder pauldrons, knee pads, rifle), `heavy` Juggernaut (layered chest/back armor, collar guard, faceplate + glowing amber visor slit, heavy pauldrons, LMG). Enemies now fire visible incoming 3D bullets and muzzle flashes from the actual weapon barrel tip.
- **Physical 3D bullets, caliber ballistics & surface FX** (`src/weapons/ballistics.mjs`, `src/fx/CombatFX.js`): flying 3D glowing bullet projectiles with caliber-specific velocity, color, thickness, subtle gravity arc, LMG every-3rd-round tracer cadence, faint subsonic suppressed rounds, metallic surface ricochets, muzzle smoke wisps, and caliber-accurate brass casings vs. red 12-gauge shotgun shells.
- **Self-tests & version**: added deterministic tests for all 8 weapon specs, enemy archetypes, and ballistics (15 test groups total in `modes-selftest.mjs`); bumped `nightwire/package.json` to `2.3.0` (Android `versionCode` `20300`).

## [2.2.0] — 2026-12-20 — Realism, Animation, Shooting Movement, Combos & Side Contracts

### Added (v2.2.0 realism pass — branch `realism/v2.2-20261220`)
- **Smooth stance & tactical slide** (`src/player/Stance.js`, `src/player/FPSController.js`, `src/weapons/anim.mjs`): crouch height and eye level now interpolate smoothly instead of snapping; pressing Crouch (`C` / `Ctrl`) while sprinting on ground triggers a 0.62 s tactical slide with forward momentum boost, low camera drop, tactical roll, slide weapon cant (`slidePose`), and smooth friction decay into crouch.
- **Tactical vs. empty reload & airborne spread** (`src/weapons/handling.mjs`, `src/weapons/WeaponSystem.js`, `src/weapons/anim.mjs`): reloading with a round still chambered skips the bolt rack and finishes 18 % faster; empty reloads play an extra bolt-rack / slide-release impulse in `reloadPose`. Jumping/falling now blooms weapon spread (`movementSpreadScale` airborne multiplier, tempered in ADS).
- **Viewmodel polish** (`src/weapons/FPArms.mjs`, `src/weapons/WeaponSystem.js`): smooth continuous `adsBlend` tightening on arm sway/bob, dual-frequency organic idle breathing, and a left-hand KNOT frag throw dip/flick (`throwPose`).
- **Character & NPC animation** (`src/characters/HumanAnimator.mjs`, `src/characters/NPC.js`): smooth damped locomotion blend (`moveBlend`) eliminating idle/walk foot snapping, NPC upper-body firing recoil kick (`fireKick`), and four seeded deterministic death-fall resting poses (`DEATH_VARIANTS`) with faster headshot snap-back.
- **Wet-street rain splashes & bouncing brass** (`src/fx/Weather.js`, `src/fx/CombatFX.js`): soft radial-gradient raindrop splashes around the player (tier-scaled, off in reduced FX) and 3-axis tumbling shell casings that bounce off the floor instead of falling through.
- **Self-tests & build fix**: fixed misplaced root `src/` files from `4903d9e`, restored `npm test` green in `nightwire/` (14 test groups covering slide, throw, tactical/empty reload, airborne spread, and smooth stance), and bumped `nightwire/package.json` to `2.2.0` (Android `versionCode` `20200`).

### Included from PR #4 & PR #5 (merged into `main`)

### Added
- **Kill-streak combo** (`src/modes/combo.mjs`, pure): kills chained inside 4.5 s build DOUBLE TAP → TRIPLE WIRE → QUAD CIRCUIT → OVERDRIVE → BLACKOUT RAMPAGE → NIGHTWIRE, multiplying kill score 1.25×–3× in every mode. HUD mode line shows streak, multiplier and countdown; milestones toast once with a rising confirm chime; best streak + streak score bonus land on the results card / story end card; the booking pays a capped streak XP/credit bonus through `rules.rewards` and lifts the grade a little. Death/down drops the chain.
- **Weapon handling feel** (`src/weapons/handling.mjs`, pure): per-class sprint-to-fire readiness (sprint carries the gun low, no ADS, spread penalty decays as the gun comes up, sprint pose in `anim.mjs`), movement spread bloom steadied by ADS/crouch, per-class ADS movement speed, per-class damage falloff with range, and per-class recoil-recovery share/rate replacing the single global values.
- **Enemy reactions** (`src/characters/reactions.mjs`, pure): flinch/stagger thresholds by damage, headshot and cause; stagger stops movement and interrupts the trigger; suppression builds under sustained fire and decays, sagging aim, slowing the trigger, widening spread and slowing movement. Archetype mass scales it (heavies shrug off, runners fold); civilians/dummies unaffected.
- **Eight new side contracts** (16 total): DEAD EYE accuracy (65 %, 30+ shots), WIRE STREAK ×5, OVERDRIVE ×8, SCORE CHASER / HIGH VOLTAGE score, PAR BREAKER fast clear, STILL STANDING no-down clear, LONG SHIFT 5-minute free roam. Completions latch mid-run, so a later accuracy dip never un-pays a toast.
- **Cinematic FX curves** (`src/fx/cine.mjs`, pure) + tier fields `storm` / `neonPulse` / `particleCap` / `hurtPulse`: double-strike lightning flash with distant thunder (tier-scaled, off with motion off / reduced FX, base light always restored), slow neon breathing on top of the mains hum, tier-scaled damage vignette in the post pass, and live-particle pool caps per tier (ULTRA 160 … MOBILE 64, reduced FX a third) including the casing cap. Advisory `suggestTier` helper with hysteresis dead zone in `Quality.js`; explicit quality picks still win.
- **Audio**: streak milestone confirm tones (pitch climbs with the chain) and distant thunder after lightning, both on the existing synth patterns.
- **Tests**: combo chain/multiplier/milestone/reward, new contract kinds + latching, handling curves, reaction thresholds and grade/reward booking in `modes-selftest.mjs`; combo profile fields, tier ordering, `suggestTier` and cine curves in `quality-selftest.mjs`.
- **Side contracts**: every run in every mode carries two optional objectives (VISOR WORK headshots, KNOT TIED frag kills, WIRE KNIFE melee kills, BODY COUNT, HOLD THE QUAY wave 5, CLEAN HANDS no-penalty clear, GHOST SHIFT, COLD OPEN), rotated deterministically by profile run count (`src/modes/contracts.mjs`, pure). Progress rides on the HUD mode line, completion toasts once per contract, and the bonus XP/credits are booked through `rules.rewards` and shown on the results card / story end card.
- **Kill feedback**: kill hitmarker (amber, longer) distinct from hit/headshot markers, brief hitstop on kills (longer on headshots, quality-scaled, off with motion off / reduced FX), and a directional damage arc showing where the shot came from.
- **Shooting animation** (`src/weapons/anim.mjs`, pure curves): exponential recoil kick with recoil-pattern roll, staged reload pose (mag drop/hang/seat-tap, gun dip/roll, support-hand timing), weapon-raise after a switch, and a smooth ADS blend driving gun position, spread and FOV together.
- **Tests**: side-contract selection/progress/bonus and animation-curve assertions in `modes-selftest.mjs`; cinematic profile fields and tier ordering in `quality-selftest.mjs`.

### Changed
- **Graphics realism, tier-gated**: new profile fields `wetEnv` / `bgBlur` / `shadowSoft` / `muzzle` / `cinematic`. Wet/glossy materials get an extra environment-reflection boost, anisotropy now applies to all texture slots (normal/roughness/metalness/emissive/AO/bump), scene environment intensity and background sharpness follow the preset, shadow radius/normal-bias tuned per tier, wet-asphalt env/clearcoat scale with the tier instead of fixed values.
- Muzzle flash sprite and point light fall off together and scale with the tier; the suppressed HUSH-22 flashes dimmer and shorter-ranged. Sprint/ADS FOV follows the ADS blend; shot FOV punch and trauma scale with the cinematic factor.

### Fixed
- Combat impact particle pools (sparks/blood/grit) were emitted on every hit but never updated, so they hung frozen; they now integrate and fade.
- README now shows the existing `docs/images/phone-menu.jpg` capture (the only screenshot not yet used) with an honest caption; no new screenshots were fabricated for this pass.

### Known limits
- Unreleased: no version bump, no new downloads, no new screenshots (captures need a built run). Self-tests were extended but these passes were authored without executing the game (AUTHORED / NOT_RUN); verify with `npm test` and a smoke run before release. Balance values (streak window/multipliers, falloff, stagger thresholds, lightning cadence) are first-pass numbers that need a played run to tune.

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
