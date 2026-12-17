/**
 * NIGHTWIRE — cinematic FX curves (pure, no DOM, no three.js).
 * Lightning envelope, neon breathing, damage-vignette strength and particle
 * budgets, all scaled by the quality profile (storm / neonPulse /
 * particleCap / hurtPulse) and silenced by reduced-FX / motion-off. Weather,
 * NeonFX, CombatFX and PostFX read these; the self-tests pin them.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * Lightning flash envelope for t seconds since the strike: a hard first
 * pulse, a weaker second strike ~180 ms later, gone inside a second.
 * Returns 0..1; callers scale it by profile.storm.
 */
export function lightningEnvelope(t) {
  if (!(t >= 0) || t > 0.9) return 0;
  const first = Math.exp(-t * 14);
  const second = t >= 0.18 ? 0.75 * Math.exp(-(t - 0.18) * 11) : 0;
  return clamp01(Math.max(first, second));
}

/** Seconds until the next strike. storm 0 = never; weaker tiers strike rarer. */
export function nextLightningGap(rand, storm) {
  if (!(storm > 0)) return Infinity;
  const base = 9 + clamp01(rand) * 14;
  return base / Math.max(0.15, storm);
}

/** Slow neon breathing on top of the mains hum. amp 0 = perfectly steady. */
export function neonPulse(t, phase = 0, amp = 1) {
  const a = Math.max(0, amp);
  return 1 + Math.sin(t * 0.9 + phase) * 0.045 * a + Math.sin(t * 2.7 + phase * 1.7) * 0.02 * a;
}

/**
 * Damage vignette strength 0..1 for the post pass: the fresh-hit flash plus a
 * low-HP pulse. The pulse needs motion; reduced FX halves everything; the
 * tier's hurtPulse scales the whole effect.
 */
export function hurtVignette({ hurt = 0, hp = 100, maxHp = 100, time = 0, scale = 1, reduced = false, motion = true } = {}) {
  const frac = maxHp > 0 ? hp / maxHp : 1;
  const low = frac < 0.35
    ? (1 - frac / 0.35) * (motion ? 0.45 + 0.25 * Math.sin(time * 5.2) : 0.5)
    : 0;
  const value = Math.max(clamp01(hurt) * 0.9, low) * Math.max(0, scale);
  return clamp01(reduced ? value * 0.5 : value);
}

/** Live-particle cap per pool for the tier; reduced FX cuts it to a third. */
export function particleBudget(profile, reduced = false) {
  const cap = Math.floor(profile?.particleCap ?? 96);
  const scaled = reduced ? Math.ceil(cap / 3) : cap;
  return Math.min(192, Math.max(8, scaled));
}

/** Particles per impact for the tier; reduced FX cuts it to a third. */
export function impactCount(profile, reduced = false) {
  const n = Math.floor(profile?.impactParticles ?? 12);
  return Math.max(1, reduced ? Math.ceil(n / 3) : n);
}
