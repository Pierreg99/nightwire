/**
 * NIGHTWIRE — shooting / cinematic animation math (pure, no DOM, no three.js).
 * WeaponSystem, FPArms, FPSController and Game read these curves every frame;
 * keeping them here lets the node self-tests pin the timing without a browser.
 */

const clamp01 = (v) => Math.min(1, Math.max(0, v));
const smooth = (t) => { const x = clamp01(t); return x * x * (3 - 2 * x); };

/** ADS blend 0 (hip) → 1 (sights). Exponential approach, frame-rate independent. */
export function adsStep(blend, ads, dt, rate = 11) {
  const target = ads ? 1 : 0;
  const next = blend + (target - blend) * (1 - Math.exp(-rate * Math.max(0, dt)));
  return Math.abs(target - next) < 0.001 ? target : clamp01(next);
}

/**
 * Staged reload pose for progress t in [0,1]:
 * mag drops out (0–0.3), hangs while the support hand works (0.3–0.65),
 * seats with a small overshoot tap (0.65–0.9), gun settles (0.9–1).
 * Empty reloads (empty=true) add a bolt-rack / slide-release impulse in 0.80–0.96.
 * Returns offsets the viewmodel applies on top of its hip/ADS pose.
 */
export function reloadPose(t, empty = false) {
  const x = clamp01(t);
  const drop = x < 0.3 ? smooth(x / 0.3) : x < 0.65 ? 1 : 1 - smooth((x - 0.65) / 0.25);
  const seat = x > 0.82 && x < 1 ? Math.sin(((x - 0.82) / 0.18) * Math.PI) : 0;
  const rack = empty && x > 0.8 && x < 0.96 ? Math.sin(((x - 0.8) / 0.16) * Math.PI) : 0;
  const envelope = Math.sin(x * Math.PI);
  return {
    magDrop: drop, // 0 seated → 1 fully out
    magTilt: drop * 0.35,
    gunDip: envelope * 0.028 + seat * 0.006 + rack * 0.009,
    gunPitch: envelope * 0.16 - seat * 0.05 - rack * 0.11,
    gunRoll: envelope * 0.42 + rack * 0.18,
    boltBack: rack * 0.026,
    handK: x < 0.25 ? smooth(x / 0.25) : x > 0.8 ? 1 - smooth((x - 0.8) / 0.2) : 1,
  };
}

/**
 * Viewmodel recoil pose from the decaying kick impulse (1 at the shot).
 * Pitch rises fast and settles; roll alternates with the recoil pattern sign
 * so sustained fire walks the gun instead of pumping it straight up.
 */
export function recoilPose(kick, rollSign = 1, strength = 1) {
  const k = clamp01(kick);
  const e = k * k * (3 - 2 * k);
  return {
    pitch: e === 0 ? 0 : -e * 0.34 * strength, // avoid -0 at rest
    roll: e * 0.07 * strength * (rollSign < 0 ? -1 : 1),
    back: e * 0.045 * strength,
    rise: e * 0.012 * strength,
  };
}

/** Weapon-raise pose after a switch: gun comes up from low-ready, t in [0,1]. */
export function raisePose(t) {
  const x = smooth(t);
  return { dip: (1 - x) * 0.16, pitch: (1 - x) * 0.55, roll: (1 - x) * 0.18 };
}

/**
 * Tactical slide weapon cant: amount 0 (upright) → 1 (full slide).
 * Cants the gun inward and slightly lowers it so hip/ADS shots during a slide
 * feel grounded and cinematic without blocking the sightline.
 */
export function slidePose(amount) {
  const a = clamp01(amount);
  const e = a * a * (3 - 2 * a);
  return { dip: e * 0.045, pitch: e * 0.09, roll: e * 0.34 };
}

/**
 * Grenade throw viewmodel impulse: t in [0,1] over the ~0.42s throw arc.
 * Gun dips and twists aside while the support hand flicks the KNOT frag out.
 */
export function throwPose(t) {
  const x = clamp01(t);
  const e = Math.sin(x * Math.PI);
  const flick = x > 0.35 && x < 0.75 ? Math.sin(((x - 0.35) / 0.4) * Math.PI) : 0;
  return {
    dip: e * 0.11,
    pitch: e * 0.32 - flick * 0.18,
    roll: -e * 0.38,
    handOut: flick,
  };
}

/**
 * Cinematic hitstop: a few dozen milliseconds of slowed time on a kill,
 * a touch more on a headshot kill. Zero when motion is off / FX reduced,
 * scaled by the quality profile's cinematic factor. Never a freeze frame.
 */
export function hitstopSeconds({ head = false, kill = false, motion = true, reducedFx = false, scale = 1 } = {}) {
  if (!kill || !motion || reducedFx) return 0;
  const base = head ? 0.07 : 0.045;
  return Math.min(0.09, base * Math.max(0, scale));
}

/** Time scale while hitstop is active (slow, not stopped, so input stays live). */
export const HITSTOP_SCALE = 0.22;

/**
 * Bearing of a damage source relative to where the player looks, in degrees
 * for a CSS rotate() on the directional damage arc: 0 = straight ahead
 * (arc at the top), 90 = from the right, ±180 = from behind.
 * Yaw follows the FPSController convention (forward = [-sin yaw, -cos yaw]).
 */
export function damageBearing(player, yaw, src) {
  if (!player || !src) return null;
  const dx = src.x - player.x;
  const dz = src.z - player.z;
  if (dx * dx + dz * dz < 1e-6) return null;
  const fx = -Math.sin(yaw);
  const fz = -Math.cos(yaw);
  const rx = Math.cos(yaw);
  const rz = -Math.sin(yaw);
  const len = Math.hypot(dx, dz);
  const fwd = (dx * fx + dz * fz) / len;
  const right = (dx * rx + dz * rz) / len;
  return Math.round((Math.atan2(right, fwd) * 180) / Math.PI);
}

/**
 * Sprint carry pose: amount 0 (ready) → 1 (full sprint, gun low and canted).
 * WeaponSystem feeds it the sprint state and the sprint-to-fire readiness
 * (handling.mjs), so the gun visibly comes up as accuracy returns.
 */
export function sprintPose(amount) {
  const a = clamp01(amount);
  const e = a * a * (3 - 2 * a);
  return { dip: e * 0.07, pitch: e * 0.38, roll: e * 0.22 };
}
