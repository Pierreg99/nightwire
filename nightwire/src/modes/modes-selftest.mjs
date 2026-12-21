// node src/modes/modes-selftest.mjs — v2.1 modes, armory, weapon defs and burst trigger (no browser).
import assert from 'node:assert/strict';
import { MODES, modeById, waveSpec, scoreKill, waveBonus, contractMedal, CONTRACT, gradeRun, rewards, accuracy, formatTime, ARCHETYPES } from './rules.mjs';
import {
  defaultProfile, normalizeProfile, loadProfile, saveProfile, levelFor, buyWeapon, buyUpgrade, buyFrag,
  applyUpgrades, recordRun, upgradeCost, fragCapacity, baseOwned, MAX_TIER, PROFILE_KEY,
} from './progression.mjs';
import { WEAPONS, FRAG, fireLabel } from '../weapons/defs.js';
import { pullTrigger } from '../weapons/trigger.js';
import { SIDE_CONTRACTS, contractsForMode, contractProgress, evaluateContracts, contractLine } from './contracts.mjs';
import { adsStep, reloadPose, recoilPose, raisePose, hitstopSeconds, damageBearing, sprintPose, slidePose, throwPose } from '../weapons/anim.mjs';
import { createCombo, comboKill, comboExpire, comboReset, comboLine, multiplierFor, labelFor, streakReward, STREAK_WINDOW } from './combo.mjs';
import { handlingFor, sprintReady, sprintSpreadScale, adsMoveScale, movementSpreadScale, reloadDuration, damageAtRange, recoilRecovery, recoverShareFor } from '../weapons/handling.mjs';
import { Stance } from '../player/Stance.js';
import { CALIBERS, caliberFor, isTracerRound, bulletDrop, shouldRicochet, ricochetDir } from '../weapons/ballistics.mjs';
import { WEAPON_SPECS, weaponSpecFor } from '../weapons/weaponSpecs.mjs';
import { WEAPON_ICONS, WEAPON_ICON_IDS, weaponIconSvg } from '../weapons/weaponIcons.mjs';
import { GRAPHICS_V25_TIERS, graphicsConfigFor, computeDecalOffset } from '../fx/graphicsV25.mjs';
import { assignSquadRoles, selectBestCover, computeFlankTarget, checkGrenadeThreat, stepTacticalState } from '../ai/tacticalAI.mjs';
import { BOSS_DEF, createBossState, bossPhaseFor, applyBossDamage, stepBossAbility } from '../ai/bossSystem.mjs';
import { ENEMY_VISUALS, visualProfileFor } from '../characters/archetypes.mjs';
import { flinchFor, suppressStep, aimFactor, fireDelayScale, spreadScale, moveScale } from '../characters/reactions.mjs';

let n = 0;
const ok = (name, fn) => { fn(); n++; void name; };

ok('modes', () => {
  assert.deepEqual(MODES.map((m) => m.id), ['story', 'survival', 'contract', 'free']);
  assert.equal(modeById('nope').id, 'story');
  for (const m of MODES) assert.ok(m.name && m.tag && m.blurb.length > 20);
});

ok('weapon defs', () => {
  const ids = new Set();
  for (const w of WEAPONS) {
    assert.ok(!ids.has(w.id), 'duplicate id ' + w.id);
    ids.add(w.id);
    for (const k of ['name', 'label', 'type', 'rpm', 'damage', 'mag', 'reserve', 'reload', 'spreadHip', 'spreadAds', 'range', 'adsFov', 'kick']) assert.ok(w[k] != null, w.id + ' missing ' + k);
    assert.ok(['smg', 'rifle', 'pistol', 'shotgun', 'dmr'].includes(w.type), w.id + ' type has no viewmodel/audio');
    assert.ok(['auto', 'semi', 'burst'].includes(w.mode || 'auto'));
    assert.ok(Array.isArray(w.recoil) && w.recoil.length > 0);
    assert.ok(w.spreadAds < w.spreadHip);
    if (w.mode === 'burst') assert.ok(w.burst >= 2 && w.burstGap > 0);
  }
  assert.equal(WEAPONS.length, 8);
  assert.ok(WEAPONS.length <= 9, 'digit keys 1-9 only');
  assert.deepEqual(baseOwned(), ['vpr9', 'rh47', 'kestrel', 'haul12', 'nord6']);
  assert.equal(fireLabel(WEAPONS.find((w) => w.id === 'splice3')), 'BURST ×3');
  assert.equal(fireLabel(WEAPONS.find((w) => w.id === 'haul12')), 'PUMP');
  assert.ok(WEAPONS.find((w) => w.id === 'hush22').silent);
  assert.ok(FRAG.radius > 3 && FRAG.fuse > 0.5 && FRAG.damage > 100);
});

ok('trigger', () => {
  assert.equal(pullTrigger('burst', true, false), true);
  assert.equal(pullTrigger('burst', true, true), false);
  assert.equal(pullTrigger('semi', true, true), false);
  assert.equal(pullTrigger('auto', true, true), true);
});

ok('waves', () => {
  let prev = 0;
  for (let w = 1; w <= 30; w++) {
    const s = waveSpec(w);
    assert.equal(s.wave, w);
    assert.equal(s.count, s.enemies.length);
    assert.ok(s.count >= prev || s.boss || waveSpec(w - 1).boss, 'count shrinks at ' + w);
    prev = s.boss ? s.count - Math.min(4, Math.floor(w / 5)) : s.count;
    assert.ok(s.maxAlive >= 4 && s.maxAlive <= 9);
    for (const e of s.enemies) assert.ok(ARCHETYPES[e.key] && e.hp > 0 && e.speed > 0);
    if (w < 6) assert.ok(s.enemies.filter((e) => e.key === 'heavy').length === (s.boss ? 1 : 0));
  }
  assert.deepEqual(waveSpec(7), waveSpec(7), 'deterministic');
  assert.equal(waveSpec(1).enemies.every((e) => e.key === 'crew'), true, 'wave 1 is crew only');
  assert.ok(waveSpec(5).boss && !waveSpec(4).boss);
  assert.ok(waveSpec(12).enemies[0].hp > ARCHETYPES[waveSpec(12).enemies[0].key].hp, 'hp scales');
});

ok('scoring + medals', () => {
  assert.equal(scoreKill('crew', false), 100);
  assert.equal(scoreKill('heavy', true), 350);
  assert.equal(scoreKill('unknown', false), 100);
  assert.ok(waveBonus(5) > waveBonus(4));
  assert.equal(contractMedal(CONTRACT.gold), 'GOLD');
  assert.equal(contractMedal(CONTRACT.gold + 1), 'SILVER');
  assert.equal(contractMedal(CONTRACT.bronze + 1), 'NONE');
  assert.equal(contractMedal(0), 'NONE');
  assert.equal(accuracy({ shots: 0 }), 0);
  assert.equal(accuracy({ shots: 10, hits: 4 }), 0.4);
  assert.equal(formatTime(83.44), '01:23.4');
  assert.equal(gradeRun('contract', { cleared: true, time: 100, shots: 10, hits: 10 }), 'S');
  assert.equal(gradeRun('survival', { wave: 0, shots: 0 }), 'D');
  const r1 = rewards('survival', { kills: 10, headshots: 2, wave: 3, score: 1500 });
  assert.deepEqual(r1, { xp: 200 + 20 + 180, credits: 150 + 10 + 150 });
  assert.equal(rewards('contract', { kills: 12, cleared: true, time: 140 }).xp, 240 + 900);
  assert.equal(rewards('story', { kills: 0, cleared: true }).credits, 1000);
  assert.ok(rewards('free', { time: 6000 }).xp === 300, 'free roam time XP caps');
});

ok('profile + armory', () => {
  const p = defaultProfile();
  assert.deepEqual(levelFor(0), { level: 1, into: 0, need: 250 });
  assert.equal(levelFor(250).level, 2);
  assert.equal(levelFor(749).level, 2);
  assert.equal(levelFor(750).level, 3);
  assert.equal(buyWeapon(p, 'splice3').ok, false);
  p.credits = 5000;
  assert.equal(buyWeapon(p, 'splice3').ok, true);
  assert.equal(p.credits, 3800);
  assert.equal(buyWeapon(p, 'splice3').reason, 'already owned');
  assert.equal(buyUpgrade(p, 'braka60', 'damage').reason, 'weapon locked');
  for (let i = 0; i < MAX_TIER; i++) assert.equal(buyUpgrade(p, 'vpr9', 'mag').ok, true, 'tier ' + i);
  assert.equal(buyUpgrade(p, 'vpr9', 'mag').reason, 'max tier');
  assert.equal(upgradeCost(p, 'vpr9', 'mag'), null);
  assert.equal(p.credits, 3800 - 400 - 900 - 1600);
  const vpr = WEAPONS[0];
  const up = applyUpgrades(vpr, { damage: 2, mag: 3, handling: 1 });
  assert.equal(up.mag, Math.round(vpr.mag * 1.45));
  assert.ok(Math.abs(up.damage - vpr.damage * 1.16) < 0.01);
  assert.ok(up.reload < vpr.reload && up.spreadHip < vpr.spreadHip);
  assert.ok(up.reserve >= up.mag * 3);
  assert.notEqual(applyUpgrades(vpr, null), vpr, 'copy, not the shared def');
  assert.equal(fragCapacity(p), 2);
  p.credits = 600;
  assert.equal(buyFrag(p).ok, true);
  assert.equal(fragCapacity(p), 3);
  // storage round trip + junk tolerance
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  assert.ok(saveProfile(storage, p));
  assert.deepEqual(loadProfile(storage), normalizeProfile(JSON.parse(mem.get(PROFILE_KEY))));
  assert.ok(loadProfile(storage).owned.includes('splice3'));
  mem.set(PROFILE_KEY, '{broken');
  assert.deepEqual(loadProfile(storage), defaultProfile());
  const junk = normalizeProfile({ xp: -5, credits: 'x', owned: ['nope', 'hush22'], upgrades: { vpr9: { damage: 99 }, bad: {} }, fragTier: 9 });
  assert.equal(junk.xp, 0);
  assert.equal(junk.credits, 0);
  assert.ok(junk.owned.includes('hush22') && !junk.owned.includes('nope'));
  assert.equal(junk.upgrades.vpr9.damage, MAX_TIER);
  assert.equal(junk.upgrades.bad, undefined);
  assert.equal(junk.fragTier, 2);
});

ok('recordRun', () => {
  const p = defaultProfile();
  let r = recordRun(p, 'survival', { wave: 3, score: 900 }, { xp: 300, credits: 100 });
  assert.ok(r.newBest && r.leveledUp && r.level === 2);
  r = recordRun(p, 'survival', { wave: 2, score: 5000 }, { xp: 0, credits: 0 });
  assert.equal(r.newBest, false);
  assert.deepEqual(p.best.survival, { wave: 3, score: 900 });
  r = recordRun(p, 'contract', { cleared: true, time: 200 }, { xp: 0, credits: 0 });
  assert.ok(r.newBest);
  r = recordRun(p, 'contract', { cleared: true, time: 250 }, { xp: 0, credits: 0 });
  assert.equal(r.newBest, false);
  r = recordRun(p, 'contract', { cleared: false, time: 10 }, { xp: 0, credits: 0 });
  assert.equal(p.best.contract.time, 200);
  assert.equal(p.runs, 5);
  assert.equal(p.credits, 100);
});

ok('side contracts', () => {
  const ids = new Set(SIDE_CONTRACTS.map((c) => c.id));
  assert.equal(ids.size, SIDE_CONTRACTS.length, 'unique contract ids');
  for (const mode of ['story', 'survival', 'contract', 'free']) {
    const pair = contractsForMode(mode, 0);
    assert.equal(pair.length, 2, mode + ' gets two side contracts');
    for (const c of pair) assert.ok(c.modes.includes(mode) && c.target > 0 && c.reward.xp > 0 && c.reward.credits > 0);
  }
  assert.notDeepEqual(contractsForMode('survival', 0).map((c) => c.id), contractsForMode('survival', 1).map((c) => c.id), 'rotation changes the pair');
  const head = SIDE_CONTRACTS.find((c) => c.id === 'visor-work');
  assert.deepEqual(contractProgress(head, { headshots: 3 }), { value: 3, target: 5, done: false });
  assert.equal(contractProgress(head, { headshots: 99 }).value, 5, 'progress caps at target');
  const clean = SIDE_CONTRACTS.find((c) => c.id === 'clean-hands');
  assert.equal(contractProgress(clean, { cleared: true, penalty: 0 }).done, true);
  assert.equal(contractProgress(clean, { cleared: true, penalty: 5 }).done, false);
  assert.equal(contractProgress(clean, { cleared: false, penalty: 0 }).done, false);
  const wave = SIDE_CONTRACTS.find((c) => c.id === 'hold-the-quay');
  assert.equal(contractProgress(wave, { reached: 5 }).done, true);
  const ev = evaluateContracts([head, clean], { headshots: 5, cleared: true, penalty: 0 });
  assert.equal(ev.done.length, 2);
  assert.deepEqual(ev.bonus, { xp: head.reward.xp + clean.reward.xp, credits: head.reward.credits + clean.reward.credits });
  assert.ok(contractLine([head], { headshots: 2 }).includes('2/5'));
  assert.equal(contractLine([head], { headshots: 5 }), 'SIDE CONTRACTS ✓✓');
  // Bonus flows through the normal reward booking, never negative.
  const base = rewards('free', { kills: 1, time: 0 });
  const withBonus = rewards('free', { kills: 1, time: 0, contractBonus: { xp: 100, credits: 50 } });
  assert.equal(withBonus.xp, base.xp + 100);
  assert.equal(withBonus.credits, base.credits + 50);
});

ok('shooting animation curves', () => {
  assert.equal(adsStep(0, false, 0.016), 0);
  let blend = 0;
  for (let i = 0; i < 60; i++) blend = adsStep(blend, true, 1 / 60);
  assert.ok(blend > 0.99, 'ADS blend reaches the sights');
  assert.ok(adsStep(0.5, true, 1 / 60) > 0.5 && adsStep(0.5, false, 1 / 60) < 0.5);
  const r0 = reloadPose(0); const rMid = reloadPose(0.5); const r1 = reloadPose(1);
  assert.equal(r0.magDrop, 0);
  assert.equal(rMid.magDrop, 1, 'mag fully out mid-reload');
  assert.equal(r1.magDrop, 0, 'mag seated at the end');
  assert.ok(rMid.gunRoll > 0.3 && r0.gunRoll === 0);
  assert.equal(reloadPose(0.5).handK, 1);
  assert.equal(recoilPose(0).pitch, 0);
  assert.ok(recoilPose(1, 1, 1).pitch < -0.3 && recoilPose(1, -1, 1).roll < 0 && recoilPose(1, 1, 1).roll > 0);
  assert.ok(raisePose(0).dip > 0 && raisePose(1).dip === 0);
  assert.equal(hitstopSeconds({ kill: false }), 0);
  assert.equal(hitstopSeconds({ kill: true, motion: false }), 0);
  assert.equal(hitstopSeconds({ kill: true, reducedFx: true }), 0);
  assert.ok(hitstopSeconds({ kill: true, head: true }) > hitstopSeconds({ kill: true }));
  assert.ok(hitstopSeconds({ kill: true, head: true, scale: 0.35 }) < hitstopSeconds({ kill: true, head: true }));
  // Damage bearing: yaw 0 looks toward -z.
  assert.equal(damageBearing({ x: 0, z: 0 }, 0, { x: 0, z: -5 }), 0, 'ahead');
  assert.equal(damageBearing({ x: 0, z: 0 }, 0, { x: 5, z: 0 }), 90, 'right');
  assert.equal(Math.abs(damageBearing({ x: 0, z: 0 }, 0, { x: 0, z: 5 })), 180, 'behind');
  assert.equal(damageBearing({ x: 0, z: 0 }, 0, { x: 0, z: 0 }), null);
});

ok('kill-streak combo', () => {
  const combo = createCombo();
  let r = comboKill(combo, 0, 100);
  assert.equal(r.streak, 1);
  assert.equal(r.bonus, 0);
  assert.equal(r.milestone, null);
  r = comboKill(combo, 2, 100);
  assert.equal(r.streak, 2);
  assert.equal(r.multiplier, 1.25);
  assert.equal(r.bonus, 25);
  assert.equal(r.milestone, 'DOUBLE TAP');
  r = comboKill(combo, 4, 100);
  assert.equal(r.bonus, 50, 'triple wire pays 1.5x');
  assert.equal(comboExpire(combo, 4 + STREAK_WINDOW), false, 'still alive at the window edge');
  assert.equal(comboExpire(combo, 4 + STREAK_WINDOW + 0.1), true, 'chain drops after the window');
  assert.equal(combo.streak, 0);
  assert.equal(combo.best, 3, 'best survives the drop');
  assert.equal(comboLine(combo, 20), '');
  comboKill(combo, 20, 100);
  comboKill(combo, 21, 100);
  comboKill(combo, 22, 100);
  comboKill(combo, 23, 100);
  r = comboKill(combo, 24, 100);
  assert.equal(r.streak, 5);
  assert.equal(r.milestone, 'OVERDRIVE');
  assert.equal(r.multiplier, 2);
  assert.ok(comboLine(combo, 24).includes('STREAK ×5'));
  assert.ok(comboLine(combo, 24).includes('2× SCORE'));
  comboReset(combo);
  assert.equal(combo.streak, 0);
  assert.equal(combo.best, 5, 'death keeps the run record');
  assert.equal(multiplierFor(1), 1);
  assert.equal(multiplierFor(12), 3);
  assert.equal(multiplierFor(99), 3, 'multiplier caps');
  assert.equal(labelFor(8), 'BLACKOUT RAMPAGE');
  assert.deepEqual(streakReward(2), { xp: 0, credits: 0 });
  assert.deepEqual(streakReward(5), { xp: 120, credits: 90 });
  assert.deepEqual(streakReward(99), { xp: 600, credits: 450 }, 'streak reward caps');
  // Streak bonus books through rewards and lifts the grade a little.
  const paid = rewards('free', { kills: 0, time: 0, bestStreak: 5 });
  assert.deepEqual(paid, { xp: 120, credits: 90 });
  assert.equal(gradeRun('survival', { wave: 5, shots: 0 }), 'C');
  assert.equal(gradeRun('survival', { wave: 5, shots: 0, bestStreak: 12 }), 'B');
});

ok('side contracts: combo kinds', () => {
  assert.equal(SIDE_CONTRACTS.length, 16, 'eight original + eight combo contracts');
  const byId = (id) => SIDE_CONTRACTS.find((c) => c.id === id);
  const deadEye = byId('dead-eye');
  assert.equal(contractProgress(deadEye, { shots: 29, hits: 29 }).value, 0, 'accuracy needs a real sample');
  assert.equal(contractProgress(deadEye, { shots: 100, hits: 65 }).done, true);
  assert.equal(contractProgress(deadEye, { shots: 100, hits: 64 }).done, false);
  // Latched completions stay completed even if accuracy later dips.
  const latched = evaluateContracts([deadEye], { shots: 200, hits: 80 }, new Set(['dead-eye']));
  assert.equal(latched.done.length, 1);
  assert.equal(contractProgress(byId('wire-streak'), { bestStreak: 5 }).done, true);
  assert.equal(contractProgress(byId('overdrive'), { bestStreak: 7 }).done, false);
  assert.equal(contractProgress(byId('score-chaser'), { score: 3000 }).done, true);
  assert.equal(contractProgress(byId('high-voltage'), { score: 1499 }).done, false);
  assert.equal(contractProgress(byId('par-breaker'), { cleared: true, time: 220 }).done, true);
  assert.equal(contractProgress(byId('par-breaker'), { cleared: true, time: 221 }).done, false);
  assert.equal(contractProgress(byId('par-breaker'), { cleared: false, time: 100 }).done, false);
  assert.equal(contractProgress(byId('still-standing'), { cleared: true, downs: 0 }).done, true);
  assert.equal(contractProgress(byId('still-standing'), { cleared: true, downs: 1 }).done, false);
  assert.deepEqual(contractProgress(byId('long-shift'), { time: 300.5 }), { value: 300, target: 300, done: true });
  for (const mode of ['story', 'survival', 'contract', 'free']) {
    const pool = SIDE_CONTRACTS.filter((c) => c.modes.includes(mode));
    assert.ok(pool.length >= 7, mode + ' pool grew');
    const pair = contractsForMode(mode, 3);
    assert.notEqual(pair[0].id, pair[1].id, mode + ' pair is two distinct contracts');
  }
});

ok('weapon handling feel', () => {
  const byId = (id) => WEAPONS.find((w) => w.id === id);
  const smg = byId('vpr9'); const rifle = byId('rh47'); const pistol = byId('kestrel');
  const shotgun = byId('haul12'); const dmr = byId('nord6');
  assert.equal(sprintReady(0, smg), 0, 'gun is down right after the sprint');
  assert.equal(sprintReady(1, smg), 1, 'fully ready inside a second');
  assert.ok(sprintReady(0.2, pistol) > sprintReady(0.2, dmr), 'pistol comes up faster than the marksman');
  assert.ok(handlingFor(dmr).sprintDelay > handlingFor(smg).sprintDelay);
  assert.equal(sprintSpreadScale(1), 1);
  assert.ok(Math.abs(sprintSpreadScale(0) - 2.9) < 1e-9);
  assert.equal(adsMoveScale(0, dmr), 1, 'hip movement is unscaled');
  assert.ok(Math.abs(adsMoveScale(1, dmr) - 0.42) < 1e-9);
  assert.ok(adsMoveScale(1, smg) > adsMoveScale(1, dmr), 'SMG stays mobile in ADS');
  assert.equal(movementSpreadScale(0, 0, false), 1, 'standing still is the authored baseline');
  assert.ok(Math.abs(movementSpreadScale(0, 0, true) - 0.82) < 1e-9, 'crouch steadies');
  assert.ok(movementSpreadScale(6.15, 0, false) > 1.5, 'sprint hip-fire blooms');
  assert.ok(movementSpreadScale(6.15, 1, false) < movementSpreadScale(6.15, 0, false), 'ADS steadies movement');
  assert.equal(damageAtRange(rifle.damage, 10, rifle), rifle.damage, 'full damage up close');
  assert.ok(Math.abs(damageAtRange(rifle.damage, rifle.range, rifle) - rifle.damage * 0.62) < 1e-9);
  assert.ok(Math.abs(damageAtRange(shotgun.damage, shotgun.range, shotgun) - shotgun.damage * 0.45) < 1e-9, 'shotgun falls off hard');
  assert.ok(damageAtRange(dmr.damage, 100, dmr) > damageAtRange(dmr.damage, 160, dmr), 'falloff is monotonic');
  assert.equal(recoilRecovery(1, 0.016, rifle, 0.05).back, 0, 'no recovery while the trigger is warm');
  const rec = recoilRecovery(1, 0.016, rifle, 0.2);
  assert.ok(rec.back > 0 && rec.debt < 1, 'climb drifts back at rest');
  assert.ok(recoverShareFor(pistol) > recoverShareFor(dmr), 'pistol climb recovers more than marksman');
  assert.equal(sprintPose(0).dip, 0);
  assert.ok(sprintPose(1).pitch > 0.3 && sprintPose(1).dip > 0);
});

ok('enemy reactions', () => {
  assert.deepEqual(flinchFor({ dmg: 100, type: 'civil' }), { stagger: 0, suppress: 0, interrupt: false });
  assert.deepEqual(flinchFor({ dmg: 100, type: 'dummy' }), { stagger: 0, suppress: 0, interrupt: false });
  const light = flinchFor({ dmg: 17, type: 'crew' });
  assert.equal(light.stagger, 0.1, 'SMG hit flinches');
  assert.equal(light.interrupt, false);
  assert.ok(light.suppress > 0.2);
  const head = flinchFor({ dmg: 43.2, head: true, type: 'crew' });
  assert.equal(head.stagger, 0.38);
  assert.equal(head.interrupt, true, 'headshot interrupts the trigger');
  const heavy = flinchFor({ dmg: 43.2, head: true, type: 'heavy' });
  assert.ok(heavy.stagger < head.stagger && !heavy.interrupt, 'heavy shrugs it off');
  assert.equal(flinchFor({ dmg: 100, type: 'crew', cause: 'frag' }).stagger, 0.55);
  assert.equal(suppressStep(0, 0, 0.5), 0.5);
  assert.ok(Math.abs(suppressStep(0.5, 1) - 0.28) < 1e-9, 'suppression decays');
  assert.equal(suppressStep(0.9, 0, 0.5), 1, 'suppression caps');
  assert.equal(aimFactor(0), 1);
  assert.ok(Math.abs(aimFactor(1) - 0.45) < 1e-9);
  assert.equal(fireDelayScale(1), 1.9);
  assert.equal(spreadScale(1), 2.6);
  assert.equal(moveScale(0.2, 0), 0, 'staggered is stopped');
  assert.ok(Math.abs(moveScale(0, 1) - 0.65) < 1e-9);
});

ok('v2.2 realism: slide, throw, tactical/empty reload, airborne spread, stance', () => {
  const rifle = WEAPONS.find((w) => w.id === 'rh47');
  assert.equal(slidePose(0).dip, 0);
  assert.ok(slidePose(1).roll > 0.3 && slidePose(1).dip > 0, 'slide cants and lowers gun');
  assert.equal(throwPose(0).dip, 0);
  assert.ok(throwPose(0.55).handOut > 0.8 && throwPose(0.55).dip > 0.08, 'frag throw flicks hand and dips gun');
  assert.ok(reloadPose(0.88, true).boltBack > 0.02, 'empty reload racks bolt');
  assert.equal(reloadPose(0.88, false).boltBack, 0, 'tactical reload skips bolt rack');
  assert.ok(reloadDuration(rifle, false) < reloadDuration(rifle, true), 'tactical reload is faster than empty');
  assert.ok(movementSpreadScale(0, 0, false, true) > 1.5, 'airborne hip-fire blooms');
  assert.ok(movementSpreadScale(0, 1, false, true) < movementSpreadScale(0, 0, false, true), 'ADS tempers airborne bloom');
  const st = new Stance();
  st.set(true);
  st.update(0.05, false);
  assert.ok(st.height < 1.72 && st.height > 1.18, 'crouch interpolates smoothly instead of snapping');
  for (let i = 0; i < 40; i++) st.update(0.05, true);
  assert.ok(st.eye < 0.92 && st.slideBlend > 0.95, 'slide lowers eye smoothly');
});

ok('v2.3 weapons, enemy archetypes & bullet ballistics', () => {
  // Every weapon has its own unique spec & caliber
  const magStyles = new Set();
  const barrelStyles = new Set();
  for (const w of WEAPONS) {
    const spec = weaponSpecFor(w);
    assert.equal(spec.id, w.id, w.id + ' has dedicated 3D spec');
    assert.ok(spec.boltTravel > 0 && spec.muzzleZ < -0.2, w.id + ' has bolt travel & muzzle tip');
    magStyles.add(spec.magStyle);
    barrelStyles.add(spec.barrelStyle);
    const cal = caliberFor(w);
    assert.ok(cal.velocity >= 120 && cal.length > 0.3, w.id + ' has caliber ballistics');
  }
  assert.equal(magStyles.size, WEAPONS.length, 'all 8 weapons have distinct magazines');
  assert.equal(barrelStyles.size, WEAPONS.length, 'all 8 weapons have distinct barrels/shrouds');
  assert.equal(WEAPON_SPECS.hush22.hasSuppressor, true);
  assert.equal(WEAPON_SPECS.braka60.hasCarryHandle, true);
  assert.equal(WEAPON_SPECS.nord6.hasBipod, true);
  assert.equal(CALIBERS.haul12.casing.isShell, true, 'shotgun ejects red shells');
  assert.equal(CALIBERS.rh47.casing.isShell, false);

  // Tracer cadence & ballistics
  assert.equal(isTracerRound(0, 'braka60'), true);
  assert.equal(isTracerRound(1, 'braka60'), false, 'LMG fires bright tracer every 3rd round');
  assert.equal(isTracerRound(3, 'braka60'), true);
  assert.equal(isTracerRound(0, 'hush22'), false, 'subsonic suppressed pistol has no bright tracer');
  assert.ok(bulletDrop(100, 'kestrel') > bulletDrop(100, 'nord6'), 'heavy subsonic drops more than high-velocity DMR');
  assert.equal(shouldRicochet(0.05, 'rh47', true), false, 'flesh never ricochets');
  assert.equal(shouldRicochet(0.05, 'rh47', false), true, 'hard surfaces can ricochet');
  const rd = ricochetDir({ x: 0, y: -0.5, z: -0.866 }, { x: 0, y: 1, z: 0 });
  assert.ok(Math.abs(Math.hypot(rd.x, rd.y, rd.z) - 1) < 1e-6 && rd.y > 0, 'ricochet reflects upward & normalized');

  // Distinct enemy visual archetypes
  const runner = visualProfileFor({ key: 'runner', type: 'street' });
  const crew = visualProfileFor({ key: 'crew', type: 'crew' });
  const sec = visualProfileFor({ key: 'security', type: 'security' });
  const heavy = visualProfileFor({ key: 'heavy', type: 'heavy' });
  assert.equal(runner.weapon, 'smg');
  assert.equal(crew.beanie, true);
  assert.equal(sec.helmet && sec.pauldrons && !!sec.visorColor, true);
  assert.equal(heavy.heavyArmor && heavy.weapon === 'lmg' && heavy.scale > sec.scale, true);
  assert.equal(ENEMY_VISUALS.civil.weapon, null);
});

ok('v2.4.1 multi-tone full-color weapon SVG icons', () => {
  assert.equal(WEAPON_ICON_IDS.length, 10, '8 guns + axe + frag = 10 weapon icons');
  for (const id of [...WEAPONS.map((w) => w.id), 'axe', 'frag']) {
    const svg = weaponIconSvg(id);
    assert.ok(svg.startsWith('<svg') && svg.endsWith('</svg>'), id + ' valid svg');
    assert.ok(!svg.includes('currentColor'), id + ' must be explicit multi-tone color, not monochrome currentColor');
    const fills = new Set([...svg.matchAll(/fill="(#[0-9A-Fa-f]{3,6})"/g)].map((m) => m[1].toUpperCase()));
    assert.ok(fills.size >= 4, id + ' should have >=4 distinct flat vector colors, got ' + fills.size);
  }
});

ok('v2.5 graphical overhaul tier scaling & decal math', () => {
  const u = graphicsConfigFor({ id: 'ultra' });
  const h = graphicsConfigFor({ id: 'high' });
  const m = graphicsConfigFor({ id: 'mobile' });
  assert.ok(u.decalPool > h.decalPool && h.decalPool > m.decalPool, 'decalPool scales down from ultra -> high -> mobile');
  assert.ok(u.bumpScale > m.bumpScale && u.weaponEnvIntensity > m.weaponEnvIntensity, 'bumpScale & weaponEnvIntensity scale with quality');
  assert.equal(u.muzzleCone, true, 'ultra enables volumetric muzzle cone');
  assert.equal(m.muzzleCone, false, 'mobile disables volumetric muzzle cone');
  assert.equal(Object.keys(GRAPHICS_V25_TIERS).length, 4, '4 quality tiers defined');
  const pos = computeDecalOffset({ x: 1, y: 2, z: 3 }, { x: 0, y: 2, z: 0 }, 0.02);
  assert.ok(Math.abs(pos.x - 1) < 1e-9 && Math.abs(pos.y - 2.02) < 1e-9 && Math.abs(pos.z - 3) < 1e-9, 'decal offset normalizes and lifts along surface normal');
});

ok('v2.6 tactical AI cover, flanking & grenade evasion', () => {
  const squad = [
    { alive: true, hostile: true, type: 'street', key: 'runner' },
    { alive: true, hostile: true, type: 'crew', key: 'crew' },
    { alive: true, hostile: true, type: 'security', key: 'security' },
    { alive: true, hostile: true, type: 'security', key: 'security' },
    { alive: true, hostile: true, type: 'heavy', key: 'heavy' },
  ];
  assignSquadRoles(squad);
  assert.equal(squad[0].tacRole, 'rusher');
  assert.equal(squad[1].tacRole, 'suppressor');
  assert.equal(squad[2].tacRole, 'flanker_left');
  assert.equal(squad[3].tacRole, 'flanker_right');
  assert.equal(squad[4].tacRole, 'suppressor');

  const obstacles = [
    { x: 0, z: -10, w: 6, h: 2.6, d: 2.5 },
    { x: 12, z: -14, w: 2.4, h: 1.5, d: 2.4 },
  ];
  const player = { x: 0, z: 0 };
  const npcPos = { x: 1, z: -15 };
  const best = selectBestCover(npcPos, player, obstacles, []);
  assert.ok(best && best.z < -10, 'cover spot lies on protected far side opposite player');
  // Occupied penalty steers second NPC to alternate cover
  const best2 = selectBestCover(npcPos, player, obstacles, [{ x: best.x, z: best.z }]);
  assert.ok(best2 && Math.hypot(best2.x - best.x, best2.z - best.z) > 3, 'avoids already occupied cover spot');

  const flL = computeFlankTarget({ x: 0, z: -12 }, player, -1, 11);
  const flR = computeFlankTarget({ x: 0, z: -12 }, player, 1, 11);
  assert.ok(flL.x * flR.x < 0, 'left and right flank arcs swing to opposite sides');

  const threat = checkGrenadeThreat({ x: 2, z: -10 }, [{ x: 0, z: -10 }], 7.2);
  assert.equal(threat.evade, true, 'detects nearby grenade');
  assert.ok(threat.dirX > 0.9, 'evade vector points away from grenade');

  const ev = stepTacticalState({ state: 'in_cover', timer: 1, role: 'suppressor', dist: 12, hpRatio: 1, suppress: 0, hasCover: true, atCover: true, grenadeThreat: true }, 0.1);
  assert.equal(ev.state, 'evade');
  const peek = stepTacticalState({ state: 'in_cover', timer: 0.05, role: 'suppressor', dist: 12, hpRatio: 1, suppress: 0, hasCover: true, atCover: true, grenadeThreat: false }, 0.1);
  assert.equal(peek.state, 'peek_fire');
  assert.equal(peek.allowFire, true);
});

ok('v2.6 3-phase harbor boss state & abilities', () => {
  const b = createBossState(1400);
  assert.equal(b.phase, 1);
  assert.equal(bossPhaseFor(1400, 1400).id, 1);
  // Weak-point crit deals 2.1x vs body 0.78x
  const bodyHit = applyBossDamage(b, 100, false);
  const weakHit = applyBossDamage(b, 100, true);
  assert.ok(weakHit.applied > bodyHit.applied * 2, 'weak-point crit deals >2x body armor hit');
  // Drop into Phase 2 (<65% HP)
  const p2 = applyBossDamage(b, 300, true);
  assert.equal(p2.phaseChanged, true);
  assert.equal(b.phase, 2);
  const act2 = stepBossAbility(b, 0.1, 16);
  assert.equal(act2.callFlankers, true, 'Phase 2 calls flankers once');
  assert.equal(stepBossAbility(b, 0.1, 16).callFlankers, false, 'flankers only called once');
  // Drop into Phase 3 (<30% HP) -> laser telegraph -> sweep
  applyBossDamage(b, 150, true);
  assert.equal(b.phase, 3);
  const tStart = stepBossAbility(b, 4.0, 16);
  assert.equal(tStart.laserAction, 'telegraph_start');
  const sStart = stepBossAbility(b, 1.3, 16);
  assert.equal(sStart.laserAction, 'sweep_start');
  // Defeat
  const fin = applyBossDamage(b, 1000, true);
  assert.equal(fin.defeated, true);
  assert.equal(b.alive, false);
  assert.equal(BOSS_DEF.rewardScore, 2500);
});

console.log('modes + armory + weapons + contracts + anim + combo + handling + reactions + realism + v2.3 + v2.4.1 + v2.5 + v2.6 boss/AI self-test ok (' + n + ' groups)');
