/**
 * NIGHTWIRE — enemy hit reactions (pure, no DOM, no three.js).
 * Getting shot should read on the body and in the behaviour: light hits
 * flinch, heavy hits stagger (movement and trigger interrupted), and sustained
 * fire suppresses — aim sags, shots come slower and wider until the pressure
 * lifts. NPC.js owns the timers; these curves decide how big each effect is.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/** Heavier archetypes shrug off what folds a runner. */
const MASS = { heavy: 0.45, security: 0.75, crew: 1, street: 1 };

/**
 * Reaction to one hit. Returns the stagger time (seconds, 0 = flinch only),
 * the suppression gained (0..1) and whether the hit interrupts the trigger.
 * Civilians and training dummies never stagger or suppress.
 */
export function flinchFor({ dmg = 0, head = false, type = 'crew', cause = 'gun' } = {}) {
  if (type === 'civil' || type === 'dummy') return { stagger: 0, suppress: 0, interrupt: false };
  const mass = MASS[type] ?? 1;
  const score = Math.max(0, dmg) * (head ? 1.35 : 1) * (cause === 'frag' ? 1.2 : cause === 'melee' ? 1.1 : 1);
  let stagger = 0;
  if (score >= 70) stagger = 0.55;
  else if (score >= 45) stagger = 0.38;
  else if (score >= 28) stagger = 0.22;
  else if (score >= 14) stagger = 0.1;
  stagger = +(stagger * mass).toFixed(3);
  const suppress = clamp01((0.12 + score / 110) * (type === 'heavy' ? 0.5 : 1));
  return { stagger, suppress: +suppress.toFixed(3), interrupt: stagger >= 0.3 };
}

/** Suppression level over time: gains stack, pressure decays ~0.22/s. */
export function suppressStep(level, dt, gain = 0) {
  return clamp01((level || 0) + Math.max(0, gain) - Math.max(0, dt) * 0.22);
}

/** How much of the aim pose survives suppression (1 = steady, ~0.45 = rattled). */
export function aimFactor(level) {
  return 1 - clamp01(level) * 0.55;
}

/** Trigger interval multiplier under suppression. */
export function fireDelayScale(level) {
  return 1 + clamp01(level) * 0.9;
}

/** Shot-spread multiplier under suppression. */
export function spreadScale(level) {
  return 1 + clamp01(level) * 1.6;
}

/** Movement scale: staggered is stopped, suppressed is cautious. */
export function moveScale(staggerT, level) {
  if (staggerT > 0) return 0;
  return 1 - clamp01(level) * 0.35;
}
