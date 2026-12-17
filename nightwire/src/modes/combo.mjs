/**
 * NIGHTWIRE — kill-streak combo (pure, no DOM, no three.js).
 * Kills inside a short window chain into a streak; the streak multiplies the
 * score of every further kill and pays a small XP/credit bonus at booking
 * (rules.rewards reads stats.bestStreak). ModeDirector owns one combo per run
 * and feeds it the run clock, so the whole curve is testable under plain node.
 */

/** Seconds between kills before the chain drops. */
export const STREAK_WINDOW = 4.5;

/** Streak tiers, highest first. `at` is the streak count that earns the tier. */
export const STREAK_TIERS = [
  { at: 12, label: 'NIGHTWIRE', multiplier: 3 },
  { at: 8, label: 'BLACKOUT RAMPAGE', multiplier: 2.5 },
  { at: 5, label: 'OVERDRIVE', multiplier: 2 },
  { at: 4, label: 'QUAD CIRCUIT', multiplier: 1.75 },
  { at: 3, label: 'TRIPLE WIRE', multiplier: 1.5 },
  { at: 2, label: 'DOUBLE TAP', multiplier: 1.25 },
];

export function multiplierFor(streak) {
  const s = Math.max(0, Math.floor(streak) || 0);
  for (const tier of STREAK_TIERS) if (s >= tier.at) return tier.multiplier;
  return 1;
}

export function labelFor(streak) {
  const s = Math.max(0, Math.floor(streak) || 0);
  for (const tier of STREAK_TIERS) if (s >= tier.at) return tier.label;
  return '';
}

export function createCombo() {
  return { streak: 0, best: 0, lastAt: -Infinity, totalBonus: 0, milestones: 0 };
}

export function comboAlive(combo, now) {
  return !!combo && combo.streak > 0 && now - combo.lastAt <= STREAK_WINDOW;
}

export function comboRemaining(combo, now) {
  if (!comboAlive(combo, now)) return 0;
  return Math.max(0, STREAK_WINDOW - (now - combo.lastAt));
}

/**
 * Books one kill at run-time `now` (seconds). `baseScore` is what the kill
 * scores without the streak; the returned `bonus` is the extra the multiplier
 * adds on top. `milestone` is the tier label only on the kill that earns it,
 * so the HUD/audio toast fires once per tier, never per kill.
 */
export function comboKill(combo, now, baseScore = 0) {
  combo.streak = comboAlive(combo, now) ? combo.streak + 1 : 1;
  combo.lastAt = now;
  combo.best = Math.max(combo.best, combo.streak);
  const multiplier = multiplierFor(combo.streak);
  const bonus = Math.round(Math.max(0, baseScore) * (multiplier - 1));
  combo.totalBonus += bonus;
  const tier = STREAK_TIERS.find((t) => t.at === combo.streak);
  if (tier) combo.milestones += 1;
  return {
    streak: combo.streak,
    best: combo.best,
    multiplier,
    bonus,
    label: labelFor(combo.streak),
    milestone: tier ? tier.label : null,
  };
}

/** Drops an expired chain. Returns true when a live streak just died. */
export function comboExpire(combo, now) {
  if (!combo || combo.streak === 0 || comboAlive(combo, now)) return false;
  combo.streak = 0;
  combo.lastAt = -Infinity;
  return true;
}

/** Death / down: the chain dies, the run record (best, bonus) stays. */
export function comboReset(combo) {
  if (!combo) return;
  combo.streak = 0;
  combo.lastAt = -Infinity;
}

/** One HUD fragment for the mode line; empty until the chain is worth showing. */
export function comboLine(combo, now) {
  if (!comboAlive(combo, now) || combo.streak < 2) return '';
  const mult = multiplierFor(combo.streak);
  const multText = Number.isInteger(mult) ? String(mult) : String(mult).replace(/0$/, '');
  return `STREAK ×${combo.streak} ${labelFor(combo.streak)} · ${multText}× SCORE · ${comboRemaining(combo, now).toFixed(1)}s`;
}

/** Booking bonus for the best streak of the run. Small, capped, never negative. */
export function streakReward(bestStreak) {
  const best = Math.max(0, Math.floor(bestStreak) || 0);
  if (best < 3) return { xp: 0, credits: 0 };
  return {
    xp: Math.min(600, (best - 2) * 40),
    credits: Math.min(450, (best - 2) * 30),
  };
}
