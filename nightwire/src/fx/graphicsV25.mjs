/**
 * NIGHTWIRE v2.5.0 — Graphical Overhaul tier config & pure geometry helpers (Node-safe).
 * Scales decal pool, PBR bump relief, volumetric muzzle cone, lamp halo & weapon sheen
 * smoothly from Desktop ULTRA down to MOBILE / APK.
 */

export const GRAPHICS_V25_TIERS = {
  ultra: {
    decalPool: 96,
    bumpScale: 0.085,
    lampGlowScale: 3.1,
    weaponEnvIntensity: 1.5,
    muzzleCone: true,
    waterRippleScale: 0.065,
  },
  high: {
    decalPool: 64,
    bumpScale: 0.065,
    lampGlowScale: 2.75,
    weaponEnvIntensity: 1.35,
    muzzleCone: true,
    waterRippleScale: 0.05,
  },
  medium: {
    decalPool: 36,
    bumpScale: 0.045,
    lampGlowScale: 2.4,
    weaponEnvIntensity: 1.18,
    muzzleCone: true,
    waterRippleScale: 0.035,
  },
  mobile: {
    decalPool: 18,
    bumpScale: 0.025,
    lampGlowScale: 2.0,
    weaponEnvIntensity: 1.0,
    muzzleCone: false,
    waterRippleScale: 0.02,
  },
};

export function graphicsConfigFor(profile) {
  const id = (profile && profile.id) || 'high';
  return GRAPHICS_V25_TIERS[id] || GRAPHICS_V25_TIERS.high;
}

export function computeDecalOffset(point, normal, lift = 0.018) {
  const len = Math.hypot(normal.x || 0, normal.y || 0, normal.z || 0) || 1;
  return {
    x: (point.x || 0) + ((normal.x || 0) / len) * lift,
    y: (point.y || 0) + ((normal.y || 0) / len) * lift,
    z: (point.z || 0) + ((normal.z || 0) / len) * lift,
  };
}
