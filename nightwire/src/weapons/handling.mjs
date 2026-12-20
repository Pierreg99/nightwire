/**
 * NIGHTWIRE — weapon handling feel (pure, no DOM, no three.js).
 * Sprint-to-fire readiness, ADS movement, movement/airborne spread, tactical vs
 * empty reload timing, damage falloff and recoil recovery, derived per weapon
 * class so an SMG snaps up fast and stays mobile while the marksman rifle is
 * deliberate. WeaponSystem and FPSController read these curves; the node
 * self-tests pin them.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

/**
 * Per-class handling profile.
 *  sprintDelay   seconds from sprint-end until the gun is fully ready
 *  adsMove       movement-speed scale at full ADS
 *  recoverRate   recoil-climb recovery speed (1/s, exponential)
 *  recoverShare  fraction of the climb that drifts back on its own
 *  falloffStart  fraction of range where damage starts to fall
 *  falloffEnd    damage fraction left at full range
 */
export const HANDLING = {
  smg: { sprintDelay: 0.18, adsMove: 0.62, recoverRate: 10, recoverShare: 0.6, falloffStart: 0.45, falloffEnd: 0.6 },
  rifle: { sprintDelay: 0.24, adsMove: 0.55, recoverRate: 9, recoverShare: 0.55, falloffStart: 0.5, falloffEnd: 0.62 },
  pistol: { sprintDelay: 0.14, adsMove: 0.68, recoverRate: 11, recoverShare: 0.65, falloffStart: 0.4, falloffEnd: 0.55 },
  shotgun: { sprintDelay: 0.3, adsMove: 0.5, recoverRate: 7, recoverShare: 0.45, falloffStart: 0.3, falloffEnd: 0.45 },
  dmr: { sprintDelay: 0.34, adsMove: 0.42, recoverRate: 6.5, recoverShare: 0.4, falloffStart: 0.65, falloffEnd: 0.7 },
};

export function handlingFor(def) {
  const base = HANDLING[def?.type] || HANDLING.rifle;
  // Heavier-kicking guns in a class come up a touch slower.
  const kickScale = 0.85 + Math.max(0, def?.kick ?? 0.7) * 0.25;
  return { ...base, sprintDelay: +(base.sprintDelay * kickScale).toFixed(3) };
}

/** 0 = just stopped sprinting, 1 = fully ready to fire accurately. */
export function sprintReady(secondsSinceSprint, def) {
  const delay = handlingFor(def).sprintDelay;
  if (delay <= 0) return 1;
  return smooth(Math.max(0, secondsSinceSprint) / delay);
}

/** Spread multiplier while the gun is still coming up from the sprint. */
export function sprintSpreadScale(ready) {
  return 1 + (1 - clamp01(ready)) * 1.9;
}

/** Movement-speed scale from the ADS blend: sights up, feet slow down. */
export function adsMoveScale(adsBlend, def) {
  const target = handlingFor(def).adsMove;
  return 1 + (target - 1) * clamp01(adsBlend);
}

/**
 * Spread multiplier from movement, stance and airborne state.
 * Walking hip-fire blooms, ADS steadies most of it, crouching steadies a little
 * more, and jumping/falling blooms spread until feet touch down again.
 * Standing still on the ground is always 1 (or 0.82 crouched).
 */
export function movementSpreadScale(speed, adsBlend = 0, crouch = false, airborne = false) {
  const ads = clamp01(adsBlend);
  const moving = Math.min(0.9, Math.max(0, (speed || 0) - 1.2) * 0.12);
  let scale = 1 + moving * (1 - ads * 0.75);
  if (crouch && !airborne) scale *= 0.82;
  if (airborne) scale *= (1.65 - ads * 0.37);
  return scale;
}

/**
 * Tactical vs empty reload duration: reloading with a round still chambered
 * skips the bolt/slide rack and finishes 18% faster.
 */
export function reloadDuration(def, isEmpty = true) {
  const base = Math.max(0.4, def?.reload || 1.6);
  return isEmpty ? base : +(base * 0.82).toFixed(3);
}

/** Damage at distance: full inside falloffStart, linear down to falloffEnd. */
export function damageAtRange(damage, distance, def) {
  const range = Math.max(1, def?.range || 70);
  const h = handlingFor(def);
  const start = range * h.falloffStart;
  const d = Math.max(0, distance || 0);
  if (d <= start) return damage;
  const t = clamp01((d - start) / (range - start));
  return damage * (1 - (1 - h.falloffEnd) * t);
}

/**
 * Recoil recovery step: once the trigger has rested ~90 ms, the recoverable
 * share of the climb drifts back exponentially. Returns how much pitch to
 * give back this frame and the debt that remains.
 */
export function recoilRecovery(debt, dt, def, restSeconds) {
  if (restSeconds < 0.09 || Math.abs(debt) < 1e-4) return { back: 0, debt };
  const rate = handlingFor(def).recoverRate;
  const back = debt * (1 - Math.exp(-rate * Math.max(0, dt)));
  return { back, debt: debt - back };
}

export function recoverShareFor(def) {
  return handlingFor(def).recoverShare;
}
