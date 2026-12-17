/**
 * NIGHTWIRE v2.1 — mode rules (pure, no DOM, no three.js).
 * Everything here is deterministic so src/modes/modes-selftest.mjs can check it under plain node.
 */
import { streakReward } from './combo.mjs';

export const MODES = [
  {
    id: 'story',
    tag: 'STORY',
    name: 'COLD CARGO',
    blurb: 'KITE’s job: Warehouse 09, the VIP package, then out through 4B or the dock boat.',
  },
  {
    id: 'survival',
    tag: 'SURVIVAL',
    name: 'BLACKOUT',
    blurb: 'The Hafen goes dark. Endless crew waves, heavies every fifth wave. Last as long as you can.',
  },
  {
    id: 'contract',
    tag: 'TIME TRIAL',
    name: 'WIRE RUN',
    blurb: '12 marked targets across Hafen and the Neon-Strip. Beat the par time. Civilians cost seconds.',
  },
  {
    id: 'free',
    tag: 'FREE ROAM',
    name: 'NIGHT SHIFT',
    blurb: 'No contract. The whole district, every gun you own, live Heat. Bank XP when you clock out.',
  },
];

export function modeById(id) {
  return MODES.find((m) => m.id === id) || MODES[0];
}

/** Enemy archetypes used by the wave director. hp / speed / dmg are multipliers the NPC system reads. */
export const ARCHETYPES = {
  street: { type: 'street', label: 'RUNNER', hp: 45, speed: 3.1, dmg: 0.75, score: 80 },
  crew: { type: 'crew', label: 'CREW', hp: 70, speed: 2.35, dmg: 1, score: 100 },
  security: { type: 'security', label: 'ENFORCER', hp: 115, speed: 2.0, dmg: 1.1, score: 140 },
  heavy: { type: 'heavy', label: 'HEAVY', hp: 280, speed: 1.45, dmg: 1.45, score: 300 },
};

/** Small deterministic PRNG (mulberry32), so wave n is always the same mix. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Wave n (1-based): how many enemies, which archetypes, how tough.
 * Count grows by 2 per wave and caps at 26; hp scales 6 % per wave after wave 3.
 */
export function waveSpec(n) {
  const wave = Math.max(1, Math.floor(n));
  const r = rng(wave * 7919 + 13);
  const boss = wave % 5 === 0;
  const count = Math.min(26, 3 + wave * 2);
  const hpScale = 1 + Math.max(0, wave - 3) * 0.06;
  const list = [];
  for (let i = 0; i < count; i++) {
    const roll = r();
    let key = 'crew';
    if (wave >= 2 && roll < 0.3) key = 'street';
    else if (wave >= 3 && roll > 0.72) key = 'security';
    if (wave >= 6 && roll > 0.94) key = 'heavy';
    list.push(key);
  }
  if (boss) {
    const heavies = Math.min(4, Math.floor(wave / 5));
    for (let i = 0; i < heavies; i++) list.push('heavy');
  }
  const enemies = list.map((key) => {
    const a = ARCHETYPES[key];
    return { ...a, key, hp: Math.round(a.hp * hpScale) };
  });
  return {
    wave,
    boss,
    count: enemies.length,
    enemies,
    maxAlive: Math.min(9, 4 + Math.floor(wave / 2)),
    intermission: boss ? 12 : 8,
  };
}

export const SCORE = { headshot: 50, wave: 250, waveBoss: 600, target: 150, civilianPenalty: -200 };

export function scoreKill(key, head) {
  const a = ARCHETYPES[key] || ARCHETYPES.crew;
  return a.score + (head ? SCORE.headshot : 0);
}

export function waveBonus(wave) {
  return (wave % 5 === 0 ? SCORE.waveBoss : SCORE.wave) + wave * 25;
}

/** WIRE RUN par times in seconds (including penalties). */
export const CONTRACT = { targets: 12, gold: 150, silver: 220, bronze: 320, civilianPenalty: 5, downPenalty: 15 };

export function contractMedal(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return 'NONE';
  if (seconds <= CONTRACT.gold) return 'GOLD';
  if (seconds <= CONTRACT.silver) return 'SILVER';
  if (seconds <= CONTRACT.bronze) return 'BRONZE';
  return 'NONE';
}

export function accuracy(stats) {
  const shots = stats?.shots || 0;
  if (!shots) return 0;
  return Math.min(1, (stats.hits || 0) / shots);
}

/** Letter grade for the results card. */
export function gradeRun(mode, stats) {
  const acc = accuracy(stats);
  let pts = 0;
  if (mode === 'survival') pts = (stats.wave || 0) * 10 + acc * 30;
  else if (mode === 'contract') {
    const m = contractMedal(stats.time);
    pts = stats.cleared ? ({ GOLD: 100, SILVER: 80, BRONZE: 62, NONE: 45 })[m] : 20;
    pts += acc * 10;
  } else if (mode === 'story') pts = (stats.cleared ? 70 : 25) + Math.min(20, (stats.kills || 0) * 2) + acc * 10;
  else pts = Math.min(80, (stats.kills || 0) * 4) + acc * 20;
  // A chained streak lifts the grade a little in every mode, capped.
  pts += Math.min(10, Math.max(0, (stats.bestStreak || 0) - 2) * 2);
  if (pts >= 95) return 'S';
  if (pts >= 78) return 'A';
  if (pts >= 60) return 'B';
  if (pts >= 40) return 'C';
  return 'D';
}

/** XP and credits for a finished run. Never negative. */
export function rewards(mode, stats) {
  const kills = stats?.kills || 0;
  const heads = stats?.headshots || 0;
  let xp = kills * 20 + heads * 10;
  let credits = kills * 15 + heads * 5;
  if (mode === 'survival') {
    xp += (stats.wave || 0) * 60;
    credits += Math.floor((stats.score || 0) / 10);
  } else if (mode === 'contract' && stats.cleared) {
    const bonus = ({ GOLD: 900, SILVER: 600, BRONZE: 400, NONE: 250 })[contractMedal(stats.time)];
    xp += bonus;
    credits += bonus;
  } else if (mode === 'story' && stats.cleared) {
    xp += 1200;
    credits += 1000;
  } else if (mode === 'free') {
    xp += Math.min(300, Math.floor((stats.time || 0) / 6));
  }
  // Side contracts (contracts.mjs) pay their bonus on top of the mode reward.
  xp += Math.max(0, stats.contractBonus?.xp || 0);
  credits += Math.max(0, stats.contractBonus?.credits || 0);
  // Best kill streak of the run pays its own small capped bonus (combo.mjs).
  const streak = streakReward(stats?.bestStreak);
  xp += streak.xp;
  credits += streak.credits;
  return { xp: Math.max(0, Math.round(xp)), credits: Math.max(0, Math.round(credits)) };
}

export function formatTime(seconds) {
  const s = Math.max(0, seconds || 0);
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return String(m).padStart(2, '0') + ':' + rest.toFixed(1).padStart(4, '0');
}
