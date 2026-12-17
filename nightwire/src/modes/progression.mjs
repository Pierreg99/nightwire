/**
 * NIGHTWIRE v2.1 — profile, armory and upgrades (pure; storage is passed in).
 * Saved under localStorage key "nightwire.profile.v1".
 */
import { WEAPONS } from '../weapons/defs.js';

export const PROFILE_KEY = 'nightwire.profile.v1';
export const UPGRADE_COST = [400, 900, 1600];
export const MAX_TIER = UPGRADE_COST.length;
export const UPGRADE_STATS = ['damage', 'mag', 'handling'];
export const FRAG_COST = [600, 1400];

export function baseOwned() {
  return WEAPONS.filter((w) => !w.price).map((w) => w.id);
}

export function defaultProfile() {
  return { v: 1, xp: 0, credits: 0, owned: baseOwned(), upgrades: {}, fragTier: 0, best: {}, runs: 0, lastMode: 'story' };
}

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

export function normalizeProfile(raw) {
  const p = defaultProfile();
  if (!isObj(raw)) return p;
  p.xp = Math.max(0, Math.floor(Number(raw.xp) || 0));
  p.credits = Math.max(0, Math.floor(Number(raw.credits) || 0));
  p.runs = Math.max(0, Math.floor(Number(raw.runs) || 0));
  p.fragTier = Math.min(FRAG_COST.length, Math.max(0, Math.floor(Number(raw.fragTier) || 0)));
  const ids = new Set(WEAPONS.map((w) => w.id));
  if (Array.isArray(raw.owned)) for (const id of raw.owned) if (ids.has(id) && !p.owned.includes(id)) p.owned.push(id);
  if (isObj(raw.upgrades)) {
    for (const [id, up] of Object.entries(raw.upgrades)) {
      if (!ids.has(id) || !isObj(up)) continue;
      const clean = {};
      for (const s of UPGRADE_STATS) clean[s] = Math.min(MAX_TIER, Math.max(0, Math.floor(Number(up[s]) || 0)));
      p.upgrades[id] = clean;
    }
  }
  if (isObj(raw.best)) {
    for (const [k, v] of Object.entries(raw.best)) if (isObj(v)) p.best[k] = { ...v };
  }
  if (typeof raw.lastMode === 'string') p.lastMode = raw.lastMode;
  return p;
}

export function loadProfile(storage) {
  try {
    return normalizeProfile(JSON.parse(storage?.getItem(PROFILE_KEY) || 'null'));
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(storage, p) {
  try { storage?.setItem(PROFILE_KEY, JSON.stringify(p)); return true; } catch { return false; }
}

/** Level curve: level L needs 250 * L * (L - 1) / 2 total XP (250, 750, 1500, ...). */
export function levelFor(xp) {
  let level = 1;
  while (250 * level * (level + 1) / 2 <= xp) level++;
  const floor = 250 * level * (level - 1) / 2;
  const next = 250 * level * (level + 1) / 2;
  return { level, into: xp - floor, need: next - floor };
}

export function tierOf(p, weaponId, stat) {
  return p.upgrades?.[weaponId]?.[stat] || 0;
}

export function buyWeapon(p, id) {
  const w = WEAPONS.find((x) => x.id === id);
  if (!w) return { ok: false, reason: 'unknown weapon' };
  if (p.owned.includes(id)) return { ok: false, reason: 'already owned' };
  if (p.credits < (w.price || 0)) return { ok: false, reason: 'not enough credits' };
  p.credits -= w.price || 0;
  p.owned.push(id);
  return { ok: true };
}

export function upgradeCost(p, weaponId, stat) {
  const t = tierOf(p, weaponId, stat);
  return t >= MAX_TIER ? null : UPGRADE_COST[t];
}

export function buyUpgrade(p, weaponId, stat) {
  if (!UPGRADE_STATS.includes(stat)) return { ok: false, reason: 'unknown stat' };
  if (!p.owned.includes(weaponId)) return { ok: false, reason: 'weapon locked' };
  const cost = upgradeCost(p, weaponId, stat);
  if (cost == null) return { ok: false, reason: 'max tier' };
  if (p.credits < cost) return { ok: false, reason: 'not enough credits' };
  p.credits -= cost;
  const up = p.upgrades[weaponId] || (p.upgrades[weaponId] = { damage: 0, mag: 0, handling: 0 });
  up[stat] = (up[stat] || 0) + 1;
  return { ok: true };
}

export function buyFrag(p) {
  if (p.fragTier >= FRAG_COST.length) return { ok: false, reason: 'max tier' };
  const cost = FRAG_COST[p.fragTier];
  if (p.credits < cost) return { ok: false, reason: 'not enough credits' };
  p.credits -= cost;
  p.fragTier += 1;
  return { ok: true };
}

export function fragCapacity(p) {
  return 2 + (p?.fragTier || 0);
}

/** Returns a new weapon def with the upgrade tiers applied (+8 % damage, +15 % mag, -8 % reload / -10 % spread per tier). */
export function applyUpgrades(def, up) {
  const d = up?.damage || 0;
  const m = up?.mag || 0;
  const h = up?.handling || 0;
  if (!d && !m && !h) return { ...def };
  const mag = Math.round(def.mag * (1 + 0.15 * m));
  return {
    ...def,
    damage: +(def.damage * (1 + 0.08 * d)).toFixed(2),
    mag,
    reserve: Math.max(def.reserve, mag * 3),
    reload: +(def.reload * (1 - 0.08 * h)).toFixed(3),
    spreadHip: +(def.spreadHip * (1 - 0.1 * h)).toFixed(4),
    spreadAds: +(def.spreadAds * (1 - 0.1 * h)).toFixed(4),
  };
}

/** Books a finished run into the profile. Returns { newBest, level, leveledUp }. */
export function recordRun(p, mode, stats, reward) {
  const before = levelFor(p.xp).level;
  p.xp += reward.xp;
  p.credits += reward.credits;
  p.runs += 1;
  const best = p.best[mode] || {};
  let newBest = false;
  if (mode === 'survival') {
    if ((stats.wave || 0) > (best.wave || 0) || ((stats.wave || 0) === (best.wave || 0) && (stats.score || 0) > (best.score || 0))) {
      p.best[mode] = { wave: stats.wave || 0, score: stats.score || 0 };
      newBest = (stats.wave || 0) > 0;
    }
  } else if (mode === 'contract') {
    if (stats.cleared && (!best.time || stats.time < best.time)) {
      p.best[mode] = { time: +stats.time.toFixed(2) };
      newBest = true;
    }
  } else if (mode === 'story') {
    if (stats.cleared) {
      p.best[mode] = { clears: (best.clears || 0) + 1 };
      newBest = !best.clears;
    }
  } else if ((stats.kills || 0) > (best.kills || 0)) {
    p.best[mode] = { kills: stats.kills || 0 };
    newBest = true;
  }
  const level = levelFor(p.xp).level;
  return { newBest, level, leveledUp: level > before };
}
