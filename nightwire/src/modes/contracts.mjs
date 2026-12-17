/**
 * NIGHTWIRE — side contracts (pure, no DOM, no three.js).
 * Every run carries two optional side objectives next to the mode goal.
 * They rotate deterministically with the profile's run count, so a player
 * sees fresh contracts without a random seed to save. Completing one pays
 * bonus XP/credits on the results card (rules.rewards reads the bonus).
 */

export const SIDE_CONTRACTS = [
  {
    id: 'visor-work', name: 'VISOR WORK', kind: 'headshots', target: 5,
    modes: ['story', 'survival', 'contract', 'free'],
    blurb: '5 headshot kills', reward: { xp: 180, credits: 140 },
  },
  {
    id: 'knot-tied', name: 'KNOT TIED', kind: 'fragKills', target: 3,
    modes: ['story', 'survival', 'free'],
    blurb: '3 KNOT frag kills', reward: { xp: 200, credits: 160 },
  },
  {
    id: 'wire-knife', name: 'WIRE KNIFE', kind: 'meleeKills', target: 2,
    modes: ['story', 'free'],
    blurb: '2 knife kills', reward: { xp: 160, credits: 120 },
  },
  {
    id: 'body-count', name: 'BODY COUNT', kind: 'kills', target: 15,
    modes: ['survival', 'free'],
    blurb: '15 kills this run', reward: { xp: 220, credits: 180 },
  },
  {
    id: 'hold-the-quay', name: 'HOLD THE QUAY', kind: 'wave', target: 5,
    modes: ['survival'],
    blurb: 'Reach wave 5', reward: { xp: 260, credits: 220 },
  },
  {
    id: 'clean-hands', name: 'CLEAN HANDS', kind: 'clean', target: 1,
    modes: ['contract', 'story'],
    blurb: 'Clear with no penalties', reward: { xp: 240, credits: 200 },
  },
  {
    id: 'ghost-shift', name: 'GHOST SHIFT', kind: 'headshots', target: 8,
    modes: ['survival', 'free'],
    blurb: '8 headshot kills', reward: { xp: 300, credits: 240 },
  },
  {
    id: 'cold-open', name: 'COLD OPEN', kind: 'kills', target: 6,
    modes: ['story', 'contract'],
    blurb: '6 kills this run', reward: { xp: 150, credits: 110 },
  },
];

/** Two contracts for a mode, rotated by run count so consecutive runs differ. */
export function contractsForMode(mode, runIndex = 0) {
  const pool = SIDE_CONTRACTS.filter((c) => c.modes.includes(mode));
  if (pool.length <= 2) return pool.slice();
  const start = ((Math.floor(runIndex) || 0) % pool.length + pool.length) % pool.length;
  return [pool[start], pool[(start + 2) % pool.length]];
}

/** Current value of a contract against run stats. `clean` only lands at the clear. */
export function contractValue(contract, stats = {}) {
  switch (contract.kind) {
    case 'kills': return stats.kills || 0;
    case 'headshots': return stats.headshots || 0;
    case 'fragKills': return stats.fragKills || 0;
    case 'meleeKills': return stats.meleeKills || 0;
    case 'wave': return Math.max(stats.wave || 0, stats.reached || 0);
    case 'clean': return stats.cleared && !(stats.penalty > 0) ? 1 : 0;
    default: return 0;
  }
}

export function contractProgress(contract, stats = {}) {
  const value = Math.min(contract.target, contractValue(contract, stats));
  return { value, target: contract.target, done: value >= contract.target };
}

/** Completed contracts + summed bonus, for booking and the results card. */
export function evaluateContracts(contracts = [], stats = {}) {
  const done = [];
  const bonus = { xp: 0, credits: 0 };
  for (const c of contracts) {
    if (!contractProgress(c, stats).done) continue;
    done.push(c);
    bonus.xp += c.reward.xp;
    bonus.credits += c.reward.credits;
  }
  return { done, bonus, total: contracts.length };
}

/** One HUD line: first open contract with progress, or the all-done stamp. */
export function contractLine(contracts = [], stats = {}) {
  if (!contracts.length) return '';
  const { done } = evaluateContracts(contracts, stats);
  if (done.length === contracts.length) return 'SIDE CONTRACTS ✓✓';
  const open = contracts.find((c) => !contractProgress(c, stats).done);
  const p = contractProgress(open, stats);
  return `SIDE · ${open.name} ${p.value}/${p.target}` + (done.length ? ' · ✓' + done.length : '');
}
