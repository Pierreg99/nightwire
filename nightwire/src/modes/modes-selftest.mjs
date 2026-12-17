// node src/modes/modes-selftest.mjs — v2.1 modes, armory, weapon defs and burst trigger (no browser).
import assert from 'node:assert/strict';
import { MODES, modeById, waveSpec, scoreKill, waveBonus, contractMedal, CONTRACT, gradeRun, rewards, accuracy, formatTime, ARCHETYPES } from './rules.mjs';
import {
  defaultProfile, normalizeProfile, loadProfile, saveProfile, levelFor, buyWeapon, buyUpgrade, buyFrag,
  applyUpgrades, recordRun, upgradeCost, fragCapacity, baseOwned, MAX_TIER, PROFILE_KEY,
} from './progression.mjs';
import { WEAPONS, FRAG, fireLabel } from '../weapons/defs.js';
import { pullTrigger } from '../weapons/trigger.js';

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

console.log('modes + armory + weapons self-test ok (' + n + ' groups)');
