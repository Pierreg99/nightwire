<p align="center"><img src="docs/images/banner.jpg" alt="NIGHTWIRE title screen" width="100%"></p>

<h1 align="center">NIGHTWIRE</h1>

<p align="center">
  <b>Tactical first-person shooter in a rain-soaked night city.</b><br>
  Neo-Duisburg, Rhein-Ruhr district · Three.js + Vite · Browser, Windows, Linux, Android<br>
  <a href="https://github.com/Pierreg99/nightwire/releases/latest"><b>Download v2.4.0</b></a> ·
  <a href="#game-modes">Modes</a> ·
  <a href="#arsenal">Arsenal</a> ·
  <a href="#controls">Controls</a> ·
  <a href="#build-from-source">Build</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

<p align="center"><img src="docs/images/menu.jpg" alt="Main menu with the four game modes" width="88%"></p>

NIGHTWIRE puts you in the boots of **Wire**, a fixer working for the handler **KITE** in a fictional Rhein-Ruhr harbour district: the Hafen with its cranes and Warehouse 09, the magenta-lit Neon-Strip, and the Plattenbau courtyard with safehouse Wohnung 4B. Version 2.1 turns the vertical slice into a full game loop: **menu → mode → play → results → back**, with four modes, an armory with unlocks and upgrades, frag grenades and a persistent profile.

All art, characters and audio are procedural or made for this project. No licensed maps, logos or music.

## Game modes

| | Mode | What you do | Ends when | Record |
|---|---|---|---|---|
| 🎬 | **COLD CARGO** · Story | KITE's job: get into Warehouse 09, take the VIP package, raise the Heat, extract through Wohnung 4B or the dock boat. | You extract (or END SESSION) | Clears, Dock-Wear unlock |
| 🌑 | **BLACKOUT** · Survival | The Hafen grid goes down. Endless waves: runners, crews, armoured enforcers and, every fifth wave, heavies. Waves heal and resupply you; kills drop ammo, med kits, frags and weapon caches. | You flatline | Highest wave + score |
| ⏱️ | **WIRE RUN** · Time trial | 12 targets marked with magenta beams across the Hafen and the Neon-Strip. Clock runs from deploy. Hitting a civilian costs +5 s, going down +15 s. | All 12 targets down | Best time, GOLD ≤ 2:30 · SILVER ≤ 3:40 · BRONZE ≤ 5:20 |
| 🌃 | **NIGHT SHIFT** · Free roam | No contract: the whole district, vehicles, phone, radio, NPCs and live Heat with every gun you own. | Pause → END SESSION | Most kills |

Every run ends on a results card with grade (S–D, or the medal in WIRE RUN), kills, headshots, accuracy, best kill streak and time, then pays out **XP** (levels) and **credits** (armory). Every run also carries **two side contracts** — sixteen optional objectives like VISOR WORK (5 headshots), KNOT TIED (3 frag kills), DEAD EYE (65 % accuracy), WIRE STREAK (best streak ×5) or CLEAN HANDS (clear with no penalties) — rotated per run, tracked on the HUD line under the objective, latched once completed, and paid as bonus XP/credits on the results card.

<table>
<tr>
<td width="50%"><img src="docs/images/blackout.jpg" alt="BLACKOUT: a KNOT frag going off next to a crew member on wave 1"><br><sub><b>BLACKOUT</b> — a KNOT frag goes off next to a wave-1 crew member, BRAKA-60 in hand.</sub></td>
<td width="50%"><img src="docs/images/wirerun.jpg" alt="WIRE RUN: magenta target beams over the harbour"><br><sub><b>WIRE RUN</b> — magenta beams mark the 12 targets; the clock is already running.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/results.jpg" alt="Results card after a BLACKOUT run"><br><sub><b>Results</b> — grade, stats, XP and credits, then play again or back to the menu.</sub></td>
<td width="50%"><img src="docs/images/armory.jpg" alt="Armory with the new unlockable weapons"><br><sub><b>Armory</b> — unlock SPLICE-3, BRAKA-60 and HUSH-22, upgrade every gun in three tiers, carry more frags.</sub></td>
</tr>
</table>

## Cinematic pass (unreleased, on `main` after review)

A realism and gun-feel pass on top of 2.4.0 — no new release download yet:

- **Graphics realism, tier-gated** (ULTRA → MOBILE / APK): wet and glossy surfaces get a stronger environment-reflection boost so neon pools on the street, every texture slot (normal/roughness/metalness, not just colour) gets the tier anisotropy, image-based lighting and sky sharpness follow the preset, and shadow softness is tuned per tier. ACES tone mapping, height fog, GTAO, bloom and lens rain from earlier passes stay.
- **Shooting animation**: exponential recoil kick with pattern roll, staged reload (mag drops, hangs, seats with a tap; support hand follows), weapon-raise on switch, smooth ADS blend driving gun pose, spread and FOV together, muzzle flash and light that fall off together (dimmer for the suppressed HUSH-22), and impact particles that now actually integrate.
- **Cinematic feedback**: brief hitstop on kills (a touch longer on headshots), kill hitmarker distinct from the hit/headshot markers, directional damage arc, sprint/ADS FOV — all scaled by quality tier and off with motion off / reduced FX.
- **Side contracts**: two rotating optional objectives per run in every mode (see Game modes), with HUD progress, completion toast and bonus payout on the results card.

## Combo pass (unreleased, on `main` after review)

A gameplay + cinematic pass on top of the cinematic pass — still no new release download and no new captures:

- **Kill-streak combo**: kills chained inside 4.5 s build a streak (DOUBLE TAP → TRIPLE WIRE → QUAD CIRCUIT → OVERDRIVE → BLACKOUT RAMPAGE → NIGHTWIRE) that multiplies kill score up to 3×, rides on the HUD mode line with its countdown, toasts + chimes on each milestone, and pays a capped XP/credit bonus at booking. Death drops the chain; the best streak lands on the results card.
- **Weapon handling feel**: sprint carries the gun low (no ADS) and accuracy returns on a per-class sprint-to-fire curve; movement blooms hip spread, ADS and crouch steady it; ADS slows movement per weapon class; damage falls off with range per class; recoil-climb recovery share/rate is per class instead of one global value.
- **Enemy reactions**: light hits flinch, heavy/headshot hits stagger and interrupt the trigger, sustained fire suppresses — aim sags, shots come slower and wider, movement turns cautious. Heavies shrug off what folds a runner; civilians and dummies never stagger.
- **Quests**: eight new side contracts (16 total) — accuracy, streak, score, fast-clear, no-down and long-shift kinds on the same run stats, latched once completed so a later dip never un-pays a toast.
- **Graphics/cinematic, tier-gated**: double-strike lightning with distant thunder (rarer/weaker on lower tiers, off with motion off / reduced FX), slow neon breathing, tier-scaled damage vignette, and live-particle pool caps per tier. An advisory tier-suggestion helper (hysteresis dead zone) joins the quality profiles; the player's explicit pick still wins.

## Arsenal

The five slice guns are always in your kit (keys 1–5). The three armory guns (keys 6–8) are bought with credits, or found for one run in a BLACKOUT weapon cache (heavies drop one).

| Key | Weapon | Class | Fire | Damage | RPM | Mag | Range | How to get |
|---|---|---|---|---|---|---|---|---|
| 1 | **VPR-9** | SMG | Auto | 17 | 820 | 30 | 70 m | Starter |
| 2 | **RH-47** | Assault rifle | Auto | 24 | 620 | 30 | 110 m | Starter |
| 3 | **KESTREL** | Sidearm | Semi | 34 | 280 | 12 | 60 m | Starter |
| 4 | **HAUL-12** | Shotgun | Pump, 8 pellets | 8 × 11 | 78 | 6 | 28 m | Starter |
| 5 | **NORD-6** | Marksman | Semi | 46 | 200 | 10 | 160 m | Starter |
| 6 | **SPLICE-3** | Burst rifle | 3-round burst | 27 | 900 | 24 | 120 m | Armory · 1 200 CR |
| 7 | **BRAKA-60** | Light machine gun | Auto, slower movement | 22 | 700 | 75 | 100 m | Armory · 2 200 CR |
| 8 | **HUSH-22** | Suppressed pistol | Semi, **raises no Heat** | 29 | 360 | 15 | 55 m | Armory · 800 CR |
| G / V | **WIRE KNIFE** | Melee | — | 55 | — | — | 1.9 m | Always |
| Q | **KNOT FRAG** | Throwable | 1.6 s fuse, bounces | up to 210 | — | carry 2 (+2 via armory) | 6.5 m radius | Always; +1 per cleared wave, frag drops |

Headshots do 1.8× damage. **Upgrades** (per gun, three tiers each, 400 / 900 / 1 600 CR): *Damage* +8 % per tier, *Mag* +15 % per tier, *Handling* −8 % reload and −10 % spread per tier.

### Enemies (BLACKOUT)

| Archetype | HP (wave 1–3) | Behaviour |
|---|---|---|
| Runner | 45 | Fast, light damage, from wave 2 |
| Crew | 70 | The backbone of every wave |
| Enforcer | 115 | Helmeted security, from wave 3 |
| Heavy | 280 | Slow, armoured, hits hard; every 5th wave and random from wave 6; always drops a weapon cache |

From wave 4 enemy HP grows 6 % per wave. All of them hunt you around cover instead of waiting for line of sight.

## Mobile, tablet and gamepad

<table>
<tr>
<td width="50%"><img src="docs/images/phone-menu.jpg" alt="Phone landscape menu with the four mode cards"><br><sub>Phone landscape menu — the four mode cards and DEPLOY fit one screen, profile strip on top.</sub></td>
<td width="50%"><img src="docs/images/phone-play.jpg" alt="Phone landscape: BLACKOUT with the touch layout"><br><sub>Phone landscape (Pixel 7 emulation) — BLACKOUT with the touch layout, FRG button and the wave line under the objective.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/images/tablet-menu.jpg" alt="Tablet menu"><br><sub>Tablet (iPad emulation) — the menu with all four modes.</sub></td>
<td width="50%"><img src="docs/images/v22-docks-rain.jpg" alt="v2.4.0 rainy docks with wet asphalt reflections and neon fog"><br><sub>v2.4.0 realism pass — rainy Hafen docks with wet-asphalt specular response, soft raindrop ground glints, volumetric light shafts and dynamic lighting.</sub></td>
</tr>
</table>

The touch cluster only shows during a run, so the menu cards are always tappable. Phones in landscape get a compact menu. Touch tracks every finger separately (stick, look pad and FIRE at once).

## v2.4.0 Monochrome Silhouette Weapon Style & Tactical Hatchet

<table>
<tr>
<td width="50%"><img src="docs/images/v24-weapon-icons.jpg" alt="NIGHTWIRE v2.4.0 monochrome silhouette weapon icon set (10 assets)"><br><sub>v2.4.0 Weapon Icon Set — 10 bespoke monochrome negative-space stencil SVGs (#0B1F16, 45° diagonal angle) for all 8 firearms, WIRE AXE and KNOT FRAG.</sub></td>
<td width="50%"><img src="docs/images/v24-armory.jpg" alt="NIGHTWIRE v2.4.0 Armory catalog with monochrome silhouette weapon cards"><br><sub>Armory — every weapon card displays its crisp silhouette stencil badge; active weapon silhouette, slot strip and frag icon also appear on the live HUD.</sub></td>
</tr>
</table>

- **Exportable SVGs:** all 10 standalone vector icons live under [`docs/images/weapons/`](docs/images/weapons/).
- **3D harmony:** melee upgraded to **WIRE AXE** (tactical hatchet), **HAUL-12** refined with an 8-rib segmented pump forend & buttpad seam, and all 8 3D weapons harmonized in a dark-emerald matte gunmetal finish.

## v2.3.0 Sculpted Weapons, Tactical Enemies & Physical Bullets

<table>
<tr>
<td width="50%"><img src="docs/images/v23-weapon-vpr9.jpg" alt="v2.4.0 sculpted VPR-9 viewmodel with holographic optic and Picatinny rail"><br><sub>v2.4.0 Weapon Design — VPR-9 with holographic optic, Picatinny rail, folded wire stock and reciprocating bolt (all 8 guns have distinct 3D silhouettes).</sub></td>
<td width="50%"><img src="docs/images/v23-enforcer.jpg" alt="v2.4.0 armored Enforcer with glowing cyan visor, plate carrier, pouches and shoulder pauldrons"><br><sub>v2.4.0 Enemy Characters — Enforcer with ballistic helmet, glowing visor, comms, plate carrier, 3 mag pouches, shoulder pauldrons, knee pads and 3D rifle.</sub></td>
</tr>
</table>

- **8 distinct 3D weapons:** per-gun receivers, rails, optics (holo, reflex, magnified scope, tritium irons), curved/belt/tube magazines, suppressor on HUSH-22, reciprocating bolts/slides and cycling shotgun pump.
- **Tactical enemy archetypes:** Runner, Crew, Enforcer and Heavy Juggernaut with distinct headgear, visors, armor plates, pouches, pauldrons, knee pads and world-space weapons that fire from the barrel tip.
- **Physical 3D bullets & ballistics:** flying caliber-tuned glowing projectiles with velocity, subtle gravity drop, LMG tracer cadence, subsonic rounds, metallic ricochets, muzzle smoke wisps and red 12G shotgun shells vs. brass casings.

## v2.2.0 Realism & Handling Highlights

<table>
<tr>
<td width="50%"><img src="docs/images/v22-blackout.jpg" alt="v2.4.0 BLACKOUT survival with side contracts and wet reflections"><br><sub>BLACKOUT (v2.4.0) — rotating side contracts on HUD, wet-street neon reflections and soft raindrop splashes.</sub></td>
<td width="50%"><img src="docs/images/v22-viewmodel.jpg" alt="v2.4.0 first-person hands and weapon viewmodel"><br><sub>First-person viewmodel — smooth ADS blend, idle breathing sway, staged tactical/empty reload, tactical slide cant and KNOT frag throw motion.</sub></td>
</tr>
</table>

- **Shooting & movement:** smooth crouch transition, tactical slide (`Shift + C`), per-class sprint-to-fire readiness, movement & airborne spread bloom, tactical (18 % faster) vs. empty bolt-rack reload, recoil recovery, and bouncing 3-axis brass casings.
- **Animation:** smooth NPC locomotion blending, enemy flinch/stagger/suppression, NPC firing recoil kick, and four seeded death-fall poses with headshot snap-back.
- **Combos & contracts:** 4.5 s kill-streak combo chain (1.25×–3× score) and 16 rotating side contracts across all four modes.

## Controls

| Action | Keyboard / mouse | Gamepad | Touch |
|---|---|---|---|
| Choose mode (menu) | ← → / A D | LB / RB | Tap a card |
| Deploy (menu) | Enter / Space | A | DEPLOY |
| Armory (menu) | U | — | ARMORY |
| Move | WASD | Left stick | Left stick |
| Look | Mouse | Right stick | Look pad |
| Fire / aim | LMB / RMB | RT / LT | FIRE / ADS |
| Reload | R | X | R |
| Switch weapon | 1–8 / wheel | LB / RB | WPN |
| Throw KNOT frag | **Q** | **D-pad up** | **FRG** |
| Melee | G / V | R3 | — |
| Sprint / crouch / slide / jump | Shift / C / Shift+C / Space | L3 / B / L3+B / A | stick / CR / JMP |
| Interact, vehicles | F | Y | F / VEH |
| Phone | Tab | Back | PH |
| Pause, settings, END SESSION | Esc | Start | II |

More (editors, graphics presets, accessibility): [nightwire/README.md](nightwire/README.md).

## Download

| Platform | File | Notes |
|---|---|---|
| Windows x64 | [`nightwire-2.4.0-win-x64-setup.exe`](https://github.com/Pierreg99/nightwire/releases/download/v2.4.0/nightwire-2.4.0-win-x64-setup.exe) | Installer (choose folder, desktop shortcut). Not code-signed: SmartScreen will warn → *More info → Run anyway*. |
| Windows x64 | [`nightwire-2.4.0-win-x64-portable.exe`](https://github.com/Pierreg99/nightwire/releases/download/v2.4.0/nightwire-2.4.0-win-x64-portable.exe) | No install, just run. Not code-signed. |
| Linux x64 | [`nightwire-2.4.0-linux-x86_64.AppImage`](https://github.com/Pierreg99/nightwire/releases/download/v2.4.0/nightwire-2.4.0-linux-x86_64.AppImage) | `chmod +x` and run. |
| Linux x64 | [`nightwire-2.4.0-linux-amd64.deb`](https://github.com/Pierreg99/nightwire/releases/download/v2.4.0/nightwire-2.4.0-linux-amd64.deb) | `sudo apt install ./nightwire-2.4.0-linux-amd64.deb` |
| Android 7+ | [`nightwire-2.4.0-debug.apk`](https://github.com/Pierreg99/nightwire/releases/download/v2.4.0/nightwire-2.4.0-debug.apk) | Debug-signed APK for sideloading (allow "install unknown apps"). Not for the Play Store. |
| All | [`SHA256SUMS.txt`](https://github.com/Pierreg99/nightwire/releases/download/v2.4.0/SHA256SUMS.txt) | `sha256sum -c SHA256SUMS.txt` |

Or play in the browser from source (below). The desktop builds run fully offline.

## Build from source

```bash
cd nightwire
npm ci
npm run dev          # http://127.0.0.1:5173
npm test             # quality, layout, modes/armory and build-config self-tests
npm run build        # web build in dist/
npm run linux        # AppImage + deb        (release/)
npm run exe          # Windows portable + zip
npm run exe:setup    # Windows NSIS installer (Windows, or Linux with wine)
npm run apk          # Android debug APK     (needs the Android SDK + JDK 21)
```

Signing, Flatpak notes and the release checklist: [nightwire/docs/BUILDS.md](nightwire/docs/BUILDS.md). Design notes for 2.1: [nightwire/docs/V2_1_MODES_ARMORY.md](nightwire/docs/V2_1_MODES_ARMORY.md).

## Project layout

```text
nightwire/
├── src/
│   ├── modes/       # v2.1: rules (waves, scoring, medals), progression/armory, ModeDirector, self-test
│   ├── weapons/     # defs, WeaponSystem (burst, upgrades, ownership), Grenades, viewmodel, FP arms
│   ├── characters/  # procedural humans, NPC AI (hunters, archetypes)
│   ├── story/       # COLD CARGO campaign
│   ├── ui/          # menu + armory, HUD, phone, pause, touch, story presenter
│   ├── world/ fx/ core/ audio/ vehicles/ editors/
├── electron/        # desktop shell (app:// protocol, sandbox)
├── android/         # Capacitor 8 project
└── docs/
```

## Status and honest limits

- Playable in the browser and as Windows, Linux and Android packages. Automated checks are node self-tests plus a headless-Chrome smoke test; there is no device lab.
- The Android APK is **debug-signed**. Android refuses to update an install signed with a different key: uninstall an older NIGHTWIRE first (local progress on that device is lost).
- Windows builds are unsigned and were built on Linux (wine); they were not started on a real Windows machine for this release.
- Textures are procedural; a few optional photo textures (`/assets/tex/*.jpg`) are not in the repo and fall back to the procedural versions.
- Screenshots in this README are real frames from the v2.1.0 and v2.4.0 builds (headless Chrome, SwiftShader software rendering); none are faked. On a dedicated GPU the game renders at higher frame rates and sharper post-processing.

## Changelog

See [CHANGELOG.md](CHANGELOG.md).
