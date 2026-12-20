/**
 * NIGHTWIRE — caliber ballistics & projectile specs (pure, no DOM, no three.js).
 * Drives visible flying 3D bullet projectiles, tracer cadence, subtle gravity
 * drop, ricochets and caliber-accurate ejected casings.
 */

export const CALIBERS = {
  vpr9: {
    caliber: '9×19mm',
    velocity: 165,
    gravity: 3.4,
    coreColor: 0xffe4a8,
    glowColor: 0x5be8ff,
    radius: 0.011,
    length: 0.72,
    tracerEvery: 1,
    ricochetChance: 0.22,
    casing: { color: 0xd4a64a, metalness: 0.85, length: 0.022, radius: 0.005, isShell: false },
  },
  rh47: {
    caliber: '7.62×39mm',
    velocity: 205,
    gravity: 2.6,
    coreColor: 0xfff0c2,
    glowColor: 0xffb35a,
    radius: 0.013,
    length: 0.98,
    tracerEvery: 1,
    ricochetChance: 0.28,
    casing: { color: 0xc99a3e, metalness: 0.88, length: 0.036, radius: 0.0055, isShell: false },
  },
  kestrel: {
    caliber: '.45 ACP',
    velocity: 150,
    gravity: 4.0,
    coreColor: 0xffe6b0,
    glowColor: 0xffcc70,
    radius: 0.012,
    length: 0.62,
    tracerEvery: 1,
    ricochetChance: 0.2,
    casing: { color: 0xd8aa4c, metalness: 0.85, length: 0.024, radius: 0.006, isShell: false },
  },
  haul12: {
    caliber: '12G Buckshot',
    velocity: 145,
    gravity: 4.8,
    coreColor: 0xffd28a,
    glowColor: 0xff7a3c,
    radius: 0.009,
    length: 0.48,
    tracerEvery: 1,
    ricochetChance: 0.18,
    casing: { color: 0xb82424, metalness: 0.18, length: 0.056, radius: 0.0095, isShell: true },
  },
  nord6: {
    caliber: '7.62×51mm NATO',
    velocity: 260,
    gravity: 1.8,
    coreColor: 0xffffff,
    glowColor: 0x86ffcf,
    radius: 0.015,
    length: 1.35,
    tracerEvery: 1,
    ricochetChance: 0.34,
    casing: { color: 0xd6a844, metalness: 0.9, length: 0.048, radius: 0.0062, isShell: false },
  },
  splice3: {
    caliber: '5.56×45mm',
    velocity: 230,
    gravity: 2.1,
    coreColor: 0xfff5d6,
    glowColor: 0x74d8ff,
    radius: 0.012,
    length: 1.05,
    tracerEvery: 1,
    ricochetChance: 0.26,
    casing: { color: 0xd2a446, metalness: 0.88, length: 0.042, radius: 0.0052, isShell: false },
  },
  braka60: {
    caliber: '7.62×51mm Belt',
    velocity: 215,
    gravity: 2.5,
    coreColor: 0xffe4a0,
    glowColor: 0xff8c42,
    radius: 0.015,
    length: 1.15,
    tracerEvery: 3,
    ricochetChance: 0.32,
    casing: { color: 0xd6a844, metalness: 0.9, length: 0.048, radius: 0.0062, isShell: false },
  },
  hush22: {
    caliber: '.22 LR Subsonic',
    velocity: 125,
    gravity: 4.5,
    coreColor: 0xbad4e8,
    glowColor: 0x4ca8c8,
    radius: 0.008,
    length: 0.38,
    tracerEvery: 0,
    ricochetChance: 0.1,
    casing: { color: 0xc29840, metalness: 0.82, length: 0.018, radius: 0.0038, isShell: false },
  },
  enemy_smg: {
    caliber: '9mm Enemy',
    velocity: 135,
    gravity: 2.2,
    coreColor: 0xffc8a8,
    glowColor: 0xff4060,
    radius: 0.013,
    length: 0.85,
    tracerEvery: 1,
    ricochetChance: 0.15,
    casing: { color: 0xd4a64a, metalness: 0.85, length: 0.022, radius: 0.005, isShell: false },
  },
  enemy_heavy: {
    caliber: '7.62 Heavy',
    velocity: 155,
    gravity: 2.0,
    coreColor: 0xffe0a0,
    glowColor: 0xff7a22,
    radius: 0.017,
    length: 1.1,
    tracerEvery: 1,
    ricochetChance: 0.25,
    casing: { color: 0xd6a844, metalness: 0.9, length: 0.048, radius: 0.0062, isShell: false },
  },
};

export function caliberFor(defOrId) {
  if (!defOrId) return CALIBERS.rh47;
  const id = typeof defOrId === 'string' ? defOrId : defOrId.id;
  if (id && CALIBERS[id]) return CALIBERS[id];
  const type = typeof defOrId === 'object' ? defOrId.type : null;
  if (type === 'pistol') return CALIBERS.kestrel;
  if (type === 'smg') return CALIBERS.vpr9;
  if (type === 'shotgun') return CALIBERS.haul12;
  if (type === 'dmr') return CALIBERS.nord6;
  return CALIBERS.rh47;
}

/** True when this shot index should render a bright tracer round (e.g. LMG every 3rd). */
export function isTracerRound(shotIndex, defOrId) {
  const cal = caliberFor(defOrId);
  if (!cal.tracerEvery || cal.tracerEvery <= 0) return false;
  return ((Math.max(0, Math.floor(shotIndex)) % cal.tracerEvery) === 0);
}

/** Parabolic gravity drop (metres) over distance d at caliber velocity. */
export function bulletDrop(distance, defOrId) {
  const cal = caliberFor(defOrId);
  const d = Math.max(0, distance || 0);
  const t = d / Math.max(1, cal.velocity);
  return 0.5 * cal.gravity * t * t;
}

/** Whether a non-flesh surface impact should emit a visible ricochet streak. */
export function shouldRicochet(roll, defOrId, flesh = false) {
  if (flesh) return false;
  const cal = caliberFor(defOrId);
  return roll >= 0 && roll < cal.ricochetChance;
}

/** Reflected ricochet direction with slight upward/random scatter (pure 3-tuple). */
export function ricochetDir(dir, normal) {
  const dot = dir.x * normal.x + dir.y * normal.y + dir.z * normal.z;
  const rx = dir.x - 2 * dot * normal.x;
  const ry = dir.y - 2 * dot * normal.y + 0.14;
  const rz = dir.z - 2 * dot * normal.z;
  const len = Math.hypot(rx, ry, rz) || 1;
  return { x: rx / len, y: ry / len, z: rz / len };
}
